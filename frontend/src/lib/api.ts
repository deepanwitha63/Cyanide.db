import type {
  CreateProjectPayload,
  CreateProjectResponse,
  HackerLog,
  ListLogsResponse,
  ListProjectsResponse,
  ResetProjectResponse,
  SimulateBreachResponse,
} from "./types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorBody = await response.json();
      if (errorBody?.detail) {
        message = String(errorBody.detail);
      } else if (errorBody?.message) {
        message = String(errorBody.message);
      }
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export async function fetchProjects(userId: string) {
  return apiRequest<ListProjectsResponse>(
    `/api/v1/projects/${encodeURIComponent(userId)}`
  );
}

export async function createProject(payload: CreateProjectPayload) {
  return apiRequest<CreateProjectResponse>("/api/v1/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchProjectLogs(projectId: string, limit = 100) {
  return apiRequest<ListLogsResponse>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/logs?limit=${limit}`
  );
}

export async function simulateBreach(projectId: string) {
  return apiRequest<SimulateBreachResponse>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/simulate`,
    { method: "POST" }
  );
}

export async function resetProjectAlert(projectId: string) {
  return apiRequest<ResetProjectResponse>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/reset`,
    { method: "POST" }
  );
}

export async function testAdminLoginPayload(
  projectId: string,
  username: string,
  password: string
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(
    `${API_BASE_URL}/trap/${encodeURIComponent(projectId)}/admin-login`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    }
  );
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = await response.text();
  }
  return { status: response.status, body };
}

export async function triggerInternalKeyTrap(
  projectId: string,
  apiKey: string
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(
    `${API_BASE_URL}/trap/${encodeURIComponent(projectId)}/internal-key`,
    {
      method: "GET",
      headers: { "X-API-Key": apiKey },
      cache: "no-store",
    }
  );
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = await response.text();
  }
  return { status: response.status, body };
}

export function getCanaryPdfUrl(projectId: string): string {
  return `${API_BASE_URL}/api/v1/projects/${encodeURIComponent(projectId)}/download-canary-pdf`;
}

export function getTrapEndpoints(projectId: string) {
  return {
    adminConfig: `${API_BASE_URL}/trap/${projectId}/admin-config`,
    adminLogin: `${API_BASE_URL}/trap/${projectId}/admin-login`,
    canaryGif: `${API_BASE_URL}/trap/${projectId}/canary.gif`,
    canaryPdf: `${API_BASE_URL}/api/v1/projects/${projectId}/download-canary-pdf`,
    internalKey: `${API_BASE_URL}/trap/${projectId}/internal-key`,
  };
}

export function formatUtcTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toLocaleTimeString("en-GB", { hour12: false });
}

export function classifyLogLevel(log: HackerLog): "BREACH" | "WARN" | "INFO" {
  if (log.is_sqli) return "BREACH";
  if (log.trap_type === "fake_env" || log.trap_type === "canary_pdf") return "WARN";
  return "INFO";
}
