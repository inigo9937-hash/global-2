#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SONOKALMA® — Backend 3-en-1 (Web Comercial + Software Pizarra PWA + App Móvil Monitora QR)
Incluye:
- Sincronización en tiempo real entre App Móvil de Monitora y Pantalla Grande de Aula/Jantoki.
- Historial acústico semanal por aulas y turnos de comedor (SQLite) sin grabar jamás audio (RGPD Menores).
- Escudo Anti-Copia de 5 Capas (Licencias HMAC-SHA256, Sello de Informes SHA-256, Canary ID, Rate-Limiter).
"""

import json
import os
import sqlite3
import urllib.parse
from datetime import datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import qr_svg
import security_shield

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DOCS_DIR = os.path.join(BASE_DIR, "docs")
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "sonokalma.db")

RATE_LIMITER = security_shield.SlidingRateLimiter()

# Estado efímero en memoria para sincronizar en directo la App Móvil y los Nodos Micrófono Satélite con el Semáforo (incluso si la pantalla del Semáforo NO tiene micrófono)
LIVE_CONTROL = {
    "active_space_id": 1,
    "context_key": "jantoki",
    "threshold_db": 70,
    "visual_world": "globo",  # globo | bosque | semaforo | mesas
    "sound_cue": "cuenco",    # cuenco | gota | silencio_visual
    "active_reward": "🎵 Elegir la música del viernes en el Jantoki (Meta: 15 ⭐)",
    "reward_goal_stars": 15,
    "group_stars": 9,
    "pending_command": None,
    "last_db": 58.4,
    "remote_pin": "JANTOKI-01",
    "remote_stimulus_db": 61.5,
    "remote_source_node": "SAT-01 · Rincón Fondo Jantoki",
    "remote_stimulus_kind": "NORMAL",  # NORMAL | TONE_SURGE | SCREAM_ALERT
    "remote_stimulus_ts": 0.0,
}

SATELLITE_NODES = [
    {"code": "SAT-01", "name": "Nodo 1 · Rincón Fondo Jantoki (Mesas Rojas/Naranjas)", "location": "Esquina sin visibilidad directa", "last_db": 61.5, "stimulus": "NORMAL", "status": "ONLINE", "updated_at": "En vivo"},
    {"code": "SAT-02", "name": "Nodo 2 · Línea de Bandejas y Autoservicio", "location": "Zona central comedor", "last_db": 63.2, "stimulus": "NORMAL", "status": "ONLINE", "updated_at": "En vivo"},
    {"code": "SAT-03", "name": "Nodo 3 · Pasillo Acceso Baños (Punto Ciego Bullying)", "location": "Pasillo anexo comedor", "last_db": 52.4, "stimulus": "NORMAL", "status": "ONLINE", "updated_at": "En vivo"},
    {"code": "SAT-04", "name": "Nodo 4 · Móvil / Tablet Monitora en Ruta", "location": "Inalámbrico itinerante", "last_db": 58.0, "stimulus": "NORMAL", "status": "ONLINE", "updated_at": "En vivo"},
]


def get_conn():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(force_reset: bool = False):
    if force_reset and os.path.exists(DB_PATH):
        os.remove(DB_PATH)

    conn = get_conn()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS center_info (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            center_name TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            municipality TEXT NOT NULL,
            coordinator_name TEXT NOT NULL,
            catering_partner TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS spaces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            space_type TEXT NOT NULL,
            age_range TEXT NOT NULL,
            students_count INTEGER NOT NULL,
            default_threshold_db INTEGER NOT NULL,
            qr_token TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS jantoki_tables (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            color_hex TEXT NOT NULL,
            bg_soft TEXT NOT NULL,
            stars INTEGER NOT NULL DEFAULT 0,
            warnings INTEGER NOT NULL DEFAULT 0,
            status_note TEXT DEFAULT 'En calma'
        );

        CREATE TABLE IF NOT EXISTS session_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id INTEGER NOT NULL,
            day_label TEXT NOT NULL,
            slot_label TEXT NOT NULL,
            duration_min INTEGER NOT NULL,
            avg_db REAL NOT NULL,
            peak_db REAL NOT NULL,
            calm_pct REAL NOT NULL,
            stars_earned INTEGER NOT NULL,
            micro_pauses_used INTEGER NOT NULL DEFAULT 0,
            recorded_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS leads_b2b (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contact_name TEXT NOT NULL,
            organization TEXT NOT NULL,
            segment TEXT NOT NULL,
            email TEXT NOT NULL,
            plan_selected TEXT NOT NULL,
            annual_eur REAL NOT NULL DEFAULT 390,
            status TEXT NOT NULL DEFAULT 'Nueva Solicitud',
            notes TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS licenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            org_name TEXT NOT NULL,
            plan_tier TEXT NOT NULL,
            license_key TEXT NOT NULL,
            canary_id TEXT NOT NULL,
            max_rooms INTEGER NOT NULL DEFAULT 15,
            expires_ymd TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS security_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            event_type TEXT NOT NULL,
            client_ip TEXT NOT NULL,
            detail TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS convivencia_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            node_zone TEXT NOT NULL,
            trigger_mode TEXT NOT NULL,
            category_key TEXT NOT NULL,
            category_label TEXT NOT NULL,
            severity TEXT NOT NULL,
            peak_db REAL NOT NULL,
            action_taken TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """
    )

    if cur.execute("SELECT COUNT(*) FROM center_info").fetchone()[0] == 0:
        seed_demo_data(conn)
    conn.commit()
    conn.close()


def seed_demo_data(conn: sqlite3.Connection):
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO center_info (id, center_name, entity_type, municipality, coordinator_name, catering_partner)
        VALUES (1, ?, ?, ?, ?, ?)
        """,
        (
            "CEIP Bidebieta Ikastetxea",
            "Centro Público Infantil y Primaria + Jantoki Escolar (340 comensales)",
            "Donostia / Madrid (Piloto Multi-Sede)",
            "Amaia Etxebarria · Coordinadora de Convivencia y Comedor",
            "Ausolan / Colectividades Saludables S.L.",
        ),
    )

    spaces_seed = [
        ("JAN-T1", "Comedor Jantoki · 1º Turno (Infantil y 1º-2º Primaria)", "Jantoki", "3–7 años", 145, 68, "JANTOKI-01"),
        ("JAN-T2", "Comedor Jantoki · 2º Turno (3º a 6º Primaria)", "Jantoki", "8–12 años", 165, 70, "JANTOKI-02"),
        ("AUL-3B", "Aula 3º Primaria B (Pizarra Interactiva)", "Aula Primaria", "8–9 años", 24, 62, "AULA-3B"),
        ("INF-5A", "Aula Infantil 5 Años (Asamblea y Rincones)", "Aula Infantil", "5 años", 20, 58, "INFANTIL-5A"),
    ]
    cur.executemany(
        """
        INSERT INTO spaces (code, name, space_type, age_range, students_count, default_threshold_db, qr_token)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        spaces_seed,
    )

    tables_seed = [
        ("Mesa Azul · Delfines", "#0284c7", "#e0f2fe", 4, 0, "Excelente autorregulación"),
        ("Mesa Verde · Bosques", "#16a34a", "#dcfce7", 5, 0, "Líderes de la semana ⭐"),
        ("Mesa Amarilla · Soles", "#ca8a04", "#fef9c3", 3, 1, "Buen tono tras pausa"),
        ("Mesa Roja · Cometas", "#dc2626", "#fee2e2", 2, 2, "Mejorando al bajar cubiertos"),
        ("Mesa Morada · Estrellas", "#7c3aed", "#f3e8ff", 4, 0, "Conversación tranquila"),
        ("Mesa Naranja · Tigres", "#ea580c", "#ffedd5", 3, 1, "Buen cierre de turno"),
    ]
    cur.executemany(
        """
        INSERT INTO jantoki_tables (name, color_hex, bg_soft, stars, warnings, status_note)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        tables_seed,
    )

    # Historial realista mostrando evolución desde Semana 1 (sin app: >80 dB) a Semana Actual (con SONOKALMA: ~65-68 dB)
    logs_seed = [
        # Comedor 2º Turno (el más crítico tradicionalmente)
        (2, "Lun (Sem. Base)", "13:45 · 2º Turno Jantoki", 45, 81.4, 89.2, 34.0, 2, 0, "2026-11-23"),
        (2, "Mar (Post-EF)", "13:45 · 2º Turno Jantoki", 45, 79.2, 87.5, 46.0, 4, 2, "2026-11-24"),
        (2, "Mié", "13:45 · 2º Turno Jantoki", 45, 72.1, 81.0, 71.5, 8, 1, "2026-11-25"),
        (2, "Jue", "13:45 · 2º Turno Jantoki", 45, 68.4, 77.3, 84.2, 11, 1, "2026-11-26"),
        (2, "Vie", "13:45 · 2º Turno Jantoki", 45, 66.2, 74.8, 91.0, 14, 0, "2026-11-27"),
        # Comedor 1º Turno
        (1, "Lun", "12:30 · 1º Turno Jantoki", 50, 74.5, 83.0, 62.0, 6, 2, "2026-11-30"),
        (1, "Mar", "12:30 · 1º Turno Jantoki", 50, 67.8, 76.1, 86.5, 12, 1, "2026-12-01"),
        (1, "Mié", "12:30 · 1º Turno Jantoki", 50, 64.9, 73.4, 92.4, 15, 0, "2026-12-02"),
        # Aula 3º Primaria B
        (3, "Mar (Post-Patio)", "11:30 · Trabajo Cooperativo", 55, 63.8, 74.0, 78.0, 9, 1, "2026-12-01"),
        (3, "Mié", "09:30 · Lectura y Retos", 50, 48.2, 59.5, 95.6, 16, 0, "2026-12-02"),
        (4, "Mié", "10:15 · Rincones Infantil", 45, 54.6, 66.2, 89.0, 13, 1, "2026-12-02"),
    ]
    cur.executemany(
        """
        INSERT INTO session_logs (space_id, day_label, slot_label, duration_min, avg_db, peak_db, calm_pct, stars_earned, micro_pauses_used, recorded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        logs_seed,
    )

    leads_seed = [
        (
            "Iñigo Aramburu · Director de Operaciones Escolares",
            "GureJantoki Colectividades S.L. (28 comedores)",
            "Empresa de Catering / Jantokis",
            "iaramburu@gurejantoki-ejemplo.es",
            "Plan Empresa Catering Multi-Centro (1.490 €/año)",
            1490.0,
            "Cliente Activo",
            "Implantado para puntuar innovación y salud acústica en pliegos públicos de Educación.",
            "2026-11-18",
        ),
        (
            "Nerea Zubizarreta · Directora Pedagógica",
            "Colegio Santa María Ikastola (680 alumnos)",
            "Centro Educativo",
            "direccion@santamaria-ejemplo.es",
            "Plan Colegio / Centro Completo (390 €/año)",
            390.0,
            "Cliente Activo",
            "24 pizarras digitales + 2 pantallas en comedor escolar y formación a monitoras.",
            "2026-11-25",
        ),
        (
            "Concejalía de Educación y Salud Escolar",
            "Ayuntamiento de Getafe (Red de 12 CEIP)",
            "Ayuntamiento / Administración",
            "educacion@ayto-ejemplo.es",
            "Plan Red Municipal / Federación (2.900 €/año)",
            2900.0,
            "Propuesta en Licitación",
            "Programa municipal contra la fatiga vocal docente y comedores inclusivos TEA.",
            "2026-12-01",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO leads_b2b (contact_name, organization, segment, email, plan_selected, annual_eur, status, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        leads_seed,
    )

    lic_seeds = [
        ("Titular Propietario SONOKALMA", "OWNR", 99, "2029-12-31", 1, "2026-10-01"),
        ("GureJantoki Colectividades S.L.", "CATR", 40, "2027-11-18", 1, "2026-11-18"),
        ("Colegio Santa María Ikastola", "COLE", 25, "2027-11-25", 1, "2026-11-25"),
    ]
    for org_n, tier_n, rooms_n, exp_n, act_n, c_at in lic_seeds:
        lkey = security_shield.generate_license_key(org_n, tier_n, rooms_n, exp_n)
        can_id = security_shield.generate_canary_fingerprint(lkey, org_n)
        cur.execute(
            """
            INSERT INTO licenses (org_name, plan_tier, license_key, canary_id, max_rooms, expires_ymd, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (org_n, tier_n, lkey, can_id, rooms_n, exp_n, act_n, c_at),
        )

    cur.executemany(
        """
        INSERT INTO security_events (event_type, client_ip, detail, created_at)
        VALUES (?, ?, ?, ?)
        """,
        [
            ("ZERO_VOICE_SHIELD", "127.0.0.1", "Certificación técnica activa: 0 bytes de voz grabados o transmitidos (cumplimiento LOPDGDD Menores)", "2026-12-03 08:40"),
            ("ENGINE_OBFUSCATED", "127.0.0.1", "Motor DSP anti-picos compilado y ofuscado en acoustic_engine.js; código maestro en src_private/", "2026-12-03 08:41"),
            ("HMAC_LICENSE_GUARD", "127.0.0.1", "Control criptográfico de licencias escolares y sello SHA-256 de memorias PDF operativo", "2026-12-03 08:42"),
        ],
    )

    # Semillas realistas de Prevención de Convivencia / Bullying / Racismo (100% legales: 0 audio grabado, 0 nombres en claro, Protocolo LOPIVI)
    cur.executemany(
        """
        INSERT INTO convivencia_logs (node_zone, trigger_mode, category_key, category_label, severity, peak_db, action_taken, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                "SAT-03 · Pasillo Acceso Baños (Punto Ciego)",
                "Alerta Espectral Grito Agudo -> Verificación Monitora",
                "ACOSO_EXCLUSION",
                "Indicio de acoso verbal / bloqueo de paso en zona sin cámara",
                "CRITICA",
                85.4,
                "Acudida en 8 s por alerta en móvil; corte inmediato de la situación y parte codificado a Coordinación de Bienestar (LOPIVI).",
                "2026-11-28 14:12",
            ),
            (
                "SAT-01 · Rincón Fondo Jantoki (2º Turno)",
                "Subida Brusca de Tono (+18 dB/s) -> Tipificación Monitora",
                "RACISMO_ODIO",
                "Expresión despectiva / racista detectada presencialmente tras aviso de tensión",
                "CRITICA",
                83.1,
                "Intervención educativa in situ, aplicación del RRI del centro y sesión restaurativa con tutoría (sin grabar voz).",
                "2026-12-01 13:55",
            ),
            (
                "SAT-02 · Línea de Bandejas",
                "Automático Espectral (FFT 1.5–3.8 kHz)",
                "GRITO_TENSION",
                "Grito agudo / empujón puntual en fila de recogida",
                "MEDIA",
                81.8,
                "Transferido estímulo al Semáforo Central (sin micro propio) + micro-pausa de calma de 60 s.",
                "2026-12-02 13:20",
            ),
        ],
    )


def build_state():
    conn = get_conn()
    cur = conn.cursor()
    center = dict(cur.execute("SELECT * FROM center_info WHERE id = 1").fetchone())
    spaces = [dict(r) for r in cur.execute("SELECT * FROM spaces ORDER BY id").fetchall()]
    tables = [dict(r) for r in cur.execute("SELECT * FROM jantoki_tables ORDER BY id").fetchall()]
    logs = [dict(r) for r in cur.execute("SELECT * FROM session_logs ORDER BY id DESC").fetchall()]
    leads = [dict(r) for r in cur.execute("SELECT * FROM leads_b2b ORDER BY id DESC").fetchall()]
    licenses = [dict(r) for r in cur.execute("SELECT * FROM licenses ORDER BY id ASC").fetchall()]
    events = [dict(r) for r in cur.execute("SELECT * FROM security_events ORDER BY id DESC LIMIT 25").fetchall()]
    convivencia = [dict(r) for r in cur.execute("SELECT * FROM convivencia_logs ORDER BY id DESC LIMIT 40").fetchall()]
    conn.close()

    space_map = {s["id"]: s["name"] for s in spaces}
    for lg in logs:
        lg["space_name"] = space_map.get(lg["space_id"], "Sala")

    avg_db_all = round(sum(l["avg_db"] for l in logs) / max(1, len(logs)), 1)
    avg_calm_all = round(sum(l["calm_pct"] for l in logs) / max(1, len(logs)), 1)
    total_stars_tables = sum(t["stars"] for t in tables)

    # Mejora acústica en 2º Turno Jantoki (comparando primera sesión base 81.4 dB vs última 66.2 dB)
    j2_logs = [l for l in reversed(logs) if l["space_id"] == 2]
    db_reduction = round(j2_logs[0]["avg_db"] - j2_logs[-1]["avg_db"], 1) if len(j2_logs) >= 2 else 14.2

    active_lic = next((l for l in licenses if l["is_active"]), licenses[0] if licenses else None)
    lkey = active_lic["license_key"] if active_lic else "SONO-UNLICENSED"
    report_seal = security_shield.sign_acoustic_report(center["center_name"], avg_db_all, avg_calm_all, lkey)

    return {
        "center": center,
        "spaces": spaces,
        "tables": tables,
        "logs": logs,
        "leads": leads,
        "live": LIVE_CONTROL,
        "satellite_nodes": SATELLITE_NODES,
        "convivencia": convivencia,
        "summary": {
            "total_sessions": len(logs),
            "avg_db": avg_db_all,
            "avg_calm_pct": avg_calm_all,
            "jantoki_db_reduction": db_reduction,
            "total_table_stars": total_stars_tables,
            "convivencia_count": len(convivencia),
        },
        "security": {
            "active_license": active_lic,
            "licenses": licenses,
            "events": events,
            "report_seal": report_seal,
        },
    }


MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


class SonoKalmaHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {fmt % args}", flush=True)

    def _client_ip(self) -> str:
        xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
        return xff or (self.client_address[0] if self.client_address else "0.0.0.0")

    def _send_headers(self, status=200, content_type="application/json; charset=utf-8", extra=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet")
        self.send_header("Referrer-Policy", "same-origin")
        if extra:
            for k, v in extra.items():
                self.send_header(k, v)
        self.end_headers()

    def _send_json(self, obj, status=200):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self._send_headers(status=status, extra={"Content-Length": str(len(raw))})
        self.wfile.write(raw)

    def _read_json(self):
        n = int(self.headers.get("Content-Length", "0"))
        return json.loads(self.rfile.read(n).decode("utf-8")) if n > 0 else {}

    def do_OPTIONS(self):
        self._send_headers(status=204)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path)

        if path.startswith("/api/"):
            ok, _ = RATE_LIMITER.allow(f"{self._client_ip()}:{path}", limit=240, window_sec=60)
            if not ok:
                return self._send_json({"error": "Límite de peticiones excedido (Escudo Anti-Scraping SONOKALMA)"}, status=429)

        if path == "/api/state":
            return self._send_json(build_state())

        if path == "/api/live-poll":
            conn = get_conn()
            tables = [dict(r) for r in conn.execute("SELECT * FROM jantoki_tables ORDER BY id").fetchall()]
            conn.close()
            return self._send_json({"live": LIVE_CONTROL, "tables": tables, "satellite_nodes": SATELLITE_NODES})

        if path == "/api/qr":
            qs = urllib.parse.parse_qs(parsed.query)
            text = (qs.get("text") or ["https://sonokalma.es"])[0][:140]
            svg = qr_svg.make_qr_svg(text, box_size=6, border=3).encode("utf-8")
            self._send_headers(status=200, content_type="image/svg+xml; charset=utf-8", extra={"Content-Length": str(len(svg))})
            self.wfile.write(svg)
            return

        if path.startswith("/docs/"):
            fname = os.path.basename(path)
            fpath = os.path.join(DOCS_DIR, fname)
            if os.path.isfile(fpath):
                ext = os.path.splitext(fname)[1].lower()
                with open(fpath, "rb") as f:
                    data = f.read()
                self._send_headers(
                    status=200,
                    content_type=MIME_TYPES.get(ext, "application/octet-stream"),
                    extra={"Content-Length": str(len(data)), "Content-Disposition": f'attachment; filename="{fname}"'},
                )
                self.wfile.write(data)
                return
            return self._send_json({"error": "Documento no encontrado"}, status=404)

        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        target = os.path.normpath(os.path.join(PUBLIC_DIR, rel))
        if not target.startswith(PUBLIC_DIR) or not os.path.isfile(target):
            target = os.path.join(PUBLIC_DIR, "index.html")
        ext = os.path.splitext(target)[1].lower()
        with open(target, "rb") as f:
            data = f.read()
        self._send_headers(status=200, content_type=MIME_TYPES.get(ext, "text/plain; charset=utf-8"), extra={"Content-Length": str(len(data))})
        self.wfile.write(data)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        data = self._read_json()
        today = datetime.now().strftime("%Y-%m-%d")

        if path == "/api/reset-demo":
            init_db(force_reset=True)
            LIVE_CONTROL["group_stars"] = 9
            LIVE_CONTROL["threshold_db"] = 70
            return self._send_json(build_state())

        if path == "/api/live-control":
            # Actualiza umbral, mundo visual, estrellas grupales o envía comando remoto desde el móvil de la monitora
            for k in ("active_space_id", "context_key", "threshold_db", "visual_world", "sound_cue", "active_reward", "reward_goal_stars", "group_stars", "last_db"):
                if k in data:
                    LIVE_CONTROL[k] = data[k]
            if "command" in data:
                LIVE_CONTROL["pending_command"] = {"cmd": data["command"], "ts": datetime.now().timestamp()}
            if data.get("ack_command"):
                LIVE_CONTROL["pending_command"] = None
            return self._send_json(build_state())

        conn = get_conn()
        cur = conn.cursor()
        try:
            if path == "/api/table-score":
                tid = int(data["table_id"])
                delta_stars = int(data.get("delta_stars", 0))
                delta_warn = int(data.get("delta_warnings", 0))
                note = data.get("status_note")
                row = cur.execute("SELECT * FROM jantoki_tables WHERE id = ?", (tid,)).fetchone()
                if row:
                    ns = max(0, row["stars"] + delta_stars)
                    nw = max(0, row["warnings"] + delta_warn)
                    nn = note if note is not None else (
                        "¡Estrella ganada por calma! ⭐" if delta_stars > 0 else "Aviso amable de volumen" if delta_warn > 0 else row["status_note"]
                    )
                    cur.execute("UPDATE jantoki_tables SET stars = ?, warnings = ?, status_note = ? WHERE id = ?", (ns, nw, nn, tid))
                    if delta_stars > 0:
                        LIVE_CONTROL["group_stars"] = LIVE_CONTROL.get("group_stars", 0) + delta_stars
                    conn.commit()
                return self._send_json(build_state())

            if path == "/api/sessions":
                cur.execute(
                    """
                    INSERT INTO session_logs (space_id, day_label, slot_label, duration_min, avg_db, peak_db, calm_pct, stars_earned, micro_pauses_used, recorded_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data.get("space_id", LIVE_CONTROL["active_space_id"])),
                        data.get("day_label", "Hoy"),
                        data.get("slot_label", "Sesión en vivo"),
                        max(1, int(data.get("duration_min", 15))),
                        round(float(data.get("avg_db", 61.0)), 1),
                        round(float(data.get("peak_db", 72.0)), 1),
                        round(float(data.get("calm_pct", 88.0)), 1),
                        int(data.get("stars_earned", 3)),
                        int(data.get("micro_pauses_used", 0)),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_state(), status=201)

            if path == "/api/leads":
                cur.execute(
                    """
                    INSERT INTO leads_b2b (contact_name, organization, segment, email, plan_selected, annual_eur, status, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'Nueva Solicitud Web', ?, ?)
                    """,
                    (
                        (data.get("contact_name") or "").strip(),
                        (data.get("organization") or "").strip(),
                        data.get("segment", "Centro Educativo"),
                        (data.get("email") or "").strip(),
                        data.get("plan_selected", "Plan Colegio Completo (390 €/año)"),
                        float(data.get("annual_eur", 390.0)),
                        (data.get("notes") or "").strip(),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_state(), status=201)

            if path == "/api/licenses":
                org = (data.get("org_name") or "").strip()
                tier = (data.get("plan_tier") or "COLE").strip().upper()
                rooms = max(1, int(data.get("max_rooms", 15)))
                exp = (data.get("expires_ymd") or "2027-12-31").strip()
                lkey = security_shield.generate_license_key(org, tier, rooms, exp)
                can_id = security_shield.generate_canary_fingerprint(lkey, org)
                cur.execute(
                    "INSERT INTO licenses (org_name, plan_tier, license_key, canary_id, max_rooms, expires_ymd, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
                    (org, tier, lkey, can_id, rooms, exp, today),
                )
                cur.execute(
                    "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                    ("LICENSE_ISSUED", self._client_ip(), f"Emitida licencia {lkey} para {org}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
                )
                conn.commit()
                return self._send_json(build_state(), status=201)

            if path == "/api/licenses/toggle":
                lid = int(data.get("id", 0))
                row = cur.execute("SELECT * FROM licenses WHERE id = ?", (lid,)).fetchone()
                if row:
                    ns = 0 if row["is_active"] else 1
                    cur.execute("UPDATE licenses SET is_active = ? WHERE id = ?", (ns, lid))
                    conn.commit()
                return self._send_json(build_state())

            if path == "/api/verify-license":
                res = security_shield.verify_license_key(data.get("license_key", ""), data.get("org_name", ""))
                row = cur.execute("SELECT is_active FROM licenses WHERE license_key = ?", ((data.get("license_key") or "").strip(),)).fetchone()
                if res["valid"] and row and not row["is_active"]:
                    res = {"valid": False, "reason": "Licencia auténtica pero REVOCADA por el propietario"}
                return self._send_json(res)

            if path == "/api/satellite-telemetry":
                # Recibe el estímulo acústico desde cualquier micrófono remoto/satélite y lo transfiere al Semáforo Central (aunque la pantalla del Semáforo NO tenga micrófono)
                ncode = (data.get("node_code") or "SAT-01").strip()
                db_val = round(max(30.0, min(98.0, float(data.get("db", 62.0)))), 1)
                stim = (data.get("stimulus_kind") or "NORMAL").strip().upper()
                node_label = ncode
                now_str = datetime.now().strftime("%H:%M:%S")
                for nd in SATELLITE_NODES:
                    if nd["code"] == ncode:
                        nd["last_db"] = db_val
                        nd["stimulus"] = stim
                        nd["updated_at"] = now_str
                        node_label = nd["name"]
                        break

                # El Semáforo sin micrófono adopta el estímulo dominante de la red de micrófonos satélite
                top_node = max(SATELLITE_NODES, key=lambda x: x["last_db"])
                LIVE_CONTROL["remote_stimulus_db"] = top_node["last_db"]
                LIVE_CONTROL["remote_source_node"] = top_node["name"]
                LIVE_CONTROL["remote_stimulus_kind"] = stim if stim != "NORMAL" else top_node["stimulus"]
                LIVE_CONTROL["remote_stimulus_ts"] = datetime.now().timestamp()

                if data.get("auto_log_scream") and stim in ("SCREAM_ALERT", "TONE_SURGE"):
                    cur.execute(
                        """
                        INSERT INTO convivencia_logs (node_zone, trigger_mode, category_key, category_label, severity, peak_db, action_taken, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            node_label,
                            "Automático Espectral Micrófono Satélite (0% grabación de voz)",
                            "GRITO_TENSION",
                            "Grito agudo (1.5–3.8 kHz) / Subida brusca de tono transferida al Semáforo",
                            "MEDIA",
                            db_val,
                            "Estímulo transferido al Semáforo remoto + Alerta silenciosa enviada al móvil de monitora de zona.",
                            datetime.now().strftime("%Y-%m-%d %H:%M"),
                        ),
                    )
                    conn.commit()
                return self._send_json(build_state())

            if path == "/api/convivencia":
                cur.execute(
                    """
                    INSERT INTO convivencia_logs (node_zone, trigger_mode, category_key, category_label, severity, peak_db, action_taken, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        (data.get("node_zone") or "SAT-01 · Rincón Fondo Jantoki").strip(),
                        (data.get("trigger_mode") or "Alerta Acústica -> Verificación Monitora (Protocolo LOPIVI)").strip(),
                        (data.get("category_key") or "FALTA_RESPETO").strip(),
                        (data.get("category_label") or "Incidencia de convivencia verificada").strip(),
                        (data.get("severity") or "ALTA").strip(),
                        round(float(data.get("peak_db", 78.0)), 1),
                        (data.get("action_taken") or "Intervención educativa inmediata + Registro anónimo/codificado para Coordinación LOPIVI.").strip(),
                        datetime.now().strftime("%Y-%m-%d %H:%M"),
                    ),
                )
                conn.commit()
                return self._send_json(build_state(), status=201)

            if path == "/api/security-event":
                ok_rl, _ = RATE_LIMITER.allow(f"{self._client_ip()}:sec", limit=20, window_sec=60)
                if ok_rl:
                    cur.execute(
                        "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                        (
                            (data.get("event_type") or "CLIENT_SHIELD")[:40],
                            self._client_ip(),
                            (data.get("detail") or "Intento de copia bloqueado")[:200],
                            datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                        ),
                    )
                    conn.commit()
                return self._send_json({"ok": True})

            return self._send_json({"error": "Ruta POST no reconocida"}, status=404)
        finally:
            conn.close()

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        parts = [p for p in parsed.path.split("/") if p]
        tmap = {"leads": "leads_b2b", "licenses": "licenses", "sessions": "session_logs", "convivencia": "convivencia_logs"}
        if len(parts) == 3 and parts[0] == "api" and parts[1] in tmap:
            conn = get_conn()
            conn.execute(f"DELETE FROM {tmap[parts[1]]} WHERE id = ?", (int(parts[2]),))
            conn.commit()
            conn.close()
            return self._send_json(build_state())
        return self._send_json({"error": "Ruta DELETE no reconocida"}, status=404)


def main():
    init_db(force_reset=False)
    port = int(os.environ.get("PORT", "8080"))
    srv = ThreadingHTTPServer(("0.0.0.0", port), SonoKalmaHandler)
    print(f"SONOKALMA 3-en-1 escuchando en http://0.0.0.0:{port}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
