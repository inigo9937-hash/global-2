#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generador del Kit de Blindaje Legal, Propiedad Intelectual y Contratos Anti-Copia (PRISMA-ERGO)
Genera `/home/user/prisma-ergo/docs/Kit_Blindaje_Legal_y_AntiCopia_PRISMA-ERGO.docx`
"""

import hashlib
import os
from datetime import datetime
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BASE_DIR = "/home/user/prisma-ergo"
OUT_DOCX = os.path.join(BASE_DIR, "docs", "Kit_Blindaje_Legal_y_AntiCopia_PRISMA-ERGO.docx")


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def set_cell_bg(cell, hex_color: str):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def add_heading_styled(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for r in h.runs:
        r.font.color.rgb = RGBColor(15, 23, 42) if level == 1 else RGBColor(2, 132, 199)
    return h


def main():
    doc = Document()
    for s in doc.sections:
        s.top_margin = Cm(2.2)
        s.bottom_margin = Cm(2.2)
        s.left_margin = Cm(2.3)
        s.right_margin = Cm(2.3)

    # Portada / Encabezado
    p_badge = doc.add_paragraph()
    p_badge.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r0 = p_badge.add_run("DOSSIER DE PROPIEDAD INTELECTUAL, SECRETO EMPRESARIAL Y CONTRATOS B2B")
    r0.bold = True
    r0.font.size = Pt(10)
    r0.font.color.rgb = RGBColor(2, 132, 199)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rt = p_title.add_run("KIT DE BLINDAJE TÉCNICO Y LEGAL ANTI-COPIA\nPLATAFORMA Y MÉTODO PRISMA-ERGO®")
    rt.bold = True
    rt.font.size = Pt(20)
    rt.font.color.rgb = RGBColor(15, 23, 42)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rs = p_sub.add_run(
        f"Marco Jurídico Español y Europeo: RDL 1/1996 (TRLPI Arts. 95–104), Ley 1/2019 de Secretos Empresariales y Ley 17/2001 de Marcas\n"
        f"Fecha de generación de huellas criptográficas: {datetime.now().strftime('%Y-%m-%d %H:%M UTC')}"
    )
    rs.font.size = Pt(10)
    rs.font.color.rgb = RGBColor(100, 116, 139)

    # 1. Resumen Ejecutivo de las 2 Barreras (Técnica + Jurídica)
    add_heading_styled(doc, "1. Cómo Evitar que Copien tu App de Ergonomía (Estrategia Doble)", level=1)
    doc.add_paragraph(
        "Ninguna aplicación web se protege con una sola medida aislada: la protección real frente a competidores, "
        "consultoras o clientes que intenten clonar PRISMA-ERGO combina (A) Barreras Técnicas Activas integradas en el software "
        "y (B) Blindaje Registral y Contractual en España para que cualquier intento de copia sea técnicamente costoso, "
        "forensemente rastreable y económicamente ruinoso para el infractor."
    )

    add_heading_styled(doc, "1.1. Las 5 Capas Técnicas ya activadas dentro de PRISMA-ERGO", level=2)
    tech_items = [
        ("Capa 1 — Separación del Código Maestro y Ofuscación del Cliente",
         "El código fuente limpio y comentado se conserva exclusivamente en la carpeta privada 'src_private/' (fuera del directorio público web). "
         "El archivo público 'public/algorithms.js' se sirve minificado y codificado (XOR + Base64) con cabecera legal TRLPI, impidiendo copiar las ecuaciones limpiamente desde el navegador."),
        ("Capa 2 — Licenciamiento B2B Firmado con HMAC-SHA256",
         "Cada empresa o consultor recibe una clave criptográfica única (ej. PRISMA-PRO-20271231-03S-XXXXXXXXXX) generada con secreto maestro en el servidor. "
         "Nadie puede inventar claves válidas y puedes revocar el acceso de un cliente moroso o infractor en 1 clic."),
        ("Capa 3 — Sellado Criptográfico SHA-256 y Marca de Agua en Informes PDF",
         "Cada Informe Oficial incorpora una marca de agua diagonal con el nombre del licenciatario y un Sello Criptográfico (SEAL-XXXXXX) con código QR verificable. "
         "Si alguien borra tu logo o altera resultados, el sello falla inmediatamente en la auditoría."),
        ("Capa 4 — Huella Forense Canaria ('Canary Fingerprinting' WM-XXXX)",
         "Cada cuenta inyecta un identificador forense único tanto en el DOM como en los archivos JSON exportados. Si aparece una copia filtrada en internet o en otra consultora, "
         "sabrás exactamente qué cliente filtró los datos para ejecutar la cláusula penal."),
        ("Capa 5 — Escudo Anti-Scraping, Rate-Limiting y Disuasión en Navegador",
         "El servidor limita las peticiones por minuto e IP (bloqueando bots extractores), envía cabeceras 'X-Robots-Tag: noindex, noarchive, nosnippet' contra rastreadores de IA, "
         "y activa en el navegador el bloqueo de clic derecho, Ctrl+U, Ctrl+S, F12 y copiado masivo de tablas."),
    ]
    for title, desc in tech_items:
        p = doc.add_paragraph(style="List Bullet")
        r_b = p.add_run(title + ": ")
        r_b.bold = True
        p.add_run(desc)

    # 2. Hoja de Ruta Registral en España
    add_heading_styled(doc, "2. Pasos Oficiales de Registro en España (Antes de Comercializar)", level=1)
    steps_table = doc.add_table(rows=1, cols=4)
    steps_table.style = "Table Grid"
    hdr = steps_table.rows[0].cells
    for idx, col_t in enumerate(["Trámite Oficial", "Organismo", "Coste Aprox.", "Qué protege exactamente"]):
        hdr[idx].text = col_t
        set_cell_bg(hdr[idx], "0F172A")
        for r in hdr[idx].paragraphs[0].runs:
            r.bold = True
            r.font.color.rgb = RGBColor(255, 255, 255)

    reg_rows = [
        ("1. Depósito de Código Fuente y Manual Metodológico",
         "Registro Territorial de la Propiedad Intelectual (Sede Electrónica Ministerio de Cultura) o SafeCreative",
         "~14,11 € (tasa pública oficial)",
         "Prueba fehaciente de autoría y fecha sobre el código fuente completo (Python + JS) y el Manual PRISMA-ERGO (Arts. 95–104 TRLPI)."),
        ("2. Registro de Marca Nacional 'PRISMA-ERGO'",
         "OEPM (Oficina Española de Patentes y Marcas)",
         "~125 € (1ª clase) + ~81 € clase extra (10 años)",
         "Monopolio legal del nombre y logotipo en España en Clase 9 (software descargable/PWA), Clase 42 (SaaS en la nube) y Clase 45 (prevención/seguridad laboral)."),
        ("3. Protocolo de Secreto Empresarial",
         "Archivo interno privado + custodia cifrada + NDA",
         "0 € (gestión documental propia)",
         "Ampara bajo la Ley 1/2019 los pesos internos de calibración ICPE, scripts de servidor y cartera CRM siempre que no se publiquen en abierto."),
    ]
    for row_vals in reg_rows:
        rc = steps_table.add_row().cells
        for i, val in enumerate(row_vals):
            rc[i].text = val

    # 3. Acta Técnica de Huellas SHA-256 para Depósito Registral / Notarial
    add_heading_styled(doc, "3. Acta de Huellas Criptográficas (SHA-256) de tus Archivos Maestros", level=1)
    doc.add_paragraph(
        "Conserva esta tabla junto con un archivo .ZIP de tu proyecto: las huellas SHA-256 demuestran matemáticamente "
        "que eres poseedor exacto de cada archivo original en esta fecha sin necesidad de revelar el código a terceros:"
    )

    files_to_hash = [
        ("Motor Maestro de Algoritmos (Privado)", os.path.join(BASE_DIR, "src_private", "algorithms.master.js")),
        ("Aplicación Frontend Completa (Privada)", os.path.join(BASE_DIR, "src_private", "app.master.js")),
        ("Servidor Backend y Motor ICPE", os.path.join(BASE_DIR, "server.py")),
        ("Escudo Criptográfico HMAC y Anti-Scraping", os.path.join(BASE_DIR, "security_shield.py")),
        ("Generador Nativo ISO 18004 de Códigos QR", os.path.join(BASE_DIR, "qr_svg.py")),
        ("Manual Metodológico PRISMA-ERGO (.docx)", os.path.join(BASE_DIR, "docs", "Manual_Metodo_PRISMA-ERGO_v1.docx")),
    ]

    htab = doc.add_table(rows=1, cols=3)
    htab.style = "Table Grid"
    hh = htab.rows[0].cells
    for i, t in enumerate(["Componente Original", "Ruta Maestra", "Huella Criptográfica SHA-256"]):
        hh[i].text = t
        set_cell_bg(hh[i], "0284C7")
        for r in hh[i].paragraphs[0].runs:
            r.bold = True
            r.font.color.rgb = RGBColor(255, 255, 255)

    for label, fpath in files_to_hash:
        if os.path.isfile(fpath):
            row = htab.add_row().cells
            row[0].text = label
            row[1].text = os.path.relpath(fpath, BASE_DIR)
            row[2].text = sha256_file(fpath)

    # 4. Modelo de Contrato de Licencia SaaS / EULA B2B Anti-Copia
    add_heading_styled(doc, "4. Modelo de Condiciones de Licencia B2B (EULA SaaS Anti-Copia)", level=1)
    doc.add_paragraph(
        "Incluye estas cláusulas como aceptación obligatoria ('checkbox' antes del pago o anexo al presupuesto) para todos tus clientes:"
    )

    eula_clauses = [
        ("PRIMERA. Titularidad Exclusiva de la Propiedad Intelectual.",
         "El Licenciante ([TU NOMBRE O SOCIEDAD], NIF [________]) ostenta en exclusiva todos los derechos de propiedad intelectual, "
         "industrial y secretos empresariales sobre la plataforma PRISMA-ERGO®, su código fuente y objeto, arquitectura visual, "
         "cuestionario digital EPESO-9, índice de priorización ICPE, goniómetro digital y plantillas de informes, conforme a los artículos 95 a 104 del RDL 1/1996 (TRLPI). "
         "La suscripción concede únicamente una licencia de uso temporal, no exclusiva, intransferible y revocable."),
        ("SEGUNDA. Prohibiciones Expresas Anti-Copia e Ingeniería Inversa.",
         "Queda terminantemente prohibido al Cliente, a sus empleados y a terceros vinculados: "
         "(a) descompilar, desensamblar, desofuscar o aplicar ingeniería inversa sobre cualquier script o API de PRISMA-ERGO; "
         "(b) extraer datos o pantallas mediante robots, scrapers o herramientas automatizadas; "
         "(c) utilizar la plataforma, sus flujos de trabajo, escalas o informes como referencia para desarrollar, entrenar o comercializar otro software, "
         "hoja de cálculo o metodología competidora ('prohibición de benchmarking competitivo y obras derivadas'); "
         "(d) compartir claves de acceso o licencias entre distintas razones sociales o técnicos no autorizados."),
        ("TERCERA. Trazabilidad Forense y Auditoría de Licencias.",
         "El Cliente reconoce y acepta que la plataforma inserta sellos criptográficos (HMAC-SHA256) y huellas digitales invisibles ('Canary Tokens') "
         "asociadas a su licencia en las sesiones e informes exportados, con la exclusiva finalidad de verificar la autenticidad documental y detectar filtraciones ilícitas."),
        ("CUARTA. Cláusula Penal Indemnizatoria Automática.",
         "El incumplimiento de cualquiera de las prohibiciones de la Cláusula Segunda facultará al Licenciante para resolver y bloquear de forma inmediata la licencia, "
         "devengándose automáticamente una penalización líquida y exigible de VEINTICINCO MIL EUROS (25.000 €) en concepto de cláusula penal (Art. 1152 del Código Civil), "
         "sin perjuicio de la reclamación adicional de los daños y perjuicios totales y de las acciones penales previstas en los artículos 270 y 278 del Código Penal."),
    ]
    for c_title, c_body in eula_clauses:
        p = doc.add_paragraph()
        r = p.add_run(c_title + " ")
        r.bold = True
        p.add_run(c_body)

    # 5. Modelo de Acuerdo de Confidencialidad (NDA)
    add_heading_styled(doc, "5. Modelo Rápido de Acuerdo de Confidencialidad (NDA Pre-Demo)", level=1)
    doc.add_paragraph(
        "Úsalo antes de enseñar las tripas del negocio, métricas o demos profundas a socios comerciales, grandes Servicios de Prevención o colaboradores:"
    )
    nda_text = (
        "REUNIDOS: De una parte, [TU NOMBRE / EMPRESA], con NIF [________] ('Parte Reveladora'), titular del sistema PRISMA-ERGO; "
        "y de otra, [NOMBRE EMPRESA / COLABORADOR], con NIF [________] ('Parte Receptora').\n"
        "ACUERDAN:\n"
        "1. Toda información técnica, algorítmica, comercial, estructura de precios, diseños de interfaz y demostraciones del software PRISMA-ERGO "
        "tendrá carácter de SECRETO EMPRESARIAL conforme a la Ley 1/2019.\n"
        "2. La Parte Receptora se obliga durante un plazo de CINCO (5) AÑOS a no divulgar dicha información ni utilizarla directa o indirectamente "
        "para desarrollar, encargar o comercializar herramientas digitales de ergonomía participativa o evaluación biomecánica similares.\n"
        "3. El incumplimiento de este compromiso generará una indemnización mínima pactada de 30.000 €, exigible ante los Juzgados de lo Mercantil de [TU CIUDAD].\n\n"
        "En [CIUDAD], a [FECHA].\n"
        "Fdo. Parte Reveladora: ______________________     Fdo. Parte Receptora: ______________________"
    )
    p_nda = doc.add_paragraph(nda_text)
    for r in p_nda.runs:
        r.font.size = Pt(10)

    doc.save(OUT_DOCX)
    print("Saved Legal Shield DOCX:", OUT_DOCX)


if __name__ == "__main__":
    main()
