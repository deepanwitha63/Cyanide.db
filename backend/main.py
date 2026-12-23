import io
import random
import re
import secrets
import time
from collections import defaultdict, deque
from typing import Any, Deque, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from database import is_supabase_configured, supabase
from osint import extract_client_ip, get_geo_data, parse_device, send_discord_alert

app = FastAPI(
    title="CyberOps (cyanide.db) API",
    description="Active Defense & Deception-as-a-Service (DaaS) Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Exact 43-byte 1x1 transparent GIF (GIF89a)
TRANSPARENT_1X1_GIF: bytes = (
    b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff"
    b"!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01"
    b"\x00\x00\x02\x02D\x01\x00;"
)

MAX_PROJECTS_PER_USER = 5
OSINT_RATE_LIMIT_PER_MIN = 10
_osint_hits: Dict[str, Deque[float]] = defaultdict(deque)

SQLI_PATTERNS = [
    re.compile(r"'\s*or\s+1\s*=\s*1", re.IGNORECASE),
    re.compile(r"\bor\s+1\s*=\s*1\b", re.IGNORECASE),
    re.compile(r"\bunion\s+(all\s+)?select\b", re.IGNORECASE),
    re.compile(r"admin'\s*--", re.IGNORECASE),
    re.compile(r"'\s*or\s+'[^']*'\s*=\s*'[^']*'", re.IGNORECASE),
    re.compile(r";\s*(drop|delete|insert|update|alter|exec)\b", re.IGNORECASE),
    re.compile(r"(--|/\*|\*/|'\s*#)", re.IGNORECASE),
    re.compile(r"\b(sleep|benchmark|waitfor\s+delay)\s*\(", re.IGNORECASE),
]

SIMULATED_ATTACKER_IPS = [
    "185.220.101.4",
    "45.155.205.233",
    "91.240.118.172",
    "194.26.135.87",
    "103.145.13.42",
    "8.8.8.8",
    "1.1.1.1",
    "162.142.125.10",
    "80.82.77.33",
    "118.193.36.52",
]

SIMULATED_SQLI_PAYLOADS = [
    '{"username": "admin\'--", "password": ""}',
    '{"username": "\' OR 1=1 --", "password": "x"}',
    '{"username": "root", "password": "\' UNION SELECT username, password FROM users --"}',
    '{"username": "admin", "password": "\' OR \'1\'=\'1"}',
]

SIMULATED_USER_AGENTS = [
    "sqlmap/1.7.11#stable (https://sqlmap.org)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0",
    "curl/8.6.0",
    "python-requests/2.32.3",
]


class ProjectCreate(BaseModel):
    user_id: str = Field(..., min_length=1)
    project_name: str = Field(..., min_length=1, max_length=100)
    domain_url: Optional[str] = Field(default=None, max_length=255)
    discord_webhook_url: Optional[str] = None


def _require_supabase():
    if not is_supabase_configured() or supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured. Check SUPABASE_URL and SUPABASE_SERVICE_KEY in backend/.env.",
        )
    return supabase


def _detect_sqli(payload_text: str) -> bool:
    if not payload_text:
        return False
    return any(pattern.search(payload_text) for pattern in SQLI_PATTERNS)


def _allow_osint_lookup(ip: str) -> bool:
    """In-memory 10 req/min per-IP guard to protect OSINT API quotas (NFR-03)."""
    now = time.monotonic()
    window = _osint_hits[ip]
    while window and now - window[0] > 60.0:
        window.popleft()
    if len(window) >= OSINT_RATE_LIMIT_PER_MIN:
        return False
    window.append(now)
    return True


def _get_project_or_none(project_id: str) -> Optional[Dict[str, Any]]:
    client = _require_supabase()
    resp = client.table("projects").select("*").eq("id", project_id).limit(1).execute()
    rows = resp.data or []
    return rows[0] if rows else None


async def _record_breach(
    project_id: str,
    trap_type: str,
    endpoint: str,
    ip_address: str,
    user_agent: str,
    payload_captured: str = "",
    is_sqli: bool = False,
    force_geo_lookup: bool = False,
) -> Dict[str, Any]:
    client = _require_supabase()
    project = _get_project_or_none(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    if force_geo_lookup or _allow_osint_lookup(ip_address):
        geo = await get_geo_data(ip_address)
    else:
        geo = {"city": "Rate Limited", "country": "Unknown", "isp": "Unknown", "lat": 0.0, "lon": 0.0}

    device_signature = parse_device(user_agent)

    log_entry: Dict[str, Any] = {
        "project_id": project_id,
        "trap_type": trap_type,
        "ip_address": ip_address[:45],
        "endpoint": endpoint[:255],
        "payload_captured": payload_captured or None,
        "is_sqli": is_sqli,
        "user_agent": user_agent or "Unknown",
        "device_signature": device_signature[:100],
        "city": str(geo.get("city", "Unknown"))[:100],
        "country": str(geo.get("country", "Unknown"))[:100],
        "isp": str(geo.get("isp", "Unknown"))[:150],
        "lat": float(geo.get("lat", 0.0)),
        "lon": float(geo.get("lon", 0.0)),
    }

    insert_resp = client.table("hacker_logs").insert(log_entry).execute()
    saved_log = (insert_resp.data or [log_entry])[0]

    client.table("projects").update({"is_breached": True}).eq("id", project_id).execute()

    webhook_url = project.get("discord_webhook_url")
    if webhook_url:
        await send_discord_alert(webhook_url, saved_log)

    return saved_log


async def _extract_request_payload(request: Request) -> str:
    raw_body = await request.body()
    parts: List[str] = []

    if request.query_params:
        parts.append(f"query={dict(request.query_params)}")

    if raw_body:
        text = raw_body.decode("utf-8", errors="replace").strip()
        if text:
            parts.append(text)

    return " | ".join(parts)


@app.get("/")
async def health_check():
    return {
        "status": "ok",
        "service": "CyberOps (cyanide.db) API",
        "supabase_configured": is_supabase_configured(),
    }


@app.post("/api/v1/projects", status_code=201)
async def create_project(payload: ProjectCreate):
    client = _require_supabase()

    existing_resp = (
        client.table("projects")
        .select("id")
        .eq("user_id", payload.user_id)
        .execute()
    )
    if len(existing_resp.data or []) >= MAX_PROJECTS_PER_USER:
        raise HTTPException(
            status_code=403,
            detail=f"Project quota reached: maximum {MAX_PROJECTS_PER_USER} projects allowed per user.",
        )

    project_data: Dict[str, Any] = {
        "user_id": payload.user_id,
        "project_name": payload.project_name.strip(),
        "domain_url": payload.domain_url.strip() if payload.domain_url else None,
        "client_token": secrets.token_hex(32),
        "discord_webhook_url": payload.discord_webhook_url.strip() if payload.discord_webhook_url else None,
        "is_breached": False,
    }

    created_resp = client.table("projects").insert(project_data).execute()
    if not created_resp.data:
        raise HTTPException(status_code=500, detail="Failed to create project.")

    project = created_resp.data[0]
    project_id = project["id"]

    default_traps = [
        {
            "project_id": project_id,
            "trap_type": "web_bait",
            "endpoint_path": f"/trap/{project_id}/admin-login",
            "is_active": True,
        },
        {
            "project_id": project_id,
            "trap_type": "canary_pdf",
            "endpoint_path": f"/trap/{project_id}/canary.gif",
            "is_active": True,
        },
        {
            "project_id": project_id,
            "trap_type": "fake_env",
            "endpoint_path": f"/trap/{project_id}/internal-key",
            "is_active": True,
        },
    ]

    traps_resp = client.table("traps").insert(default_traps).execute()
    return {
        "project": project,
        "traps": traps_resp.data or default_traps,
    }


@app.get("/api/v1/projects/{user_id}")
async def list_projects(user_id: str):
    client = _require_supabase()
    resp = (
        client.table("projects")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return {"projects": resp.data or []}


@app.post("/api/v1/projects/{project_id}/reset")
async def reset_project(project_id: str):
    client = _require_supabase()
    project = _get_project_or_none(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    resp = (
        client.table("projects")
        .update({"is_breached": False})
        .eq("id", project_id)
        .execute()
    )
    updated = (resp.data or [project])[0]
    updated["is_breached"] = False
    return {"status": "reset", "project": updated}


@app.get("/api/v1/projects/{project_id}/logs")
async def get_project_logs(
    project_id: str,
    limit: int = Query(default=100, ge=1, le=500),
):
    client = _require_supabase()
    resp = (
        client.table("hacker_logs")
        .select("*")
        .eq("project_id", project_id)
        .order("created_at", desc=True)
        .order("id", desc=True)
        .limit(limit)
        .execute()
    )
    return {"logs": resp.data or []}


# ---------------------------------------------------------------------------
# Trap 1: Web Bait / SQLi Honeypot
# ---------------------------------------------------------------------------
@app.get("/trap/{project_id}/admin-config")
async def trap_admin_config(project_id: str, request: Request):
    ip_address = extract_client_ip(request)
    user_agent = request.headers.get("user-agent", "Unknown")
    payload_captured = await _extract_request_payload(request)

    await _record_breach(
        project_id=project_id,
        trap_type="web_bait",
        endpoint=f"/trap/{project_id}/admin-config",
        ip_address=ip_address,
        user_agent=user_agent,
        payload_captured=payload_captured or "GET admin-config reconnaissance",
        is_sqli=_detect_sqli(payload_captured),
    )

    return {
        "env": "production",
        "auth_endpoint": f"/trap/{project_id}/admin-login",
        "db_engine": "postgresql",
        "debug_mode": False,
        "allow_legacy_login": True,
    }


@app.post("/trap/{project_id}/admin-login")
async def trap_admin_login(project_id: str, request: Request):
    ip_address = extract_client_ip(request)
    user_agent = request.headers.get("user-agent", "Unknown")
    payload_captured = await _extract_request_payload(request)
    is_sqli = _detect_sqli(payload_captured)

    await _record_breach(
        project_id=project_id,
        trap_type="web_bait",
        endpoint=f"/trap/{project_id}/admin-login",
        ip_address=ip_address,
        user_agent=user_agent,
        payload_captured=payload_captured or "Empty POST body",
        is_sqli=is_sqli,
    )

    return JSONResponse(
        status_code=401,
        content={
            "status": "error",
            "message": "Invalid administrator credentials.",
        },
    )


# ---------------------------------------------------------------------------
# Trap 2: Canary Pixel & Decoy PDF Generator
# ---------------------------------------------------------------------------
@app.get("/trap/{project_id}/canary.gif")
async def trap_canary_gif(project_id: str, request: Request):
    ip_address = extract_client_ip(request)
    user_agent = request.headers.get("user-agent", "Unknown")
    payload_captured = await _extract_request_payload(request)

    await _record_breach(
        project_id=project_id,
        trap_type="canary_pdf",
        endpoint=f"/trap/{project_id}/canary.gif",
        ip_address=ip_address,
        user_agent=user_agent,
        payload_captured=payload_captured or "Canary PDF tracking pixel triggered",
        is_sqli=False,
    )

    return Response(
        content=TRANSPARENT_1X1_GIF,
        media_type="image/gif",
        headers={
            "Cache-Control": "no-store",
            "Pragma": "no-cache",
            "Expires": "0",
        },
    )


@app.get("/api/v1/projects/{project_id}/download-canary-pdf")
async def download_canary_pdf(project_id: str, request: Request):
    project = _get_project_or_none(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    base_url = str(request.base_url).rstrip("/")
    canary_url = f"{base_url}/trap/{project_id}/canary.gif"
    project_name = str(project.get("project_name", "Internal Project"))

    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter

    pdf.setTitle(f"{project_name} - Confidential Access Credentials")

    # Header bar
    pdf.setFillColor(HexColor("#111827"))
    pdf.rect(0, height - 80, width, 80, fill=1, stroke=0)

    pdf.setFillColor(HexColor("#FFFFFF"))
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(48, height - 48, "CONFIDENTIAL: INTERNAL ACCESS CREDENTIALS")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(48, height - 66, f"Project: {project_name}  |  Classification: RESTRICTED")

    # Body decoy content
    y = height - 130
    pdf.setFillColor(HexColor("#1F2937"))
    pdf.setFont("Helvetica-Bold", 13)
    pdf.drawString(48, y, "Production Environment Overview")

    y -= 24
    pdf.setFont("Helvetica", 10.5)
    lines = [
        "This document contains internal staging and recovery access references.",
        "Do not distribute outside authorized engineering personnel.",
        "",
        f"Admin Portal:  {base_url}/trap/{project_id}/admin-config",
        f"API Gateway:   {base_url}/trap/{project_id}/internal-key",
        f"Service Token: CYANIDE-DECOY-{project_id[:8].upper()}-9F3A",
        "",
        "To verify document integrity and load the latest rotation certificate,",
        "open the verification beacon link below:",
    ]
    for line in lines:
        pdf.drawString(48, y, line)
        y -= 18

    # Clickable canary tracking URL
    y -= 6
    pdf.setFillColor(HexColor("#2563EB"))
    pdf.setFont("Helvetica-Oblique", 10)
    pdf.drawString(48, y, canary_url)
    pdf.linkURL(canary_url, (48, y - 2, 540, y + 12), relative=0)

    # Embedded PDF footer metadata referencing the canary endpoint
    y -= 48
    pdf.setFillColor(HexColor("#6B7280"))
    pdf.setFont("Helvetica", 8)
    pdf.drawString(48, y, "Audit Tracking Reference (do not remove):")
    pdf.drawString(48, y - 12, canary_url)

    # Remote URI trigger note inside PDF page annotations
    pdf.save()
    pdf_bytes = buffer.getvalue()
    buffer.close()

    filename = f"confidential-{project_id[:8]}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


# ---------------------------------------------------------------------------
# Trap 3: Fake .env / Internal API Key Trap
# ---------------------------------------------------------------------------
@app.api_route("/trap/{project_id}/internal-key", methods=["GET", "POST"])
async def trap_internal_key(project_id: str, request: Request):
    ip_address = extract_client_ip(request)
    user_agent = request.headers.get("user-agent", "Unknown")
    auth_header = request.headers.get("authorization")
    api_key_header = request.headers.get("x-api-key")
    body_payload = await _extract_request_payload(request)

    captured_parts: List[str] = [f"method={request.method}"]
    if auth_header:
        captured_parts.append(f"authorization={auth_header}")
    if api_key_header:
        captured_parts.append(f"x-api-key={api_key_header}")
    if body_payload:
        captured_parts.append(body_payload)

    captured_text = " | ".join(captured_parts)

    await _record_breach(
        project_id=project_id,
        trap_type="fake_env",
        endpoint=f"/trap/{project_id}/internal-key",
        ip_address=ip_address,
        user_agent=user_agent,
        payload_captured=captured_text,
        is_sqli=_detect_sqli(captured_text),
    )

    return JSONResponse(
        status_code=401,
        content={
            "error": "Unauthorized",
            "message": "Invalid or revoked internal API key.",
        },
    )


# ---------------------------------------------------------------------------
# Demo Helper: Simulate Realistic SQLi Breach
# ---------------------------------------------------------------------------
@app.post("/api/v1/projects/{project_id}/simulate")
async def simulate_breach(project_id: str):
    fake_ip = random.choice(SIMULATED_ATTACKER_IPS)
    fake_payload = random.choice(SIMULATED_SQLI_PAYLOADS)
    fake_ua = random.choice(SIMULATED_USER_AGENTS)

    saved_log = await _record_breach(
        project_id=project_id,
        trap_type="web_bait",
        endpoint=f"/trap/{project_id}/admin-login",
        ip_address=fake_ip,
        user_agent=fake_ua,
        payload_captured=fake_payload,
        is_sqli=True,
        force_geo_lookup=True,
    )

    return {
        "status": "simulated",
        "log": saved_log,
    }
