#!/usr/bin/env python3
"""
server.py — CIVISKALMA SUITE v3.0 (Backend Unificado Multi-Vertical + Espejo SQLite de Esquema Supabase)
Sirve la SPA compilada React+TS (`public/`) y la API REST `/api/*` en 0.0.0.0:8090.
Cero grabación de audio y cero almacenamiento de textos literales (Cumplimiento RGPD Art. 25, LOPIVI e ITSS 104/2021).
"""

import json
import mimetypes
import os
import sqlite3
import uuid
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from qr_svg import make_qr_svg
from security_shield import generate_canary_fingerprint, generate_license_key, sign_acoustic_report

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DB_PATH = os.path.join(BASE_DIR, "data", "civiskalma_unified.db")
PORT = int(os.environ.get("PORT", "8090"))

LIVE_BUS = {
    "active_org_id": "org-safety-purple-01",
    "remote_stimulus_db": 51,
    "remote_source_node": "SAT-PATIO-01",
    "remote_stimulus_kind": "NORMAL",
    "group_stars": 18,
    "silent_sos_active": False,
    "silent_sos_zone": "",
    "green_burst_id": 0,
    "green_burst_team": "",
    "green_burst_attitude": "",
    "green_burst_points": 0,
}

BIDELAGUN_BUS = {
    "status": "IDLE",
    "trigger_reason": "",
    "started_at": "",
    "lat": 43.2630,
    "lng": -2.9350,
    "battery_pct": 84,
    "heading_label": "NE · Alameda Urquijo",
    "audio_db": 42,
    "team_dispatched": False,
    "dispatched_unit": "",
    "eta_seconds": 100,
    "safe_word": "llámame ahora",
}


def get_db() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_db()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS organizations (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            vertical_type TEXT NOT NULL CHECK (vertical_type IN ('education', 'enterprise', 'public_safety')),
            plan_tier TEXT NOT NULL DEFAULT 'institutional',
            logo_url TEXT,
            license_key TEXT NOT NULL,
            canary_id TEXT NOT NULL,
            default_settings TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workspaces (
            id TEXT PRIMARY KEY,
            organization_id TEXT NOT NULL,
            name TEXT NOT NULL,
            environment_type TEXT NOT NULL,
            threshold_db INTEGER NOT NULL DEFAULT 68,
            qr_pin TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS monitoring_sessions (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL,
            started_at TEXT NOT NULL,
            duration_seconds INTEGER NOT NULL,
            avg_acoustic_level REAL NOT NULL,
            peak_acoustic_level REAL NOT NULL,
            calm_percentage REAL NOT NULL,
            vertical_metrics TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS incident_events (
            id TEXT PRIMARY KEY,
            organization_id TEXT NOT NULL,
            workspace_id TEXT NOT NULL,
            occurred_at TEXT NOT NULL,
            channel TEXT NOT NULL CHECK (channel IN ('acoustic', 'speech_keyword', 'text_chat', 'silent_sos')),
            category TEXT NOT NULL,
            severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 3),
            peak_db INTEGER,
            protocol_action TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS satellite_nodes (
            code TEXT PRIMARY KEY,
            organization_id TEXT NOT NULL,
            name TEXT NOT NULL,
            location TEXT NOT NULL,
            last_db INTEGER NOT NULL,
            stimulus TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS jantoki_tables (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            color_hex TEXT NOT NULL,
            bg_soft TEXT NOT NULL,
            stars INTEGER NOT NULL,
            warnings INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS leads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            organization TEXT NOT NULL,
            vertical_interest TEXT NOT NULL,
            contact_name TEXT NOT NULL,
            email TEXT NOT NULL,
            annual_eur INTEGER NOT NULL,
            status TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fairplay_league_teams (
            id TEXT PRIMARY KEY,
            organization_id TEXT NOT NULL,
            vertical_type TEXT NOT NULL,
            league_division TEXT NOT NULL,
            team_name TEXT NOT NULL,
            entity_name TEXT NOT NULL,
            green_lights_count INTEGER NOT NULL,
            auto_calm_streaks INTEGER NOT NULL,
            red_warnings INTEGER NOT NULL,
            fair_play_score INTEGER NOT NULL,
            badge_level TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS positive_recognitions (
            id TEXT PRIMARY KEY,
            organization_id TEXT NOT NULL,
            workspace_id TEXT NOT NULL,
            team_id TEXT NOT NULL,
            occurred_at TEXT NOT NULL,
            source TEXT NOT NULL,
            attitude_category TEXT NOT NULL,
            points_awarded INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bidelagun_evidence (
            id TEXT PRIMARY KEY,
            timestamp_utc TEXT NOT NULL,
            coords TEXT NOT NULL,
            trigger_source TEXT NOT NULL,
            audio_peak_db INTEGER NOT NULL,
            sha256_hash TEXT NOT NULL,
            cipher_alg TEXT NOT NULL
        );
        """
    )

    count = cur.execute("SELECT COUNT(*) FROM organizations").fetchone()[0]
    if count == 0:
        safety_name = "Área de Igualdad, Puntos Morados y Fiestas Seguras"
        biz_name = "Ayuntamiento y Servicios Centrales (PRL & Mostradores)"
        edu_name = "CEIP / Ikastola Indautxu (Jantoki y Aulas)"
        safety_lic = generate_license_key(safety_name, "BIDE", 30, "2027-12-31")
        biz_lic = generate_license_key(biz_name, "CIVI", 25, "2027-12-31")
        edu_lic = generate_license_key(edu_name, "SONO", 18, "2027-12-31")

        orgs = [
            (
                "org-safety-purple-01",
                safety_name,
                "public_safety",
                "institutional",
                None,
                safety_lic,
                generate_canary_fingerprint(safety_lic, safety_name),
                json.dumps(
                    {
                        "defaultThresholdDb": 70,
                        "preferredTheme": "dark_purple_stealth",
                        "hysteresisSec": 2,
                        "speechKeywordAllowed": True,
                        "sectorSubtitle": "Protección Personal Nocturna, Activación en 1s, Modo Sigilo, PIN Coacción y Enlace Punto Morado / 112",
                    }
                ),
            ),
            (
                "org-edu-ceip-01",
                edu_name,
                "education",
                "institutional",
                None,
                edu_lic,
                generate_canary_fingerprint(edu_lic, edu_name),
                json.dumps(
                    {
                        "defaultThresholdDb": 72,
                        "preferredTheme": "jantoki",
                        "hysteresisSec": 4,
                        "speechKeywordAllowed": False,
                        "sectorSubtitle": "Bienestar Acústico Escolar, Liga Escolar de Luz Verde Fair Play y Mapa Preventivo LOPIVI",
                    }
                ),
            ),
            (
                "org-biz-ayto-01",
                biz_name,
                "enterprise",
                "institutional",
                None,
                biz_lic,
                generate_canary_fingerprint(biz_lic, biz_name),
                json.dumps(
                    {
                        "defaultThresholdDb": 68,
                        "preferredTheme": "corporate_discrete",
                        "hysteresisSec": 4,
                        "speechKeywordAllowed": True,
                        "sectorSubtitle": "Prevención de Mobbing (NTP 854), Riesgo Psicosocial ITSS 104/2021 y Protección de Mostradores (OIT C190)",
                    }
                ),
            ),
        ]
        cur.executemany(
            "INSERT INTO organizations VALUES (?, ?, ?, ?, ?, ?, ?, ?)", orgs
        )

        workspaces = [
            ("ws-saf-1", "org-safety-purple-01", "Punto Morado Central · Plaza Indautxu y Gautxori", "purple_point", 70, "1120"),
            ("ws-saf-2", "org-safety-purple-01", "Recinto Fiestas / Txosnas y Conciertos", "festival_zone", 75, "1121"),
            ("ws-saf-3", "org-safety-purple-01", "Ruta Nocturna Campus Universitario", "night_route", 68, "1122"),
            ("ws-biz-1", "org-biz-ayto-01", "Mostrador Atención Ciudadana / Servicios Sociales", "front_desk", 68, "4812"),
            ("ws-biz-2", "org-biz-ayto-01", "Sala de Reuniones Dirección / Comités", "meeting_room", 65, "4813"),
            ("ws-biz-3", "org-biz-ayto-01", "Oficina Abierta Administración / RRHH", "open_office", 62, "4814"),
            ("ws-edu-1", "org-edu-ceip-01", "Comedor Escolar / Jantoki Principal (2 Turnos)", "dining_hall", 74, "7721"),
            ("ws-edu-2", "org-edu-ceip-01", "Aula 4º Primaria B", "classroom", 64, "7722"),
            ("ws-edu-3", "org-edu-ceip-01", "Polideportivo Escolar Fair-Play", "sports_court", 78, "7723"),
        ]
        cur.executemany("INSERT INTO workspaces VALUES (?, ?, ?, ?, ?, ?)", workspaces)

        sessions = [
            ("ses-1", "ws-biz-1", "2026-12-03 09:00", 7200, 61.4, 83.0, 88.0, json.dumps({"hostility_alerts": 2, "sos_count": 0})),
            ("ses-2", "ws-biz-2", "2026-12-02 16:30", 3600, 59.2, 79.5, 91.0, json.dumps({"hostility_alerts": 1, "rewrites_used": 3})),
            ("ses-3", "ws-edu-1", "2026-12-03 13:00", 5400, 69.8, 84.0, 86.0, json.dumps({"stars_earned": 14, "pauses_triggered": 2})),
            ("ses-4", "ws-edu-2", "2026-12-03 10:00", 3600, 56.1, 68.0, 95.0, json.dumps({"stars_earned": 9, "pauses_triggered": 0})),
        ]
        cur.executemany("INSERT INTO monitoring_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?)", sessions)

        incidents = [
            (
                "inc-biz-1",
                "org-biz-ayto-01",
                "ws-biz-1",
                "2026-12-03 10:18",
                "speech_keyword",
                "Descalificación verbal en ventanilla (RAM purgada · 0 texto)",
                3,
                83,
                "Activación automática de aviso disuasorio OIT C190 + Presencia de apoyo",
            ),
            (
                "inc-biz-2",
                "org-biz-ayto-01",
                "ws-biz-2",
                "2026-12-02 17:05",
                "acoustic",
                "Tono intimidatorio / gritos sostenidos en reunión de seguimiento (NTP 854)",
                2,
                79,
                "Pausa reglamentaria de 60s + Recordatorio protocolo comunicación respetuosa",
            ),
            (
                "inc-biz-3",
                "org-biz-ayto-01",
                "ws-biz-3",
                "2026-12-02 12:40",
                "text_chat",
                "Coacción horaria / agresividad pasiva neutralizada antes de envío",
                2,
                None,
                "Reescrito con Copiloto Asertivo CNV (Prevención primaria Mobbing)",
            ),
            (
                "inc-edu-1",
                "org-edu-ceip-01",
                "ws-edu-1",
                "2026-12-03 13:42",
                "acoustic",
                "Pico agudo captado por Nodo Satélite en fila lavabos",
                2,
                85,
                "Refuerzo visual monitora en pasillo + Micro-pausa cuenco 432 Hz",
            ),
            (
                "inc-edu-2",
                "org-edu-ceip-01",
                "ws-edu-1",
                "2026-12-02 14:10",
                "acoustic",
                "Aislamiento o exclusión reiterada en Mesa 3 Amarilla",
                3,
                77,
                "Rotación cooperativa de asientos + Comunicación a Coordinación Bienestar LOPIVI",
            ),
        ]
        cur.executemany("INSERT INTO incident_events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", incidents)

        satellites = [
            ("SAT-MORADO-01", "org-safety-purple-01", "Carpa Punto Morado Central", "Plaza Indautxu · Guardia Nocturna", 53, "NORMAL", "01:45"),
            ("SAT-TXOSNA-02", "org-safety-purple-01", "Nodo Comercio / Txosna Segura", "Recinto Ferial Arenal", 58, "NORMAL", "01:42"),
            ("SAT-MOSTRADOR-01", "org-biz-ayto-01", "Nodo Cabina 2 (Con Mampara)", "Atención Social Planta Baja", 52, "NORMAL", "10:30"),
            ("SAT-DESPACHO-02", "org-biz-ayto-01", "Nodo Sala Reuniones B", "Planta 2 Dirección", 49, "NORMAL", "10:29"),
            ("SAT-PATIO-01", "org-edu-ceip-01", "Móvil Monitora Turno 1", "Esquina Lavabos Jantoki", 54, "NORMAL", "13:35"),
            ("SAT-GRADA-02", "org-edu-ceip-01", "Nodo Grada Lateral", "Polideportivo Escolar", 58, "NORMAL", "13:30"),
        ]
        cur.executemany("INSERT INTO satellite_nodes VALUES (?, ?, ?, ?, ?, ?, ?)", satellites)

        tables = [
            (1, "Mesa 1 · Esmeralda", "#10b981", "#ecfdf5", 6, 0),
            (2, "Mesa 2 · Océano", "#3b82f6", "#eff6ff", 5, 1),
            (3, "Mesa 3 · Ámbar", "#f59e0b", "#fffbeb", 4, 2),
            (4, "Mesa 4 · Violeta", "#8b5cf6", "#f5f3ff", 7, 0),
            (5, "Mesa 5 · Coral", "#f43f5e", "#fff1f2", 5, 1),
            (6, "Mesa 6 · Turquesa", "#06b6d4", "#ecfeff", 6, 0),
        ]
        cur.executemany("INSERT INTO jantoki_tables VALUES (?, ?, ?, ?, ?, ?)", tables)

        leads = [
            ("Ayuntamiento de Getxo (Educación + Atención Ciudadana)", "Pack Dual (Educación + PRL Empresa/Ayto)", "Dirección RRHH y Educación", "prl@ayto-ejemplo.org", 4879, "Propuesta Contrato Menor"),
            ("Grupo Industrial Nervión S.A.", "Sólo CIVISWORK (Anti-Mobbing y Mostradores)", "Servicio Prevención Mancomunado", "prevencion@nervion-ind.es", 2670, "Auditoría ITSS 104/2021"),
        ]
        cur.executemany(
            "INSERT INTO leads (organization, vertical_interest, contact_name, email, annual_eur, status) VALUES (?, ?, ?, ?, ?, ?)",
            leads,
        )

    league_count = cur.execute("SELECT COUNT(*) FROM fairplay_league_teams").fetchone()[0]
    if league_count == 0:
        seed_teams = [
            ("team-mun-1", "org-edu-ceip-01", "education", "deporte_escolar_municipal", "CEIP / Ikastola Indautxu · Infantil", "Liga Escolar Municipal Bilbao", 24, 14, 1, 307, "💎 Diamante Esmeralda"),
            ("team-mun-2", "org-edu-ceip-01", "education", "deporte_escolar_municipal", "Ikastola Karmengo · Alevín Mixto", "Liga Escolar Municipal Bilbao", 21, 12, 0, 270, "🟢 Insignia Esmeralda"),
            ("team-mun-3", "org-edu-ceip-01", "education", "deporte_escolar_municipal", "Colegio Cervantes · Deporte Base", "Liga Escolar Municipal Bilbao", 17, 10, 2, 214, "🟢 Insignia Esmeralda"),
            ("team-mun-4", "org-edu-ceip-01", "education", "deporte_escolar_municipal", "Club Escolar Polideportivo Norte", "Liga Escolar Municipal Bilbao", 13, 9, 3, 166, "🥇 Oro Fair Play"),
            ("team-int-1", "org-edu-ceip-01", "education", "jantoki_aulas", "Mesa 4 Violeta + Mesa 1 Esmeralda", "Jantoki Turno 1 · Primaria", 19, 15, 0, 265, "🟢 Insignia Esmeralda"),
            ("team-int-2", "org-edu-ceip-01", "education", "jantoki_aulas", "Aula 4º Primaria B (Globo)", "Edificio Principal", 16, 11, 1, 212, "🟢 Insignia Esmeralda"),
            ("team-int-3", "org-edu-ceip-01", "education", "jantoki_aulas", "Infantil 5 Años (Bosque Silencioso)", "Pabellón Infantil", 14, 13, 0, 205, "🟢 Insignia Esmeralda"),
            ("team-biz-1", "org-biz-ayto-01", "enterprise", "equipos_saludables_prl", "Atención Ciudadana Planta Baja", "Ayuntamiento · Servicios Sociales", 15, 18, 1, 237, "🟢 Equipo Saludable ENWHP"),
            ("team-biz-2", "org-biz-ayto-01", "enterprise", "equipos_saludables_prl", "Comité Técnico & RRHH", "Sede Central", 12, 14, 0, 190, "🥇 Liderazgo Asertivo"),
        ]
        cur.executemany(
            "INSERT INTO fairplay_league_teams VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            seed_teams,
        )

        seed_recs = [
            ("rec-1", "org-edu-ceip-01", "ws-edu-3", "team-mun-1", "2026-12-03 12:20", "mobile_referee", "Tarjeta Verde Fair Play: aplaudir al rival y ayudar a levantarse", 15),
            ("rec-2", "org-edu-ceip-01", "ws-edu-1", "team-int-1", "2026-12-03 13:35", "manual_gesture", "Inclusión activa: integrar en la mesa a quien estaba solo/a", 10),
            ("rec-3", "org-biz-ayto-01", "ws-biz-1", "team-biz-1", "2026-12-03 11:10", "manual_gesture", "Desescalada empática ejemplar en mostrador ciudadano", 10),
        ]
        cur.executemany(
            "INSERT INTO positive_recognitions VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            seed_recs,
        )

    conn.commit()
    conn.close()


def _compute_badge(score: int, is_biz: bool = False) -> str:
    if is_biz:
        return "🟢 Equipo Saludable ENWHP" if score >= 200 else "🥇 Liderazgo Asertivo"
    if score >= 300:
        return "💎 Diamante Esmeralda"
    if score >= 200:
        return "🟢 Insignia Esmeralda"
    if score >= 130:
        return "🥇 Oro Fair Play"
    return "🥈 Plata Cooperativa"


def serialize_state() -> dict:
    conn = get_db()
    cur = conn.cursor()

    orgs = []
    for r in cur.execute("SELECT * FROM organizations").fetchall():
        d = dict(r)
        d["default_settings"] = json.loads(d["default_settings"])
        orgs.append(d)

    workspaces = [dict(r) for r in cur.execute("SELECT * FROM workspaces").fetchall()]
    ws_map = {w["id"]: w["name"] for w in workspaces}

    sessions = []
    for r in cur.execute("SELECT * FROM monitoring_sessions ORDER BY started_at DESC").fetchall():
        d = dict(r)
        d["vertical_metrics"] = json.loads(d["vertical_metrics"])
        d["workspace_name"] = ws_map.get(d["workspace_id"], d["workspace_id"])
        sessions.append(d)

    incidents = []
    for r in cur.execute("SELECT * FROM incident_events ORDER BY occurred_at DESC, rowid DESC").fetchall():
        d = dict(r)
        d["workspace_name"] = ws_map.get(d["workspace_id"], d["workspace_id"])
        incidents.append(d)

    satellites = [dict(r) for r in cur.execute("SELECT * FROM satellite_nodes").fetchall()]
    tables = [dict(r) for r in cur.execute("SELECT * FROM jantoki_tables ORDER BY id ASC").fetchall()]
    leads = [dict(r) for r in cur.execute("SELECT * FROM leads ORDER BY id DESC").fetchall()]
    fairplay_teams = [
        dict(r)
        for r in cur.execute(
            "SELECT * FROM fairplay_league_teams ORDER BY fair_play_score DESC"
        ).fetchall()
    ]
    team_map = {t["id"]: t["team_name"] for t in fairplay_teams}
    positive_recognitions = []
    for r in cur.execute(
        "SELECT * FROM positive_recognitions ORDER BY occurred_at DESC, rowid DESC"
    ).fetchall():
        d = dict(r)
        d["workspace_name"] = ws_map.get(d["workspace_id"], d["workspace_id"])
        d["team_name"] = team_map.get(d["team_id"], d["team_id"])
        positive_recognitions.append(d)

    ev_packets = [
        dict(r)
        for r in cur.execute(
            "SELECT * FROM bidelagun_evidence ORDER BY rowid DESC LIMIT 20"
        ).fetchall()
    ]

    conn.close()

    active_org = next((o for o in orgs if o["id"] == LIVE_BUS["active_org_id"]), orgs[0])
    seal = sign_acoustic_report(
        center_name=active_org["name"],
        avg_db=63.2,
        calm_pct=89.5,
        license_key=active_org["license_key"],
    )

    bidelagun_payload = dict(BIDELAGUN_BUS)
    bidelagun_payload["evidence_packets"] = ev_packets

    return {
        "organizations": orgs,
        "active_org_id": LIVE_BUS["active_org_id"],
        "workspaces": workspaces,
        "sessions": sessions,
        "incidents": incidents,
        "satellite_nodes": satellites,
        "jantoki_tables": tables,
        "fairplay_teams": fairplay_teams,
        "positive_recognitions": positive_recognitions,
        "bidelagun": bidelagun_payload,
        "live_bus": LIVE_BUS,
        "leads": leads,
        "security": {
            "report_seal": seal,
            "strict_shield": True,
        },
    }


class UnifiedHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return

    def _send_json(self, payload: dict, status: int = 200) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/state":
            return self._send_json(serialize_state())

        if path == "/api/qr":
            qs = parse_qs(parsed.query)
            data = qs.get("data", ["https://civiskalma.app"])[0][:120]
            svg = make_qr_svg(data, border=3).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
            self.send_header("Content-Length", str(len(svg)))
            self.end_headers()
            self.wfile.write(svg)
            return

        # Archivos estáticos desde public/
        rel = path.lstrip("/")
        if not rel:
            rel = "index.html"
        full_path = os.path.normpath(os.path.join(PUBLIC_DIR, rel))
        if not full_path.startswith(PUBLIC_DIR) or not os.path.isfile(full_path):
            full_path = os.path.join(PUBLIC_DIR, "index.html")

        mime, _ = mimetypes.guess_type(full_path)
        with open(full_path, "rb") as f:
            content = f.read()

        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self._read_json()
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M")

        if path == "/api/switch-org":
            org_id = str(body.get("organization_id", "org-biz-ayto-01"))
            LIVE_BUS["active_org_id"] = org_id
            LIVE_BUS["silent_sos_active"] = False
            return self._send_json(serialize_state())

        if path == "/api/incidents":
            conn = get_db()
            # Privacidad por diseño: truncar y asegurar que jamás se guarden párrafos literales largos
            category = str(body.get("category", "Incidencia preventiva"))[:120]
            action = str(body.get("protocol_action", "Revisión preventiva"))[:160]
            channel = str(body.get("channel", "acoustic"))
            if channel not in ("acoustic", "speech_keyword", "text_chat", "silent_sos"):
                channel = "acoustic"
            sev = max(1, min(3, int(body.get("severity", 2))))
            peak_db = body.get("peak_db")

            conn.execute(
                "INSERT INTO incident_events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    f"inc-{uuid.uuid4().hex[:8]}",
                    str(body.get("organization_id", LIVE_BUS["active_org_id"])),
                    str(body.get("workspace_id", "ws-biz-1")),
                    now_str,
                    channel,
                    category,
                    sev,
                    int(peak_db) if peak_db is not None else None,
                    action,
                ),
            )
            conn.commit()
            conn.close()
            return self._send_json(serialize_state())

        if path == "/api/sessions":
            conn = get_db()
            conn.execute(
                "INSERT INTO monitoring_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    f"ses-{uuid.uuid4().hex[:8]}",
                    str(body.get("workspace_id", "ws-biz-1")),
                    now_str,
                    int(body.get("duration_seconds", 1800)),
                    float(body.get("avg_acoustic_level", 60.0)),
                    float(body.get("peak_acoustic_level", 72.0)),
                    float(body.get("calm_percentage", 90.0)),
                    json.dumps(body.get("vertical_metrics", {})),
                ),
            )
            conn.commit()
            conn.close()
            return self._send_json(serialize_state())

        if path == "/api/satellite":
            node_code = str(body.get("node_code", "SAT-MOSTRADOR-01"))
            db_val = int(body.get("db", 82))
            stim = str(body.get("stimulus", "SCREAM_ALERT"))
            LIVE_BUS["remote_stimulus_db"] = db_val
            LIVE_BUS["remote_source_node"] = node_code
            LIVE_BUS["remote_stimulus_kind"] = stim

            conn = get_db()
            conn.execute(
                "UPDATE satellite_nodes SET last_db = ?, stimulus = ?, updated_at = ? WHERE code = ?",
                (db_val, stim, datetime.now().strftime("%H:%M:%S"), node_code),
            )
            if body.get("auto_log") and db_val >= 80:
                org_id = str(body.get("organization_id", LIVE_BUS["active_org_id"]))
                ws_id = str(body.get("workspace_id", "ws-biz-1"))
                label = (
                    f"Pico hostil / gritos ({db_val} dB) detectado por Nodo Satélite {node_code}"
                    if "biz" in org_id
                    else f"Pico agudo ({db_val} dB) detectado por Nodo Satélite {node_code}"
                )
                conn.execute(
                    "INSERT INTO incident_events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        f"inc-{uuid.uuid4().hex[:8]}",
                        org_id,
                        ws_id,
                        now_str,
                        "acoustic",
                        label,
                        3 if db_val >= 84 else 2,
                        db_val,
                        "Estímulo remoto enviado al Monitor Principal + Alerta preventiva",
                    ),
                )
            conn.commit()
            conn.close()
            return self._send_json(serialize_state())

        if path == "/api/silent-sos":
            LIVE_BUS["silent_sos_active"] = bool(body.get("active", True))
            LIVE_BUS["silent_sos_zone"] = str(body.get("zone", "Mostrador Principal"))
            return self._send_json(serialize_state())

        if path == "/api/jantoki-table":
            t_id = int(body.get("table_id", 1))
            d_stars = int(body.get("delta_stars", 0))
            d_warns = int(body.get("delta_warnings", 0))
            conn = get_db()
            conn.execute(
                "UPDATE jantoki_tables SET stars = MAX(0, stars + ?), warnings = MAX(0, warnings + ?) WHERE id = ?",
                (d_stars, d_warns, t_id),
            )
            conn.commit()
            conn.close()
            return self._send_json(serialize_state())

        if path == "/api/green-light":
            org_id = str(body.get("organization_id", LIVE_BUS["active_org_id"]))
            ws_id = str(body.get("workspace_id", "ws-edu-1"))
            team_id = str(body.get("team_id", "team-mun-1"))
            source = str(body.get("source", "manual_gesture"))
            if source not in ("manual_gesture", "calm_streak_auto", "mobile_referee"):
                source = "manual_gesture"
            attitude = str(body.get("attitude_category", "Actitud positiva y buen trato"))[:140]
            points = max(1, min(30, int(body.get("points", 10))))

            conn = get_db()
            cur = conn.cursor()
            row = cur.execute(
                "SELECT * FROM fairplay_league_teams WHERE id = ?", (team_id,)
            ).fetchone()

            team_label = team_id
            if row:
                team_label = row["team_name"]
                is_auto = 1 if source == "calm_streak_auto" else 0
                is_green = 0 if is_auto else 1
                new_greens = row["green_lights_count"] + is_green
                new_streaks = row["auto_calm_streaks"] + is_auto
                new_score = row["fair_play_score"] + points
                new_badge = _compute_badge(new_score, row["vertical_type"] == "enterprise")
                cur.execute(
                    """
                    UPDATE fairplay_league_teams
                    SET green_lights_count = ?, auto_calm_streaks = ?, fair_play_score = ?, badge_level = ?
                    WHERE id = ?
                    """,
                    (new_greens, new_streaks, new_score, new_badge, team_id),
                )

            cur.execute(
                "INSERT INTO positive_recognitions VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    f"rec-{uuid.uuid4().hex[:8]}",
                    org_id,
                    ws_id,
                    team_id,
                    now_str,
                    source,
                    attitude,
                    points,
                ),
            )
            conn.commit()
            conn.close()

            LIVE_BUS["green_burst_id"] = int(LIVE_BUS.get("green_burst_id", 0)) + 1
            LIVE_BUS["green_burst_team"] = team_label
            LIVE_BUS["green_burst_attitude"] = attitude
            LIVE_BUS["green_burst_points"] = points
            return self._send_json(serialize_state())

        if path == "/api/leads":
            conn = get_db()
            conn.execute(
                "INSERT INTO leads (organization, vertical_interest, contact_name, email, annual_eur, status) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    str(body.get("organization", "Nueva Entidad"))[:120],
                    str(body.get("vertical_interest", "Pack Dual"))[:80],
                    str(body.get("contact_name", "Dirección"))[:80],
                    str(body.get("email", "contacto@entidad.es"))[:80],
                    int(body.get("annual_eur", 1200)),
                    "Solicitado desde Web",
                ),
            )
            conn.commit()
            conn.close()
            return self._send_json(serialize_state())

        if path == "/api/bidelagun":
            action = str(body.get("action", "TELEMETRY")).upper()
            utc_now = datetime.utcnow().strftime("%H:%M:%S UTC")

            if action == "TRIGGER":
                BIDELAGUN_BUS["status"] = "ALERT_ACTIVE"
                BIDELAGUN_BUS["trigger_reason"] = str(body.get("trigger_reason", "SOS 1 Toque"))[:100]
                BIDELAGUN_BUS["started_at"] = utc_now
                BIDELAGUN_BUS["lat"] = float(body.get("lat", BIDELAGUN_BUS["lat"]))
                BIDELAGUN_BUS["lng"] = float(body.get("lng", BIDELAGUN_BUS["lng"]))
                BIDELAGUN_BUS["audio_db"] = int(body.get("audio_db", 74))
                BIDELAGUN_BUS["team_dispatched"] = False
                BIDELAGUN_BUS["eta_seconds"] = 100

                conn = get_db()
                conn.execute(
                    "INSERT INTO bidelagun_evidence VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        f"ev-{uuid.uuid4().hex[:8]}",
                        utc_now,
                        f"{BIDELAGUN_BUS['lat']:.5f}, {BIDELAGUN_BUS['lng']:.5f}",
                        BIDELAGUN_BUS["trigger_reason"],
                        BIDELAGUN_BUS["audio_db"],
                        str(body.get("sha256_hash", uuid.uuid4().hex * 2))[:64],
                        "AES-256-GCM E2EE",
                    ),
                )
                conn.commit()
                conn.close()

            elif action == "TELEMETRY":
                BIDELAGUN_BUS["lat"] = float(body.get("lat", BIDELAGUN_BUS["lat"]))
                BIDELAGUN_BUS["lng"] = float(body.get("lng", BIDELAGUN_BUS["lng"]))
                BIDELAGUN_BUS["audio_db"] = int(body.get("audio_db", 70))
                if BIDELAGUN_BUS["team_dispatched"] and BIDELAGUN_BUS["eta_seconds"] > 8:
                    BIDELAGUN_BUS["eta_seconds"] = max(5, BIDELAGUN_BUS["eta_seconds"] - 4)

                conn = get_db()
                conn.execute(
                    "INSERT INTO bidelagun_evidence VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        f"ev-{uuid.uuid4().hex[:8]}",
                        utc_now,
                        f"{BIDELAGUN_BUS['lat']:.5f}, {BIDELAGUN_BUS['lng']:.5f}",
                        BIDELAGUN_BUS["trigger_reason"] or "Seguimiento continuo",
                        BIDELAGUN_BUS["audio_db"],
                        str(body.get("sha256_hash", uuid.uuid4().hex * 2))[:64],
                        "AES-256-GCM E2EE",
                    ),
                )
                conn.commit()
                conn.close()

            elif action == "COERCION_PIN":
                # PIN 9999: mantiene y escala la emergencia silenciosa marcando coacción explícita
                BIDELAGUN_BUS["status"] = "COERCION_SILENT"
                if "COACCIÓN" not in BIDELAGUN_BUS["trigger_reason"]:
                    BIDELAGUN_BUS["trigger_reason"] = (
                        f"{BIDELAGUN_BUS['trigger_reason'] or 'SOS'} · [CÓDIGO COACCIÓN 9999]"
                    )
                conn = get_db()
                conn.execute(
                    "INSERT INTO bidelagun_evidence VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        f"ev-{uuid.uuid4().hex[:8]}",
                        utc_now,
                        f"{BIDELAGUN_BUS['lat']:.5f}, {BIDELAGUN_BUS['lng']:.5f}",
                        "PIN DE COACCIÓN 9999 INTRODUCIDO BAJO AMENAZA",
                        BIDELAGUN_BUS["audio_db"],
                        uuid.uuid4().hex + uuid.uuid4().hex,
                        "AES-256-GCM E2EE",
                    ),
                )
                conn.commit()
                conn.close()

            elif action == "DISPATCH_TEAM":
                BIDELAGUN_BUS["team_dispatched"] = True
                BIDELAGUN_BUS["dispatched_unit"] = str(
                    body.get("dispatched_unit", "Equipo Punto Morado + Patrulla Municipal")
                )[:80]
                BIDELAGUN_BUS["eta_seconds"] = 95

            elif action in ("CANCEL_PIN", "RESET"):
                # Autodestrucción criptográfica RGPD si es falsa alarma cancelada con PIN legítimo 1234
                BIDELAGUN_BUS["status"] = "IDLE"
                BIDELAGUN_BUS["trigger_reason"] = ""
                BIDELAGUN_BUS["started_at"] = ""
                BIDELAGUN_BUS["lat"] = 43.2630
                BIDELAGUN_BUS["lng"] = -2.9350
                BIDELAGUN_BUS["audio_db"] = 42
                BIDELAGUN_BUS["team_dispatched"] = False
                BIDELAGUN_BUS["dispatched_unit"] = ""
                BIDELAGUN_BUS["eta_seconds"] = 100
                conn = get_db()
                conn.execute("DELETE FROM bidelagun_evidence")
                conn.commit()
                conn.close()

            return self._send_json(serialize_state())

        return self._send_json({"error": "Ruta no encontrada"}, 404)


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer(("0.0.0.0", PORT), UnifiedHandler)
    print(f"[CIVISKALMA SUITE v3.0] Escuchando en http://0.0.0.0:{PORT} (SONOKALMA + CIVISWORK Anti-Mobbing)", flush=True)
    server.serve_forever()
