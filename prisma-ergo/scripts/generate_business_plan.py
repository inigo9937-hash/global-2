#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generador del Plan de Negocio, Empaquetado Comercial y Monetización Híbrida PRISMA-ERGO (.docx).
"""

import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn


def set_cell_bg(cell, hex_color: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=100, bottom=100, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def add_styled_table(doc, headers, rows, header_bg="0F172A", col_widths=None):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tblPr = tbl._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
        f'<w:left w:val="none"/><w:right w:val="none"/>'
        f'<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

    for j, h_text in enumerate(headers):
        cell = tbl.rows[0].cells[j]
        set_cell_bg(cell, header_bg)
        set_cell_margins(cell, top=110, bottom=110, left=120, right=120)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        r = p.add_run(h_text)
        r.bold = True
        r.font.name = "Calibri"
        r.font.size = Pt(9.5)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for i, r_data in enumerate(rows):
        bg = "F8FAFC" if i % 2 == 1 else "FFFFFF"
        for j, val in enumerate(r_data):
            cell = tbl.rows[i + 1].cells[j]
            set_cell_bg(cell, bg)
            set_cell_margins(cell, top=90, bottom=90, left=120, right=120)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            r = p.add_run(str(val))
            r.bold = j == 0
            r.font.name = "Calibri"
            r.font.size = Pt(9.3)
            r.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

    if col_widths:
        for row in tbl.rows:
            for j, w in enumerate(col_widths):
                row.cells[j].width = Cm(w)

    doc.add_paragraph()


def build_business_docx(out_path: str):
    doc = Document()
    for section in doc.sections:
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.1)
        section.right_margin = Cm(2.1)

    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10.5)
    style.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

    def h1(txt):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(6)
        r = p.add_run(txt)
        r.bold = True
        r.font.size = Pt(15.5)
        r.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)
        pPr = p._p.get_or_add_pPr()
        pPr.append(parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="12" w:space="4" w:color="10B981"/></w:pBdr>'))

    def bullet(prefix, body):
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_after = Pt(3)
        r1 = p.add_run(prefix)
        r1.bold = True
        p.add_run(body)

    # Cover banner
    cover = doc.add_table(rows=1, cols=1)
    c = cover.cell(0, 0)
    set_cell_bg(c, "0F172A")
    set_cell_margins(c, top=320, bottom=320, left=300, right=300)
    p = c.paragraphs[0]
    r0 = p.add_run("ESTRATEGIA COMERCIAL Y MODELO DE RENTABILIDAD B2B\n\n")
    r0.bold = True
    r0.font.size = Pt(9.5)
    r0.font.color.rgb = RGBColor(0x34, 0xD3, 0x99)
    r1 = p.add_run("Plan de Monetización Híbrida PRISMA-ERGO\n")
    r1.bold = True
    r1.font.size = Pt(22)
    r1.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    r2 = p.add_run("Combinación SaaS Recurrente + App Instalable (PWA) + Portal Móvil QR + Consultoría Llave en Mano")
    r2.font.size = Pt(11.5)
    r2.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)

    doc.add_paragraph()

    h1("1. Por qué la combinación «3 en 1» es la más rentable en Prevención de Riesgos")
    doc.add_paragraph(
        "El mercado de ergonomía laboral sufre una brecha clara: las herramientas gratuitas antiguas (como ERGOPAR en escritorio) "
        "obligan a pasar encuestas en papel y no incluyen calculadoras biomecánicas, mientras que el software técnico puro ignora "
        "la participación de la plantilla exigida por el art. 18 de la Ley 31/1995. Al ofrecer una solución 3 en 1 sobre una misma base "
        "tecnológica (Web Comercial + Software PWA instalable para el técnico + Encuesta Móvil por QR sin instalar nada para el trabajador), "
        "puedes capturar ingresos tanto por licencias de software como por servicios de alto margen."
    )

    h1("2. Las 4 Vías Combinadas de Ingresos (Escalera de Valor)")
    add_styled_table(
        doc,
        ["Línea de Ingreso", "Cliente Objetivo", "Precio Recomendado", "Margen Bruto y Ventaja"],
        [
            [
                "1. Pase por Estudio Puntual (Pay-per-Eval)",
                "Pymes industriales o técnicos que evalúan 1 empresa concreta.",
                "149 € / estudio (hasta 3 colectivos GES + informe PDF)",
                "Margen ~95 %. Puerta de entrada sin fricción que convierte luego a suscripción mensual.",
            ],
            [
                "2. Suscripción SaaS Pro (Recurrente)",
                "Técnicos Superiores PRL autónomos y consultoras pequeñas.",
                "59 € / mes (o 560 € / año)",
                "Margen ~90 %. Ingresos fijos todos los meses; informes con el logo del consultor (marca blanca).",
            ],
            [
                "3. Suscripción Corporate / SPA Multi-usuario",
                "Servicios de Prevención Ajenos (SPA), Propios (SPP) y empresas >150 empl.",
                "199 € – 390 € / mes según nº de técnicos",
                "Margen ~88 %. Ticket recurrente alto y gran retención anual al alojar su histórico Pre/Post.",
            ],
            [
                "4. Implantación Llave en Mano + Formación",
                "Empresas con bajas por TME o requerimiento de Inspección de Trabajo.",
                "1.850 € – 4.500 € / proyecto (+ bonificación FUNDAE)",
                "Tu propio software reduce un 70 % tus horas de tabulación y cálculo, triplicando tu rentabilidad/hora.",
            ],
        ],
        col_widths=[3.8, 4.2, 3.8, 5.0],
    )

    h1("3. Escenarios Reales de Facturación y Beneficio Neto (Año 1)")
    add_styled_table(
        doc,
        ["Escenario", "Cartera Combinada", "Facturación Mensual", "Beneficio Anual Antes de Impuestos"],
        [
            [
                "Arranque (Mes 3–4)",
                "8 Licencias Pro (59€) + 2 SPA (199€) + 2 Pases (149€) + 1 Implantación/mes (1.850€)",
                "3.018 € / mes",
                "~34.400 € / año (costes cloud < 150 €/mes)",
            ],
            [
                "Consolidación (Mes 8–12)",
                "25 Licencias Pro + 6 SPA + 6 Pases/mes + 2 Implantaciones/mes (2.200€)",
                "7.963 € / mes",
                "~91.500 € / año (altísima recurrencia SaaS)",
            ],
            [
                "Escala SaaS Nacional",
                "70 Licencias Pro + 20 SPA + 15 Pases/mes + red de consultores asociados",
                "10.345 € / mes solo en software",
                "~115.000+ € / año sin depender de tus horas",
            ],
        ],
        col_widths=[3.4, 5.8, 3.4, 4.2],
    )

    h1("4. Costes Mínimos de Puesta en Marcha y Requisitos Legales")
    bullet("Infraestructura técnica inicial (15 € – 30 € / mes): ", "Un servidor VPS europeo (p. ej., Hetzner en Alemania/Finlandia u OVH en UE para cumplir RGPD estricto) + dominio propio .es/.com (~12 €/año) con certificado HTTPS gratuito Let's Encrypt.")
    bullet("Registro de Marca en OEPM (~125 € tasa única por 10 años): ", "Registrar tu marca comercial definitiva en las clases 9/42 (software SaaS) y 41/45 (formación y prevención de riesgos laborales).")
    bullet("Blindaje contractual B2B y RGPD: ", "1) Contrato de Licencia SaaS + Anexo de Encargado de Tratamiento (Art. 28 RGPD); 2) Cláusula expresa indicando que la herramienta automatiza cálculos normativos como soporte técnico, correspondiendo la firma facultativa al Técnico Superior en PRL habilitado (RD 39/1997).")
    bullet("Pasarela de cobro automático: ", "Integrar Stripe Billing (cobra tarjetas y adeudos SEPA B2B automáticamente cada mes/año y emite facturas sin gestión manual).")

    h1("5. Hoja de Ruta de 90 Días para Conseguir los Primeros Clientes")
    bullet("Días 1–15 (Validación con 1 Empresa Piloto): ", "Implantar PRISMA-ERGO en una primera empresa real cobrando un precio reducido de lanzamiento a cambio de un caso de éxito medido (ej. «Reducción del 58 % del índice de riesgo lumbar en almacén en 45 días»). Ese caso vende solo.")
    bullet("Días 16–45 (Captación directa de Consultores PRL y Responsables HSE): ", "Publicar en LinkedIn vídeos cortos de 30 segundos mostrando el Goniómetro Digital sobre foto y el Cartel QR de encuesta anónima, ofreciendo 14 días de prueba o una calculadora gratuita.")
    bullet("Días 46–90 (Acuerdos con Servicios de Prevención y Mutuas): ", "Ofrecer licencias multi-técnico (199 €/mes) a pequeños y medianos SPAs que hoy siguen haciendo informes RULA/REBA/NIOSH en hojas sueltas y Word manual.")

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    doc.save(out_path)
    print(f"Saved Business Plan DOCX: {out_path}")


if __name__ == "__main__":
    build_business_docx("/home/user/prisma-ergo/docs/Plan_Negocio_y_Monetizacion_PRISMA-ERGO.docx")
