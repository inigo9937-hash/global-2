"""
PRISMA-ERGO — Escudo Técnico Anti-Copia, Licenciamiento Criptográfico y Anti-Scraping
=====================================================================================
Protege la propiedad intelectual del software mediante:
1. Claves de licencia firmadas con HMAC-SHA256 (imposibles de falsificar sin la clave maestra del servidor).
2. Sellado criptográfico de informes oficiales (huella SHA-256 anti-manipulación y anti-plagio).
3. Huella forense ("Canary Token") vinculada a cada titular de licencia.
4. Limitador de tasa (Rate-Limiter) en memoria contra scraping automatizado y fuerza bruta de códigos QR.
"""

import hashlib
import hmac
import os
import threading
import time
from datetime import datetime, timezone

# En despliegue real se inyecta por variable de entorno PRISMA_MASTER_SECRET fuera del código.
MASTER_SECRET = os.environ.get(
    "PRISMA_MASTER_SECRET",
    "prisma_ergo_private_ip_hmac_key_2026_cleanroom_v2_9f83c71e4b2a",
).encode("utf-8")


def _norm(text: str) -> str:
    return "".join(ch for ch in (text or "").upper() if ch.isalnum())


def generate_license_key(org_name: str, plan_tier: str = "PRO", max_seats: int = 3, expires_ymd: str = "2027-12-31") -> str:
    """
    Genera una clave de licencia verificable:
    Formato: PRISMA-<TIER>-<YYYYMMDD>-<SEATS>S-<HMAC10>
    """
    tier = (_norm(plan_tier)[:4] or "PRO")
    ymd = expires_ymd.replace("-", "")[:8]
    seats = max(1, min(999, int(max_seats)))
    org_norm = _norm(org_name)[:24]
    payload = f"{tier}|{ymd}|{seats:03d}|{org_norm}".encode("utf-8")
    sig = hmac.new(MASTER_SECRET, payload, hashlib.sha256).hexdigest()[:10].upper()
    return f"PRISMA-{tier}-{ymd}-{seats:02d}S-{sig}"


def verify_license_key(license_key: str, org_name: str) -> dict:
    """Verifica integridad criptográfica y vigencia temporal de una clave de licencia."""
    try:
        parts = (license_key or "").strip().upper().split("-")
        if len(parts) != 5 or parts[0] != "PRISMA" or not parts[3].endswith("S"):
            return {"valid": False, "reason": "Formato de clave inválido"}
        _, tier, ymd, seats_raw, sig_given = parts
        seats = int(seats_raw[:-1])
        org_norm = _norm(org_name)[:24]
        payload = f"{tier}|{ymd}|{seats:03d}|{org_norm}".encode("utf-8")
        expected_sig = hmac.new(MASTER_SECRET, payload, hashlib.sha256).hexdigest()[:10].upper()
        if not hmac.compare_digest(sig_given, expected_sig):
            return {"valid": False, "reason": "Firma criptográfica HMAC inválida (posible intento de copia o clave alterada)"}
        today_ymd = datetime.now(timezone.utc).strftime("%Y%m%d")
        if ymd < today_ymd:
            return {"valid": False, "reason": f"Licencia expirada el {ymd[:4]}-{ymd[4:6]}-{ymd[6:8]}"}
        return {
            "valid": True,
            "tier": tier,
            "expires_ymd": f"{ymd[:4]}-{ymd[4:6]}-{ymd[6:8]}",
            "max_seats": seats,
            "signature": expected_sig,
        }
    except Exception as exc:
        return {"valid": False, "reason": f"Error verificando clave: {exc}"}


def generate_canary_fingerprint(license_key: str, org_name: str) -> str:
    """Genera un identificador forense único (marca de agua invisible/trazable en exportaciones)."""
    raw = f"CANARY|{license_key}|{org_name}".encode("utf-8")
    digest = hmac.new(MASTER_SECRET, raw, hashlib.sha256).hexdigest()[:12].upper()
    return f"WM-{digest[:4]}-{digest[4:8]}-{digest[8:12]}"


def sign_report_document(company_name: str, cohort_code: str, icpe_score: float, license_key: str) -> dict:
    """Crea un sello criptográfico verificable para cada Informe Oficial emitido."""
    day_stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    canonical = f"{company_name.strip()}|{cohort_code.strip()}|{float(icpe_score):.1f}|{license_key.strip()}|{day_stamp}"
    seal_hash = hmac.new(MASTER_SECRET, canonical.encode("utf-8"), hashlib.sha256).hexdigest().upper()
    short_seal = f"SEAL-{seal_hash[:6]}-{seal_hash[6:12]}-{seal_hash[12:18]}"
    return {
        "seal_code": short_seal,
        "sha256_prefix": seal_hash[:32],
        "issued_date": day_stamp,
        "canonical_summary": canonical,
    }


def verify_report_seal(company_name: str, cohort_code: str, icpe_score: float, license_key: str, issued_date: str, seal_code: str) -> bool:
    canonical = f"{company_name.strip()}|{cohort_code.strip()}|{float(icpe_score):.1f}|{license_key.strip()}|{issued_date.strip()}"
    seal_hash = hmac.new(MASTER_SECRET, canonical.encode("utf-8"), hashlib.sha256).hexdigest().upper()
    expected = f"SEAL-{seal_hash[:6]}-{seal_hash[6:12]}-{seal_hash[12:18]}"
    return hmac.compare_digest(expected, (seal_code or "").strip().upper())


class SlidingRateLimiter:
    """Protección anti-scraping y anti-fuerza bruta en memoria."""

    def __init__(self):
        self._lock = threading.Lock()
        self._hits = {}  # key -> list[timestamp]

    def allow(self, bucket_key: str, limit: int, window_sec: int = 60) -> tuple[bool, int]:
        now = time.time()
        cutoff = now - window_sec
        with self._lock:
            arr = [t for t in self._hits.get(bucket_key, []) if t > cutoff]
            if len(arr) >= limit:
                self._hits[bucket_key] = arr
                return False, len(arr)
            arr.append(now)
            self._hits[bucket_key] = arr
            return True, len(arr)
