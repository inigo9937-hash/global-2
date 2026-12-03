#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generador del Manual Metodológico y Guía de Propiedad Intelectual PRISMA-ERGO v1.0 (.docx)
y del Kit Operativo Automatizado PRISMA-ERGO (.xlsx).
Diseño 100 % original ("Clean-Room"), fundamentado en ciencia abierta y normativa pública.
"""

import os
import docx
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


def set_cell_bg(cell, hex_color: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table, border_color="CBD5E1"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="6" w:space="0" w:color="{border_color}"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="{border_color}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>'
        f'<w:left w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def add_callout(doc, title: str, body: str, bg_hex="EFF6FF", accent_hex="1D4ED8"):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_bg(cell, bg_hex)
    set_cell_margins(cell, top=140, bottom=140, left=200, right=180)
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:left w:val="single" w:sz="24" w:space="0" w:color="{accent_hex}"/>'
        f'<w:top w:val="none"/><w:right w:val="none"/><w:bottom w:val="none"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(4)
    r_title = p.add_run(title + "\n")
    r_title.bold = True
    r_title.font.name = "Calibri"
    r_title.font.size = Pt(11)
    r_title.font.color.rgb = RGBColor.from_string(accent_hex)
    r_body = p.add_run(body)
    r_body.font.name = "Calibri"
    r_body.font.size = Pt(10)
    r_body.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
    p_after = doc.add_paragraph()
    p_after.paragraph_format.space_before = Pt(0)
    p_after.paragraph_format.space_after = Pt(4)


def add_styled_table(doc, headers, rows, header_bg="0F172A", col_widths=None):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl)

    # Header
    hdr_cells = tbl.rows[0].cells
    for j, h_text in enumerate(headers):
        cell = hdr_cells[j]
        set_cell_bg(cell, header_bg)
        set_cell_margins(cell, top=110, bottom=110, left=120, right=120)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        run = p.add_run(h_text)
        run.bold = True
        run.font.name = "Calibri"
        run.font.size = Pt(9.5)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    # Rows
    for i, r_data in enumerate(rows):
        row_cells = tbl.rows[i + 1].cells
        bg = "F8FAFC" if i % 2 == 1 else "FFFFFF"
        for j, val in enumerate(r_data):
            cell = row_cells[j]
            # Special traffic light coloring if cell starts with [VERDE], [NARANJA], [ROJO], [MORADO]
            cell_bg = bg
            txt = str(val)
            txt_color = RGBColor(0x1E, 0x29, 0x3B)
            is_bold = (j == 0)
            if txt.startswith("[VERDE]"):
                cell_bg = "DCFCE7"
                txt = txt.replace("[VERDE]", "").strip()
                txt_color = RGBColor(0x16, 0x65, 0x34)
                is_bold = True
            elif txt.startswith("[NARANJA]"):
                cell_bg = "FEF3C7"
                txt = txt.replace("[NARANJA]", "").strip()
                txt_color = RGBColor(0x9A, 0x34, 0x12)
                is_bold = True
            elif txt.startswith("[ROJO]"):
                cell_bg = "FEE2E2"
                txt = txt.replace("[ROJO]", "").strip()
                txt_color = RGBColor(0x99, 0x1B, 0x1B)
                is_bold = True
            elif txt.startswith("[MORADO]"):
                cell_bg = "F3E8FF"
                txt = txt.replace("[MORADO]", "").strip()
                txt_color = RGBColor(0x6B, 0x21, 0xA8)
                is_bold = True

            set_cell_bg(cell, cell_bg)
            set_cell_margins(cell, top=90, bottom=90, left=120, right=120)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(txt)
            run.bold = is_bold
            run.font.name = "Calibri"
            run.font.size = Pt(9.2)
            run.font.color.rgb = txt_color

    if col_widths:
        for row in tbl.rows:
            for j, w in enumerate(col_widths):
                row.cells[j].width = Cm(w)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(4)
    return tbl


def build_manual_docx(out_path: str):
    doc = Document()

    # Page setup A4
    for section in doc.sections:
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.1)
        section.right_margin = Cm(2.1)

        # Header & Footer
        hdr = section.header.paragraphs[0]
        hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        r_hdr = hdr.add_run("MÉTODO PRISMA-ERGO v1.0  |  Ergonomía Participativa y Evaluación Técnica Híbrida (Diseño Original)")
        r_hdr.font.name = "Calibri"
        r_hdr.font.size = Pt(8.5)
        r_hdr.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

        ftr = section.footer.paragraphs[0]
        ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r_ftr = ftr.add_run("Documento Metodológico Original Libre de Derechos de Terceros — Basado en Normativa Pública y Ciencia Abierta")
        r_ftr.font.name = "Calibri"
        r_ftr.font.size = Pt(8.5)
        r_ftr.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

    # Base Normal style
    normal_style = doc.styles["Normal"]
    normal_style.font.name = "Calibri"
    normal_style.font.size = Pt(10.5)
    normal_style.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)
    normal_style.paragraph_format.line_spacing = 1.18
    normal_style.paragraph_format.space_after = Pt(6)

    def add_h1(text: str):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(16)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(16)
        r.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)
        # Bottom border under H1
        pPr = p._p.get_or_add_pPr()
        pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="12" w:space="4" w:color="0EA5E9"/></w:pBdr>')
        pPr.append(pBdr)
        return p

    def add_h2(text: str):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(12.5)
        r.font.color.rgb = RGBColor(0x03, 0x69, 0xA1)
        return p

    def add_bullet(bold_prefix: str, text: str):
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(3)
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.name = "Calibri"
        rb.font.size = Pt(10.2)
        rt = p.add_run(text)
        rt.font.name = "Calibri"
        rt.font.size = Pt(10.2)
        return p

    # ==================== PORTADA ====================
    cover_tbl = doc.add_table(rows=1, cols=1)
    cover_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    c_cell = cover_tbl.cell(0, 0)
    set_cell_bg(c_cell, "0F172A")
    set_cell_margins(c_cell, top=360, bottom=360, left=320, right=320)
    cp = c_cell.paragraphs[0]
    cp.paragraph_format.space_after = Pt(8)
    r_tag = cp.add_run("METODOLOGÍA PROPIA Y ESPECIFICACIÓN FUNCIONAL DE SOFTWARE  •  VERSIÓN 1.0\n\n")
    r_tag.bold = True
    r_tag.font.size = Pt(9.5)
    r_tag.font.color.rgb = RGBColor(0x38, 0xBD, 0xF8)

    r_main = cp.add_run("PRISMA-ERGO\n")
    r_main.bold = True
    r_main.font.size = Pt(28)
    r_main.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    r_sub = cp.add_run("Programa Integral y Sistemático de Mejora Activa en Ergonomía\n")
    r_sub.bold = True
    r_sub.font.size = Pt(14)
    r_sub.font.color.rgb = RGBColor(0xE2, 0xE8, 0xF0)

    r_desc = cp.add_run(
        "\nSistema híbrido de Ergonomía Participativa y Evaluación Técnica Normativa "
        "(MMC/NIOSH, RULA/REBA, PVD/Teletrabajo y Antropometría ISO 14738) diseñado bajo "
        "arquitectura «Clean-Room» 100 % libre de derechos de autor de terceros."
    )
    r_desc.font.size = Pt(10.5)
    r_desc.font.color.rgb = RGBColor(0x94, 0xA3, 0xB8)

    doc.add_paragraph()
    add_callout(
        doc,
        "Propósito de este documento",
        "Este manual define un método ergonómico participativo e híbrido completamente original (PRISMA-ERGO), "
        "junto con el análisis jurídico-técnico de Propiedad Intelectual que garantiza que ni tus documentos, ni tus "
        "cuestionarios, ni tu aplicación informática infrinjan derechos de autor ni marcas vinculadas a ERGOPAR "
        "(ISTAS-CCOO) ni a herramientas privativas de terceros.",
        bg_hex="F0F9FF",
        accent_hex="0284C7",
    )

    add_styled_table(
        doc,
        ["Atributo del Sistema", "Especificación Oficial PRISMA-ERGO v1.0"],
        [
            ["Denominación propuesta", "PRISMA-ERGO (Programa Integral y Sistemático de Mejora Activa en Ergonomía)"],
            ["Enfoque metodológico", "Híbrido convergente: Ergonomía Participativa + Evaluación Biomecánica y Normativa"],
            ["Instrumento participativo", "Encuesta original EPESO-9 (9 regiones anatómicas independientes + dosis porcentual)"],
            ["Motor de priorización", "Índice Compuesto de Prioridad Ergonómica (ICPE, escala continua 0–100, 4 niveles)"],
            ["Módulos técnicos integrados", "NIOSH (MMC), RULA, REBA, OWAS, ROSA, EPR, PVD/RD 488/1997, ISO 14738 + Goniómetro Digital"],
            ["Marco jurídico y normativo", "LPRL 31/1995, RD 39/1997, RD 487/1997, RD 488/1997, Ley 10/2021, RGPD / LOPDGDD"],
        ],
        col_widths=[5.5, 11.3],
    )

    doc.add_page_break()

    # ==================== SECCIÓN 1: BLINDAJE DE PROPIEDAD INTELECTUAL ====================
    add_h1("1. Blindaje de Propiedad Intelectual: Cómo crear una alternativa a ERGOPAR sin infringir derechos")

    p = doc.add_paragraph(
        "En el Derecho español y europeo —Texto Refundido de la Ley de Propiedad Intelectual (Real Decreto Legislativo "
        "1/1996, arts. 10 y 96.4), Directiva 2009/24/CE sobre protección jurídica de programas de ordenador y artículo "
        "9.2 del Acuerdo ADPIC/TRIPS—, el derecho de autor protege exclusivamente la expresión formal original "
        "(textos literales, redacción exacta de encuestas, maquetación, ilustraciones concretas y código fuente), "
        "pero NUNCA otorga monopolio sobre las ideas, los procedimientos preventivos, los métodos operativos, los "
        "conceptos matemáticos ni el cumplimiento de normas legales."
    )

    add_h2("1.1. Frontera legal exacta: Qué es libre vs. Qué está protegido en ERGOPAR")
    add_bullet(
        "Elementos de libre uso (Dominio Público, Ciencia Abierta y Ley): ",
        "1) El ciclo participativo de prevención (consulta y participación de los trabajadores exigida en los arts. 18 y "
        "33–39 de la Ley 31/1995 LPRL); 2) El marco conceptual científico de Ergonomía Participativa (PEF) publicado por "
        "Haines, Wilson, Vink y Koningsveld (Ergonomics, 2002); 3) La evaluación de síntomas osteomusculares por zonas "
        "anatómicas originada en el Cuestionario Nórdico Estandarizado de Kuorinka et al. (Applied Ergonomics, 1987); "
        "4) Las ecuaciones y algoritmos científicos publicados en revistas revisadas por pares (Ecuación NIOSH de Waters "
        "et al. 1993 —dominio público federal de EE. UU.—, RULA de McAtamney & Corlett 1993, REBA de Hignett & McAtamney "
        "2000) y las exigencias técnicas de los Reales Decretos 487/1997 y 488/1997 y normas ISO.",
    )
    add_bullet(
        "Elementos protegidos que NO deben copiarse de ERGOPAR V2.0: ",
        "1) El nombre «ERGOPAR», logotipos y jerga distintiva propia de su manual («Grupo Ergo», «Círculos de Prevención» "
        "como denominación específica de sus anexos); 2) La redacción literal y disposición gráfica de las 15 preguntas "
        "de su Anexo 5, su agrupación particular de 7 zonas y sus 4 tramos horarios concretos; 3) Sus fichas literales "
        "(Anexos 1 a 14) y su software propio alojado en ergopar.istas.net; 4) Sus reglas heurísticas particulares de "
        "corte (50 % / 20 % en daños y 30 % / 20 % en exposición).",
    )

    add_h2("1.2. Matriz de diferenciación «Clean-Room»: ERGOPAR V2.0 frente a PRISMA-ERGO")
    add_styled_table(
        doc,
        ["Dimensión", "Diseño de ERGOPAR V2.0 (A evitar copiar)", "Diseño Original PRISMA-ERGO v1.0 (100 % Propio)"],
        [
            [
                "Identidad y gobernanza",
                "Nombre «ERGOPAR», «Grupo Ergo» y «Círculos de Prevención».",
                "Nombre «PRISMA-ERGO», «Comisión Operativa de Ergonomía (COE)» y «Talleres de Co-Diseño Preventivo (TCP)».",
            ],
            [
                "Unidad organizativa",
                "Puesto / colectivo homogéneo básico vinculado a pregunta 5.",
                "Grupo de Exposición Similar (GES) con desglose cronometrado de tareas, frecuencias, rotaciones y turnos.",
            ],
            [
                "Mapa anatómico de síntomas",
                "7 zonas agrupadas (uniendo cuello-hombros-dorsal en una sola fila) con casillas binarias.",
                "9 regiones anatómicas independientes (estándar internacional Kuorinka) con Índice de Carga Sintomática (0–100).",
            ],
            [
                "Escala de exposición temporal",
                "4 tramos en horas absolutas (<30 min, 30m–2h, 2–4h, >4h), rígidos ante jornadas parciales o de 10–12 h.",
                "5 niveles por fracción porcentual de jornada efectiva (0 %, <25 %, 25–50 %, 50–75 %, >75 %), adaptable a cualquier turno.",
            ],
            [
                "Alcance de factores evaluados",
                "Centrado casi exclusivamente en posturas y cargas físicas auto-percibidas.",
                "Multidimensional (4 ejes): 1) Biomecánico, 2) Ambiental/Visual (luz, ruido, confort térmico), 3) Organizativo/Carga mental, 4) Individual/Antropométrico.",
            ],
            [
                "Algoritmo de priorización",
                "Umbrales dicotómicos fijos (50 %/20 % en daños; 30 %/20 % en riesgo) sin graduación continua.",
                "Fórmula matemática propia ICPE (0–100) con Semáforo Cuatricromático (Verde / Naranja / Rojo / Morado) y convergencia técnica.",
            ],
            [
                "Evaluación técnica objetiva",
                "No incorpora motores cuantitativos normativos.",
                "Integra motores algorítmicos NIOSH (MMC), RULA, REBA, Checklist cuantitativo PVD/Teletrabajo y Antropometría ISO 14738.",
            ],
            [
                "Análisis causal y plan de acción",
                "Fichas descriptivas en 5 bloques (Anexos 7–10) y eficacia subjetiva por tramos (Anexo 13).",
                "Matriz Sistémica 6M + 5 Porqués, Matriz STOP × Viabilidad y cálculo cuantitativo de Reducción de Riesgo (Delta RR % Pre vs. Post).",
            ],
        ],
        col_widths=[3.4, 6.4, 7.0],
    )

    add_callout(
        doc,
        "Recomendaciones jurídicas adicionales antes de lanzar a producción comercial",
        "1) Comprueba disponibilidad en OEPM / EUIPO antes de registrar tu marca definitiva (PRISMA-ERGO es un nombre "
        "propuesto libre de colisión fonética con ERGOPAR).  2) Cita siempre las publicaciones científicas abiertas "
        "(Kuorinka 1987; Waters et al. 1993; McAtamney & Corlett 1993; Hignett & McAtamney 2000; Haines et al. 2002) "
        "como respaldo académico, dejando claro que la implementación y escalas son propias.  3) En cumplimiento del "
        "RGPD (Art. 9) y la LOPDGDD española, desacopla los tokens de respuesta de cualquier identificador personal y "
        "bloquea la visualización desagregada si un colectivo tiene menos de 3 respuestas.",
        bg_hex="ECFDF5",
        accent_hex="059669",
    )

    # ==================== SECCIÓN 2: ARQUITECTURA METODOLÓGICA ====================
    add_h1("2. Arquitectura Metodológica del Sistema PRISMA-ERGO (Ciclo Cerrado en 5 Fases)")

    doc.add_paragraph(
        "PRISMA-ERGO articula la gestión ergonómica como un ciclo cerrado de mejora continua en cinco fases "
        "secuenciales e iterativas, combinando la inteligencia colectiva de quienes ejecutan el trabajo (ergonomía "
        "participativa) con el rigor métrico de las metodologías biomecánicas y normativas reconocidas."
    )

    add_styled_table(
        doc,
        ["Fase", "Denominación", "Hitos y Entregables Principales", "Órgano Responsable"],
        [
            ["Fase 1", "Encuadre, Gobernanza y Colectivos (GES)", "Constitución de la COE, mapa de Colectivos Homogéneos (GES) y desglose de tareas de la jornada.", "Dirección + RLT / COE"],
            ["Fase 2", "Diagnóstico Dual Convergente", "Lanzamiento de Encuesta Anónima EPESO-9 + Evaluaciones técnicas (NIOSH, RULA/REBA, PVD, Antropometría).", "COE + Técnico PRL"],
            ["Fase 3", "Priorización ICPE y Causa Raíz 6M", "Cálculo automático del ICPE (0–100), semáforo de 4 colores y Talleres de Co-Diseño Preventivo (TCP).", "COE + Plantilla del GES"],
            ["Fase 4", "Planificación Preventiva STOP", "Priorización de medidas por Jerarquía STOP × Viabilidad, cronograma, presupuesto y responsables.", "CSS / Dirección + COE"],
            ["Fase 5", "Re-evaluación y Eficacia (Delta RR %)", "Medición Post-intervención técnica y participativa, contraste porcentual de reducción y validación.", "Técnico PRL + COE"],
        ],
        col_widths=[1.8, 4.2, 7.3, 3.5],
    )

    # ==================== SECCIÓN 3: FORMULACIÓN MATEMÁTICA PROPIA ====================
    add_h1("3. Motor Algorítmico Propio: Fórmulas de Cálculo y Semáforo de Riesgo")

    add_h2("3.1. Índice de Carga Sintomática Individual y Colectiva (Encuesta EPESO-9)")
    doc.add_paragraph(
        "Para cada una de las 9 regiones anatómicas r ∈ {Cervical, Hombros, Dorsal, Lumbar, Codos/Antebrazos, "
        "Muñecas/Manos, Caderas/Muslos, Rodillas, Tobillos/Pies}, cada persona encuestada i puntúa tres parámetros "
        "independientes referidos exclusivamente a molestias atribuidas a su trabajo actual:"
    )
    add_bullet("Intensidad del síntoma (S_i,r): ", "0 = Sin molestia; 1 = Molestia leve; 2 = Dolor moderado; 3 = Dolor intenso.")
    add_bullet("Frecuencia temporal (F_i,r): ", "0 = Nunca; 1 = Ocasional (<1 vez/semana); 2 = Frecuente (varios días/semana); 3 = Diaria o constante.")
    add_bullet("Interferencia funcional (I_i,r): ", "0 = No limita la tarea; 1 = Obliga a reducir ritmo o cambiar postura; 2 = Ha impedido ejecutar tareas o requerido asistencia/baja.")

    add_callout(
        doc,
        "Fórmula original PRISMA-ERGO para Priorización Anatómica y de Factores (ICPE 0–100)",
        "1) Carga Sintomática Individual por zona (0–100):  CSI_{i,r} = ((S_{i,r}/3) * 0.45 + (F_{i,r}/3) * 0.35 + (I_{i,r}/2) * 0.20) * 100\n"
        "2) Prevalencia Ponderada de Síntomas del Colectivo (PPS_r): media de CSI_{i,r} + bonificación de severidad crítica "
        "si el porcentaje de trabajadores con Interferencia Funcional alta (I_{i,r} = 2) supera el 15 %.\n"
        "3) Índice de Dosis de Exposición Colectiva (IDEC_f, 0–100): media ponderada de la fracción de jornada expuesta "
        "(pesos: 0 % -> 0; <25 % -> 20; 25–50 % -> 50; 50–75 % -> 80; >75 % -> 100).\n"
        "4) Convergencia Biomecánica-Técnica (CBT, 0–100): normalización a escala 0–100 del resultado técnico del puesto "
        "(LI de NIOSH, puntuación RULA/REBA o índice de incumplimiento PVD).\n"
        "5) Índice Compuesto de Prioridad Ergonómica (ICPE):\n"
        "   • Si existe evaluación técnica asociada:  ICPE = 0.35 * PPS + 0.30 * IDEC + 0.35 * CBT\n"
        "   • En fase de cribado participativo puro:   ICPE = 0.52 * PPS + 0.48 * IDEC",
        bg_hex="F8FAFC",
        accent_hex="0F172A",
    )

    add_h2("3.2. Escala Oficial de Semáforo Cuatricromático PRISMA-ERGO")
    add_styled_table(
        doc,
        ["Nivel Semafórico", "Rango ICPE", "Equivalencia Técnica Orientativa", "Plazo y Acción Preventiva Requerida"],
        [
            [
                "[VERDE] VERDE — Aceptable",
                "0 – 24 puntos",
                "NIOSH LI <= 1.0  |  RULA 1–2  |  REBA 1  |  PVD >= 85 % conformidad",
                "Condición ergonómica controlada. Mantener vigilancia periódica ordinaria y formación preventiva.",
            ],
            [
                "[NARANJA] NARANJA — Moderado",
                "25 – 49 puntos",
                "NIOSH 1.0 < LI <= 1.6  |  RULA 3–4  |  REBA 2–3  |  PVD 65–84 %",
                "Requiere análisis de mejora programada (plazo orientativo <= 6 meses) y seguimiento del colectivo.",
            ],
            [
                "[ROJO] ROJO — Alto",
                "50 – 74 puntos",
                "NIOSH 1.6 < LI <= 2.5  |  RULA 5–6  |  REBA 4–7  |  PVD 45–64 %",
                "Intervención prioritaria obligatoria (Taller TCP de causas 6M y medidas técnicas/organizativas <= 3 meses).",
            ],
            [
                "[MORADO] MORADO — Crítico",
                "75 – 100 puntos",
                "NIOSH LI > 2.5  |  RULA 7  |  REBA 8–15  |  PVD < 45 %",
                "Riesgo ergonómico muy alto/intolerable. Actuación inmediata de contención y rediseño estructural urgente.",
            ],
        ],
        col_widths=[3.6, 2.5, 5.2, 5.5],
    )

    add_h2("3.3. Especificación de los 4 Motores Técnicos Normativos Integrados")
    add_bullet(
        "Módulo 1 — Manipulación Manual de Cargas (Ecuación NIOSH / ISO 11228-1 / RD 487/1997): ",
        "Calcula RWL = LC × HM × VM × DM × AM × FM × CM, donde LC = 23 kg (o 25 kg general / 15 kg mayor protección según "
        "Guía INSST RD 487/1997), HM = 25/H, VM = 1 − 0.003|V − 75|, DM = 0.82 + 4.5/D, AM = 1 − 0.0032·A, FM tabulado "
        "por frecuencia y duración, y CM según calidad de agarre y altura. Devuelve LI = Peso / RWL e identifica el "
        "multiplicador más desfavorable para guiar el rediseño ingenieril.",
    )
    add_bullet(
        "Módulo 2 — Carga Postural y Repetitividad (RULA y REBA): ",
        "Implementa íntegramente las matrices oficiales A, B y C de McAtamney & Corlett (1993) para miembro superior "
        "(RULA, puntuación 1–7) y de Hignett & McAtamney (2000) para cuerpo entero (REBA, puntuación 1–15), incluyendo "
        "penalizaciones por asimetría, abducción, pronosupinación, estatismo (>1 min), repetitividad (>4 acc/min), "
        "fuerza/carga y acoplamiento.",
    )
    add_bullet(
        "Módulo 3 — Puestos PVD y Teletrabajo (RD 488/1997, Guía INSST, UNE-EN ISO 9241, Ley 10/2021): ",
        "Valida paramétricamente distancia ojo-pantalla (40–70 cm), ángulo visual/cervical (0°–25° bajo la horizontal), "
        "borde superior del monitor (<= nivel de ojos), holgura libre bajo mesa (>= 60–70 cm ancho × >= 65 cm alto × "
        ">= 45–60 cm fondo), iluminancia según tarea (>= 300 lux lectura pantalla / >= 500 lux lectura mixta con papel), "
        "ausencia de reflejos, ergonomía de silla pentápoda, periféricos independientes y pausas/desconexión digital.",
    )
    add_bullet(
        "Módulo 4 — Ajuste Antropométrico Personalizado (UNE-EN ISO 14738 y criterios biomecánicos INSST): ",
        "A partir de las dimensiones reales del trabajador (o estimación proporcional por estatura cuando no se dispone "
        "de antropómetro), calcula: 1) Altura óptima de asiento (= altura poplítea + calzado 2.5 cm), 2) Necesidad y "
        "altura exacta del reposapiés si la mesa es fija, 3) Rango de mesa sentado y bipedestación según tipo de tarea "
        "(precisión, oficina/PVD, ligera, pesada), 4) Altura del borde superior de pantalla y 5) Radio de alcance "
        "óptimo (35–42 cm) y máximo (55–62 cm).",
    )

    add_h2("3.4. Catálogo Completo de Métodos Observacionales Posturales y Criterios de Elección")
    doc.add_paragraph(
        "PRISMA-ERGO incorpora los cinco grandes métodos observacionales publicados en literatura científica abierta "
        "para seleccionar siempre el algoritmo idóneo según el segmento corporal más expuesto y el régimen estático o dinámico:"
    )
    add_styled_table(
        doc,
        ["Método", "Enfoque Principal", "Escenario de Uso Ideal", "Variables que Evalúa"],
        [
            ["RULA (1993)", "Extremidades superiores", "Trabajo sentado, pantallas, ensamblaje ligero en banco.", "Ángulos de brazo, antebrazo, muñeca, cuello, tronco, estatismo y fuerza (1–7)."],
            ["REBA (2000)", "Cuerpo entero (dinámico)", "Posturas forzadas o impredecibles (sanidad, almacenes, atención).", "Tronco, cuello, piernas, brazos, calidad de agarre, carga y actividad brusca (1–15)."],
            ["OWAS (1977)", "Cuerpo entero (global)", "Ciclos con tareas variadas (construcción, industria, agricultura).", "Código de 4 dígitos [Espalda][Brazos][Piernas][Carga] y muestreo aleatorio (Cat. 1–4)."],
            ["ROSA (2012)", "Puestos de oficina", "Oficinas y teletrabajo con pantallas de visualización (PVD).", "Ajuste de silla, altura de monitor, teléfono, teclado, ratón y horas diarias (1–10)."],
            ["EPR (LEST)", "Carga postural estática", "Cribado rápido inicial antes de aplicar métodos complejos.", "Posturas mantenidas en el tiempo (sentado, de pie, inclinado, arrodillado) × duración (1–4)."],
        ],
        col_widths=[2.6, 3.6, 4.8, 5.8],
    )

    add_h2("3.5. Protocolo Operativo de Aplicación en 4 Fases (con Goniómetro Digital Integrado)")
    add_bullet("Fase 1 — Observación y registro multiplano: ", "Grabación de vídeo o toma de fotografías laterales y frontales de las posturas más representativas o penosas del ciclo de trabajo del colectivo (GES).")
    add_bullet("Fase 2 — Medición goniométrica digital de ángulos: ", "Uso del Goniómetro Digital HTML5 integrado en PRISMA-ERGO (marcando 3 puntos anatómicos sobre la imagen: extremo proximal, vértice articular y extremo distal) para obtener la inclinación exacta en grados.")
    add_bullet("Fase 3 — Puntuación y nivel de riesgo convergente: ", "Volcado directo de ángulos, pesos y frecuencias a las tablas de EPR, RULA, REBA, OWAS o ROSA, normalizando el resultado en CBT (0–100) para alimentar el ICPE del colectivo.")
    add_bullet("Fase 4 — Plan de intervención correctora: ", "Derivación inmediata al Taller de Causa Raíz (Matriz 6M) y Planificación STOP (rediseño del puesto, ayudas mecánicas o rotación efectiva) según la urgencia del semáforo.")

    doc.add_page_break()

    # ==================== SECCIÓN 4: INSTRUMENTOS OPERATIVOS ORIGINALES ====================
    add_h1("4. Instrumentos Operativos Originales PRISMA-ERGO (Anexos Listos para Uso)")

    add_h2("Anexo A — Encuesta Anónima de Percepción Ergonómica y Salud Osteomuscular (EPESO-9)")
    doc.add_paragraph(
        "Nota de autoría: El siguiente formulario ha sido redactado desde cero para PRISMA-ERGO. Puede reproducirse, "
        "imprimirse o digitalizarse libremente en tu software comercial o implantaciones empresariales."
    )

    add_styled_table(
        doc,
        ["Bloque I — Contexto del Puesto (Anónimo — Prohibido anotar nombre o DNI)", "Respuesta"],
        [
            ["1. Código / Nombre del Colectivo Homogéneo (GES)", "[ Desplegable cerrado configurado por la COE ]"],
            ["2. Antigüedad desempeñando este tipo de tareas", "( ) < 6 meses   ( ) 6–24 meses   ( ) 2–5 años   ( ) > 5 años"],
            ["3. Régimen horario habitual y duración diaria", "( ) Mañana  ( ) Tarde  ( ) Noche  ( ) Rotativo  |  Horas/día: ___"],
            ["4. Existencia de rotación efectiva entre tareas distintas", "( ) Sí, cambia la carga postural   ( ) No / Misma exigencia"],
        ],
        col_widths=[9.0, 7.8],
    )

    add_styled_table(
        doc,
        ["Bloque II — Mapa Osteomuscular (9 Regiones)", "Intensidad (0–3)", "Frecuencia (0–3)", "Limitación Funcional (0–2)"],
        [
            ["R1. Región Cervical (cuello / nuca)", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R2. Hombros (derecho / izquierdo / ambos)", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R3. Zona Dorsal (espalda alta / media)", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R4. Zona Lumbar (espalda baja / cintura)", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R5. Codos y Antebrazos", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R6. Muñecas, Manos y Dedos", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R7. Caderas, Glúteos y Muslos", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R8. Rodillas", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
            ["R9. Tobillos y Pies", "0  |  1  |  2  |  3", "0  |  1  |  2  |  3", "0 (Nula) | 1 (Parcial) | 2 (Impide)"],
        ],
        col_widths=[5.5, 3.4, 3.4, 4.5],
    )

    add_styled_table(
        doc,
        ["Bloque III — Exposición por Fracción de Jornada Efectiva", "Escala de Dosis (% de tu jornada diaria)"],
        [
            ["E1. Estatismo sentado prolongado sin levantarse", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E2. Bipedestación estática o marcha con desniveles/cuclillas", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E3. Flexión, extensión o giro sostenido/repetido de cuello", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E4. Inclinación (>20°) o torsión de tronco sin apoyo", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E5. Elevación de brazos sobre nivel de hombros o alcances lejanos", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E6. Movimientos repetitivos de muñeca/dedos o pinza/agarre con fuerza", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E7. Levantamiento, transporte, empuje o arrastre manual de cargas (>3 kg)", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E8. Uso intensivo de pantallas/datos y carga visual sostenida", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E9. Disconfort ambiental (iluminación/reflejos, ruido, frío/calor, vibración)", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
            ["E10. Presión de tiempos, ritmo impuesto o imposibilidad de micro-pausas", "[0 %]   [<25 %]   [25–50 %]   [50–75 %]   [>75 %]"],
        ],
        col_widths=[9.4, 7.4],
    )

    add_h2("Anexo B — Matriz Sistémica 6M de Causa Raíz Ergonómica (Talleres de Co-Diseño TCP)")
    add_styled_table(
        doc,
        ["Vector Sistémico (6M)", "Preguntas Guía para el Taller Participativo", "Ejemplos de Causas Raíz Identificables"],
        [
            ["M1. Diseño y Espacio", "¿Las alturas, holguras y alcances obligan a forzar articulaciones?", "Plano de trabajo fijo no regulable; estanterías sobre 160 cm o a ras de suelo; falta de espacio para pies."],
            ["M2. Equipos y Cargas", "¿El peso, envase, agarre o útiles multiplican el esfuerzo biomecánico?", "Cajas de 22 kg sin asas; carretillas con ruedas desgastadas; monitor sin soporte regulable en altura."],
            ["M3. Método Operativo", "¿La secuencia de movimientos contiene pasos innecesarios o giros?", "Doble manipulación de piezas; giro de 90° entre palé y cinta en vez de disposición en ángulo o mesa giratoria."],
            ["M4. Organización y Tiempo", "¿El ritmo, turnos o ausencia de pausas impiden la recuperación muscular?", "Picos de expedición sin refuerzo; ausencia de pausas activas cada 90–120 min; rotación aparente entre puestos idénticos."],
            ["M5. Ambiente Físico", "¿La luz, reflejos, temperatura o ruido fuerzan la postura o fatigan?", "Ventana detrás del monitor generando reflejos (obliga a adelantar el cuello); frío local que reduce destreza manual."],
            ["M6. Capacitación / Ajuste", "¿La persona conoce y puede regular los elementos a su antropometría?", "Sillas ergonómicas mal reguladas por desconocimiento; falta de reposapiés para personas de menor estatura."],
        ],
        col_widths=[3.6, 5.8, 7.4],
    )

    add_h2("Anexo C — Matriz de Selección STOP y Protocolo de Re-evaluación (Delta RR %)")
    add_styled_table(
        doc,
        ["Nivel Jerárquico STOP (Art. 15 LPRL)", "Potencial Reductor Estimado", "Fórmula de Verificación Post-Implantación"],
        [
            ["S — Sustitución / Eliminación en origen", "85 % – 100 % (Elimina el factor)", "Delta RR (%) = ((ICPE_Pre − ICPE_Post) / ICPE_Pre) × 100"],
            ["T — Medidas Técnicas / Ingeniería / Ayudas", "65 % – 85 % (Reduce carga física)", "Exige re-ejecutar calculadora técnica (NIOSH / RULA / PVD) tras implantar."],
            ["O — Medidas Organizativas (rotación real, pausas)", "35 % – 65 % (Reduce tiempo/dosis)", "Exige encuesta breve de verificación a los 30–60 días de uso real."],
            ["P — Formación postural / Ajuste individual / EPI", "15 % – 35 % (Complementaria)", "Nunca válida en solitario ante niveles ROJO o MORADO."],
        ],
        col_widths=[5.2, 4.6, 7.0],
    )

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    doc.save(out_path)
    print(f"Saved DOCX: {out_path}")


def build_kit_xlsx(out_path: str):
    wb = openpyxl.Workbook()

    # Styles
    hdr_fill = PatternFill("solid", fgColor="0F172A")
    sub_fill = PatternFill("solid", fgColor="E0F2FE")
    zebra_fill = PatternFill("solid", fgColor="F8FAFC")
    green_fill = PatternFill("solid", fgColor="DCFCE7")
    amber_fill = PatternFill("solid", fgColor="FEF3C7")
    red_fill = PatternFill("solid", fgColor="FEE2E2")
    purple_fill = PatternFill("solid", fgColor="F3E8FF")

    hdr_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    title_font = Font(name="Calibri", size=13, bold=True, color="0F172A")
    bold_font = Font(name="Calibri", size=10, bold=True, color="1E293B")
    reg_font = Font(name="Calibri", size=10, color="1E293B")
    thin_border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )

    # Sheet 1: Colectivos y Tareas
    ws1 = wb.active
    ws1.title = "1_Colectivos_y_Tareas"
    ws1["A1"] = "PRISMA-ERGO v1.0 — Registro de Colectivos Homogéneos (GES) y Desglose de Tareas"
    ws1["A1"].font = title_font

    headers1 = ["Código GES", "Colectivo Homogéneo", "Tarea de la Jornada", "Plantilla (N)", "Duración (min/día)", "% Jornada", "Frecuencia / Ciclo", "Régimen de Rotación"]
    for col, h in enumerate(headers1, 1):
        c = ws1.cell(row=3, column=col, value=h)
        c.fill = hdr_fill
        c.font = hdr_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = thin_border

    rows1 = [
        ["GES-01", "Picking y Expedición Almacén", "Preparación manual de pedidos en estantería", 14, 240, "=E4/480", "4 lev/min", "Rotación parcial cada 4 h"],
        ["GES-01", "Picking y Expedición Almacén", " retractilado y etiquetado de palés", 14, 150, "=E5/480", "2 ciclos/min", "Rotación parcial cada 4 h"],
        ["GES-01", "Picking y Expedición Almacén", "Verificación en terminal RF y albaranes", 14, 90, "=E6/480", "Continuo", "Integrada en ciclo"],
        ["GES-02", "Ensamblaje Electromecánico", "Atornillado de precisión en banco fijo", 12, 300, "=E7/480", "8 acc/min", "Sin rotación efectiva"],
        ["GES-02", "Ensamblaje Electromecánico", "Inspección visual y empaquetado final", 12, 180, "=E8/480", "3 uds/min", "Cada media jornada"],
        ["GES-03", "Atención Cliente y Backoffice PVD", "Gestión documental y CRM multipantalla", 18, 390, "=E9/480", "Digitación intensiva", "Pausas PVD autónomas"],
        ["GES-03", "Atención Cliente y Backoffice PVD", "Videollamadas y soporte telefónico", 18, 90, "=E10/480", "12 llamadas/día", "Híbrido (3 días oficina / 2 teletrabajo)"],
    ]
    for r_idx, r_vals in enumerate(rows1, 4):
        for c_idx, val in enumerate(r_vals, 1):
            c = ws1.cell(row=r_idx, column=c_idx, value=val)
            c.font = reg_font
            c.border = thin_border
            if r_idx % 2 == 1:
                c.fill = zebra_fill
            if c_idx == 6:
                c.number_format = "0.0%"

    for col_idx, width in enumerate([13, 30, 36, 14, 18, 13, 18, 28], 1):
        ws1.column_dimensions[get_column_letter(col_idx)].width = width

    # Sheet 2: Priorización ICPE
    ws2 = wb.create_sheet("2_Motor_ICPE_Semaforo")
    ws2["A1"] = "Motor Automático de Priorización PRISMA-ERGO — Cálculo ICPE (0-100) y Semáforo de 4 Niveles"
    ws2["A1"].font = title_font

    headers2 = ["Colectivo (GES)", "Dimensión / Región Evaluada", "PPS Síntomas (0-100)", "IDEC Exposición (0-100)", "CBT Técnica (0-100)", "ICPE Final (0-100)", "Nivel Semáforo"]
    for col, h in enumerate(headers2, 1):
        c = ws2.cell(row=3, column=col, value=h)
        c.fill = hdr_fill
        c.font = hdr_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = thin_border

    icpe_rows = [
        ["GES-01 Almacén", "Zona Lumbar + Levantamiento Cargas", 76, 78, 84],
        ["GES-01 Almacén", "Hombros + Alcances en estantería alta", 62, 65, 68],
        ["GES-02 Ensamblaje", "Muñecas/Manos + Atornillado repetitivo", 71, 82, 74],
        ["GES-02 Ensamblaje", "Cervical/Dorsal + Banco de altura fija", 58, 70, 62],
        ["GES-03 Backoffice PVD", "Cervical/Visual + Doble monitor y reflejos", 46, 64, 42],
        ["GES-03 Backoffice PVD", "Miembro Inferior + Holgura bajo mesa", 18, 22, 15],
    ]
    for r_idx, base in enumerate(icpe_rows, 4):
        for c_idx, val in enumerate(base, 1):
            c = ws2.cell(row=r_idx, column=c_idx, value=val)
            c.font = reg_font
            c.border = thin_border
        c_icpe = ws2.cell(row=r_idx, column=6, value=f"=ROUND(0.35*C{r_idx}+0.30*D{r_idx}+0.35*E{r_idx},1)")
        c_icpe.font = bold_font
        c_icpe.border = thin_border
        c_sem = ws2.cell(
            row=r_idx,
            column=7,
            value=f'=IF(F{r_idx}>=75,"MORADO - Crítico",IF(F{r_idx}>=50,"ROJO - Alto",IF(F{r_idx}>=25,"NARANJA - Moderado","VERDE - Aceptable")))',
        )
        c_sem.font = bold_font
        c_sem.border = thin_border
        est = 0.35 * base[2] + 0.30 * base[3] + 0.35 * base[4]
        c_sem.fill = purple_fill if est >= 75 else (red_fill if est >= 50 else (amber_fill if est >= 25 else green_fill))

    for col_idx, width in enumerate([22, 36, 20, 22, 19, 18, 24], 1):
        ws2.column_dimensions[get_column_letter(col_idx)].width = width

    # Sheet 3: Calculadoras Técnicas NIOSH + Antropometría
    ws3 = wb.create_sheet("3_Calc_NIOSH_y_Antropometria")
    ws3["A1"] = "Calculadora Técnica 1: Ecuación NIOSH de Levantamiento (ISO 11228-1 / RD 487/1997)"
    ws3["A1"].font = title_font

    niosh_params = [
        ("Peso real de la carga L (kg)", 18.0, "Entrada"),
        ("Constante de carga LC (kg)", 23.0, "23 kg NIOSH / 25 o 15 kg INSST"),
        ("Distancia horizontal agarre H (cm)", 42.0, "Mín. 25 cm — Máx. 63 cm"),
        ("Altura vertical origen V (cm)", 35.0, "Óptimo 75 cm"),
        ("Desplazamiento vertical D (cm)", 55.0, "Mín. 25 cm"),
        ("Ángulo de asimetría A (grados)", 30.0, "0° a 135°"),
        ("Multiplicador de Frecuencia FM (0-1)", 0.75, "Según tabla frecuencia/duración"),
        ("Multiplicador de Agarre CM (0-1)", 0.90, "1.00 Bueno | 0.95 Regular | 0.90 Malo"),
        ("Multiplicador Horizontal HM", "=MIN(1, 25/B5)", "Calculado automático"),
        ("Multiplicador Vertical VM", "=MAX(0, 1-0.003*ABS(B6-75))", "Calculado automático"),
        ("Multiplicador Distancia DM", "=MIN(1, 0.82+4.5/MAX(25,B7))", "Calculado automático"),
        ("Multiplicador Asimetría AM", "=MAX(0, 1-0.0032*B8)", "Calculado automático"),
        ("Límite Peso Recomendado RWL (kg)", "=ROUND(B4*B11*B12*B13*B14*B9*B10, 2)", "Peso máximo seguro en estas condiciones"),
        ("Índice de Levantamiento LI (L / RWL)", "=ROUND(B3/B15, 2)", "<=1 Verde | 1-1.6 Naranja | 1.6-2.5 Rojo | >2.5 Morado"),
    ]
    for idx, (label, val, note) in enumerate(niosh_params, 3):
        c1 = ws3.cell(row=idx, column=1, value=label)
        c2 = ws3.cell(row=idx, column=2, value=val)
        c3 = ws3.cell(row=idx, column=3, value=note)
        c1.font = bold_font if idx >= 15 else reg_font
        c2.font = bold_font
        c3.font = reg_font
        c1.border = c2.border = c3.border = thin_border
        if idx >= 15:
            c1.fill = c2.fill = sub_fill

    ws3["A19"] = "Calculadora Técnica 2: Ajuste Antropométrico Personalizado (UNE-EN ISO 14738)"
    ws3["A19"].font = title_font
    antrop_rows = [
        ("Estatura de la persona (cm)", 168.0, "Medida directa sin calzado"),
        ("Altura poplítea estimada/medida (cm)", "=ROUND(B20*0.252, 1)", "Hueco tras rodilla al suelo"),
        ("Altura codo-asiento estimada/medida (cm)", "=ROUND(B20*0.145, 1)", "Del asiento al codo flexionado 90°"),
        ("Altura ojos-asiento estimada/medida (cm)", "=ROUND(B20*0.465, 1)", "Del asiento al nivel ocular"),
        ("Altura óptima del asiento con calzado (cm)", "=ROUND(B21+2.5, 1)", "Suma +2.5 cm de suela"),
        ("Altura óptima superficie PVD / Oficina (cm)", "=ROUND(B24+B22, 1)", "Plano de apoyo de antebrazos"),
        ("Suplemento de reposapiés si mesa fija es 74 cm (cm)", "=MAX(0, ROUND(74-B25, 1))", "Si > 0 cm, requiere reposapiés regulable"),
        ("Altura óptima borde superior pantalla (cm sobre suelo)", "=ROUND(B24+B23, 1)", "Línea horizontal de visión (0° a -20°)"),
    ]
    for idx, (label, val, note) in enumerate(antrop_rows, 20):
        c1 = ws3.cell(row=idx, column=1, value=label)
        c2 = ws3.cell(row=idx, column=2, value=val)
        c3 = ws3.cell(row=idx, column=3, value=note)
        c1.font = bold_font if idx >= 24 else reg_font
        c2.font = bold_font
        c3.font = reg_font
        c1.border = c2.border = c3.border = thin_border
        if idx >= 24:
            c1.fill = c2.fill = sub_fill

    for col_idx, width in enumerate([46, 18, 44], 1):
        ws3.column_dimensions[get_column_letter(col_idx)].width = width

    # Sheet 4: Causas 6M, Plan STOP y Re-evaluación
    ws4 = wb.create_sheet("4_Plan_STOP_y_Reevaluacion")
    ws4["A1"] = "Matriz de Causas 6M, Plan de Acción STOP y Verificación de Reducción del Riesgo (Delta RR %)"
    ws4["A1"].font = title_font

    headers4 = ["Colectivo", "Vector Causa 6M", "Causa Raíz Identificada", "Medida Preventiva Acordada", "Nivel STOP", "ICPE Pre", "ICPE Post", "Reducción Delta RR %"]
    for col, h in enumerate(headers4, 1):
        c = ws4.cell(row=3, column=col, value=h)
        c.fill = hdr_fill
        c.font = hdr_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = thin_border

    plan_rows = [
        ["GES-01 Almacén", "M2 Equipos/Cargas", "Paletizado a ras de suelo (V=20 cm) con cajas de 18 kg", "Mesas elevadoras de tijera autonivelantes en puesto de picking", "T - Ingeniería", 79.5, 31.0],
        ["GES-02 Ensamblaje", "M1 Diseño + M2 Útil", "Atornillador neumático con par de reacción y banco fijo a 75 cm", "Brazo pantógrafo equilibrador de par + banco regulable eléctrico", "T - Ingeniería", 75.3, 24.0],
        ["GES-03 Backoffice", "M5 Ambiente + M6 Ajuste", "Reflejo directo en pantallas y mesas fijas sin reposapiés", "Estores tamizadores + brazos VESA articulados + reposapiés", "T/O - Mixta", 50.0, 19.5],
    ]
    for r_idx, r_vals in enumerate(plan_rows, 4):
        for c_idx, val in enumerate(r_vals, 1):
            c = ws4.cell(row=r_idx, column=c_idx, value=val)
            c.font = reg_font
            c.border = thin_border
        c_delta = ws4.cell(row=r_idx, column=8, value=f"=(F{r_idx}-G{r_idx})/F{r_idx}")
        c_delta.font = bold_font
        c_delta.number_format = "0.0%"
        c_delta.fill = green_fill
        c_delta.border = thin_border

    for col_idx, width in enumerate([18, 20, 38, 42, 16, 12, 12, 20], 1):
        ws4.column_dimensions[get_column_letter(col_idx)].width = width

    # Sheet 5: Métodos Observacionales OWAS, ROSA y EPR
    ws5 = wb.create_sheet("5_Metodos_OWAS_ROSA_EPR")
    ws5["A1"] = "Matriz de Selección y Registro de Métodos Observacionales Posturales (RULA · REBA · OWAS · ROSA · EPR)"
    ws5["A1"].font = title_font

    headers5 = ["Método", "Enfoque Principal", "Uso Ideal", "Código / Puntuación Registrada", "CBT (0-100)", "Nivel Semafórico PRISMA-ERGO"]
    for col, h in enumerate(headers5, 1):
        c = ws5.cell(row=3, column=col, value=h)
        c.fill = hdr_fill
        c.font = hdr_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = thin_border

    obs_rows = [
        ["RULA", "Extremidades superiores", "Trabajo sentado, PVD, ensamblaje ligero", "6 / 7 (Nivel Actuación 3)", 60],
        ["REBA", "Cuerpo entero (dinámico)", "Posturas forzadas, sanidad, almacén", "9 / 15 (Riesgo Muy Alto)", 76],
        ["OWAS", "Cuerpo entero (global / muestreo)", "Construcción, industria, agricultura", "Código [4142] -> Categoría 4/4", 84],
        ["ROSA", "Puestos de oficina PVD", "Silla, pantalla, teléfono, ratón y teclado", "5 / 10 (Umbral rediseño >= 5)", 48],
        ["EPR", "Carga postural estática", "Valoración rápida inicial previa", "Nivel 3 / 4 (Cribado positivo)", 58],
    ]
    for r_idx, r_vals in enumerate(obs_rows, 4):
        for c_idx, val in enumerate(r_vals, 1):
            c = ws5.cell(row=r_idx, column=c_idx, value=val)
            c.font = bold_font if c_idx == 1 else reg_font
            c.border = thin_border
        c_sem = ws5.cell(
            row=r_idx,
            column=6,
            value=f'=IF(E{r_idx}>=75,"MORADO - Crítico",IF(E{r_idx}>=50,"ROJO - Alto",IF(E{r_idx}>=25,"NARANJA - Moderado","VERDE - Aceptable")))',
        )
        c_sem.font = bold_font
        c_sem.border = thin_border
        sc = r_vals[4]
        c_sem.fill = purple_fill if sc >= 75 else (red_fill if sc >= 50 else (amber_fill if sc >= 25 else green_fill))

    for col_idx, width in enumerate([14, 28, 36, 32, 15, 26], 1):
        ws5.column_dimensions[get_column_letter(col_idx)].width = width

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    wb.save(out_path)
    print(f"Saved XLSX: {out_path}")


if __name__ == "__main__":
    build_manual_docx("/home/user/prisma-ergo/docs/Manual_Metodo_PRISMA-ERGO_v1.docx")
    build_kit_xlsx("/home/user/prisma-ergo/docs/Kit_Operativo_PRISMA-ERGO.xlsx")
