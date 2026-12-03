#!/usr/bin/env python3
"""
build_backup_zips.py — Empaquetador limpio de Copias de Seguridad (.zip) para descarga local
Excluye directorios pesados de caché/dependencias (node_modules, __pycache__) pero conserva los bundles
compilados (`public/assets/app.bundle.js`), bases de datos SQLite (`data/*.db`), migraciones Supabase,
código fuente completo (`src/`) y todos los documentos Word (.docx) y Excel (.xlsx).
"""

import os
import shutil
import zipfile

OUT_DIR = "/home/user/descargas"
EXCLUDE_DIRS = {"node_modules", "__pycache__", ".git", ".cache", ".npm", ".vite", "dist"}

README_MASTER = """# ECOSISTEMA COMPLETO DE PROYECTOS (COPIA DE SEGURIDAD OFICIAL — DICIEMBRE 2026)

Esta copia contiene todos tus proyectos funcionales, bases de datos, esquemas Cloud (Supabase) y dossieres oficiales Word/Excel listos para ejecutar en tu ordenador o desplegar en servidor propio:

## 1. Contenido de la Copia Maestra
1. **`civiskalma-platform/` — CIVISKALMA SUITE® v4.0 (3 Verticales en 1 código base React + TS + Python/SQLite + Supabase)**:
   - **SONOKALMA® (`education`)**: Aulas, Comedores (*Jantokis*), Nodos Satélite, Luz Verde Activa, Liga Escolar de Fair Play y Mapa LOPIVI.
   - **CIVISWORK® (`enterprise`)**: Puntos Laborales Anti-Mobbing, Reescritor Asertivo CNV, Escudo Verbal Efímero en RAM y Mostradores de Atención al Público (LPRL / ITSS 104-2021 / Convenio 190 OIT).
   - **BIDELAGUN® (`public_safety`)**: Protección Personal Nocturna, Activación en 1s, Modo Sigilo, PIN de Coacción (`9999`), Llamada Falsa con Voz y Centro Receptor Punto Morado / `112` con custodia `SHA-256`.
2. **`civisdata-warehouse/` — CIVISDATA WAREHOUSE® v1.0 (Consola Independiente de Banco Central de Datos)**:
   - Almacén centralizado de datos objetivos, conectores ETL, plazos legales de retención/purga RGPD y Semáforo de Reincidencia (`1º-2º-3º`) con emisión de Actas PDF de propuesta orientativa para el órgano competente (manteniendo `PRISMA-ERGO` 100% exenta de sanción).
3. **`prisma-ergo/` — PRISMA-ERGO® v2.1 (Ergonomía Participativa y Prevención TME)**:
   - Método propio + App de encuestas QR, evaluación biomecánica ICPE y planes de mejora ergonómica (0% régimen sancionador).
4. **`sonokalma/` — SONOKALMA® v2.0 Edición Ligera Independiente**:
   - Versión autónoma 3-en-1 PWA para colegios individuales.
5. **`documentacion_oficial/`**:
   - Todos los manuales metodológicos, planes de negocio, blindaje legal/anti-copia y kits operativos en formato `.docx` y `.xlsx`.

---

## 2. Cómo ejecutarlo en tu Ordenador en 1 clic (Sólo necesitas tener Python 3 instalado)

No necesitas instalar `Node.js` para probar o usar las aplicaciones porque el frontend React/TypeScript ya va compilado y optimizado en `public/assets/app.bundle.js`.

- **En Windows**: Haz doble clic en **`INICIAR_EN_WINDOWS.bat`**.
- **En Mac / Linux**: Abre terminal en esta carpeta y ejecuta `bash iniciar_en_mac_o_linux.sh`.

Se abrirán automáticamente en tu navegador:
- **Suite 3 Verticales (SonoKalma + CivisWork + BideLagun)**: http://localhost:8090
- **Banco Central de Datos (CivisData Warehouse)**: http://localhost:8095
- **PRISMA-ERGO v2.1 (Ergonomía Participativa)**: http://localhost:8085

*(Si deseas modificar el código fuente TypeScript en `civiskalma-platform/src/`, ejecuta `npm install` y `npm run build` dentro de `civiskalma-platform/`).*
"""

BAT_LAUNCHER = """@echo off
chcp 65001 >nul
echo ============================================================================
echo   INICIANDO ECOSISTEMA COMPLETO EN TU ORDENADOR (LOCALHOST)
echo ============================================================================
start "CivisKalma Suite v4 (8090)" cmd /k "cd /d %~dp0civiskalma-platform && python server.py"
start "Banco Central CivisData (8095)" cmd /k "cd /d %~dp0civisdata-warehouse && set PORT=8095 && python server.py"
start "PRISMA-ERGO v2.1 (8085)" cmd /k "cd /d %~dp0prisma-ergo && set PORT=8085 && python server.py"
timeout /t 2 >nul
start http://localhost:8090
start http://localhost:8095
echo Listo. Las aplicaciones se han abierto en tu navegador.
pause
"""

SH_LAUNCHER = """#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
echo "Iniciando CivisKalma Suite v4 en http://localhost:8090 ..."
(cd "$DIR/civiskalma-platform" && PORT=8090 python3 server.py) &
PID1=$!
echo "Iniciando Banco Central CivisData en http://localhost:8095 ..."
(cd "$DIR/civisdata-warehouse" && PORT=8095 python3 server.py) &
PID2=$!
echo "Iniciando PRISMA-ERGO v2.1 en http://localhost:8085 ..."
(cd "$DIR/prisma-ergo" && PORT=8085 python3 server.py) &
PID3=$!
echo "Servidores activos (PIDs: $PID1, $PID2, $PID3). Pulsa Ctrl+C para detener."
trap "kill $PID1 $PID2 $PID3 2>/dev/null || true" EXIT
wait
"""


def add_folder_to_zip(zf: zipfile.ZipFile, src_dir: str, arc_prefix: str):
    for root, dirs, files in os.walk(src_dir):
        dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
        for fname in files:
            if fname.endswith((".pyc", ".pyo")):
                continue
            full_path = os.path.join(root, fname)
            rel_path = os.path.relpath(full_path, src_dir)
            zf.write(full_path, os.path.join(arc_prefix, rel_path))


def collect_docs() -> list[tuple[str, str]]:
    candidates = [
        ("/home/user/civisdata-warehouse/docs/Banco_Central_Datos_Inventario_4_Apps_y_Protocolo_Sancionador.docx", "01_Banco_Central_Datos_Inventario_4_Apps_y_Protocolo_Sancionador.docx"),
        ("/home/user/civiskalma-platform/docs/Dossier_Triple_SONOKALMA_CIVISWORK_y_BIDELAGUN_PuntosMorados.docx", "02_Dossier_Triple_SONOKALMA_CIVISWORK_y_BIDELAGUN_PuntosMorados.docx"),
        ("/home/user/civiskalma-platform/docs/Dossier_MultiVertical_SONOKALMA_y_CIVISWORK_AntiMobbing.docx", "03_Dossier_MultiVertical_SONOKALMA_y_CIVISWORK_AntiMobbing.docx"),
        ("/home/user/sonokalma/docs/Plan_3en1_Negocio_RGPD_Menores_y_Blindaje_SONOKALMA.docx", "04_Plan_3en1_Negocio_RGPD_Menores_y_Blindaje_SONOKALMA.docx"),
        ("/home/user/prisma-ergo/docs/Manual_Metodo_PRISMA-ERGO_v1.docx", "05_Manual_Metodo_PRISMA-ERGO_v1.docx"),
        ("/home/user/prisma-ergo/docs/Plan_Negocio_y_Monetizacion_PRISMA-ERGO.docx", "06_Plan_Negocio_y_Monetizacion_PRISMA-ERGO.docx"),
        ("/home/user/prisma-ergo/docs/Kit_Blindaje_Legal_y_AntiCopia_PRISMA-ERGO.docx", "07_Kit_Blindaje_Legal_y_AntiCopia_PRISMA-ERGO.docx"),
        ("/home/user/prisma-ergo/docs/Kit_Operativo_PRISMA-ERGO.xlsx", "08_Kit_Operativo_PRISMA-ERGO.xlsx"),
        ("/home/user/uploads/bidelagun_red_de_protecci_n_y_respuesta_r_pida.html", "09_Prototipo_HTML_Standalone_BideLagun.html"),
    ]
    return [(src, arc) for src, arc in candidates if os.path.isfile(src)]


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    # También copiar el prototipo standalone de BideLagun dentro de civiskalma-platform/public/ por comodidad
    if os.path.isfile("/home/user/uploads/bidelagun_red_de_protecci_n_y_respuesta_r_pida.html"):
        shutil.copy2(
            "/home/user/uploads/bidelagun_red_de_protecci_n_y_respuesta_r_pida.html",
            "/home/user/civiskalma-platform/public/bidelagun_standalone.html",
        )

    docs_list = collect_docs()

    # Nota: en civisdata-warehouse/server.py hacemos que las rutas a las DBs externas tengan fallback relativo
    # cuando se descomprime en el ordenador del usuario (../prisma-ergo/data/..., ../civiskalma-platform/data/...)

    # 1. ZIP individual: CivisKalma Suite v4 (SonoKalma + CivisWork + BideLagun)
    z1 = os.path.join(OUT_DIR, "1_CIVISKALMA_SUITE_v4_SonoKalma_CivisWork_BideLagun.zip")
    with zipfile.ZipFile(z1, "w", zipfile.ZIP_DEFLATED) as zf:
        add_folder_to_zip(zf, "/home/user/civiskalma-platform", "civiskalma-platform")
        zf.writestr("civiskalma-platform/LEEME.txt", "Ejecuta: python server.py y abre http://localhost:8090\n")

    # 2. ZIP individual: CivisData Warehouse (Banco Central de Datos)
    z2 = os.path.join(OUT_DIR, "2_CIVISDATA_WAREHOUSE_Banco_Central_Datos.zip")
    with zipfile.ZipFile(z2, "w", zipfile.ZIP_DEFLATED) as zf:
        add_folder_to_zip(zf, "/home/user/civisdata-warehouse", "civisdata-warehouse")
        zf.writestr("civisdata-warehouse/LEEME.txt", "Ejecuta: python server.py y abre http://localhost:8095\n")

    # 3. ZIP individual: PRISMA-ERGO v2.1
    z3 = os.path.join(OUT_DIR, "3_PRISMA_ERGO_v2.1_Ergonomia_Participativa.zip")
    with zipfile.ZipFile(z3, "w", zipfile.ZIP_DEFLATED) as zf:
        add_folder_to_zip(zf, "/home/user/prisma-ergo", "prisma-ergo")

    # 4. ZIP individual: SONOKALMA v2.0 Standalone
    z4 = os.path.join(OUT_DIR, "4_SONOKALMA_v2.0_Standalone_Jantoki_Aulas.zip")
    with zipfile.ZipFile(z4, "w", zipfile.ZIP_DEFLATED) as zf:
        add_folder_to_zip(zf, "/home/user/sonokalma", "sonokalma")

    # 5. ZIP individual: Pack Documentación Oficial Word y Excel
    z5 = os.path.join(OUT_DIR, "5_PACK_DOCUMENTACION_OFICIAL_WORD_Y_EXCEL.zip")
    with zipfile.ZipFile(z5, "w", zipfile.ZIP_DEFLATED) as zf:
        for src, arc in docs_list:
            zf.write(src, os.path.join("documentacion_oficial", arc))

    # 6. COPIA MAESTRA INTEGRAL (TODO EN UNO)
    z_master = os.path.join(OUT_DIR, "ECOSISTEMA_COMPLETO_4_APPS_Y_BANCO_DATOS_2026.zip")
    with zipfile.ZipFile(z_master, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("ECOSISTEMA_COMPLETO_2026/LEEME_COMO_ARRANCAR_EN_TU_ORDENADOR.md", README_MASTER)
        zf.writestr("ECOSISTEMA_COMPLETO_2026/INICIAR_EN_WINDOWS.bat", BAT_LAUNCHER.replace("\n", "\r\n"))
        zf.writestr("ECOSISTEMA_COMPLETO_2026/iniciar_en_mac_o_linux.sh", SH_LAUNCHER)
        add_folder_to_zip(zf, "/home/user/civiskalma-platform", "ECOSISTEMA_COMPLETO_2026/civiskalma-platform")
        add_folder_to_zip(zf, "/home/user/civisdata-warehouse", "ECOSISTEMA_COMPLETO_2026/civisdata-warehouse")
        add_folder_to_zip(zf, "/home/user/prisma-ergo", "ECOSISTEMA_COMPLETO_2026/prisma-ergo")
        add_folder_to_zip(zf, "/home/user/sonokalma", "ECOSISTEMA_COMPLETO_2026/sonokalma")
        for src, arc in docs_list:
            zf.write(src, os.path.join("ECOSISTEMA_COMPLETO_2026/documentacion_oficial", arc))

    for f in sorted(os.listdir(OUT_DIR)):
        p = os.path.join(OUT_DIR, f)
        print(f"ZIP LISTO: {f} ({os.path.getsize(p) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
