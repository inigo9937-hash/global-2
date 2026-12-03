#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PRISMA-ERGO Suite v1.0 — Backend HTTP + Motor ICPE + Persistencia SQLite.
Diseñado para ejecución limpia sin dependencias externas, vinculado a 0.0.0.0
y compatible con proxies de previsualización en iframe (*.e2b.app).
"""

import json
import math
import os
import sqlite3
import urllib.parse
from datetime import datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import qr_svg
import security_shield

RATE_LIMITER = security_shield.SlidingRateLimiter()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DOCS_DIR = os.path.join(BASE_DIR, "docs")
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "prisma_ergo.db")

REGIONS = [
    ("cervical", "Cervical / Cuello"),
    ("hombros", "Hombros"),
    ("dorsal", "Espalda Dorsal"),
    ("lumbar", "Espalda Lumbar"),
    ("codos", "Codos / Antebrazos"),
    ("munecas", "Muñecas / Manos"),
    ("caderas", "Caderas / Muslos"),
    ("rodillas", "Rodillas"),
    ("pies", "Tobillos / Pies"),
]

EXPOSURES = [
    ("E1", "Sedestación estática prolongada", "cervical,lumbar,caderas"),
    ("E2", "Bipedestación estática, escaleras o cuclillas", "lumbar,rodillas,pies"),
    ("E3", "Posturas forzadas o repetidas de cuello", "cervical,dorsal"),
    ("E4", "Flexión (>20°) o torsión de tronco sin apoyo", "lumbar,dorsal"),
    ("E5", "Brazos sobre nivel de hombros o alcances lejanos", "hombros,cervical,dorsal"),
    ("E6", "Movimientos repetitivos de manos o agarre con fuerza", "munecas,codos"),
    ("E7", "Manipulación manual de cargas / empuje-arrastre (>3 kg)", "lumbar,hombros,munecas"),
    ("E8", "Uso intensivo de pantallas (PVD) y exigencia visual", "cervical,munecas,dorsal"),
    ("E9", "Disconfort ambiental (iluminación/reflejos, ruido, clima, vibración)", "cervical,lumbar,munecas"),
    ("E10", "Ritmo elevado, presión de tiempos o falta de micro-pausas", "cervical,lumbar,hombros,munecas"),
]


def get_conn():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def semaphore_from_score(score: float) -> str:
    if score >= 75:
        return "MORADO"
    if score >= 50:
        return "ROJO"
    if score >= 25:
        return "NARANJA"
    return "VERDE"


def init_db(force_reset: bool = False):
    if force_reset and os.path.exists(DB_PATH):
        os.remove(DB_PATH)

    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS study_info (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            company_name TEXT NOT NULL,
            cif_sector TEXT NOT NULL,
            work_center TEXT NOT NULL,
            evaluator_name TEXT NOT NULL,
            evaluator_credential TEXT NOT NULL,
            coe_date TEXT NOT NULL,
            min_anon_responses INTEGER NOT NULL DEFAULT 3
        );

        CREATE TABLE IF NOT EXISTS cohorts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            department TEXT NOT NULL,
            headcount INTEGER NOT NULL,
            shift_pattern TEXT NOT NULL,
            rotation_level TEXT NOT NULL,
            description TEXT NOT NULL,
            survey_token TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            duration_min INTEGER NOT NULL,
            frequency_desc TEXT NOT NULL,
            posture_summary TEXT NOT NULL,
            rotation_notes TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS surveys (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
            tenure TEXT NOT NULL,
            shift TEXT NOT NULL,
            daily_hours REAL NOT NULL,
            effective_rotation INTEGER NOT NULL,
            symptoms_json TEXT NOT NULL,
            exposures_json TEXT NOT NULL,
            open_pain_tasks TEXT DEFAULT '',
            open_proposals TEXT DEFAULT '',
            submitted_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS technical_evals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
            task_name TEXT NOT NULL,
            method TEXT NOT NULL,
            inputs_json TEXT NOT NULL,
            result_summary TEXT NOT NULL,
            normalized_cbt REAL NOT NULL,
            semaphore TEXT NOT NULL,
            evaluator TEXT NOT NULL,
            evaluated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS root_causes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
            task_name TEXT NOT NULL,
            priority_factor TEXT NOT NULL,
            vector_6m TEXT NOT NULL,
            why_chain TEXT NOT NULL,
            root_cause TEXT NOT NULL,
            workshop_proposal TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS action_plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
            cause_ref TEXT NOT NULL,
            measure_title TEXT NOT NULL,
            stop_level TEXT NOT NULL,
            estimated_reduction_pct INTEGER NOT NULL,
            viability TEXT NOT NULL,
            cost_estimate TEXT NOT NULL,
            responsible TEXT NOT NULL,
            due_date TEXT NOT NULL,
            status TEXT NOT NULL,
            icpe_pre REAL NOT NULL,
            icpe_post REAL,
            worker_validation_pct INTEGER,
            no_new_risks INTEGER DEFAULT 1,
            notes TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS leads_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            contact_name TEXT NOT NULL,
            organization TEXT NOT NULL,
            email TEXT NOT NULL,
            plan_selected TEXT NOT NULL,
            estimated_mrr REAL NOT NULL DEFAULT 0,
            one_off_eur REAL NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'Nuevo Lead',
            notes TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS licenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            org_name TEXT NOT NULL,
            plan_tier TEXT NOT NULL,
            license_key TEXT NOT NULL,
            canary_id TEXT NOT NULL,
            max_seats INTEGER NOT NULL DEFAULT 3,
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
        """
    )

    existing = cur.execute("SELECT COUNT(*) AS c FROM study_info").fetchone()["c"]
    if existing == 0:
        seed_demo_data(conn)
    conn.commit()
    conn.close()


def seed_demo_data(conn: sqlite3.Connection):
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO study_info (id, company_name, cif_sector, work_center, evaluator_name, evaluator_credential, coe_date, min_anon_responses)
        VALUES (1, ?, ?, ?, ?, ?, ?, 3)
        """,
        (
            "Componentes y Logística Ibérica S.L.",
            "B-88419204 · Industria Electromecánica y Logística",
            "Plataforma Central Coslada (Madrid)",
            "Elena Martín Vázquez",
            "Técnica Superior en PRL — Especialidad Ergonomía y Psicosociología Aplicada",
            "2026-10-15",
        ),
    )

    # 3 Colectivos Homogéneos (GES)
    cohorts_seed = [
        (
            "GES-01",
            "Picking y Expedición de Almacén",
            "Logística y Expediciones",
            14,
            "Turnos rotativos M/T (8 h)",
            "Parcial (cambio cada 4 h sin variar carga lumbar)",
            "Preparación manual de pedidos desde palé europeo y estantería dinámica, retractilado y carga en muelle.",
            "PRISMA-ALM-01",
            "2026-10-18",
        ),
        (
            "GES-02",
            "Línea de Ensamblaje Electromecánico",
            "Producción y Montaje",
            12,
            "Turno fijo mañana (07:00–15:00)",
            "Baja (mismo banco fijo toda la jornada)",
            "Montaje manual de subconjuntos eléctricos, atornillado neumático de precisión, engarzado y verificación.",
            "PRISMA-ENS-02",
            "2026-10-18",
        ),
        (
            "GES-03",
            "Atención al Cliente y Backoffice PVD",
            "Operaciones Comerciales / Teletrabajo Híbrido",
            16,
            "Jornada flexible (3 días oficina / 2 teletrabajo)",
            "Autónoma con pausas irregulares en picos",
            "Tramitación de pedidos en ERP doble pantalla, resolución de incidencias por videollamada y gestión documental.",
            "PRISMA-PVD-03",
            "2026-10-18",
        ),
        (
            "GES-04",
            "Laboratorio de Metrología y Calidad",
            "Calidad e I+D",
            8,
            "Turno flexible diurno (8 h)",
            "Alta (alterna banco regulable, consola y paseo de muestreo)",
            "Verificación dimensional con equipos ópticos sobre mesas eléctricas regulables y sillas ergonómicas ajustadas.",
            "PRISMA-CAL-04",
            "2026-10-18",
        ),
    ]
    cohort_ids = []
    for c in cohorts_seed:
        cur.execute(
            """
            INSERT INTO cohorts (code, name, department, headcount, shift_pattern, rotation_level, description, survey_token, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            c,
        )
        cohort_ids.append(cur.lastrowid)

    g1, g2, g3, g4 = cohort_ids

    # Tareas desglosadas (480 min = 8 h por colectivo)
    tasks_seed = [
        (g1, "Despaletizado y picking manual de cajas (8–20 kg)", 220, "3,5 levantamientos/min", "Flexión lumbar + giro 30° en cotas bajas (20–40 cm)", "Alterna pasillos A y B"),
        (g1, "Conformado, flejado y retractilado manual de palés", 150, "6 palés/hora", "Bipedestación continua, marcha circular e inclinación de tronco", "Compartida por parejas en picos"),
        (g1, "Control de albaranes en terminal RF y transporte con transpaleta", 110, "Continuo por lote", "Bipedestación + agarre palmar y empuje inicial", "Integrada al cierre de pedido"),
        (g2, "Atornillado neumático de módulos sobre banco fijo (75 cm)", 270, "9 acciones/min", "Flexión cervical 30°, desviación ulnar de muñeca y pinza mantenida", "Sin rotación real de grupos musculares"),
        (g2, "Cableado fino y crimpado de conectores multipolo", 130, "4 conectores/min", "Fijación visual cercana, elevación estática de hombros", "Micro-pausa de 5 min cada 2 h"),
        (g2, "Test funcional en bancada y encajado unitario (5 kg)", 80, "2 uds/min", "Bipedestación estática frente a consola de ensayo", "Al final del lote"),
        (g3, "Gestión de expedientes en ERP con doble monitor y teclado", 310, "Digitación continua", "Sedestación prolongada (>75 % jornada) con giro cervical hacia pantalla secundaria", "Pausas discrecionales"),
        (g3, "Atención telefónica / videollamadas y consulta de albaranes impresos", 110, "14 llamadas/día", "Lectura mixta papel-pantalla con reflejos laterales de ventanal", "3 días presencial / 2 remoto"),
        (g3, "Cierre documental y reporte diario de incidencias", 60, "Al cierre de turno", "Carga mental por plazos de corte horario", "Diaria"),
        (g4, "Medición óptica 3D en mesa regulable sit-stand", 240, "Ciclos autónomos", "Alternancia sentado/de pie con apoyo antifatiga e iluminación 650 lux sin reflejos", "Libre autorregulada"),
        (g4, "Emisión de certificados metrológicos en monitor articulado", 160, "Moderada", "Postura neutra cervical y lumbar ajustada según ISO 14738", "Pausas cada 90 min"),
        (g4, "Recogida de muestras ligeras (<1,5 kg) en línea", 80, "2 paseos/turno", "Marcha suave en llano sin carga significativa", "Activa"),
    ]
    cur.executemany(
        """
        INSERT INTO tasks (cohort_id, name, duration_min, frequency_desc, posture_summary, rotation_notes)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        tasks_seed,
    )

    # Encuestas anónimas realistas EPESO-9
    def make_survey(cid, tenure, shift, rot, sym_map, exp_map, pain_txt, prop_txt):
        full_sym = {r: {"s": 0, "f": 0, "i": 0} for r, _ in REGIONS}
        for k, v in sym_map.items():
            full_sym[k] = v
        full_exp = {e: 0 for e, _, _ in EXPOSURES}
        for k, v in exp_map.items():
            full_exp[k] = v
        return (
            cid,
            tenure,
            shift,
            8.0,
            rot,
            json.dumps(full_sym),
            json.dumps(full_exp),
            pain_txt,
            prop_txt,
            "2026-11-04",
        )

    surveys_seed = []
    # 11 encuestas en GES-01 Almacén (fuerte carga lumbar, hombros y pies)
    alm_profiles = [
        ("2–5 años", "Rotativo", 0, {"lumbar": {"s": 3, "f": 3, "i": 2}, "hombros": {"s": 2, "f": 2, "i": 1}, "pies": {"s": 2, "f": 2, "i": 1}, "dorsal": {"s": 2, "f": 2, "i": 0}}, {"E2": 80, "E4": 100, "E5": 80, "E7": 100, "E9": 50, "E10": 80}, "Coger cajas del primer nivel del palé a ras de suelo y retractilar a mano.", "Poner mesas elevadoras de tijera y enfardadora automática."),
        ("> 5 años", "Rotativo", 0, {"lumbar": {"s": 3, "f": 3, "i": 2}, "hombros": {"s": 3, "f": 2, "i": 1}, "rodillas": {"s": 2, "f": 2, "i": 1}, "pies": {"s": 2, "f": 3, "i": 1}}, {"E2": 100, "E4": 80, "E5": 80, "E7": 100, "E9": 50, "E10": 80}, "Levantamiento de cajas de 18-20 kg sin asas en la fila inferior.", "Limitar altura mínima con palé remontado o elevador hidráulico."),
        ("6–24 meses", "Mañana", 0, {"lumbar": {"s": 2, "f": 3, "i": 1}, "hombros": {"s": 2, "f": 2, "i": 1}, "munecas": {"s": 1, "f": 2, "i": 0}}, {"E2": 80, "E4": 80, "E5": 50, "E7": 80, "E10": 50}, "Giro de cintura al pasar cajas de la estantería al palé.", "Acercar vía de rodillos y reubicar referencias pesadas a altura cintura."),
        ("2–5 años", "Tarde", 0, {"lumbar": {"s": 3, "f": 2, "i": 2}, "dorsal": {"s": 2, "f": 2, "i": 1}, "pies": {"s": 2, "f": 2, "i": 0}}, {"E2": 80, "E4": 80, "E5": 50, "E7": 100, "E9": 50, "E10": 80}, "Picos de expedición de 17:00 a 19:00 con cajas pesadas.", "Transpaletas eléctricas de tijera de alta elevación."),
        ("> 5 años", "Rotativo", 0, {"lumbar": {"s": 3, "f": 3, "i": 1}, "hombros": {"s": 2, "f": 3, "i": 1}, "cervical": {"s": 1, "f": 2, "i": 0}, "pies": {"s": 2, "f": 2, "i": 1}}, {"E2": 100, "E4": 80, "E5": 80, "E7": 80, "E10": 80}, "Alcanzar baldas superiores de picking manual (175 cm).", "Bajar referencias de alta rotación a nivel intermedio (75-130 cm)."),
        ("2–5 años", "Rotativo", 1, {"lumbar": {"s": 2, "f": 2, "i": 1}, "hombros": {"s": 2, "f": 2, "i": 0}, "rodillas": {"s": 1, "f": 1, "i": 0}}, {"E2": 80, "E4": 80, "E5": 50, "E7": 80, "E10": 50}, "Enfardado manual agachándose en la base del palé.", "Máquina retractiladora rotativa en zona de expedición."),
        ("6–24 meses", "Tarde", 0, {"lumbar": {"s": 3, "f": 2, "i": 1}, "pies": {"s": 3, "f": 2, "i": 1}, "hombros": {"s": 1, "f": 2, "i": 0}}, {"E2": 100, "E4": 80, "E7": 80, "E9": 50, "E10": 80}, "Suelo duro de hormigón durante 8 horas y frío junto a muelles.", "Alfombras antifatiga en puestos fijos de control y cortinas de aire."),
        ("> 5 años", "Mañana", 0, {"lumbar": {"s": 3, "f": 3, "i": 2}, "hombros": {"s": 3, "f": 2, "i": 2}, "munecas": {"s": 2, "f": 2, "i": 1}}, {"E2": 80, "E4": 100, "E5": 80, "E6": 50, "E7": 100, "E10": 80}, "Manipulación en solitario de cajas voluminosas de válvulas.", "Dividir envase de proveedor en cajas de máximo 12 kg con troquel de agarre."),
        ("2–5 años", "Rotativo", 0, {"lumbar": {"s": 2, "f": 2, "i": 1}, "dorsal": {"s": 2, "f": 1, "i": 0}, "pies": {"s": 2, "f": 2, "i": 0}}, {"E2": 80, "E4": 50, "E5": 50, "E7": 80, "E10": 50}, "Empuje de transpaleta manual con ruedas desgastadas.", "Mantenimiento preventivo de rodamientos y paso a transpaleta eléctrica."),
        ("< 6 meses", "Tarde", 1, {"lumbar": {"s": 2, "f": 2, "i": 0}, "hombros": {"s": 1, "f": 1, "i": 0}}, {"E2": 80, "E4": 50, "E7": 80, "E10": 50}, "Carga continuada al final de turno.", "Pausas cortas estructuradas de recuperación."),
    ]
    for p in alm_profiles:
        surveys_seed.append(make_survey(g1, *p))

    # 9 encuestas en GES-02 Ensamblaje (muñecas/manos, codos, cervical, hombros)
    ens_profiles = [
        ("2–5 años", "Mañana", 0, {"munecas": {"s": 3, "f": 3, "i": 2}, "codos": {"s": 2, "f": 2, "i": 1}, "cervical": {"s": 3, "f": 3, "i": 1}, "hombros": {"s": 2, "f": 2, "i": 1}}, {"E2": 50, "E3": 80, "E5": 50, "E6": 100, "E9": 50, "E10": 80}, "Atornillado continuo con pistola neumática que da tirón en la muñeca.", "Suspender el atornillador en balancín equilibrador y usar par con corte suave."),
        ("> 5 años", "Mañana", 0, {"munecas": {"s": 3, "f": 3, "i": 2}, "cervical": {"s": 2, "f": 3, "i": 1}, "dorsal": {"s": 2, "f": 2, "i": 1}, "codos": {"s": 2, "f": 2, "i": 1}}, {"E1": 50, "E3": 80, "E6": 100, "E9": 50, "E10": 80}, "La mesa fija queda baja para tareas de precisión y obliga a encorvar el cuello.", "Bancos regulables en altura y soporte inclinado para el chasis."),
        ("2–5 años", "Mañana", 0, {"munecas": {"s": 2, "f": 3, "i": 1}, "cervical": {"s": 2, "f": 2, "i": 1}, "hombros": {"s": 2, "f": 2, "i": 1}}, {"E3": 80, "E5": 50, "E6": 80, "E10": 80}, "Gavetas de tornillería colocadas demasiado lejos al fondo del banco.", "Acercar gavetas en arco semicircular a menos de 35 cm."),
        ("6–24 meses", "Mañana", 0, {"munecas": {"s": 2, "f": 2, "i": 1}, "codos": {"s": 2, "f": 2, "i": 0}, "cervical": {"s": 2, "f": 2, "i": 0}}, {"E3": 80, "E6": 80, "E9": 50, "E10": 50}, "Crimpado manual repetitivo y reflejos del tubo fluorescente sobre la placa.", "Crimpadora electro-neumática de pedal e iluminación LED difusa."),
        ("> 5 años", "Mañana", 0, {"munecas": {"s": 3, "f": 3, "i": 2}, "hombros": {"s": 2, "f": 3, "i": 1}, "cervical": {"s": 3, "f": 2, "i": 1}}, {"E3": 100, "E5": 50, "E6": 100, "E10": 80}, "Más de 4 horas seguidas haciendo el mismo gesto de pinza y giro.", "Rotar cada 2 horas con test funcional y preparación de kits."),
        ("2–5 años", "Mañana", 0, {"munecas": {"s": 2, "f": 2, "i": 1}, "cervical": {"s": 2, "f": 2, "i": 1}, "lumbar": {"s": 1, "f": 2, "i": 0}}, {"E2": 50, "E3": 80, "E6": 80, "E10": 50}, "Taburete industrial sin apoyo lumbar ni aro reposapiés adecuado.", "Sillas técnicas de taller regulables con apoyo semisentado."),
        ("6–24 meses", "Mañana", 1, {"munecas": {"s": 2, "f": 2, "i": 0}, "cervical": {"s": 2, "f": 2, "i": 0}}, {"E3": 50, "E6": 80, "E10": 50}, "Presión del borde vivo de la mesa en los antebrazos.", "Cantoneras acolchadas ergonómicas en el frontal del banco."),
        ("> 5 años", "Mañana", 0, {"munecas": {"s": 3, "f": 2, "i": 1}, "codos": {"s": 2, "f": 2, "i": 1}, "cervical": {"s": 2, "f": 3, "i": 1}}, {"E3": 80, "E6": 100, "E9": 50, "E10": 80}, "Vibración y ruido de las atornilladoras neumáticas antiguas.", "Sustituir por atornilladores eléctricos brushless sin impacto."),
        ("< 6 meses", "Mañana", 1, {"munecas": {"s": 1, "f": 2, "i": 0}, "cervical": {"s": 2, "f": 1, "i": 0}}, {"E3": 50, "E6": 80, "E10": 50}, "Postura inclinada sobre conectores pequeños.", "Lupa iluminada articulada y atril inclinable."),
    ]
    for p in ens_profiles:
        surveys_seed.append(make_survey(g2, *p))

    # 11 encuestas en GES-03 Backoffice PVD (moderado: cervical, dorsal, carga visual/ambiental)
    pvd_profiles = [
        ("2–5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 2, "i": 1}, "dorsal": {"s": 2, "f": 2, "i": 0}, "munecas": {"s": 1, "f": 2, "i": 0}, "lumbar": {"s": 1, "f": 1, "i": 0}}, {"E1": 100, "E3": 50, "E6": 50, "E8": 100, "E9": 50, "E10": 50}, "El segundo monitor está desplazado a la derecha y paso horas con el cuello girado.", "Brazos articulados dobles para centrar ambas pantallas a la misma altura."),
        ("> 5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 3, "i": 1}, "lumbar": {"s": 2, "f": 2, "i": 0}, "pies": {"s": 1, "f": 1, "i": 0}}, {"E1": 80, "E3": 50, "E8": 80, "E9": 80, "E10": 50}, "Mido 1,58 m y al subir la silla a la mesa fija de 74 cm me cuelgan los pies.", "Dotar de reposapiés regulables en inclinación y altura."),
        ("6–24 meses", "Mañana", 1, {"cervical": {"s": 2, "f": 2, "i": 0}, "munecas": {"s": 2, "f": 2, "i": 0}}, {"E1": 80, "E3": 50, "E6": 50, "E8": 80, "E9": 50}, "En días de teletrabajo uso directamente el portátil sobre la mesa del comedor.", "Kit de teletrabajo: soporte elevador de portátil + teclado y ratón externos."),
        ("2–5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 2, "i": 0}, "dorsal": {"s": 1, "f": 2, "i": 0}}, {"E1": 80, "E3": 50, "E8": 80, "E9": 80}, "Deslumbramiento en pantallas entre las 11:00 y las 14:00 por el ventanal sur.", "Instalar estores screen enrollables y reorientar mesas 90 grados."),
        ("> 5 años", "Mañana", 1, {"cervical": {"s": 1, "f": 2, "i": 0}, "lumbar": {"s": 2, "f": 1, "i": 0}}, {"E1": 80, "E8": 80, "E10": 50}, "La cajonera bajo la mesa impide mover las piernas con holgura.", "Retirar cajoneras fijas inferiores y usar taquillas laterales."),
        ("2–5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 2, "i": 1}, "munecas": {"s": 1, "f": 1, "i": 0}}, {"E1": 80, "E3": 50, "E8": 100, "E9": 50, "E10": 50}, "Fatiga ocular al alternar albaranes en papel con baja luz y pantalla brillante.", "Elevar iluminación general a 500 lux y atril portadocumentos junto al monitor."),
        ("6–24 meses", "Mañana", 1, {"cervical": {"s": 1, "f": 1, "i": 0}, "lumbar": {"s": 1, "f": 1, "i": 0}}, {"E1": 80, "E8": 80}, "Jornadas muy seguidas sin levantarse en cierres de mes.", "Recordatorio activo de micro-pausas visuales 20-20-20."),
        ("2–5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 1, "i": 0}, "dorsal": {"s": 1, "f": 1, "i": 0}}, {"E1": 80, "E3": 20, "E8": 80, "E9": 50}, "Pantalla principal algo baja sobre peana original.", "Regulación en altura de monitores."),
        ("< 6 meses", "Mañana", 1, {"cervical": {"s": 1, "f": 1, "i": 0}}, {"E1": 80, "E8": 80}, "Falta saber regular la tensión lumbar de la silla.", "Guía rápida visual de ajuste antropométrico del puesto."),
        ("> 5 años", "Mañana", 1, {"cervical": {"s": 2, "f": 2, "i": 0}, "munecas": {"s": 2, "f": 1, "i": 0}}, {"E1": 80, "E6": 50, "E8": 80, "E10": 50}, "Uso intensivo de ratón estándar en hojas de cálculo.", "Ofrecer ratón vertical ergonómico opcional."),
        ("2–5 años", "Mañana", 1, {"lumbar": {"s": 1, "f": 2, "i": 0}}, {"E1": 80, "E8": 80}, "Estatismo sentado por la mañana.", "Alternar llamadas de pie o pausas cada 90 minutos."),
    ]
    for p in pvd_profiles:
        surveys_seed.append(make_survey(g3, *p))

    cal_profiles = [
        ("> 5 años", "Mañana", 1, {"cervical": {"s": 1, "f": 1, "i": 0}}, {"E1": 20, "E2": 20, "E8": 20}, "Ninguna destacable tras poner mesas eléctricas.", "Mantener revisión anual de sillas."),
        ("2–5 años", "Mañana", 1, {}, {"E1": 20, "E2": 20, "E8": 20}, "", "Muy cómodo poder alternar sentado y de pie."),
        ("2–5 años", "Mañana", 1, {"munecas": {"s": 1, "f": 1, "i": 0}}, {"E1": 20, "E6": 20, "E8": 20}, "", "Continuar con ratones verticales opcionales."),
        ("6–24 meses", "Mañana", 1, {}, {"E1": 20, "E8": 20}, "", "Buena iluminación y holgura."),
        ("> 5 años", "Mañana", 1, {"lumbar": {"s": 1, "f": 1, "i": 0}}, {"E1": 20, "E2": 20}, "", "Alfombra antifatiga funciona muy bien."),
        ("2–5 años", "Mañana", 1, {}, {"E1": 20, "E8": 20}, "", ""),
    ]
    for p in cal_profiles:
        surveys_seed.append(make_survey(g4, *p))

    cur.executemany(
        """
        INSERT INTO surveys (cohort_id, tenure, shift, daily_hours, effective_rotation, symptoms_json, exposures_json, open_pain_tasks, open_proposals, submitted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        surveys_seed,
    )

    # Evaluaciones técnicas normativas semilla
    tech_seed = [
        (
            g1,
            "Despaletizado y picking manual de cajas (8–20 kg)",
            "NIOSH",
            json.dumps({"weight": 18.5, "lc": 23, "h": 44, "v": 22, "d": 55, "a": 35, "freq": 3.5, "duration": "2-8h", "coupling": "malo"}),
            "RWL = 6,90 kg  |  Índice de Levantamiento LI = 2,68 (Penalización crítica por H=44 cm y V=22 cm)",
            86.0,
            "MORADO",
            "Elena Martín Vázquez",
            "2026-11-08",
        ),
        (
            g1,
            "Conformado, flejado y retractilado manual de palés",
            "REBA",
            json.dumps({"trunk": 4, "neck": 2, "legs": 2, "upper_arm": 3, "lower_arm": 2, "wrist": 2, "load": 1, "coupling": 1, "activity": 2}),
            "Puntuación REBA = 9 / 15 — Nivel de Riesgo Alto/Muy Alto (Actuación pronta necesaria)",
            76.0,
            "MORADO",
            "Elena Martín Vázquez",
            "2026-11-08",
        ),
        (
            g1,
            "Conformado, flejado y retractilado manual de palés",
            "OWAS",
            json.dumps({"back": 4, "arms": 1, "legs": 4, "load": 2}),
            "OWAS Código [4142] → Categoría 4/4 (Espalda doblada+girada, rodillas flexionadas, carga 10–20 kg) — MORADO",
            84.0,
            "MORADO",
            "Elena Martín Vázquez",
            "2026-11-08",
        ),
        (
            g2,
            "Atornillado neumático de módulos sobre banco fijo (75 cm)",
            "EPR",
            json.dumps({"posture": "sentado_inclinado", "duration_idx": 4, "micro_pauses": False}),
            "EPR Cribado Estático = Nivel 3/4 (Postura inclinada > 4 h sin micro-pausas: cribado positivo → aplicar RULA)",
            58.0,
            "ROJO",
            "Elena Martín Vázquez",
            "2026-11-09",
        ),
        (
            g2,
            "Atornillado neumático de módulos sobre banco fijo (75 cm)",
            "RULA",
            json.dumps({"upper_arm": 3, "lower_arm": 2, "wrist": 3, "wrist_twist": 2, "neck": 3, "trunk": 2, "legs": 1, "muscle": 1, "force": 1}),
            "Puntuación RULA = 6 / 7 — Nivel de Actuación 3 (Se requiere investigación y cambios a corto plazo)",
            60.0,
            "ROJO",
            "Elena Martín Vázquez",
            "2026-11-09",
        ),
        (
            g3,
            "Gestión de expedientes en ERP con doble monitor y teclado",
            "ROSA",
            json.dumps({"seat_height": 2, "seat_depth": 2, "armrests": 2, "backrest": 2, "monitor": 3, "phone": 1, "mouse": 2, "keyboard": 2, "duration_mod": 1}),
            "ROSA = 4 / 10 (Silla=4, Monitor/Tel=2, Ratón/Teclado=2, Uso >4h/día) — Riesgo moderado en puesto de oficina",
            38.0,
            "NARANJA",
            "Elena Martín Vázquez",
            "2026-11-10",
        ),
        (
            g3,
            "Gestión de expedientes en ERP con doble monitor y teclado",
            "PVD",
            json.dumps({"dist_cm": 58, "neck_deg": 28, "screen_top_offset_cm": 6, "leg_width_cm": 54, "leg_height_cm": 67, "lux": 340, "task_type": "mixto_papel_pantalla", "glare": True, "telework_kit": False}),
            "Conformidad PVD = 62 % (Incumplimientos: giro/ángulo cervical 28°, holgura ancho 54 cm < 60 cm, 340 lux < 500 lux mixto y reflejos)",
            38.0,
            "NARANJA",
            "Elena Martín Vázquez",
            "2026-11-10",
        ),
        (
            g3,
            "Ajuste antropométrico percentil P10 femenino en mesa fija 74 cm",
            "ISO14738",
            json.dumps({"stature_cm": 158, "desk_fixed_cm": 74, "task_mode": "pvd"}),
            "Asiento óptimo: 42,3 cm | Plano PVD ideal: 65,2 cm -> Requiere elevar silla a 51,1 cm + Reposapiés obligatorio de 8,8 cm",
            32.0,
            "NARANJA",
            "Elena Martín Vázquez",
            "2026-11-10",
        ),
        (
            g4,
            "Medición óptica 3D en mesa regulable sit-stand",
            "PVD",
            json.dumps({"dist_cm": 56, "neck_deg": 12, "screen_top_offset_cm": -2, "leg_width_cm": 85, "leg_height_cm": 72, "lux": 640, "task_type": "mixto_papel_pantalla", "glare": False, "telework_kit": True}),
            "Conformidad PVD = 100 % — Puesto ergonómicamente adaptado (mesa sit-stand, brazo VESA y 640 lux sin reflejos)",
            12.0,
            "VERDE",
            "Elena Martín Vázquez",
            "2026-11-11",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO technical_evals (cohort_id, task_name, method, inputs_json, result_summary, normalized_cbt, semaphore, evaluator, evaluated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        tech_seed,
    )

    # Causas Raíz 6M (Talleres de Co-Diseño TCP)
    causes_seed = [
        (
            g1,
            "Despaletizado y picking manual de cajas (8–20 kg)",
            "Sobrecarga lumbar + Levantamiento manual (ICPE Crítico)",
            "M2. Equipos, Útiles y Cargas",
            "Dolor lumbar incapacitante -> LI NIOSH 2,68 -> Cajas de 18,5 kg tomadas a V=22 cm y H=44 cm -> El palé apoya directo en suelo sin regulación de cota.",
            "Ausencia de mesas elevadoras autonivelantes en playa de picking y cajas de proveedor de 18,5 kg sin asas troqueladas.",
            "Instalar mesas de tijera hidráulicas/neumáticas con plato giratorio y pactar con proveedor envase máximo de 12 kg con asas.",
            "2026-11-14",
        ),
        (
            g1,
            "Conformado, flejado y retractilado manual de palés",
            "Flexión e inclinación mantenida en enfardado",
            "M3. Método y Secuencia Operativa",
            "Fatiga dorso-lumbar y mareo -> Marcha circular agachado sosteniendo bobina de film de 3,5 kg -> Enfardado 100 % manual.",
            "Carencia de enfardadora semiautomática de plato giratorio en cabecera de muelles.",
            "Incorporar enfardadora automática con rampa para transpaleta.",
            "2026-11-14",
        ),
        (
            g2,
            "Atornillado neumático de módulos sobre banco fijo (75 cm)",
            "Repetitividad de muñeca/mano y flexión cervical (RULA 6)",
            "M1. Diseño del Puesto y Espacio",
            "Tendinitis de muñeca y cervicalgia -> 9 atornillados/min con muñeca doblada y cuello a 30° -> Banco plano fijo a 75 cm y herramienta sin suspensión.",
            "Bancos no regulables sin útil inclinador de pieza y atornilladores neumáticos con golpe de par sin brazo equilibrador.",
            "Instalar brazos pantógrafos equilibradores con atornillador eléctrico de paro suave + útiles basculantes a 25°.",
            "2026-11-16",
        ),
        (
            g3,
            "Gestión de expedientes en ERP con doble monitor y teclado",
            "Giro cervical sostenido, reflejos y falta de holgura (PVD)",
            "M5. Ambiente Físico (Luz/Ruido/Clima)",
            "Cervicalgia y fatiga visual vespertina -> Reflejo solar directo en pantalla izquierda + baja iluminancia en papel (340 lux) + cajonera bajo mesa.",
            "Mesas paralelas a fachada acristalada sin estores técnicos, peanas fijas y cajoneras invadiendo el espacio libre de piernas.",
            "Instalar estores screen (factor apertura 3 %), brazos dobles VESA, retirar cajoneras inferiores y entregar kit ergonómico de teletrabajo.",
            "2026-11-18",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO root_causes (cohort_id, task_name, priority_factor, vector_6m, why_chain, root_cause, workshop_proposal, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        causes_seed,
    )

    # Planes de Acción STOP + Re-evaluaciones
    actions_seed = [
        (
            g1,
            "Palé a ras de suelo + cajas 18,5 kg sin asas",
            "Instalación de 4 mesas elevadoras autonivelantes con plato giratorio + acuerdo de cajas <=12 kg con asas",
            "T - Ingeniería",
            70,
            "Alta",
            "14.800 €",
            "Jefatura de Logística / Ingeniería",
            "2026-12-20",
            "Verificada",
            80.4,
            29.5,
            91,
            1,
            "Piloto verificado en pasillos 1 y 2: LI NIOSH descendió de 2,68 a 0,94 (reducción del 63,3 % en ICPE).",
        ),
        (
            g1,
            "Enfardado manual con bobina",
            "Adquisición de enfardadora semiautomática de plato con rampa en muelle central",
            "S - Eliminación",
            92,
            "Alta",
            "6.400 €",
            "Dirección de Operaciones",
            "2027-01-15",
            "En curso",
            74.0,
            None,
            None,
            1,
            "Pedido cursado; obra eléctrica prevista primera semana de enero.",
        ),
        (
            g2,
            "Banco fijo + par de reacción en atornillador",
            "Brazos pantógrafos equilibradores + atornilladores brushless + útiles basculantes 25° y rotación bi-horaria",
            "T - Ingeniería",
            68,
            "Alta",
            "9.200 €",
            "Ingeniería de Procesos",
            "2026-12-10",
            "Verificada",
            71.2,
            24.0,
            88,
            1,
            "RULA post-intervención reducido de 6 a 2 puntos; sin aparición de riesgos secundarios.",
        ),
        (
            g3,
            "Reflejos, doble monitor asimétrico y teletrabajo con portátil",
            "Estores screen + brazos dobles VESA + reposapiés P10 + Kit Teletrabajo (elevador, teclado y ratón externo)",
            "T - Ingeniería",
            60,
            "Alta",
            "4.150 €",
            "Servicios Generales y RR. HH.",
            "2026-12-18",
            "Aprobada",
            42.6,
            None,
            None,
            1,
            "Aprobado en reunión de la Comisión Operativa y Comité de Seguridad y Salud.",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO action_plans (
            cohort_id, cause_ref, measure_title, stop_level, estimated_reduction_pct, viability,
            cost_estimate, responsible, due_date, status, icpe_pre, icpe_post,
            worker_validation_pct, no_new_risks, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        actions_seed,
    )

    leads_seed = [
        (
            "Carlos Mendoza · Director Técnico",
            "Prevención Integral Centro SPA (18 técnicos)",
            "cmendoza@prevencioncentro-ejemplo.es",
            "Licencia Corporate / SPA (199 €/mes)",
            199.0,
            0.0,
            "Cliente Activo",
            "Suscripción anual activada para digitalizar encuestas QR y evaluaciones RULA/OWAS de cartera industrial.",
            "2026-11-12",
        ),
        (
            "Laura Gómez · Responsable HSE",
            "Alimentación Fresca del Jarama S.A. (240 empl.)",
            "lgomez@frescajarama-ejemplo.es",
            "Implantación Llave en Mano + SaaS (2.450 € + 59 €/mes)",
            59.0,
            2450.0,
            "Propuesta Enviada",
            "Solicita implantación participativa completa en 5 líneas de envasado + formación bonificable FUNDAE.",
            "2026-11-26",
        ),
        (
            "Javier Ortega · Consultor PRL Autónomo",
            "Ortega Ergonomía & PRL",
            "javier@ortegaprl-ejemplo.es",
            "Licencia Pro Consultor (59 €/mes)",
            59.0,
            0.0,
            "Cliente Activo",
            "Alta directa desde la web comercial para informes con marca blanca.",
            "2026-11-30",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO leads_orders (contact_name, organization, email, plan_selected, estimated_mrr, one_off_eur, status, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        leads_seed,
    )

    # Licencias criptográficas iniciales (HMAC-SHA256)
    lic_seeds_spec = [
        ("Titular Propietario PRISMA-ERGO", "OWNR", 99, "2029-12-31", 1, "2026-10-01"),
        ("Prevención Ibérica SPA S.L.", "CORP", 10, "2027-11-12", 1, "2026-11-12"),
        ("Ortega Ergonomía & PRL", "PRO", 2, "2027-11-30", 1, "2026-11-30"),
    ]
    for org_n, tier_n, seats_n, exp_n, act_n, c_at in lic_seeds_spec:
        lkey = security_shield.generate_license_key(org_n, tier_n, seats_n, exp_n)
        can_id = security_shield.generate_canary_fingerprint(lkey, org_n)
        cur.execute(
            """
            INSERT INTO licenses (org_name, plan_tier, license_key, canary_id, max_seats, expires_ymd, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (org_n, tier_n, lkey, can_id, seats_n, exp_n, act_n, c_at),
        )

    cur.executemany(
        """
        INSERT INTO security_events (event_type, client_ip, detail, created_at)
        VALUES (?, ?, ?, ?)
        """,
        [
            ("BUNDLE_OBFUSCATED", "127.0.0.1", "Motor público compilado y ofuscado (XOR+B64); código maestro aislado en src_private/", "2026-12-03 08:30"),
            ("HMAC_SEAL_ACTIVE", "127.0.0.1", "Sellado criptográfico SHA-256 activado para todos los Informes Oficiales emitidos", "2026-12-03 08:31"),
            ("RATE_SHIELD_READY", "0.0.0.0", " Cortafuegos anti-scraping y anti-fuerza bruta activo (X-Robots-Tag: noindex, noarchive)", "2026-12-03 08:32"),
        ],
    )


def compute_cohort_analytics(cohort_row, surveys_rows, tech_rows, min_anon: int):
    n = len(surveys_rows)
    headcount = max(1, cohort_row["headcount"])
    participation_pct = round(min(100.0, (n / headcount) * 100.0), 1)
    anon_protected = n < min_anon

    region_stats = []
    exposures_stats = []

    if n == 0 or anon_protected:
        # Return zeroed/shielded details when under RGPD minimum threshold
        for r_key, r_label in REGIONS:
            region_stats.append({
                "key": r_key,
                "label": r_label,
                "pps": 0.0,
                "prevalence_pct": 0.0,
                "severe_limit_pct": 0.0,
                "semaphore": "VERDE",
            })
        for e_key, e_label, linked in EXPOSURES:
            exposures_stats.append({
                "key": e_key,
                "label": e_label,
                "linked_regions": linked.split(","),
                "idec": 0.0,
                "high_dose_pct": 0.0,
                "semaphore": "VERDE",
            })
        cbt_max = max([t["normalized_cbt"] for t in tech_rows], default=0.0)
        icpe_global = round(cbt_max, 1)
        return {
            "n_responses": n,
            "participation_pct": participation_pct,
            "representativity_ok": participation_pct >= 60.0,
            "anon_shield_active": anon_protected,
            "regions": region_stats,
            "exposures": exposures_stats,
            "priorities": [],
            "pps_top": 0.0,
            "idec_top": 0.0,
            "cbt_top": round(cbt_max, 1),
            "icpe_global": icpe_global,
            "semaphore": semaphore_from_score(icpe_global),
            "open_comments": [],
        }

    # Compute PPS per anatomical region
    parsed_surveys = []
    for s in surveys_rows:
        parsed_surveys.append({
            "sym": json.loads(s["symptoms_json"]),
            "exp": json.loads(s["exposures_json"]),
            "pain": s["open_pain_tasks"],
            "prop": s["open_proposals"],
        })

    region_map = {}
    for r_key, r_label in REGIONS:
        csi_list = []
        any_sym = 0
        severe_lim = 0
        for ps in parsed_surveys:
            item = ps["sym"].get(r_key, {"s": 0, "f": 0, "i": 0})
            sv = float(item.get("s", 0))
            fv = float(item.get("f", 0))
            iv = float(item.get("i", 0))
            if sv > 0:
                any_sym += 1
            if iv >= 2:
                severe_lim += 1
            csi = ((sv / 3.0) * 0.45 + (fv / 3.0) * 0.35 + (iv / 2.0) * 0.20) * 100.0
            csi_list.append(csi)

        mean_csi = sum(csi_list) / n
        prev_pct = (any_sym / n) * 100.0
        sev_pct = (severe_lim / n) * 100.0
        # Critical functional impact boost (original PRISMA-ERGO formula)
        boost = min(18.0, max(0.0, (sev_pct - 15.0) * 0.55))
        pps = round(min(100.0, mean_csi + boost), 1)
        st = {
            "key": r_key,
            "label": r_label,
            "pps": pps,
            "prevalence_pct": round(prev_pct, 1),
            "severe_limit_pct": round(sev_pct, 1),
            "semaphore": semaphore_from_score(pps),
        }
        region_stats.append(st)
        region_map[r_key] = st

    # Compute IDEC per exposure factor
    cbt_max = max([float(t["normalized_cbt"]) for t in tech_rows], default=0.0)
    has_tech = len(tech_rows) > 0

    priorities = []
    for e_key, e_label, linked in EXPOSURES:
        vals = [float(ps["exp"].get(e_key, 0)) for ps in parsed_surveys]
        idec = round(sum(vals) / n, 1)
        high_dose = round((sum(1 for v in vals if v >= 50.0) / n) * 100.0, 1)
        linked_list = [x.strip() for x in linked.split(",") if x.strip()]
        linked_pps = max([region_map[rk]["pps"] for rk in linked_list if rk in region_map], default=0.0)

        # Match relevant technical CBT if available
        matched_cbt = None
        for t in tech_rows:
            m = t["method"]
            if e_key == "E7" and m in ("NIOSH", "REBA", "OWAS"):
                matched_cbt = max(matched_cbt or 0.0, float(t["normalized_cbt"]))
            elif e_key in ("E2", "E4") and m in ("REBA", "OWAS", "EPR"):
                matched_cbt = max(matched_cbt or 0.0, float(t["normalized_cbt"]))
            elif e_key in ("E3", "E5", "E6") and m in ("RULA", "REBA", "ROSA", "EPR"):
                matched_cbt = max(matched_cbt or 0.0, float(t["normalized_cbt"]))
            elif e_key in ("E1", "E8", "E9") and m in ("PVD", "ROSA", "ISO14738", "EPR"):
                matched_cbt = max(matched_cbt or 0.0, float(t["normalized_cbt"]))

        if matched_cbt is not None:
            icpe_item = round(0.35 * linked_pps + 0.30 * idec + 0.35 * matched_cbt, 1)
        else:
            icpe_item = round(0.52 * linked_pps + 0.48 * idec, 1)

        exp_obj = {
            "key": e_key,
            "label": e_label,
            "linked_regions": linked_list,
            "idec": idec,
            "high_dose_pct": high_dose,
            "linked_pps": linked_pps,
            "matched_cbt": matched_cbt,
            "icpe": icpe_item,
            "semaphore": semaphore_from_score(icpe_item),
        }
        exposures_stats.append(exp_obj)
        priorities.append(exp_obj)

    priorities.sort(key=lambda x: x["icpe"], reverse=True)

    # Top-2 convergence for Cohort global ICPE
    pps_sorted = sorted([r["pps"] for r in region_stats], reverse=True)
    idec_sorted = sorted([e["idec"] for e in exposures_stats], reverse=True)
    pps_top = round(sum(pps_sorted[:2]) / max(1, len(pps_sorted[:2])), 1)
    idec_top = round(sum(idec_sorted[:2]) / max(1, len(idec_sorted[:2])), 1)

    if has_tech:
        icpe_global = round(0.35 * pps_top + 0.30 * idec_top + 0.35 * cbt_max, 1)
    else:
        icpe_global = round(0.52 * pps_top + 0.48 * idec_top, 1)

    open_comments = [
        {"pain": ps["pain"], "proposal": ps["prop"]}
        for ps in parsed_surveys
        if ps["pain"] or ps["prop"]
    ]

    return {
        "n_responses": n,
        "participation_pct": participation_pct,
        "representativity_ok": participation_pct >= 60.0,
        "anon_shield_active": False,
        "regions": region_stats,
        "exposures": exposures_stats,
        "priorities": priorities,
        "pps_top": pps_top,
        "idec_top": idec_top,
        "cbt_top": round(cbt_max, 1),
        "icpe_global": icpe_global,
        "semaphore": semaphore_from_score(icpe_global),
        "open_comments": open_comments,
    }


def build_full_state():
    conn = get_conn()
    cur = conn.cursor()

    study = dict(cur.execute("SELECT * FROM study_info WHERE id = 1").fetchone())
    min_anon = int(study["min_anon_responses"])

    cohorts_raw = [dict(r) for r in cur.execute("SELECT * FROM cohorts ORDER BY id ASC").fetchall()]
    tasks_raw = [dict(r) for r in cur.execute("SELECT * FROM tasks ORDER BY id ASC").fetchall()]
    surveys_raw = [dict(r) for r in cur.execute("SELECT * FROM surveys ORDER BY id ASC").fetchall()]
    tech_raw = [dict(r) for r in cur.execute("SELECT * FROM technical_evals ORDER BY id DESC").fetchall()]
    causes_raw = [dict(r) for r in cur.execute("SELECT * FROM root_causes ORDER BY id DESC").fetchall()]
    actions_raw = [dict(r) for r in cur.execute("SELECT * FROM action_plans ORDER BY id DESC").fetchall()]
    leads_raw = [dict(r) for r in cur.execute("SELECT * FROM leads_orders ORDER BY id DESC").fetchall()]
    licenses_raw = [dict(r) for r in cur.execute("SELECT * FROM licenses ORDER BY id ASC").fetchall()]
    sec_events_raw = [dict(r) for r in cur.execute("SELECT * FROM security_events ORDER BY id DESC LIMIT 30").fetchall()]

    conn.close()

    active_lic = next((l for l in licenses_raw if l["is_active"]), licenses_raw[0] if licenses_raw else None)
    active_lkey = active_lic["license_key"] if active_lic else "PRISMA-UNLICENSED"

    cohorts_enriched = []
    for c in cohorts_raw:
        cid = c["id"]
        c_surveys = [s for s in surveys_raw if s["cohort_id"] == cid]
        c_tech = [t for t in tech_raw if t["cohort_id"] == cid]
        c_tasks = [t for t in tasks_raw if t["cohort_id"] == cid]
        c_causes = [rc for rc in causes_raw if rc["cohort_id"] == cid]
        c_actions = []
        for a in actions_raw:
            if a["cohort_id"] == cid:
                a_copy = dict(a)
                if a_copy["icpe_post"] is not None and a_copy["icpe_pre"] > 0:
                    a_copy["delta_rr_pct"] = round(((a_copy["icpe_pre"] - a_copy["icpe_post"]) / a_copy["icpe_pre"]) * 100.0, 1)
                else:
                    a_copy["delta_rr_pct"] = None
                c_actions.append(a_copy)

        analytics = compute_cohort_analytics(c, c_surveys, c_tech, min_anon)
        c_out = dict(c)
        c_out["analytics"] = analytics
        c_out["tasks"] = c_tasks
        c_out["technical_evals"] = c_tech
        c_out["root_causes"] = c_causes
        c_out["action_plans"] = c_actions
        c_out["report_seal"] = security_shield.sign_report_document(
            study["company_name"], c["code"], analytics["icpe_global"], active_lkey
        )
        cohorts_enriched.append(c_out)

    # Global executive summary
    total_headcount = sum(c["headcount"] for c in cohorts_enriched)
    total_surveys = sum(c["analytics"]["n_responses"] for c in cohorts_enriched)
    avg_icpe = round(
        sum(c["analytics"]["icpe_global"] for c in cohorts_enriched) / max(1, len(cohorts_enriched)),
        1,
    )
    verified_deltas = [
        a["delta_rr_pct"]
        for c in cohorts_enriched
        for a in c["action_plans"]
        if a["delta_rr_pct"] is not None
    ]
    avg_delta_rr = round(sum(verified_deltas) / len(verified_deltas), 1) if verified_deltas else 0.0

    return {
        "study": study,
        "catalogs": {
            "regions": [{"key": k, "label": lbl} for k, lbl in REGIONS],
            "exposures": [{"key": k, "label": lbl, "linked": lnk.split(",")} for k, lbl, lnk in EXPOSURES],
        },
        "summary": {
            "cohorts_count": len(cohorts_enriched),
            "total_headcount": total_headcount,
            "total_surveys": total_surveys,
            "global_participation_pct": round((total_surveys / max(1, total_headcount)) * 100.0, 1),
            "avg_icpe": avg_icpe,
            "global_semaphore": semaphore_from_score(avg_icpe),
            "total_actions": len(actions_raw),
            "verified_actions": len(verified_deltas),
            "avg_delta_rr_pct": avg_delta_rr,
        },
        "cohorts": cohorts_enriched,
        "leads": leads_raw,
        "security": {
            "active_license": active_lic,
            "licenses": licenses_raw,
            "events": sec_events_raw,
            "protection_layers": [
                "Código maestro aislado en src_private/ (no accesible por HTTP) + bundle público ofuscado XOR/Base64",
                "Licenciamiento B2B firmado criptográficamente con HMAC-SHA256 y control de vigencia/puestos",
                "Sellado criptográfico SHA-256 + Marca de Agua Dinámica en todos los Informes Oficiales",
                "Huella Forense Canaria (WM-XXXX) inyectada por titular en sesión y exportaciones JSON",
                "Cortafuegos Anti-Scraping con Rate-Limiting por IP y bloqueo de indexación (X-Robots-Tag)",
            ],
        },
    }


MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


class PrismaErgoHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {fmt % args}", flush=True)

    def _client_ip(self) -> str:
        xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
        return xff or (self.client_address[0] if self.client_address else "0.0.0.0")

    def _log_sec_event(self, event_type: str, detail: str):
        try:
            conn = get_conn()
            conn.execute(
                "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                (event_type, self._client_ip(), detail[:240], datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
            )
            conn.commit()
            conn.close()
        except Exception:
            pass

    def _send_common_headers(self, status=200, content_type="application/json; charset=utf-8", extra_headers=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet")
        self.send_header("Referrer-Policy", "same-origin")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()

    def _send_json(self, payload, status=200):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send_common_headers(status=status, content_type="application/json; charset=utf-8", extra_headers={"Content-Length": str(len(raw))})
        self.wfile.write(raw)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        body = self.rfile.read(length).decode("utf-8")
        return json.loads(body) if body else {}

    def do_OPTIONS(self):
        self._send_common_headers(status=204)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path)

        if path.startswith("/api/"):
            limit = 35 if path == "/api/public-cohort" else 180
            ok, count = RATE_LIMITER.allow(f"{self._client_ip()}:{path}", limit=limit, window_sec=60)
            if not ok:
                self._log_sec_event("RATE_LIMIT_BLOCK", f"Bloqueado exceso de peticiones ({count}/min) en {path}")
                return self._send_json({"error": "Demasiadas solicitudes por minuto (Escudo Anti-Scraping activo)."}, status=429)

        if path == "/api/state":
            return self._send_json(build_full_state())

        if path == "/api/qr":
            qs = urllib.parse.parse_qs(parsed.query)
            text = (qs.get("text") or ["https://prisma-ergo.es"])[0][:130]
            svg = qr_svg.make_qr_svg(text, box_size=6, border=3).encode("utf-8")
            self._send_common_headers(
                status=200,
                content_type="image/svg+xml; charset=utf-8",
                extra_headers={"Content-Length": str(len(svg))},
            )
            self.wfile.write(svg)
            return

        if path == "/api/public-cohort":
            qs = urllib.parse.parse_qs(parsed.query)
            token = (qs.get("token") or [""])[0].strip().upper()
            conn = get_conn()
            study = dict(conn.execute("SELECT company_name, work_center FROM study_info WHERE id = 1").fetchone())
            row = conn.execute(
                "SELECT id, code, name, department, survey_token FROM cohorts WHERE UPPER(survey_token) = ? OR UPPER(code) = ?",
                (token, token),
            ).fetchone()
            conn.close()
            if not row:
                return self._send_json({"error": "Código de puesto no encontrado. Verifica el cartel QR de tu centro."}, status=404)
            return self._send_json({"study": study, "cohort": dict(row)})

        if path.startswith("/docs/"):
            fname = os.path.basename(path)
            fpath = os.path.join(DOCS_DIR, fname)
            if os.path.isfile(fpath):
                ext = os.path.splitext(fname)[1].lower()
                ctype = MIME_TYPES.get(ext, "application/octet-stream")
                with open(fpath, "rb") as f:
                    data = f.read()
                self._send_common_headers(
                    status=200,
                    content_type=ctype,
                    extra_headers={
                        "Content-Length": str(len(data)),
                        "Content-Disposition": f'attachment; filename="{fname}"',
                    },
                )
                self.wfile.write(data)
                return
            return self._send_json({"error": "Archivo documental no encontrado"}, status=404)

        # Static files from PUBLIC_DIR
        if path == "/" or path == "":
            rel = "index.html"
        else:
            rel = path.lstrip("/")

        target = os.path.normpath(os.path.join(PUBLIC_DIR, rel))
        if not target.startswith(PUBLIC_DIR) or not os.path.isfile(target):
            target = os.path.join(PUBLIC_DIR, "index.html")

        ext = os.path.splitext(target)[1].lower()
        ctype = MIME_TYPES.get(ext, "text/plain; charset=utf-8")
        with open(target, "rb") as f:
            data = f.read()
        self._send_common_headers(status=200, content_type=ctype, extra_headers={"Content-Length": str(len(data))})
        self.wfile.write(data)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        try:
            data = self._read_json()
        except Exception as exc:
            return self._send_json({"error": f"JSON inválido: {exc}"}, status=400)

        today = datetime.now().strftime("%Y-%m-%d")

        if path == "/api/reset-demo":
            init_db(force_reset=True)
            return self._send_json(build_full_state())

        conn = get_conn()
        cur = conn.cursor()
        try:
            if path == "/api/cohorts":
                code = (data.get("code") or f"GES-0{cur.execute('SELECT COUNT(*)+1 FROM cohorts').fetchone()[0]}").strip()
                name = (data.get("name") or "").strip()
                if not name:
                    return self._send_json({"error": "El nombre del Colectivo Homogéneo es obligatorio"}, status=400)
                token = f"PRISMA-{code.replace(' ', '')}-{datetime.now().strftime('%H%M')}"
                cur.execute(
                    """
                    INSERT INTO cohorts (code, name, department, headcount, shift_pattern, rotation_level, description, survey_token, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        code,
                        name,
                        data.get("department", "General"),
                        max(1, int(data.get("headcount", 10))),
                        data.get("shift_pattern", "Jornada completa (8 h)"),
                        data.get("rotation_level", "Sin rotación"),
                        data.get("description", ""),
                        token,
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/tasks":
                cur.execute(
                    """
                    INSERT INTO tasks (cohort_id, name, duration_min, frequency_desc, posture_summary, rotation_notes)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data["cohort_id"]),
                        data["name"].strip(),
                        max(5, int(data.get("duration_min", 60))),
                        data.get("frequency_desc", "Habitual"),
                        data.get("posture_summary", ""),
                        data.get("rotation_notes", ""),
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/surveys":
                cur.execute(
                    """
                    INSERT INTO surveys (cohort_id, tenure, shift, daily_hours, effective_rotation, symptoms_json, exposures_json, open_pain_tasks, open_proposals, submitted_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data["cohort_id"]),
                        data.get("tenure", "2–5 años"),
                        data.get("shift", "Mañana"),
                        float(data.get("daily_hours", 8.0)),
                        1 if data.get("effective_rotation") else 0,
                        json.dumps(data.get("symptoms", {})),
                        json.dumps(data.get("exposures", {})),
                        (data.get("open_pain_tasks") or "").strip(),
                        (data.get("open_proposals") or "").strip(),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/technical-evals":
                cbt = round(max(0.0, min(100.0, float(data.get("normalized_cbt", 0.0)))), 1)
                sem = data.get("semaphore") or semaphore_from_score(cbt)
                cur.execute(
                    """
                    INSERT INTO technical_evals (cohort_id, task_name, method, inputs_json, result_summary, normalized_cbt, semaphore, evaluator, evaluated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data["cohort_id"]),
                        data.get("task_name", "Tarea principal del puesto"),
                        data["method"],
                        json.dumps(data.get("inputs", {})),
                        data["result_summary"],
                        cbt,
                        sem,
                        data.get("evaluator", "Equipo Técnico PRL"),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/causes":
                cur.execute(
                    """
                    INSERT INTO root_causes (cohort_id, task_name, priority_factor, vector_6m, why_chain, root_cause, workshop_proposal, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data["cohort_id"]),
                        data.get("task_name", "General del colectivo"),
                        data.get("priority_factor", ""),
                        data.get("vector_6m", "M1. Diseño del Puesto y Espacio"),
                        data.get("why_chain", ""),
                        data.get("root_cause", ""),
                        data.get("workshop_proposal", ""),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/actions":
                icpe_pre = float(data.get("icpe_pre", 60.0))
                icpe_post = data.get("icpe_post")
                icpe_post_val = float(icpe_post) if icpe_post not in (None, "") else None
                val_pct = data.get("worker_validation_pct")
                val_pct_int = int(val_pct) if val_pct not in (None, "") else None
                cur.execute(
                    """
                    INSERT INTO action_plans (
                        cohort_id, cause_ref, measure_title, stop_level, estimated_reduction_pct,
                        viability, cost_estimate, responsible, due_date, status,
                        icpe_pre, icpe_post, worker_validation_pct, no_new_risks, notes
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        int(data["cohort_id"]),
                        data.get("cause_ref", "Factor prioritario"),
                        data["measure_title"].strip(),
                        data.get("stop_level", "T - Ingeniería"),
                        int(data.get("estimated_reduction_pct", 65)),
                        data.get("viability", "Alta"),
                        data.get("cost_estimate", "Por presupuestar"),
                        data.get("responsible", "Dirección / PRL"),
                        data.get("due_date", today),
                        data.get("status", "Propuesta"),
                        icpe_pre,
                        icpe_post_val,
                        val_pct_int,
                        1 if data.get("no_new_risks", True) else 0,
                        data.get("notes", ""),
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/leads":
                cur.execute(
                    """
                    INSERT INTO leads_orders (contact_name, organization, email, plan_selected, estimated_mrr, one_off_eur, status, notes, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        (data.get("contact_name") or "").strip(),
                        (data.get("organization") or "").strip(),
                        (data.get("email") or "").strip(),
                        data.get("plan_selected", "Licencia Pro Consultor (59 €/mes)"),
                        float(data.get("estimated_mrr", 59.0)),
                        float(data.get("one_off_eur", 0.0)),
                        data.get("status", "Nuevo Lead Web"),
                        (data.get("notes") or "").strip(),
                        today,
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/licenses":
                org_name = (data.get("org_name") or "").strip()
                if not org_name:
                    return self._send_json({"error": "El nombre de la entidad licenciataria es obligatorio"}, status=400)
                tier = (data.get("plan_tier") or "PRO").strip().upper()
                seats = max(1, min(999, int(data.get("max_seats", 3))))
                exp_ymd = (data.get("expires_ymd") or "2027-12-31").strip()
                lkey = security_shield.generate_license_key(org_name, tier, seats, exp_ymd)
                can_id = security_shield.generate_canary_fingerprint(lkey, org_name)
                cur.execute(
                    """
                    INSERT INTO licenses (org_name, plan_tier, license_key, canary_id, max_seats, expires_ymd, is_active, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
                    """,
                    (org_name, tier, lkey, can_id, seats, exp_ymd, today),
                )
                cur.execute(
                    "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                    ("LICENSE_ISSUED", self._client_ip(), f"Emitida licencia HMAC {lkey} para {org_name}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
                )
                conn.commit()
                return self._send_json(build_full_state(), status=201)

            if path == "/api/licenses/toggle":
                lid = int(data.get("id", 0))
                row = cur.execute("SELECT * FROM licenses WHERE id = ?", (lid,)).fetchone()
                if not row:
                    return self._send_json({"error": "Licencia no encontrada"}, status=404)
                new_state = 0 if row["is_active"] else 1
                cur.execute("UPDATE licenses SET is_active = ? WHERE id = ?", (new_state, lid))
                cur.execute(
                    "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                    (
                        "LICENSE_REVOKED" if new_state == 0 else "LICENSE_REACTIVATED",
                        self._client_ip(),
                        f"Licencia {row['license_key']} ({row['org_name']}) -> {'ACTIVA' if new_state else 'REVOCADA'}",
                        datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    ),
                )
                conn.commit()
                return self._send_json(build_full_state())

            if path == "/api/verify-license":
                lkey = (data.get("license_key") or "").strip()
                org_name = (data.get("org_name") or "").strip()
                res = security_shield.verify_license_key(lkey, org_name)
                db_row = cur.execute("SELECT is_active FROM licenses WHERE license_key = ?", (lkey,)).fetchone()
                if res["valid"] and db_row and not db_row["is_active"]:
                    res = {"valid": False, "reason": "Clave auténtica pero REVOCADA por falta de pago o uso compartido indebido"}
                if not res["valid"]:
                    cur.execute(
                        "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                        ("INVALID_KEY_CHECK", self._client_ip(), f"Fallo verificando clave '{lkey[:28]}': {res['reason']}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
                    )
                    conn.commit()
                return self._send_json(res)

            if path == "/api/verify-seal":
                ok = security_shield.verify_report_seal(
                    data.get("company_name", ""),
                    data.get("cohort_code", ""),
                    float(data.get("icpe_score", 0.0)),
                    data.get("license_key", ""),
                    data.get("issued_date", ""),
                    data.get("seal_code", ""),
                )
                return self._send_json({
                    "valid": ok,
                    "message": "Sello criptográfico SHA-256 AUTÉNTICO: Informe emitido sin alteraciones." if ok else "ALERTA: El sello NO coincide (posible informe falsificado, copiado o manipulado).",
                })

            if path == "/api/security-event":
                ok_rl, _ = RATE_LIMITER.allow(f"{self._client_ip()}:sec_evt", limit=25, window_sec=60)
                if ok_rl:
                    cur.execute(
                        "INSERT INTO security_events (event_type, client_ip, detail, created_at) VALUES (?, ?, ?, ?)",
                        (
                            (data.get("event_type") or "CLIENT_GUARD")[:40],
                            self._client_ip(),
                            (data.get("detail") or "Intento de inspección/copia bloqueado en navegador")[:220],
                            datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                        ),
                    )
                    conn.commit()
                return self._send_json({"ok": True})

            return self._send_json({"error": "Ruta POST no reconocida"}, status=404)
        finally:
            conn.close()

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/study":
            data = self._read_json()
            conn = get_conn()
            conn.execute(
                """
                UPDATE study_info
                SET company_name = ?, cif_sector = ?, work_center = ?, evaluator_name = ?, evaluator_credential = ?, min_anon_responses = ?
                WHERE id = 1
                """,
                (
                    data.get("company_name", ""),
                    data.get("cif_sector", ""),
                    data.get("work_center", ""),
                    data.get("evaluator_name", ""),
                    data.get("evaluator_credential", ""),
                    max(2, int(data.get("min_anon_responses", 3))),
                ),
            )
            conn.commit()
            conn.close()
            return self._send_json(build_full_state())
        return self._send_json({"error": "Ruta PUT no reconocida"}, status=404)

    def do_PATCH(self):
        parsed = urllib.parse.urlparse(self.path)
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) == 3 and parts[0] == "api" and parts[1] == "actions":
            aid = int(parts[2])
            data = self._read_json()
            conn = get_conn()
            row = conn.execute("SELECT * FROM action_plans WHERE id = ?", (aid,)).fetchone()
            if not row:
                conn.close()
                return self._send_json({"error": "Medida no encontrada"}, status=404)
            status = data.get("status", row["status"])
            icpe_post = data.get("icpe_post", row["icpe_post"])
            icpe_post_val = float(icpe_post) if icpe_post not in (None, "") else None
            val_pct = data.get("worker_validation_pct", row["worker_validation_pct"])
            val_pct_int = int(val_pct) if val_pct not in (None, "") else None
            no_new = 1 if data.get("no_new_risks", bool(row["no_new_risks"])) else 0
            notes = data.get("notes", row["notes"])
            conn.execute(
                """
                UPDATE action_plans
                SET status = ?, icpe_post = ?, worker_validation_pct = ?, no_new_risks = ?, notes = ?
                WHERE id = ?
                """,
                (status, icpe_post_val, val_pct_int, no_new, notes, aid),
            )
            conn.commit()
            conn.close()
            return self._send_json(build_full_state())
        return self._send_json({"error": "Ruta PATCH no reconocida"}, status=404)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        parts = [p for p in parsed.path.split("/") if p]
        table_map = {
            "cohorts": "cohorts",
            "tasks": "tasks",
            "technical-evals": "technical_evals",
            "causes": "root_causes",
            "actions": "action_plans",
            "leads": "leads_orders",
            "licenses": "licenses",
        }
        if len(parts) == 3 and parts[0] == "api" and parts[1] in table_map:
            item_id = int(parts[2])
            tbl = table_map[parts[1]]
            conn = get_conn()
            conn.execute(f"DELETE FROM {tbl} WHERE id = ?", (item_id,))
            conn.commit()
            conn.close()
            return self._send_json(build_full_state())
        return self._send_json({"error": "Ruta DELETE no reconocida"}, status=404)


def main():
    init_db(force_reset=False)
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), PrismaErgoHandler)
    print(f"PRISMA-ERGO Suite escuchando en http://0.0.0.0:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
