import base64
import sys
import types
from io import BytesIO
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app
from app.routes.auth import create_access_token
from app.services.ai_vision import (
    analyze_image,
    analyze_pixel_saliency,
    apply_nms,
    calculate_image_ssim,
    run_onnx_defect_detector,
    verify_resolution,
)

client = TestClient(app)


def _make_localized_defect_b64() -> str:
    """Creates a synthetic 160x160 light-gray road image with a dark jagged pothole patch at [20:60, 20:60]."""
    arr = np.full((160, 160, 3), 180, dtype=np.uint8)
    rng = np.random.default_rng(42)
    arr[20:60, 20:60] = rng.integers(10, 55, size=(40, 40, 3), dtype=np.uint8)
    buf = BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def test_pixel_saliency_localizes_defect_and_visual_only_classification():
    img = np.full((160, 160, 3), 180, dtype=np.uint8)
    rng = np.random.default_rng(7)
    img[20:60, 20:60] = rng.integers(5, 45, size=(40, 40, 3), dtype=np.uint8)

    sal = analyze_pixel_saliency(img)
    # Candidate box should localize near top-left rather than spanning 100% of frame
    assert sal["area_ratio"] < 0.55
    assert sal["bbox"]["x"] < 40
    assert sal["bbox"]["y"] < 40

    # Visual-only classification without text keywords should identify dark rough patch as pothole
    b64_img = _make_localized_defect_b64()
    det = analyze_image(b64_img, user_description="")
    assert det is not None
    assert "Pothole" in det.object_detected
    assert "(visual est.)" in det.estimated_dimensions
    assert det.detected_bboxes[0]["width"] < 140


def test_apply_nms_suppresses_overlapping_boxes():
    boxes = [
        {"x": 10, "y": 10, "width": 50, "height": 50, "confidence": 0.92},
        {"x": 14, "y": 14, "width": 48, "height": 48, "confidence": 0.78},
        {"x": 100, "y": 100, "width": 40, "height": 40, "confidence": 0.85},
    ]
    kept = apply_nms(boxes, iou_threshold=0.45)
    assert len(kept) == 2
    assert kept[0]["confidence"] == 0.92
    assert kept[1]["confidence"] == 0.85


def test_onnx_detector_hook_and_nms(tmp_path, monkeypatch):
    weights = tmp_path / "civiclens_yolo.onnx"
    weights.write_bytes(b"fake-onnx-weights")

    class _FakeInput:
        name = "images"

    class _FakeSession:
        def __init__(self, path, providers=None):
            self.path = path

        def get_inputs(self):
            return [_FakeInput()]

        def run(self, _out, _feed):
            # Two overlapping garbage boxes (class 1) and one streetlight (class 3)
            preds = np.array([
                [320.0, 320.0, 120.0, 120.0, 0.1, 0.91, 0.05, 0.02],
                [325.0, 325.0, 118.0, 118.0, 0.1, 0.81, 0.05, 0.02],
                [100.0, 100.0, 60.0, 60.0, 0.05, 0.05, 0.05, 0.84],
            ], dtype=np.float32)
            return [preds]

    fake_ort = types.SimpleNamespace(InferenceSession=_FakeSession)
    monkeypatch.setitem(sys.modules, "onnxruntime", fake_ort)
    monkeypatch.setenv("CIVICLENS_ONNX_MODEL_PATH", str(weights))

    img = np.zeros((320, 320, 3), dtype=np.uint8)
    out = run_onnx_defect_detector(img)
    assert out is not None
    assert out["analysis_type"] == "ONNX YOLO Defect Detector"
    assert out["object_detected"] == "Overflowing Waste Bin"
    assert len(out["bboxes"]) == 2


def test_missing_local_upload_returns_zero_ssim_and_inconclusive():
    assert calculate_image_ssim("/uploads/does_not_exist_a.jpg", "/uploads/does_not_exist_b.jpg") == 0.0
    res = verify_resolution(
        complaint_id_or_img="c-missing-up",
        after_image="/uploads/does_not_exist_after.jpg",
        before_image="/uploads/does_not_exist_before.jpg",
        gps_lat=19.9975,
        gps_lng=73.7898,
    )
    assert res.visual_evidence_valid is False
    assert res.human_review_triggered is True
    assert "Inconclusive" in res.message


def test_inspect_image_endpoint_auth_and_response():
    b64_img = _make_localized_defect_b64()
    res_unauth = client.post("/api/verification/inspect-image", json={"image_url": b64_img, "description": ""})
    assert res_unauth.status_code == 401

    tok = create_access_token("citizen@civiclens.org", "Citizen", "usr-citizen-001")
    res_ok = client.post(
        "/api/verification/inspect-image",
        json={"image_url": b64_img, "description": "Pothole crater"},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert res_ok.status_code == 200
    body = res_ok.json()
    assert body["object_detected"] == "Road Surface Pothole"
    assert len(body["detected_bboxes"]) >= 1
    assert "(visual est.)" in body["estimated_dimensions"]
