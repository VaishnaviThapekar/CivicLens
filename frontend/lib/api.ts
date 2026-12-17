// Configurable API & WebSocket base URLs with production environment variable support
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
export const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws";

export function getWebSocketUrl(): string | null {
  const token = getStoredAccessToken();
  if (!token) return null;
  const separator = WS_BASE_URL.includes("?") ? "&" : "?";
  return `${WS_BASE_URL}${separator}token=${encodeURIComponent(token)}`;
}

export function getAuditPdfUrl(wardName?: string): string {
  const base = `${API_BASE_URL}/intelligence/export-audit-pdf`;
  return wardName ? `${base}?ward_name=${encodeURIComponent(wardName)}` : base;
}

// Strict TypeScript interfaces replacing 'any' types
export interface LocationDataPayload {
  lat: number;
  lng: number;
  address?: string;
  city?: string;
  ward?: string;
  zone?: string;
  road_name?: string;
  nearest_landmark?: string;
}

export interface ComplaintCreatePayload {
  title?: string | null;
  description: string;
  category?: string | null;
  media_type?: string;
  image_url?: string | null;
  video_url?: string | null;
  voice_transcript?: string | null;
  audio_base64?: string | null;
  language?: string | null;
  timestamp?: string | null;
  location: LocationDataPayload;
}

export interface ResolutionEvidencePayload {
  complaint_id: string;
  officer_id?: string | null;
  officer_notes?: string | null;
  evidence_image_url: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  timestamp?: string | null;
}

export interface AuthRegisterPayload {
  name?: string;
  full_name?: string;
  email: string;
  phone?: string;
  password?: string;
  role?: string;
  language_preference?: string;
  preferred_language?: string;
}

export interface AuthLoginPayload {
  email: string;
  password?: string;
  otp?: string;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("civiclens_token") ||
    localStorage.getItem("civiclens_auth_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("access_token")
  );
}

export function persistAuthSession(data: { access_token: string; refresh_token?: string; user?: any }) {
  if (typeof window === "undefined") return;
  localStorage.setItem("civiclens_token", data.access_token);
  if (data.refresh_token) {
    localStorage.setItem("civiclens_refresh_token", data.refresh_token);
  }
  if (data.user) {
    localStorage.setItem("civiclens_user", JSON.stringify(data.user));
  }
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("civiclens_token");
  localStorage.removeItem("civiclens_auth_token");
  localStorage.removeItem("civiclens_refresh_token");
  localStorage.removeItem("token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("civiclens_user");
}

// Helper function to extract detailed backend validation errors
async function handleResponseError(res: Response, fallbackMsg: string): Promise<never> {
  let errorDetail = fallbackMsg;
  try {
    const data = await res.json();
    errorDetail = data.detail || data.message || data.error || fallbackMsg;
  } catch {
    errorDetail = res.statusText || fallbackMsg;
  }
  throw new Error(typeof errorDetail === "string" ? errorDetail : JSON.stringify(errorDetail));
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const refreshToken = localStorage.getItem("civiclens_refresh_token");
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken })
    });
    if (!res.ok) {
      clearAuthSession();
      return null;
    }
    const data = await res.json();
    if (data.access_token) {
      persistAuthSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token
      });
      return data.access_token;
    }
    return null;
  } catch {
    return null;
  }
}

// Centralized API Client helper attaching Authorization: Bearer <token> with refresh retry
export async function apiFetch(endpoint: string, options: RequestInit = {}, _retry = true): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {})
  };

  const token = getStoredAccessToken();
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  }

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && _retry && !endpoint.includes("/auth/")) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers["Authorization"] = `Bearer ${newToken}`;
      return fetch(url, { ...options, headers });
    }
  }

  return res;
}

export async function fetchComplaints() {
  const res = await apiFetch("/complaints/");
  if (!res.ok) await handleResponseError(res, "Failed to fetch complaints");
  return res.json();
}

export async function fetchMyComplaints() {
  const res = await apiFetch("/complaints/my");
  if (!res.ok) await handleResponseError(res, "Failed to fetch your complaints");
  return res.json();
}

export async function submitComplaint(payload: ComplaintCreatePayload) {
  const res = await apiFetch("/complaints/", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) await handleResponseError(res, "Failed to submit complaint");
  return res.json();
}

export async function fetchStats() {
  const res = await apiFetch("/intelligence/stats");
  if (!res.ok) await handleResponseError(res, "Failed to fetch stats");
  return res.json();
}

export async function verifyResolution(payload: ResolutionEvidencePayload) {
  const res = await apiFetch("/verification/verify", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) await handleResponseError(res, "Verification failed");
  return res.json();
}

export async function fetchPredictiveRisks() {
  const res = await apiFetch("/intelligence/predictive-risks");
  if (!res.ok) await handleResponseError(res, "Failed to fetch predictive risks");
  return res.json();
}

export async function fetchClusters() {
  const res = await apiFetch("/intelligence/clusters");
  if (!res.ok) await handleResponseError(res, "Failed to fetch clusters");
  return res.json();
}

export async function fetchWards() {
  const res = await apiFetch("/intelligence/wards");
  if (!res.ok) await handleResponseError(res, "Failed to fetch ward summaries");
  return res.json();
}

export async function fetchWardsGeoJson() {
  const res = await apiFetch("/intelligence/wards/geojson");
  if (!res.ok) await handleResponseError(res, "Failed to fetch ward GeoJSON");
  return res.json();
}

export async function fetchCitizenImpact(email?: string, fullName?: string) {
  const params = new URLSearchParams();
  if (email) params.set("email", email);
  if (fullName) params.set("full_name", fullName);
  const qs = params.toString();
  const res = await apiFetch(`/intelligence/citizen-impact${qs ? `?${qs}` : ""}`);
  if (!res.ok) await handleResponseError(res, "Failed to fetch citizen impact");
  return res.json();
}

export async function fetchLeaderboard() {
  const res = await apiFetch("/intelligence/leaderboard");
  if (!res.ok) await handleResponseError(res, "Failed to fetch leaderboard");
  return res.json();
}

export async function fetchAnomalies() {
  const res = await apiFetch("/intelligence/anomalies");
  if (!res.ok) await handleResponseError(res, "Failed to fetch anomaly telemetry");
  return res.json();
}

// User Auth & Profile APIs
export async function registerUser(payload: AuthRegisterPayload) {
  const res = await apiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) await handleResponseError(res, "Registration failed");
  return res.json();
}

export async function loginUser(payload: AuthLoginPayload) {
  const res = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) await handleResponseError(res, "Login failed");
  return res.json();
}

export async function googleOAuthLogin(idToken: string) {
  const res = await apiFetch("/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken })
  });
  if (!res.ok) await handleResponseError(res, "Google OAuth verification failed");
  return res.json();
}

export async function fetchUserProfile() {
  const res = await apiFetch("/auth/profile");
  if (!res.ok) await handleResponseError(res, "Failed to fetch user profile");
  return res.json();
}

export async function fetchRBACRoles() {
  const res = await apiFetch("/auth/roles");
  if (!res.ok) await handleResponseError(res, "Failed to fetch roles");
  return res.json();
}
