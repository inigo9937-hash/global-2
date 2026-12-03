#!/usr/bin/env python3
"""
Generador del Dossier Metodológico, Legal, Arquitectónico y Comercial Multi-Vertical (.docx)
CIVISKALMA SUITE® v3.0: SONOKALMA® (Educación y Jantokis) + CIVISWORK® (Anti-Mobbing y Puntos Laborales)
"""

import os
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT_PATH = "/home/user/civiskalma-platform/docs/Dossier_Triple_SONOKALMA_CIVISWORK_y_BIDELAGUN_PuntosMorados.docx"

NAVY = RGBColor(15, 23, 42)
BLUE = RGBColor(30, 64, 175)
TEAL = RGBColor(13, 148, 136)
SLATE = RGBColor(71, 85, 105)


def set_cell_bg(cell, hex_color: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def add_heading_styled(doc: Document, text: str, level: int = 1):
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.name = "Calibri"
        run.font.color.rgb = NAVY if level == 1 else BLUE
    return h


def add_styled_table(doc: Document, headers: list[str], rows: list[list[str]], header_hex: str = "1E3A8A"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"

    hdr_cells = table.rows[0].cells
    for i, title in enumerate(headers):
        hdr_cells[i].text = ""
        p = hdr_cells[i].paragraphs[0]
        r = p.add_run(title)
        r.bold = True
        r.font.size = Pt(9.5)
        r.font.color.rgb = RGBColor(255, 255, 255)
        set_cell_bg(hdr_cells[i], header_hex)

    for row_idx, row_data in enumerate(rows):
        cells = table.rows[row_idx + 1].cells
        bg = "F8FAFC" if row_idx % 2 == 1 else "FFFFFF"
        for col_idx, val in enumerate(row_data):
            cells[col_idx].text = ""
            p = cells[col_idx].paragraphs[0]
            r = p.add_run(val)
            r.font.size = Pt(9)
            r.font.color.rgb = NAVY
            if col_idx == 0:
                r.bold = True
            set_cell_bg(cells[col_idx], bg)

    doc.add_paragraph()


def build_dossier():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    doc = Document()

    for section in doc.sections:
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.1)
        section.right_margin = Cm(2.1)

    # Portada Ejecutiva
    p_tag = doc.add_paragraph()
    p_tag.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_tag = p_tag.add_run("ARQUITECTURA MULTI-VERTICAL CON NÚCLEO COMPARTIDO (CORE + PLUGINS)")
    r_tag.bold = True
    r_tag.font.size = Pt(10)
    r_tag.font.color.rgb = TEAL

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run(
        "CIVISKALMA SUITE® v4.0 · ECOSISTEMA DE 3 VERTICALES\n"
        "SONOKALMA® (Educación) + CIVISWORK® (PRL) + BIDELAGUN® (Puntos Morados e Igualdad)"
    )
    r_title.bold = True
    r_title.font.size = Pt(21)
    r_title.font.color.rgb = NAVY

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_sub = p_sub.add_run(
        "Metodología Documentada, Marco Legal RGPD/LPRL/OIT-190, Arquitectura React + TypeScript + Supabase,\n"
        "Estrategia de Venta Cruzada B2B/B2G y Blindaje Técnico Anti-Clonación\n"
        "Diciembre 2026"
    )
    r_sub.font.size = Pt(11)
    r_sub.font.color.rgb = SLATE

    doc.add_paragraph()

    # 1. Resumen Ejecutivo
    add_heading_styled(doc, "1. Del Semáforo del Jantoki al Punto Laboral Anti-Mobbing: Visión Estratégica", 1)
    doc.add_paragraph(
        "CIVISKALMA SUITE® v3.0 materializa el traslado directo de la tecnología preventiva validada en comedores escolares "
        "(Jantokis) y aulas hacia los puntos críticos del entorno laboral (mostradores de atención ciudadana, centros sanitarios, "
        "salas de reuniones, oficinas abiertas y canales digitales internos) para prevenir de forma primaria el acoso laboral "
        "(mobbing), la violencia verbal de terceros y el deterioro psicosocial."
    )
    doc.add_paragraph(
        "En lugar de mantener dos programas separados con doble coste de mantenimiento, se ha implementado una Arquitectura "
        "Multi-Vertical con Núcleo Compartido (Core Engine + Vertical Plugins) donde el 80% del motor técnico (procesado Web Audio "
        "en RAM, puente de Nodos Micrófono Satélite sin grabación, motor NLP local, agregación estadística y sellado PDF HMAC-SHA256) "
        "es único, y el 20% superior adapta automáticamente la interfaz, el lenguaje y las salvaguardas jurídicas según el campo "
        "vertical_type ('education' vs 'enterprise') de la entidad conectada."
    )

    add_styled_table(
        doc,
        ["Dimensión", "Vertical Educación: SONOKALMA®", "Vertical Laboral PRL: CIVISWORK®"],
        [
            ["Espacios Diana", "Aulas Infantil/Primaria, Comedores (Jantokis) y Polideportivos de Deporte Base.", "Mostradores Atención Ciudadana, Urgencias, Salas de Reunión, Despachos y Open Office."],
            ["Interfaz Visual", "Gamificada y pedagógica: 6 Mesas de colores, Globo Aerostático, Bosque y Estadio.", "Sobria, institucional y disuasoria: Monitor Corporativo Convenio 190 OIT + SOS Silencioso."],
            ["Puente Nodos Satélite", "Móvil de monitora en esquina/lavabos envía dB a TV del comedor sin micro.", "Móvil/tablet tras mampara o en despacho cerrado envía dB y alertas al Monitor PRL."],
            ["Prevención Escrita", "No aplica en aula infantil.", "Copiloto local textAnalyzer + AssertiveRewriter (CNV) para correos, Teams y órdenes."],
            ["Escudo Verbal RAM", "BLOQUEADO POR CÓDIGO (Protección absoluta del menor AEPD / EU AI Act).", "OPT-IN CON CARTEL PRL: detecta insultos/coacciones en RAM y purga los bytes en <50 ms."],
            ["Normativa Eje", "LOPIVI 8/2021, OMS Ruido Escolar, RGPD Art. 8 y LOPDGDD Art. 7.", "Ley 31/1995 LPRL, Criterio Técnico ITSS 104/2021, NTP 854/476 INSST y Convenio 190 OIT."],
        ],
    )

    # 2. Metodología Anti-Mobbing en Puntos Laborales
    add_heading_styled(doc, "2. Metodología Integral Anti-Mobbing y Violencia Verbal en Puntos Laborales (CIVISWORK®)", 1)
    doc.add_paragraph(
        "Conforme a la Nota Técnica de Prevención NTP 854 y NTP 476 del INSST, el mobbing rara vez comienza con una agresión física; "
        "se gesta mediante micro-hostilidades repetidas: gritos normalizados en reuniones a puerta cerrada, órdenes humillantes por "
        "escrito, sarcasmo pasivo-agresivo continuado o desprotección en ventanillas de atención al público. CIVISWORK® actúa en "
        "prevención primaria sobre cuatro barreras simultáneas sin vulnerar jamás la intimidad:"
    )

    barriers = [
        ("Barrera 1 — Disuasión Ambiental en Mostradores y Salas de Reunión: ",
         "Cuando el motor acústico (con filtro pasa-banda vocal 1000–3400 Hz e histéresis antipicos de 4 s) detecta gritos o tono intimidatorio sostenido, el Monitor Institucional cambia de Verde a Ámbar y Rojo proyectando el aviso oficial de Tolerancia Cero (Convenio 190 OIT) y facultando la pausa reglamentaria."),
        ("Barrera 2 — Nodos Micrófono Satélite y Botón SOS Silencioso: ",
         "En mostradores con mampara de cristal o despachos sin micrófono en la pantalla, cualquier móvil corporativo vinculado por QR actúa como sensor satélite de decibelios e incorpora un Botón SOS Silencioso para solicitar presencia inmediata de RRHH o Seguridad sin exponer a la víctima."),
        ("Barrera 3 — Copiloto Asertivo Anti-Mobbing en Comunicaciones Escritas: ",
         "El módulo local textAnalyzer.ts + AssertiveRewriter.ts audita en la propia memoria RAM del navegador borradores de correos, mensajes de Teams/Slack o instrucciones urgentes, detectando 5 familias de riesgo (insulto directo, humillación jerárquica NTP 854, coacción/amenaza ITSS 104/2021, agresividad pasiva NTP 476 y grito tipográfico) y proponiendo al instante una reescritura basada en Comunicación No Violenta."),
        ("Barrera 4 — Bitácora Psicosocial Anónima para Inspección de Trabajo (ITSS 104/2021): ",
         "Registra exclusivamente zona/departamento, canal ('acoustic', 'speech_keyword', 'text_chat', 'silent_sos'), severidad 1..3 y medida organizativa adoptada, acreditando diligencia preventiva real ante la Inspección de Trabajo sin crear listas negras ni ficheros de datos personales."),
    ]
    for title_b, body_b in barriers:
        p = doc.add_paragraph(style="List Bullet")
        r1 = p.add_run(title_b)
        r1.bold = True
        p.add_run(body_b)

    # 3. Arquitectura Técnica React + TS + Supabase
    add_heading_styled(doc, "3. Arquitectura Técnica Modular (Core Engine + Vertical Plugins + Supabase)", 1)
    doc.add_paragraph(
        "La plataforma está construida en `/home/user/civiskalma-platform/` siguiendo estrictamente el patrón de ingeniería "
        "Core + Plugins en React 18 y TypeScript estricto (`tsc --noEmit`), respaldada por un esquema relacional unificado en "
        "PostgreSQL (Supabase con Row-Level Security) y espejo transaccional en SQLite:"
    )

    add_styled_table(
        doc,
        ["Módulo / Ruta", "Responsabilidad Técnica", "Garantía de Privacidad y Seguridad"],
        [
            ["src/core/audio/useAcousticEngine.ts", "Web Audio API, Biquad Bandpass vocal, EMA + histéresis y receptor de Nodos Satélite.", "Nunca instancia MediaRecorder ni vuelca buffers PCM a disco o red."],
            ["src/core/audio/useSpeechDetector.ts", "Web Speech API efímera en RAM con purga inmediata (<50 ms) tras clasificar patrón.", "Bloqueado por código en vertical 'education'; exige cartel PRL en 'enterprise'."],
            ["src/core/nlp/textAnalyzer.ts", "Clasificador léxico-contextual de hostilidad y mobbing (NTP 854 / OIT C190).", "Ejecución 100% cliente; ningún carácter del mensaje sale por red."],
            ["src/verticals/education/*", "Plugin SONOKALMA: 6 Mesas Jantoki, Globo, Bosque, Estadio y Libro LOPIVI.", "Cero nombres de alumnado; sólo métricas cooperativas por mesa/zona."],
            ["src/verticals/enterprise/*", "Plugin CIVISWORK: Monitor Disuasorio, SOS Silencioso y AssertiveRewriter.ts.", "Alineado con LPRL Art. 16 y Criterio Técnico ITSS 104/2021."],
            ["supabase/migrations/001_*.sql", "Tablas unificadas: organizations, workspaces, monitoring_sessions, incident_events.", "Políticas RLS por tenant + restricción CHECK sin columnas de texto libre sensible."],
        ],
        header_hex="0F766E",
    )

    # 4. Estrategia Comercial de Venta Cruzada y Blindaje IP
    add_heading_styled(doc, "4. Modelo de Negocio B2B/B2G: Venta Cruzada y Blindaje Anti-Copia", 1)
    doc.add_paragraph(
        "El mayor multiplicador financiero de CIVISKALMA SUITE® es la Venta Cruzada (Cross-Selling) institucional: en una misma "
        "reunión con un Ayuntamiento, Diputación, Fundación o Grupo Hospitalario/Educativo, se comercializa SONOKALMA® para sus "
        "colegios/comedores municipales (490 €/año por centro) y CIVISWORK® para sus oficinas de Atención Ciudadana, Servicios "
        "Sociales y Recursos Humanos (890 €/año por sede), aplicando un 15% de bonificación por Pack Multi-Vertical y manteniéndose "
        "por debajo del umbral de 15.000 € (IVA excl.) del Contrato Menor (Art. 118 LCSP) para adjudicación directa sin licitación larga."
    )

    add_styled_table(
        doc,
        ["Paquete Comercial", "Público Objetivo", "Tarifa SaaS Anual", "Encaje de Compra Rápida"],
        [
            ["SONOKALMA® Educación", "CEIP, Ikastolas, Colegios Concertados y Empresas de Catering Escolar.", "490 € / año / centro", "Fondos Convivencia LOPIVI / AMPA / Presupuesto Comedor."],
            ["CIVISWORK® Empresa PRL", "Pymes, Sedes Corporativas, Servicios de Prevención Ajenos y Propios.", "890 € / año / sede", "Presupuesto obligatorio PRL Psicosocial (Evita sanciones LISOS 49.180 €+)."],
            ["Pack Municipal Dual", "Ayuntamientos (4 Colegios + 3 Sedes Atención Ciudadana/Servicios Sociales).", "3.935 € / año (-15% incl.)", "Adjudicación directa por Contrato Menor (< 15.000 € Art. 118 LCSP)."],
        ],
    )

    doc.add_paragraph(
        "Blindaje Intelectual y Anti-Clonación Activo: (1) Compilación y minificación del código fuente TypeScript en bundle cerrado "
        "(`public/assets/app.bundle.js`); (2) Claves de licencia firmadas con HMAC-SHA256 (`security_shield.py`) vinculadas al nombre "
        "exacto de la entidad; (3) Huella forense canaria (`WM-XXXX`) visible en pie de pantalla e informes PDF para rastrear fugas; "
        "y (4) Sellado criptográfico de autenticidad en cada Acta LOPIVI o Informe Psicosocial ITSS emitido."
    )

    # 5. Luz Verde Activa y Liga Escolar de Fair Play
    add_heading_styled(doc, "5. Innovación Pedagógica y Viral: Luz Verde Activa y Liga Escolar de Fair Play", 1)
    doc.add_paragraph(
        "Un sistema que únicamente sanciona con luz roja acaba generando fatiga punitiva o rechazo ('el aparato policía'). Para "
        "superarlo, SONOKALMA® y CIVISWORK® incorporan el motor de Refuerzo Positivo Cooperativo (inspirado en marcos PBIS y en la "
        "Tarjeta Verde del deporte formativo): cada vez que un grupo demuestra una actitud prosocial —integrar a quien está solo en "
        "el Jantoki, aplaudir al rival, respetar al árbitro, mediar en calma o encadenar rachas de armonía acústica—, el Semáforo "
        "enciende un Destello Esmeralda de LUZ VERDE ACTIVA acompañado de una fanfarria armónica positiva."
    )

    add_styled_table(
        doc,
        ["Vía de Encendido de Luz Verde", "Cómo Funciona en la Plataforma", "Impacto en Liga y Clima"],
        [
            ["1. Automática por Racha Acústica", "Cada bloque sostenido de 45s en Zona Verde ininterrumpida dispara Luz Verde automática.", "+5 pts automáticos de constancia acústica colectiva."],
            ["2. Botón Directo en Semáforo / Mesas", "Docente o monitora premia en 1 clic a una Mesa del Jantoki, Aula o Equipo Laboral.", "+10 a +15 pts + Destello Esmeralda en pantalla grande."],
            ["3. Tarjeta Verde Móvil QR (Árbitro/Patio)", "Desde el móvil vinculado por QR en polideportivo o pasillo, enciende la pantalla remota.", "+15 pts Fair Play + Registro en Diploma Oficial."],
        ],
        header_hex="059669",
    )

    doc.add_paragraph(
        "Viabilidad Legal 100% Garantizada (LOPIVI Art. 29 y RGPD): La Liga Escolar de Fair Play puntúa exclusivamente colectivos "
        "(Mesas, Aulas, Colegios, Clubes de Eskola Kirola / Deporte Escolar o Equipos Laborales ENWHP), jamás nombres individuales "
        "de menores. Comercialmente genera un Efecto Red Institucional extraordinario: cuando un Ayuntamiento, Mancomunidad o "
        "Federación Deportiva Escolar patrocina la 'Liga Municipal de Luz Verde y Buen Trato', todos los colegios y polideportivos "
        "del municipio demandan conectarse simultáneamente bajo un único contrato marco."
    )

    # 6. Vertical 3: BIDELAGUN (Puntos Morados, Igualdad y Seguridad Nocturna)
    add_heading_styled(
        doc,
        "6. Tercera Vertical Integrada: BIDELAGUN® (Puntos Morados, Igualdad y Respuesta Rápida Nocturna)",
        1,
    )
    doc.add_paragraph(
        "Para cerrar el círculo de protección ciudadana las 24 horas, CIVISKALMA SUITE® v4.0 incorpora como tercera vertical "
        "oficial (`vertical_type = 'public_safety'`) la solución BIDELAGUN®, diseñada específicamente para Concejalías de Igualdad, "
        "Policía Local, Puntos Morados en fiestas patronales/festivales, redes de Comercio Seguro, transporte nocturno (Gautxori) "
        "y Campus Universitarios."
    )

    add_styled_table(
        doc,
        ["Capa Operativa BideLagun®", "Mecánica Técnica Implementada", "Salvaguarda de Seguridad y RGPD"],
        [
            [
                "1. Activación en 1s Sin Mirar Pantalla",
                "Triple pulsación rápida de botón físico/espacio (<1.2s), gesto de agitado (DeviceMotion), Safe Word en RAM (castellano/euskera) y Trayecto Acompañado con cuenta atrás.",
                "Escucha de palabra clave 100% efímera en RAM; no graba ni transmite nada mientras no se dispare la alerta.",
            ],
            [
                "2. Modo Sigilo + Doble PIN (1234 vs 9999)",
                "Pantalla negra aparente (Always-On 02:14). PIN 1234 cancela falsa alarma; PIN de Coacción 9999 finge apagar el móvil ante el agresor pero escala alerta crítica silenciosa.",
                "Autodestrucción inmediata de claves temporales al introducir PIN legítimo 1234 (Minimización RGPD).",
            ],
            [
                "3. Disuasión Temprana Activa",
                "Llamada Falsa realista con locución de voz ('Ama / Casa', 'Aita'), Sirena Disuasoria de 110 dB + flash estroboscópico y Mapa de Refugios (<300 m).",
                "Conecta en vivo Puntos Morados (140 m), Farmacias 24h, Gautxori a demanda y Comercios Seguros.",
            ],
            [
                "4. Centro Receptor + Custodia E2EE / 112",
                "Triangulación GPS cada 3s, monitor de audio ambiente Web Audio API, despacho de patrulla (<2 min) y pasarela directa 112 / SOS Deiak.",
                "Cifrado extremo a extremo AES-256-GCM y sellado forense SHA-256 cada 4s válido como prueba judicial.",
            ],
        ],
        header_hex="5B21B6",
    )

    doc.add_paragraph(
        "Sinergia Presupuestaria Municipal (Pack Triple B2G): Con BIDELAGUN® integrado en la misma arquitectura, un mismo "
        "Ayuntamiento puede financiar la plataforma combinando fondos del Pacto de Estado contra la Violencia de Género / Igualdad "
        "(990 €/año por zona/evento), Prevención de Riesgos Laborales (890 €/año) y Educación/Deporte Escolar (490 €/año), "
        "manteniendo la adjudicación directa mediante Contrato Menor (< 15.000 € IVA excl., Art. 118 LCSP)."
    )

    doc.save(OUT_PATH)
    print(f"Dossier generado correctamente en: {OUT_PATH}")


if __name__ == "__main__":
    build_dossier()
