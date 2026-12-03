#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generador del Dossier Integral SONOKALMA®:
Arquitectura 3 en 1 (Web + Software Pizarra + App Móvil), Cumplimiento LOPDGDD Menores,
Plan de Negocio B2B/B2G y Kit de Blindaje Anti-Copia con Huellas SHA-256.
"""

import hashlib
import os
from datetime import datetime
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BASE_DIR = "/home/user/sonokalma"
OUT_DOCX = os.path.join(BASE_DIR, "docs", "Plan_3en1_Negocio_RGPD_Menores_y_Blindaje_SONOKALMA.docx")


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(65536)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def set_cell_bg(cell, hex_color: str):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def h_styled(doc, text, level=1):
    h = doc.add_heading(text, level=level)
    for r in h.runs:
        r.font.color.rgb = RGBColor(15, 23, 42) if level == 1 else RGBColor(13, 148, 136)
    return h


def main():
    doc = Document()
    for s in doc.sections:
        s.top_margin = Cm(2.1)
        s.bottom_margin = Cm(2.1)
        s.left_margin = Cm(2.2)
        s.right_margin = Cm(2.2)

    p0 = doc.add_paragraph()
    p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r0 = p0.add_run("ECOSISTEMA 3 EN 1 (WEB + SOFTWARE PIZARRA + APP MÓVIL) · RGPD MENORES · PROPIEDAD INTELECTUAL")
    r0.bold = True
    r0.font.size = Pt(9.5)
    r0.font.color.rgb = RGBColor(13, 148, 136)

    pt = doc.add_paragraph()
    pt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rt = pt.add_run("SONOKALMA®\nSEMÁFORO ACÚSTICO GAMIFICADO PARA AULAS Y JANTOKIS")
    rt.bold = True
    rt.font.size = Pt(20)
    rt.font.color.rgb = RGBColor(15, 23, 42)

    ps = doc.add_paragraph()
    ps.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rs = ps.add_run(
        f"Plan Funcional 3 en 1, Monetización B2B/B2G, Blindaje de Privacidad Infantil y Protección Anti-Copia\n"
        f"Generado el {datetime.now().strftime('%Y-%m-%d %H:%M UTC')}"
    )
    rs.font.size = Pt(10)
    rs.font.color.rgb = RGBColor(100, 116, 139)

    # 1. Arquitectura 3 en 1
    h_styled(doc, "1. Cómo Funciona la Combinación 3 en 1 (Web + Software + App Móvil)", level=1)
    doc.add_paragraph(
        "SONOKALMA® está diseñada desde la raíz como un ecosistema 3 en 1 sobre tecnología Cloud + PWA + Código QR. "
        "Con una sola base tecnológica cubres los tres soportes que necesita un colegio o empresa de comedor sin pagar "
        "comisiones del 30 % a tiendas de aplicaciones ni obligar a instalar programas pesados:"
    )

    roles = [
        ("1. SOFTWARE DE PIZARRA DIGITAL / PANTALLA DE COMEDOR (PWA Escritorio Windows, Mac, Chromebook, Linux)",
         "Se abre o instala en 1 clic en el ordenador de la pizarra interactiva del aula o en el televisor/pantalla del jantoki. "
         "Utiliza el micrófono integrado para calcular decibelios en tiempo real, aplica el filtro inteligente de 5 segundos que ignora golpes puntuales "
         "de cubiertos o sillas (<1,5 s), proyecta los 4 mundos visuales (Globo Aerostático, Bosque Mágico, Semáforo Pro y Marcador de 6 Mesas) "
         "y lanza las Micro-pausas de 60 segundos (Respiración 4-2-4, Mímica y Congelados Acústicos)."),
        ("2. APP MÓVIL / TABLET DE BOLSILLO PARA MONITORAS Y DOCENTES (Mando Remoto por QR)",
         "En un comedor escolar de 120–180 niños, la monitora camina entre las mesas y no puede desplazarse al ordenador de la pared. "
         "Escaneando el Código QR del comedor con su móvil, su teléfono se convierte en un mando a distancia sincronizado en directo con la pantalla grande: "
         "puede dar '+1 Estrella' a la Mesa Verde o Azul con el pulgar, activar el Cuenco Tibetano a distancia o lanzar una pausa de calma."),
        ("3. PÁGINA WEB COMERCIAL + PANEL CLOUD DE DIRECCIÓN / CATERING",
         "Por fuera actúa como tu página web de venta B2B con calculadora de impacto vocal docente y solicitud de presupuestos. "
         "Por dentro ofrece al equipo directivo, a la empresa de catering o al ayuntamiento las gráficas semanales por turnos de comedor y las "
         "Memorias Oficiales en PDF con sello criptográfico para justificar licitaciones públicas y planes de salud laboral."),
    ]
    for title, body in roles:
        p = doc.add_paragraph(style="List Bullet")
        rb = p.add_run(title + ": ")
        rb.bold = True
        p.add_run(body)

    # 2. Protección Estricta de Menores (RGPD / LOPDGDD)
    h_styled(doc, "2. Blindaje Legal de Datos de Menores (Tu Mayor Argumento ante Directores y Familias)", level=1)
    doc.add_paragraph(
        "La primera pregunta de cualquier director de colegio o AMPA cuando ve una app que usa el micrófono es: "
        "'¿Está grabando las voces de los niños?'. SONOKALMA® convierte esa objeción en tu mayor fortaleza competitiva "
        "cumpliendo de raíz el RGPD (UE 2016/679) y los artículos 7, 84 y 92 de la LOPDGDD (Ley Orgánica 3/2018):"
    )
    rgpd_points = [
        "Cero grabación y cero transmisión de audio: La Web Audio API lee únicamente la amplitud energética instantánea (RMS) en un búfer numérico volátil de 2048 muestras en la memoria RAM local del equipo, sobrescribiéndolo 10 veces por segundo. Jamás existe archivo de audio (.wav/.mp3) ni envío de voz a ningún servidor.",
        "Cero datos personales de menores: El sistema trabaja exclusivamente con unidades colectivas anónimas ('Aula 3ºB', '1º Turno Jantoki', 'Mesa Azul'). No existen cuentas, nombres, fotos ni voces de alumnos.",
        "Exención de consentimientos complejos: Al no existir tratamiento de datos personales ni biométricos de menores, el centro puede implantar la herramienta de forma inmediata como recurso pedagógico y de prevención de riesgos laborales docentes.",
    ]
    for pt_txt in rgpd_points:
        doc.add_paragraph(pt_txt, style="List Bullet")

    h_styled(doc, "2.1. Dictamen Legal: ¿Se pueden detectar y registrar gritos, insultos racistas y bullying?", level=2)
    doc.add_paragraph(
        "Para proteger tu negocio y a los colegios frente a sanciones de la AEPD (Agencia Española de Protección de Datos), "
        "SONOKALMA® separa estrictamente lo que SÍ es 100 % legal automatizar de lo que la legislación europea prohíbe grabar en menores:"
    )
    legal_matrix = [
        ("A) Gritos agudos, chillidos y subidas bruscas de tono -> SÍ SE DETECTAN AUTOMÁTICAMENTE Y SÍ SE REGISTRAN (100 % Legal)",
         "Se detectan mediante física acústica pura (análisis espectral FFT en la banda de 1,2 a 3,9 kHz + pendiente de ataque > +15 dB/s en memoria RAM) "
         "sin escuchar ni transcribir palabras. Al ser un dato ambiental anónimo de zona, puede transferirse al Semáforo y guardarse en el historial estadístico sin infringir el RGPD."),
        ("B) Transcripción automática de voz (Speech-to-Text) buscando insultos en menores -> PROHIBIDO EN ESCUCHA CONTINUA (Bloqueado por diseño)",
         "Activar micrófonos con IA que escuchen y transcriban continuamente las conversaciones de niños en comedores, aulas o pasillos vulnera el principio de proporcionalidad "
         "(Art. 5.1.c RGPD), el Art. 7 LOPDGDD, el secreto de las comunicaciones (Art. 18 CE) y el Art. 5.1.f del Reglamento Europeo de IA (UE 2024/1689, que prohíbe inferir emociones en centros educativos)."),
        ("C) La Solución Legal Ganadora de SONOKALMA® para Racismo, Faltas de Respeto y Bullying (Protocolo LOPIVI Art. 35)",
         "1º El Nodo Micrófono Satélite detecta el grito o subida brusca de tono en un punto ciego (ej. rincón del comedor o pasillo de baños) y avisa en 2 segundos al móvil de la monitora. "
         "2º La monitora acude presencialmente y, si constata un insulto racista, falta de respeto o acoso, lo registra en 2 toques desde su App Móvil en el Libro Oficial LOPIVI "
         "de forma codificada por zona y categoría (sin grabar audio ni exponer nombres de menores en la nube). Así cumples al 100 % la Ley Orgánica 8/2021 (LOPIVI) y el RGPD."),
        ("D) Red Inalámbrica de Nodos Micrófono Satélite hacia Semáforo SIN Micrófono",
         "Cualquier móvil o tablet actúa como sensor remoto ('Nodo Satélite') cerca de las mesas o pasillos y transfiere el estímulo numérico por Wi-Fi/4G al televisor o proyector del Semáforo, "
         "aunque la pantalla del Semáforo esté colgada en alto y carezca por completo de micrófono."),
    ]
    for lt, lb in legal_matrix:
        p_lm = doc.add_paragraph(style="List Bullet")
        rlm = p_lm.add_run(lt + ": ")
        rlm.bold = True
        p_lm.add_run(lb)

    # 3. Modelo de Negocio B2B / B2G
    h_styled(doc, "3. Estrategia de Monetización Económica (Dónde está el Dinero Real)", level=1)
    tab = doc.add_table(rows=1, cols=4)
    tab.style = "Table Grid"
    hdr = tab.rows[0].cells
    for i, c_name in enumerate(["Plan Comercial", "Cliente Objetivo", "Precio Recomendado", "Clave para Cerrar la Venta"]):
        hdr[i].text = c_name
        set_cell_bg(hdr[i], "0F172A")
        for r in hdr[i].paragraphs[0].runs:
            r.bold = True
            r.font.color.rgb = RGBColor(255, 255, 255)

    plans = [
        ("Plan Aula Pro", "Docentes individuales (Infantil, Primaria, Música, NEAE)", "79 € / año (o 9 €/mes)", "Puerta de entrada viral: un profe lo usa en su clase y convence al director de comprar el Plan Colegio."),
        ("Plan Colegio + Jantoki", "Colegios públicos, concertados, ikastolas y AMPAs", "390 € / año", "Cuesta 10 veces menos que comprar semáforos físicos de pared (que valen ~250 € por unidad y no dan informes)."),
        ("Plan Empresa de Catering", "Empresas gestoras de comedores escolares (10–50 colegios)", "1.490 € – 3.500 € / año", "EL CLIENTE ESTRELLA: les permite presentar un 'Programa Medible de Jantokis Libres de Ruido' y ganar puntos en concursos públicos."),
        ("Plan Red Municipal", "Ayuntamientos, Diputaciones y Servicios de PRL Educativa", "Desde 2.900 € / año", "Financiable con partidas de salud laboral (bajas por disfonía docente), convivencia e inclusión TEA."),
    ]
    for row_data in plans:
        rc = tab.add_row().cells
        for i, v in enumerate(row_data):
            rc[i].text = v

    # 4. Blindaje Anti-Copia y Huellas SHA-256
    h_styled(doc, "4. Blindaje Técnico y Jurídico Anti-Copia Activado en SONOKALMA®", level=1)
    doc.add_paragraph(
        "SONOKALMA® incorpora de serie el Escudo Anti-Copia de 5 Capas (código maestro aislado en 'src_private/', "
        "motor DSP ofuscado XOR+Base64 en 'public/acoustic_engine.js', licencias firmadas con HMAC-SHA256, sellos SHA-256 "
        "con marca de agua en memorias PDF y bloqueo de inspección/copiado en cliente)."
    )

    files_hash = [
        ("Motor DSP Acústico Maestro (Privado)", os.path.join(BASE_DIR, "src_private", "acoustic_engine.master.js")),
        ("Aplicación Completa 3-en-1 (Privada)", os.path.join(BASE_DIR, "src_private", "app.master.js")),
        ("Servidor Cloud + Sincronización QR", os.path.join(BASE_DIR, "server.py")),
        ("Escudo Criptográfico HMAC-SHA256", os.path.join(BASE_DIR, "security_shield.py")),
    ]
    ht = doc.add_table(rows=1, cols=3)
    ht.style = "Table Grid"
    for i, t in enumerate(["Archivo Original", "Ubicación Privada", "Huella Criptográfica SHA-256 (Registro PI)"]):
        ht.rows[0].cells[i].text = t
        set_cell_bg(ht.rows[0].cells[i], "0D9488")
        for r in ht.rows[0].cells[i].paragraphs[0].runs:
            r.bold = True
            r.font.color.rgb = RGBColor(255, 255, 255)

    for lbl, fp in files_hash:
        if os.path.isfile(fp):
            c = ht.add_row().cells
            c[0].text = lbl
            c[1].text = os.path.relpath(fp, BASE_DIR)
            c[2].text = sha256_file(fp)

    h_styled(doc, "5. Cláusula Anti-Copia para Contratos con Colegios y Empresas de Catering", level=2)
    doc.add_paragraph(
        "«PROPIEDAD INTELECTUAL Y PROHIBICIÓN DE COPIA: El software SONOKALMA®, sus mundos visuales, algoritmos de filtrado "
        "acústico anti-picos y formatos de memoria son titularidad exclusiva del Licenciante (Arts. 95–104 TRLPI y Ley 1/2019). "
        "Queda estrictamente prohibida la descompilación, copia de dinámicas visuales, cesión de claves entre centros no licenciados "
        "o desarrollo de herramientas derivadas, devengándose una penalización automática de 25.000 € por infracción.»"
    )

    doc.save(OUT_DOCX)
    print("Saved SONOKALMA Dossier:", OUT_DOCX)


if __name__ == "__main__":
    main()
