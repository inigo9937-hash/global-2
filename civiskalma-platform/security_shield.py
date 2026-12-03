"""
SONOKALMA® — Escudo Técnico Anti-Copia, Licenciamiento B2B/B2G y Sellado Criptográfico
======================================================================================
1. Claves de licencia firmadas con HMAC-SHA256 (SONO-<TIER>-<YYYYMMDD>-<ROOMS>S-<SIG10>).
2. Sellado criptográfico SHA-256 para Informes de Salud Acústica Escolar y Licitaciones de Catering.
3. Huella Forense Canaria (WM-XXXX) por centro o empresa de comedor.
4. Limitador de tasa (Rate-Limiter) anti-scraping en memoria.
"""

import hashlib
import hmac
import os
import threading
import time
from datetime import datetime, timezone

MASTER_SECRET = os.environ.get(
    "SONOKALMA_MASTER_SECRET",
    "sonokalma_private_ip_hmac_key_2026_jantoki_aula_v1_e48b91c7d20f",
).encode("utf-8")


def _norm(text: str) -> str:
    return "".join(ch for ch in (text or "").upper() if ch.isalnum())


def generate_license_key(org_name: str, plan_tier: str = "COLE", max_rooms: int = 15, expires_ymd: str = "2027-12-31") -> str:
    tier = (_norm(plan_tier)[:4] or "COLE")
    ymd = expires_ymd.replace("-", "")[:8]
    rooms = max(1, min(999, int(max_rooms)))
    org_norm = _norm(org_name)[:24]
    payload = f"{tier}|{ymd}|{rooms:03d}|{org_norm}".encode("utf-8")
    sig = hmac.new(MASTER_SECRET, payload, hashlib.sha256).hexdigest()[:10].upper()
    return f"SONO-{tier}-{ymd}-{rooms:02d}S-{sig}"


def verify_license_key(license_key: str, org_name: str) -> dict:
    try:
        parts = (license_key or "").strip().upper().split("-")
        if len(parts) != 5 or parts[0] != "SONO" or not parts[3].endswith("S"):
            return {"valid": False, "reason": "Formato de clave SONOKALMA inválido"}
        _, tier, ymd, rooms_raw, sig_given = parts
        rooms = int(rooms_raw[:-1])
        org_norm = _norm(org_name)[:24]
        payload = f"{tier}|{ymd}|{rooms:03d}|{org_norm}".encode("utf-8")
        expected_sig = hmac.new(MASTER_SECRET, payload, hashlib.sha256).hexdigest()[:10].upper()
        if not hmac.compare_digest(sig_given, expected_sig):
            return {"valid": False, "reason": "Firma criptográfica HMAC inválida (posible intento de copia o clave no autorizada)"}
        today_ymd = datetime.now(timezone.utc).strftime("%Y%m%d")
        if ymd < today_ymd:
            return {"valid": False, "reason": f"Licencia caducada el {ymd[:4]}-{ymd[4:6]}-{ymd[6:8]}"}
        return {
            "valid": True,
            "tier": tier,
            "expires_ymd": f"{ymd[:4]}-{ymd[4:6]}-{ymd[6:8]}",
            "max_rooms": rooms,
            "signature": expected_sig,
        }
    except Exception as exc:
        return {"valid": False, "reason": f"Error verificando clave: {exc}"}


def generate_canary_fingerprint(license_key: str, org_name: str) -> str:
    raw = f"CANARY|{license_key}|{org_name}".encode("utf-8")
    digest = hmac.new(MASTER_SECRET, raw, hashlib.sha256).hexdigest()[:12].upper()
    return f"WM-{digest[:4]}-{digest[4:8]}-{digest[8:12]}"


def sign_acoustic_report(center_name: str, avg_db: float, calm_pct: float, license_key: str) -> dict:
    day_stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    canonical = f"{center_name.strip()}|{float(avg_db):.1f}|{float(calm_pct):.1f}|{license_key.strip()}|{day_stamp}"
    seal_hash = hmac.new(MASTER_SECRET, canonical.encode("utf-8"), hashlib.sha256).hexdigest().upper()
    short_seal = f"SEAL-{seal_hash[:6]}-{seal_hash[6:12]}-{seal_hash[12:18]}"
    return {
        "seal_code": short_seal,
        "sha256_prefix": seal_hash[:32],
        "issued_date": day_stamp,
    }


def verify_acoustic_seal(center_name: str, avg_db: float, calm_pct: float, license_key: str, issued_date: str, seal_code: str) -> bool:
    canonical = f"{center_name.strip()}|{float(avg_db):.1f}|{float(calm_pct):.1f}|{license_key.strip()}|{issued_date.strip()}"
    seal_hash = hmac.new(MASTER_SECRET, canonical.encode("utf-8"), hashlib.sha256).hexdigest().upper()
    expected = f"SEAL-{seal_hash[:6]}-{seal_hash[6:12]}-{seal_hash[12:18]}"
    return hmac.compare_digest(expected, (seal_code or "").strip().upper())


class SlidingRateLimiter:
    def __init__(self):
        self._lock = threading.Lock()
        self._hits = {}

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
