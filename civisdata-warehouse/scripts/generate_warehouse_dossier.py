#!/usr/bin/env python3
"""
Generador del Documento Oficial (.docx):
CIVISDATA WAREHOUSE® — Inventario de las 4 Apps, Arquitectura del Banco Central de Datos Objetivos,
Política de Retención Híbrida RGPD y Escala de Acción -> Consecuencia -> Propuesta de Sanción por Reincidencia.
"""

import os
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT_PATH = "/home/user/civisdata-warehouse/docs/Banco_Central_Datos_Inventario_4_Apps_y_Protocolo_Sancionador.docx"

NAVY = RGBColor(15, 23, 42)
AMBER_DARK = RGBColor(180, 83, 9)
SLATE = RGBColor(71, 85, 105)


def set_cell_bg(cell, hex_color: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def add_styled_table(doc: Document, headers: list[str], rows: list[list[str]], header_hex: str = "0F172A"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"

    for i, h in enumerate(headers):
        c = table.rows[0].cells[i]
        c.text = ""
        r = c.paragraphs[0].add_run(h)
        r.bold = True
        r.font.size = Pt(9)
        r.font.color.rgb = RGBColor(255, 255, 255)
        set_cell_bg(c, header_hex)

    for r_idx, row in enumerate(rows):
        bg = "F8FAFC" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row):
            cell = table.rows[r_idx + 1].cells[c_idx]
            cell.text = ""
            r = cell.paragraphs[0].add_run(val)
            r.font.size = Pt(8.8)
            r.font.color.rgb = NAVY
            if c_idx == 0:
                r.bold = True
            set_cell_bg(cell, bg)
    doc.add_paragraph()


def build_doc():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    doc = Document()

    for s in doc.sections:
        s.top_margin = Cm(2.0)
        s.bottom_margin = Cm(2.0)
        s.left_margin = Cm(2.0)
        s.right_margin = Cm(2.0)

    p_top = doc.add_paragraph()
    p_top.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_top = p_top.add_run("CONSOLA INDEPENDIENTE DE ALMACÉN OBJETIVO, ESTADÍSTICA Y REINCIDENCIA")
    r_top.bold = True
    r_top.font.size = Pt(10)
    r_top.font.color.rgb = AMBER_DARK

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run(
        "CIVISDATA WAREHOUSE® v1.0\n"
        "Inventario de las 4 Apps, Retención Legal RGPD y Protocolo de Acción → Consecuencia → Propuesta de Sanción"
    )
    r_title.bold = True
    r_title.font.size = Pt(19)
    r_title.font.color.rgb = NAVY

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_sub = p_sub.add_run(
        "Conectado en vivo a SONOKALMA®, CIVISWORK®, BIDELAGUN® y PRISMA-ERGO® (Exenta de sanción)\nDiciembre 2026"
    )
    r_sub.font.size = Pt(10.5)
    r_sub.font.color.rgb = SLATE

    doc.add_paragraph()

    # 1. Inventario Completo de las 4 Apps construidas
    h1 = doc.add_heading("1. Inventario Completo de las Aplicaciones Construidas y su Régimen de Consecuencia", level=1)
    h1.runs[0].font.color.rgb = NAVY
    doc.add_paragraph(
        "A continuación se detalla el catálogo completo de las 4 soluciones funcionales desarrolladas en el espacio de trabajo, "
        "distinguiendo con rigor jurídico las tres aplicaciones donde la reiteración de conductas lesivas activa propuestas "
        "escalonadas de medida correctora o sanción, frente a la aplicación de Ergonomía Participativa (PRISMA-ERGO®), donde "
        "queda bloqueado por diseño cualquier enfoque punitivo:"
    )

    add_styled_table(
        doc,
        ["Aplicación y Ruta", "Datos Objetivos Retenidos", "¿Régimen Sancionador?", "Órgano con Competencia Legal Real"],
        [
            [
                "1. SONOKALMA®\n(/sonokalma y /civiskalma-platform)",
                "Promedios y picos dB por turno, telemetría de Nodos Satélite, Luces Verdes Fair Play y focos de convivencia LOPIVI.",
                "SÍ · ESCALONADO (1º Pedagógico → 2º Convivencia → 3º Propuesta Medida Correctora/Sanción).",
                "Dirección del Centro Escolar, Comisión de Convivencia o Comité Disciplinario de Deporte Escolar.",
            ],
            [
                "2. CIVISWORK®\n(/civiskalma-platform · enterprise)",
                "Picos de gritos en salas/mostradores, categorías de hostilidad escrita/verbal (RAM purgada) y alertas SOS Silencioso.",
                "SÍ · ESCALONADO (1º Preventivo → 2º Cautelar → 3º Propuesta Exp. Disciplinario ET o Sanción Civismo).",
                "Dirección de RRHH, Servicio Jurídico Municipal/Sanitario o Inspección de Trabajo (ITSS).",
            ],
            [
                "3. BIDELAGUN®\n(/civiskalma-platform · public_safety)",
                "Disparos SOS 1s, Safe Word, PIN de Coacción 9999, geolocalización de puntos calientes y sellos forenses E2EE SHA-256.",
                "SÍ · ESCALONADO (1º Punto Morado → 2º Admisión/Expulsión → 3º Atestado Policial/Penal).",
                "Policía Local, Ertzaintza / Fuerzas de Seguridad, Autoridad Judicial y Alcaldía.",
            ],
            [
                "4. PRISMA-ERGO® v2.1\n(/prisma-ergo)",
                "36 encuestas de síntomas TME, evaluación biomecánica de 12 tareas (ICPE) y planes participativos de mejora de puestos.",
                "NO · EXENTA AL 100% (Bloqueo por código y por restricción SQL CHECK).",
                "Grupo Ergo y Servicio de Prevención (Única consecuencia: rediseño técnico u organizativo del puesto).",
            ],
        ],
    )

    # 2. Escalera Acción -> Consecuencia -> Propuesta de Sanción
    h2 = doc.add_heading("2. Escalera de Acción → Consecuencia → Propuesta Orientativa de Sanción (Sin Usurpar Competencias)", level=1)
    h2.runs[0].font.color.rgb = NAVY
    doc.add_paragraph(
        "El software cumple escrupulosamente el principio de reserva competencial: CIVISDATA WAREHOUSE® aporta la prueba "
        "objetiva inalterable (decibelios medidos, reiteración temporal, marcas de tiempo UTC y hashes SHA-256) y formula una "
        "propuesta técnica orientativa, dejando siempre la instrucción, el trámite de audiencia y la resolución sancionadora en "
        "manos del órgano legalmente habilitado:"
    )

    add_styled_table(
        doc,
        ["Escalón", "Umbral Objetivo", "SONOKALMA® (Educación/Deporte)", "CIVISWORK® (Laboral/Mostrador)", "BIDELAGUN® (Puntos Morados/Noche)"],
        [
            [
                "Escalón 1\n(Preventivo)",
                "1.ª incidencia leve o moderada",
                "Micro-pausa 60s, mediación en mesa/aula y refuerzo de Luz Verde.",
                "Aviso disuasorio en pantalla (OIT C190), pausa 60s y guía CNV.",
                "Despacho inmediato Punto Morado (<2 min) y acompañamiento seguro.",
            ],
            [
                "Escalón 2\n(Corrector)",
                "2.ª repetición en mismo foco / EXP-*",
                "Intervención Coordinación LOPIVI, aviso a familias o apercibimiento a grada/club.",
                "Comisión Protocolo Anti-Acoso, separación cautelar o atención acompañada.",
                "Expulsión preventiva del local/recinto adherido (Derecho de admisión).",
            ],
            [
                "Escalón 3\n(Propuesta Sanción)",
                "3+ repeticiones o Gravedad 3 / Coacción",
                "Propuesta a Dirección/Comité: suspensión acceso a grada a adultos o medida correctora Decreto Convivencia.",
                "Propuesta a RRHH/Jurídico: expediente disciplinario falta muy grave (Art. 54 ET) o sanción Ley 4/2015 / Civismo.",
                "Entrega de Cadena de Custodia SHA-256 a Policía/Juzgado para atestado penal (LO 10/2022) y sanción al local.",
            ],
        ],
        header_hex="991B1B",
    )

    # 3. Seudonimización y Plazos Legales de Retención
    h3 = doc.add_heading("3. Modelo de Seudonimización (EXP-*) y Política de Retención Híbrida RGPD", level=1)
    h3.runs[0].font.color.rgb = NAVY
    doc.add_paragraph(
        "1. Detección de reincidencia sin listas negras ilegales (RGPD Art. 4.5 y Art. 32): El almacén vincula hechos repetidos "
        "mediante zonas físicas o códigos de expediente seudonimizados (ej. EXP-EDU-2026-014, EXP-PRL-2026-009, EXP-MOR-2026-004). "
        "La correspondencia nominativa, cuando exista un procedimiento abierto, permanece exclusivamente en el libro físico o "
        "registro restringido del Director/a del Centro, Dirección de RRHH o Atestado Policial."
    )
    doc.add_paragraph(
        "2. Retención legal híbrida y bloqueo (LOPDGDD Art. 32): El detalle operativo se purga al vencer el plazo legal de cada "
        "sector (fin de curso escolar en Educación; 4 años de prescripción LISOS Art. 4 en PRL; 30-90 días sin denuncia en "
        "Seguridad Nocturna o bloqueo forense hasta firmeza judicial si media denuncia; 5 años LPRL en Ergonomía), mientras que "
        "la serie estadística agregada 100% anónima se conserva de forma indefinida para evaluar políticas públicas plurianuales."
    )

    doc.save(OUT_PATH)
    print(f"Documento generado en: {OUT_PATH}")


if __name__ == "__main__":
    build_doc()
