"use client";

import { useState, useEffect, useMemo } from "react";
import {
  MapPin, Mail, Phone, Navigation, ZoomIn, ZoomOut,
  ThumbsUp, Sparkles, Users, Layers
} from "lucide-react";
import { fetchWardsGeoJson } from "@/lib/api";

interface MapVisualizerProps {
  showHeatmapToggle?: boolean;
  onSelectIssue?: (issue: any) => void;
  height?: string;
  theme?: string;
  pins?: any[];
  onPinSelect?: (pin: any) => void;
  selectedPinId?: any;
}

const MOCK_MAP_ISSUES = [
  {
    id: "c-101",
    tracking_number: "CL-NK-2026-00101",
    title: "Deep Pothole Crater on College Road",
    category: "Roads & Bridges",
    subcategory: "Pothole",
    severity: "Critical",
    priority_score: 94,
    status: "In Progress",
    lat: 19.9975,
    lng: 73.7898,
    ward: "Ward 63 — College Road",
    road: "121 College Road Avenue",
    landmark: "Near City Campus Gate 2 & Bus Stop",
    pincode: "422005",
    email: "pwd-roads@civiclens.org",
    phone: "+91 98765 43210 (Eng. R. K. Patil)",
    supporting_count: 38,
    ai_confidence: 96,
    area_m2: 1.85,
    created_at: "2 Hours ago",
    root_cause: "Underground Pipe Leakage Sub-Base Weakening",
    image_url: "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=600&auto=format&fit=crop",
  },
  {
    id: "c-102",
    tracking_number: "CL-NK-2026-00102",
    title: "Overflowing Commercial Waste Container",
    category: "Sanitation & Waste",
    subcategory: "Overflowing Bin",
    severity: "High",
    priority_score: 78,
    status: "Submitted",
    lat: 20.0030,
    lng: 73.7830,
    ward: "Ward 12 — Market Street",
    road: "45 Market Street Corridor",
    landmark: "Behind Central Vegetable Market",
    pincode: "422001",
    email: "sanitation@civiclens.org",
    phone: "+91 98765 12345 (Officer V. Sharma)",
    supporting_count: 24,
    ai_confidence: 91,
    area_m2: 3.20,
    created_at: "5 Hours ago",
    root_cause: "Uncollected Commercial Waste Accumulation",
    image_url: "https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=600&auto=format&fit=crop",
  },
  {
    id: "c-103",
    tracking_number: "CL-NK-2026-00103",
    title: "Stormwater Drain Overflow & Flooding",
    category: "Drainage & Sewerage",
    subcategory: "Clogged Drain",
    severity: "Critical",
    priority_score: 92,
    status: "Submitted",
    lat: 19.9850,
    lng: 73.7650,
    ward: "Ward 18 — Indira Nagar",
    road: "88 Indira Nagar Link",
    landmark: "Underpass Sector 4",
    pincode: "422009",
    email: "drainage@civiclens.org",
    phone: "+91 98765 67890 (Supervisor S. Deshmukh)",
    supporting_count: 52,
    ai_confidence: 89,
    area_m2: 4.50,
    created_at: "1 Day ago",
    root_cause: "Silt Accumulation in Main Channel",
    image_url: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600&auto=format&fit=crop",
  }
];

const TILE_SIZE = 256;

function latLngToWorldPixel(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export default function MapVisualizer({
  showHeatmapToggle = true,
  onSelectIssue,
  pins,
  onPinSelect,
}: MapVisualizerProps) {
  const currentIssuesList = useMemo(() => (pins && pins.length > 0 ? pins : MOCK_MAP_ISSUES), [pins]);
  const [activeIssue, setActiveIssue] = useState<any>(currentIssuesList[0]);
  const [osmZoom, setOsmZoom] = useState<number>(14);
  const [mapLayer, setMapLayer] = useState<"osm" | "gis">("osm");
  const [showWardPolygons, setShowWardPolygons] = useState<boolean>(true);
  const [geoJsonWards, setGeoJsonWards] = useState<any[]>([]);
  const [tileOffline, setTileOffline] = useState<boolean>(false);
  const [supportedCountMap, setSupportedCountMap] = useState<Record<string, number>>({});
  const [hasSupportedMap, setHasSupportedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (pins && pins.length > 0) {
      setActiveIssue(pins[0]);
    }
  }, [pins]);

  useEffect(() => {
    let mounted = true;
    fetchWardsGeoJson()
      .then((fc) => {
        if (mounted && Array.isArray(fc?.features)) {
          setGeoJsonWards(fc.features);
        }
      })
      .catch(() => {
        // Optional GIS overlay falls back silently if backend isn't running
      });
    return () => {
      mounted = false;
    };
  }, []);

  const centerLat = Number(activeIssue?.lat) || 19.9975;
  const centerLng = Number(activeIssue?.lng) || 73.7898;

  const viewportWidth = 768;
  const viewportHeight = 540;

  const { tiles, centerWorld } = useMemo(() => {
    const cw = latLngToWorldPixel(centerLat, centerLng, osmZoom);
    const centerTileX = Math.floor(cw.x / TILE_SIZE);
    const centerTileY = Math.floor(cw.y / TILE_SIZE);
    const maxTile = Math.pow(2, osmZoom);

    const tileGrid: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const tx = ((centerTileX + dx) % maxTile + maxTile) % maxTile;
        const ty = centerTileY + dy;
        if (ty < 0 || ty >= maxTile) continue;
        tileGrid.push({
          key: `${osmZoom}-${tx}-${ty}`,
          url: `https://tile.openstreetmap.org/${osmZoom}/${tx}/${ty}.png`,
          left: (centerTileX + dx) * TILE_SIZE - cw.x + viewportWidth / 2,
          top: ty * TILE_SIZE - cw.y + viewportHeight / 2,
        });
      }
    }
    return { tiles: tileGrid, centerWorld: cw };
  }, [centerLat, centerLng, osmZoom]);

  const projectToPercent = (lat: number, lng: number) => {
    const pt = latLngToWorldPixel(lat, lng, osmZoom);
    const px = pt.x - centerWorld.x + viewportWidth / 2;
    const py = pt.y - centerWorld.y + viewportHeight / 2;
    return {
      xPct: (px / viewportWidth) * 100,
      yPct: (py / viewportHeight) * 100,
      px,
      py,
    };
  };

  const handleSupportClick = (issueId: string) => {
    if (hasSupportedMap[issueId]) return;
    setHasSupportedMap((prev) => ({ ...prev, [issueId]: true }));
    setSupportedCountMap((prev) => ({
      ...prev,
      [issueId]: (prev[issueId] || activeIssue?.supporting_count || 0) + 1
    }));
  };

  const handlePinClick = (issue: any) => {
    setActiveIssue(issue);
    if (onSelectIssue) onSelectIssue(issue);
    if (onPinSelect) onPinSelect(issue);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[#E7E9E4] shadow-xl bg-[#161E2E]">
        {/* Left Panel: Contact & Issue Details Card */}
        <div className="lg:col-span-5 bg-[#161E2E] text-white p-8 space-y-8 flex flex-col justify-between border-r border-[#2D3B54]">
          <div className="space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#287C73] bg-[#287C73]/15 px-3 py-1 rounded-full border border-[#287C73]/30">
                <Sparkles className="w-3.5 h-3.5" /> Civic Lens GIS Dispatch
              </div>
              <h2 className="text-2xl font-black tracking-tight text-white mt-2">
                ISSUE DETAILS &amp; LOCATION
              </h2>
              <div className="w-12 h-1 bg-[#D94F4F] mt-2 rounded-full" />
            </div>

            <p className="text-xs text-[#94A3B8] font-medium leading-relaxed">
              Interactive OpenStreetMap &amp; GeoJSON ward spatial mapping, responsible authority contact details, and citizen impact counters.
            </p>

            <div className="space-y-6 pt-2">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full border-2 border-[#2D3B54] bg-[#0F141C] flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 text-[#287C73]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider block">ADDRESS / WARD:</span>
                  <p className="text-xs font-bold text-white leading-snug">
                    {activeIssue?.road || activeIssue?.title || "121 College Road Avenue"}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">{activeIssue?.ward || "Ward 63, Central District"}</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full border-2 border-[#2D3B54] bg-[#0F141C] flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-[#287C73]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider block">DEPARTMENT EMAIL:</span>
                  <p className="text-xs font-bold text-[#287C73] underline leading-snug">
                    {activeIssue?.email || "pwd-roads@civiclens.org"}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">Support &amp; Field Dispatch Cell</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full border-2 border-[#2D3B54] bg-[#0F141C] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-[#287C73]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-[#94A3B8] uppercase tracking-wider block">RESPONSIBLE AUTHORITY:</span>
                  <p className="text-xs font-bold text-white leading-snug">
                    {activeIssue?.phone || "Municipal Control Desk (Eng. R. K. Patil)"}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">24/7 Civic Emergency Line</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#0F141C] border border-[#2D3B54] rounded-2xl p-4 space-y-3 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] font-medium flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#287C73]" /> Affected Citizens:
              </span>
              <strong className="text-white font-black text-sm">
                {(supportedCountMap[activeIssue?.id] || activeIssue?.supporting_count || activeIssue?.reports_count || 1)} Citizens
              </strong>
            </div>

            <button
              type="button"
              onClick={() => handleSupportClick(activeIssue?.id)}
              disabled={hasSupportedMap[activeIssue?.id]}
              className={`w-full py-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition-all ${
                hasSupportedMap[activeIssue?.id]
                  ? "bg-[#10B981] text-white"
                  : "bg-[#287C73] hover:bg-[#1F645D] text-white shadow-lg teal-glow"
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              {hasSupportedMap[activeIssue?.id] ? "Supported ✓" : "I am experiencing this issue too"}
            </button>
          </div>
        </div>

        {/* Right Panel: Interactive OpenStreetMap Tile & GeoJSON GIS Map */}
        <div className="lg:col-span-7 relative h-[540px] bg-[#E5E3DF] overflow-hidden">
          {/* Vector Fallback Canvas */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${viewportWidth} ${viewportHeight}`} preserveAspectRatio="none">
            <rect width={viewportWidth} height={viewportHeight} fill={mapLayer === "gis" ? "#121B22" : "#EFECE6"} />
            <path d="M 0,200 Q 220,150 420,250 T 768,180 L 768,540 L 0,540 Z" fill={mapLayer === "gis" ? "#1A2E38" : "#CFE2E3"} opacity="0.7" />
            <path d="M 100,0 L 680,540" stroke={mapLayer === "gis" ? "#2E4756" : "#F3B83F"} strokeWidth="6" />
            <path d="M 0,280 L 768,280" stroke={mapLayer === "gis" ? "#2E4756" : "#FFFFFF"} strokeWidth="5" />
            <path d="M 380,0 L 380,540" stroke={mapLayer === "gis" ? "#2E4756" : "#FFFFFF"} strokeWidth="5" />
          </svg>

          {/* Real OpenStreetMap Slippy Map Tiles (OSM Standard XYZ) */}
          {mapLayer === "osm" && !tileOffline && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {tiles.map((t) => (
                <img
                  key={t.key}
                  src={t.url}
                  alt=""
                  width={TILE_SIZE}
                  height={TILE_SIZE}
                  onError={() => setTileOffline(true)}
                  className="absolute max-w-none select-none"
                  style={{
                    left: `${(t.left / viewportWidth) * 100}%`,
                    top: `${(t.top / viewportHeight) * 100}%`,
                    width: `${(TILE_SIZE / viewportWidth) * 100}%`,
                    height: `${(TILE_SIZE / viewportHeight) * 100}%`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Live GeoJSON Ward Boundary Polygon Overlay */}
          {showWardPolygons && geoJsonWards.length > 0 && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              viewBox={`0 0 ${viewportWidth} ${viewportHeight}`}
              preserveAspectRatio="none"
            >
              {geoJsonWards.map((feat: any, idx: number) => {
                const ring: number[][] = feat?.geometry?.coordinates?.[0] || [];
                if (ring.length === 0) return null;
                const points = ring
                  .map(([lng, lat]) => {
                    const p = projectToPercent(lat, lng);
                    return `${p.px.toFixed(1)},${p.py.toFixed(1)}`;
                  })
                  .join(" ");
                const centroid = feat?.properties?.centroid || [73.7898, 19.9975];
                const cp = projectToPercent(centroid[1], centroid[0]);
                return (
                  <g key={feat.id || idx}>
                    <polygon
                      points={points}
                      fill="#287C73"
                      fillOpacity={mapLayer === "gis" ? "0.22" : "0.14"}
                      stroke="#287C73"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    <text
                      x={cp.px}
                      y={cp.py}
                      textAnchor="middle"
                      fill={mapLayer === "gis" ? "#E2E8F0" : "#102C2B"}
                      fontSize="11"
                      fontWeight="800"
                    >
                      {feat.properties?.ward_id} ({feat.properties?.complaint_count ?? 0})
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {/* Interactive Geographic Issue Pins */}
          <div className="absolute inset-0 z-20">
            {currentIssuesList.map((issue, idx) => {
              const hasCoords = typeof issue.lat === "number" && typeof issue.lng === "number";
              const projected = hasCoords
                ? projectToPercent(issue.lat, issue.lng)
                : { xPct: issue.x ?? (idx === 0 ? 42 : 65), yPct: issue.y ?? (idx === 0 ? 38 : 60) };
              const xPos = Math.max(6, Math.min(94, projected.xPct));
              const yPos = Math.max(8, Math.min(92, projected.yPct));
              const isSelected = activeIssue?.id === issue.id;

              return (
                <div
                  key={issue.id || idx}
                  onClick={() => handlePinClick(issue)}
                  className="absolute cursor-pointer -translate-x-1/2 -translate-y-1/2 group z-20"
                  style={{ left: `${xPos}%`, top: `${yPos}%` }}
                >
                  {(issue.severity === "Critical" || issue.priority === "P1 — Critical" || isSelected) && (
                    <div className="absolute inset-0 rounded-full bg-[#D94F4F]/40 animate-map-pulse -m-2 pointer-events-none" />
                  )}
                  <div className={`p-2.5 rounded-full border-2 shadow-2xl flex items-center justify-center transition-all ${
                    isSelected
                      ? "bg-[#D94F4F] text-white border-white scale-125 ring-4 ring-[#D94F4F]/40 z-30"
                      : issue.severity === "Critical" || issue.priority === "P1 — Critical"
                      ? "bg-[#D94F4F] text-white border-white"
                      : "bg-[#F3B83F] text-white border-white"
                  }`}>
                    <MapPin className="w-5 h-5" />
                  </div>

                  <div className="absolute left-1/2 -translate-x-1/2 top-10 hidden group-hover:block bg-[#161E2E] text-white text-[10px] font-extrabold px-3 py-1.5 rounded-xl shadow-xl whitespace-nowrap z-40 border border-[#2D3B54]">
                    {issue.title}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Location Info Card (Top-Left) */}
          <div className="absolute top-4 left-4 z-30 bg-white/95 backdrop-blur-md border border-[#E7E9E4] rounded-2xl p-3.5 shadow-lg max-w-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-[#102C2B]">{activeIssue?.ward || "Central District"}</h3>
              <Navigation className="w-3.5 h-3.5 text-[#287C73]" />
            </div>
            <p className="text-[10px] text-[#4B6363] font-mono">
              {centerLat.toFixed(4)}° N, {centerLng.toFixed(4)}° E • z{osmZoom}
            </p>
            <a
              href={`https://www.openstreetmap.org/?mlat=${centerLat}&mlon=${centerLng}#map=${osmZoom}/${centerLat}/${centerLng}`}
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-bold text-[#287C73] hover:underline block"
            >
              View larger OpenStreetMap &rarr;
            </a>
          </div>

          {/* Bottom-Right Zoom & Ward Boundary Controls */}
          <div className="absolute bottom-6 right-6 z-30 flex flex-col gap-2">
            {showHeatmapToggle && (
              <button
                type="button"
                onClick={() => setShowWardPolygons((prev) => !prev)}
                title="Toggle GeoJSON Ward Boundaries"
                className={`p-2.5 rounded-xl border shadow-xl transition-all ${
                  showWardPolygons
                    ? "bg-[#287C73] text-white border-[#287C73]"
                    : "bg-white text-[#102C2B] border-[#E7E9E4]"
                }`}
              >
                <Layers className="w-4 h-4" />
              </button>
            )}
            <div className="flex flex-col bg-white border border-[#E7E9E4] rounded-xl shadow-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOsmZoom((prev) => Math.min(16, prev + 1))}
                className="p-2.5 hover:bg-[#F7F6F2] text-[#102C2B] border-b border-[#E7E9E4]"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOsmZoom((prev) => Math.max(12, prev - 1))}
                className="p-2.5 hover:bg-[#F7F6F2] text-[#102C2B]"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom-Left OSM / GIS Layer Switcher */}
          <button
            type="button"
            onClick={() => setMapLayer((prev) => (prev === "osm" ? "gis" : "osm"))}
            className="absolute bottom-6 left-6 z-30 px-3 py-2 rounded-xl border-2 border-white shadow-xl cursor-pointer hover:scale-105 transition-transform bg-[#102C2B] text-white text-[10px] font-black"
          >
            {mapLayer === "osm" ? "🌐 GIS Dark" : "🗺️ OSM Tiles"}
          </button>

          {/* OSM Attribution */}
          <div className="absolute bottom-1 right-2 z-30 text-[9px] text-[#4B6363] bg-white/80 px-1.5 py-0.5 rounded">
            &copy; OpenStreetMap contributors
          </div>
        </div>
      </div>
    </div>
  );
}
