# ECOSISTEMA COMPLETO DE PROYECTOS (COPIA DE SEGURIDAD OFICIAL — DICIEMBRE 2026)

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
