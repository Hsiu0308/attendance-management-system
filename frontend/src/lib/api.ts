import axios from "axios";
import { clearAuthSession, getStoredToken } from "./auth";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000",
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      clearAuthSession();
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export type MissingAttendanceType = "CLOCK_IN" | "CLOCK_OUT";
export type MissedAttendanceDecisionStatus =
  | "SUBMITTED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED";

export type MissedAttendanceRequestPayload = {
  dateKey: string;
  missingType: MissingAttendanceType;
  reason: string;
  evidenceNote?: string;
  requestedClockInAt?: string;
  requestedClockOutAt?: string;
};

export const attendanceApi = {
  clockIn: () => api.post("/api/attendance/clock-in"),
  clockOut: () => api.post("/api/attendance/clock-out"),
  history: () => api.get("/api/attendance/history"),
  listMissedRequests: () => api.get("/api/attendance/missed-requests"),
  createMissedRequest: (payload: MissedAttendanceRequestPayload) =>
    api.post("/api/attendance/missed-requests", payload),
  listPendingMissedRequests: () => api.get("/api/attendance/missed-requests/pending"),
  decideMissedRequest: (requestId: string, payload: { approve: boolean; decisionNote: string }) =>
    api.post(`/api/attendance/missed-requests/${requestId}/decision`, payload),
};

export const adminSettingsApi = {
  getMissedAttendancePolicy: (userId?: string) =>
    api.get("/api/admin/settings/missed-attendance-policy", {
      params: userId ? { userId } : undefined,
    }),
  updateMissedAttendancePolicy: (payload: {
    userId?: string;
    submissionWindowDays: number;
    monthlyQuota: number;
    requireEvidence: boolean;
    autoApproveMaxIn30Days: number;
  }) => api.put("/api/admin/settings/missed-attendance-policy", payload),
};

export default api;
