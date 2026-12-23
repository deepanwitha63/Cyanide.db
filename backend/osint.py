import logging
from typing import Any, Dict, Optional

import httpx
from fastapi import Request

logger = logging.getLogger(__name__)

LOCAL_IPS = {"127.0.0.1", "::1", "localhost"}

LOCAL_GEO_DEFAULT: Dict[str, Any] = {
    "city": "Visakhapatnam",
    "country": "India",
    "isp": "Local System",
    "lat": 17.6868,
    "lon": 83.2185,
}

UNKNOWN_GEO_DEFAULT: Dict[str, Any] = {
    "city": "Unknown",
    "country": "Unknown",
    "isp": "Unknown",
    "lat": 0.0,
    "lon": 0.0,
}


def extract_client_ip(request: Request) -> str:
    """Extract the true client IP from X-Forwarded-For first, then request.client.host."""
    forwarded_for = request.headers.get("x-forwarded-for") or request.headers.get("X-Forwarded-For")
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip

    if request.client and request.client.host:
        return request.client.host

    return "127.0.0.1"


async def get_geo_data(ip: str) -> Dict[str, Any]:
    """Asynchronously fetch OSINT geolocation data from ip-api.com (3s timeout)."""
    cleaned_ip = (ip or "").strip()
    if not cleaned_ip or cleaned_ip in LOCAL_IPS:
        return dict(LOCAL_GEO_DEFAULT)

    url = f"http://ip-api.com/json/{cleaned_ip}?fields=status,city,isp,country,lat,lon"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()
            if data.get("status") == "success":
                return {
                    "city": data.get("city") or "Unknown",
                    "country": data.get("country") or "Unknown",
                    "isp": data.get("isp") or "Unknown",
                    "lat": float(data.get("lat") or 0.0),
                    "lon": float(data.get("lon") or 0.0),
                }
    except (httpx.HTTPError, ValueError, TypeError) as exc:
        logger.warning("OSINT lookup failed for IP %s: %s", cleaned_ip, exc)

    return dict(UNKNOWN_GEO_DEFAULT)


def parse_device(user_agent: str) -> str:
    """Parse a User-Agent string into a compact 'OS/Browser' signature."""
    if not user_agent or user_agent.strip().lower() == "unknown":
        return "Unknown/Unknown"

    ua = user_agent.lower()

    # Detect OS (check more specific mobile/tablet identifiers before desktop ones)
    if "windows" in ua:
        os_name = "Windows"
    elif "android" in ua:
        os_name = "Android"
    elif "iphone" in ua or "ipad" in ua or "ipod" in ua or "cpu os" in ua:
        os_name = "iOS"
    elif "mac os x" in ua or "macintosh" in ua:
        os_name = "macOS"
    elif "cros" in ua:
        os_name = "ChromeOS"
    elif "linux" in ua:
        os_name = "Linux"
    else:
        os_name = "Unknown OS"

    # Detect Browser / HTTP Client
    if "edg/" in ua or "edge/" in ua:
        browser = "Edge"
    elif "opr/" in ua or "opera" in ua:
        browser = "Opera"
    elif "chrome/" in ua or "crios/" in ua:
        browser = "Chrome"
    elif "firefox/" in ua or "fxios/" in ua:
        browser = "Firefox"
    elif "safari/" in ua and "chrome/" not in ua:
        browser = "Safari"
    elif "curl/" in ua:
        browser = "curl"
    elif "python-requests" in ua:
        browser = "Python-Requests"
    elif "python-httpx" in ua:
        browser = "Python-HTTPX"
    elif "sqlmap" in ua:
        browser = "sqlmap"
    elif "postman" in ua:
        browser = "Postman"
    elif "mozilla/" in ua:
        browser = "Browser"
    else:
        browser = "Unknown Browser"

    return f"{os_name}/{browser}"


async def send_discord_alert(webhook_url: Optional[str], log_data: Dict[str, Any]) -> bool:
    """Send a red Discord embed alert for a captured breach event if webhook is configured."""
    if not webhook_url or not webhook_url.strip().startswith(("http://", "https://")):
        return False

    is_sqli = bool(log_data.get("is_sqli"))
    title = "CRITICAL: SQLi Breach Detected" if is_sqli else "HoneyPot Trap Triggered"

    ip_address = str(log_data.get("ip_address", "Unknown"))
    trap_type = str(log_data.get("trap_type", "unknown"))
    endpoint = str(log_data.get("endpoint", "unknown"))
    city = str(log_data.get("city", "Unknown"))
    country = str(log_data.get("country", "Unknown"))
    isp = str(log_data.get("isp", "Unknown"))
    device = str(log_data.get("device_signature", "Unknown/Unknown"))
    payload_text = str(log_data.get("payload_captured") or "None")
    if len(payload_text) > 1000:
        payload_text = payload_text[:997] + "..."

    embed_payload = {
        "username": "CyberOps (cyanide.db)",
        "embeds": [
            {
                "title": f"🚨 {title}",
                "color": 0xFF0000,
                "fields": [
                    {"name": "Trap Type", "value": f"`{trap_type}`", "inline": True},
                    {"name": "Attacker IP", "value": f"`{ip_address}`", "inline": True},
                    {"name": "Device", "value": f"`{device}`", "inline": True},
                    {"name": "Location", "value": f"{city}, {country}", "inline": True},
                    {"name": "ISP", "value": isp, "inline": True},
                    {"name": "SQLi Detected", "value": "YES" if is_sqli else "NO", "inline": True},
                    {"name": "Endpoint", "value": f"`{endpoint}`", "inline": False},
                    {"name": "Captured Payload", "value": f"```{payload_text}```", "inline": False},
                ],
            }
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(webhook_url.strip(), json=embed_payload)
            return 200 <= response.status_code < 300
    except httpx.HTTPError as exc:
        logger.warning("Failed to send Discord alert: %s", exc)
        return False
