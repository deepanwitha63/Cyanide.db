export interface Project {
  id: string;
  user_id: string;
  project_name: string;
  domain_url: string | null;
  client_token: string;
  discord_webhook_url: string | null;
  is_breached: boolean;
  created_at: string;
}

export interface Trap {
  id: string;
  project_id: string;
  trap_type: "web_bait" | "canary_pdf" | "fake_env" | string;
  endpoint_path: string;
  is_active: boolean;
  created_at: string;
}

export interface HackerLog {
  id: number;
  project_id: string;
  trap_type: "web_bait" | "canary_pdf" | "fake_env" | string;
  ip_address: string;
  endpoint: string;
  payload_captured: string | null;
  is_sqli: boolean;
  user_agent: string;
  device_signature: string;
  city: string;
  country: string;
  isp: string;
  lat: number;
  lon: number;
  created_at: string;
}

export interface CreateProjectPayload {
  user_id: string;
  project_name: string;
  domain_url?: string | null;
  discord_webhook_url?: string | null;
}

export interface CreateProjectResponse {
  project: Project;
  traps: Trap[];
}

export interface ListProjectsResponse {
  projects: Project[];
}

export interface ListLogsResponse {
  logs: HackerLog[];
}

export interface SimulateBreachResponse {
  status: string;
  log: HackerLog;
}

export interface ResetProjectResponse {
  status: string;
  project: Project;
}

export const DEMO_USER_ID = "11111111-1111-1111-1111-111111111111";
export const MAX_PROJECTS = 5;
