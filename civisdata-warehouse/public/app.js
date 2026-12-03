(function () {
  let STATE = null;
  let ACTIVE_TAB = "descargas"; // Abre directo en el Centro de Copias y Descarga al Ordenador (.ZIP)
  let APP_FILTER = "ALL";
  let CHART_APP = "sonokalma";

  async function apiGet() {
    const res = await fetch("api/warehouse");
    STATE = await res.json();
    render();
  }

  async function apiPost(endpoint, payload) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
    });
    STATE = await res.json();
    render();
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stepLabel(step, slug) {
    if (slug === "prisma_ergo" || step === 0) {
      return "✅ EXENTA DE SANCIÓN · Sólo Mejora Técnica Ergonómica";
    }
    if (step === 1) return "🟡 Escalón 1/3 · Acción Preventiva Primaria";
    if (step === 2) return "🟠 Escalón 2/3 · Reincidencia Temprana (Medida Correctora)";
    return "🔴 Escalón 3/3 · Reincidencia Acreditada → Propuesta Oficial de Sanción / Derivación";
  }

  function appShortTitle(slug) {
    const map = {
      sonokalma: "🏫 SONOKALMA® (Educación / Jantoki / Deporte)",
      civiswork: "🏢 CIVISWORK® (PRL Anti-Mobbing / Mostradores)",
      bidelagun: "🟣 BIDELAGUN® (Puntos Morados / Seguridad Nocturna)",
      prisma_ergo: "🦾 PRISMA-ERGO® (Ergonomía · Sin Sanción)",
    };
    return map[slug] || slug;
  }

  window.openOfficialProposalPdf = function (dossierCode) {
    if (!STATE) return;
    const d = STATE.dossiers.find((x) => x.dossier_code === dossierCode);
    if (!d || d.app_slug === "prisma_ergo") return;
    const pol = STATE.policies.find((p) => p.app_slug === d.app_slug) || {};
    const events = STATE.vault.filter((v) => v.dossier_code === d.dossier_code);
    const seal = STATE.warehouse_meta.seal;

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe Objetivo y Propuesta Orientativa — ${esc(d.dossier_code)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 34px; color: #0f172a; line-height: 1.48; }
    .hdr { border-bottom: 3px solid #991b1b; padding-bottom: 12px; margin-bottom: 18px; display:flex; justify-content:space-between; }
    .tag { background:#fee2e2; color:#991b1b; font-size:11px; font-weight:800; padding:4px 10px; border-radius:6px; }
    h1 { font-size:18px; margin:8px 0 4px; }
    .box { background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin:12px 0; font-size:13px; }
    .prop-box { background:#fffbeb; border:1px solid #f59e0b; border-left:5px solid #dc2626; border-radius:8px; padding:12px 14px; margin:14px 0; font-size:13px; }
    table { width:100%; border-collapse:collapse; margin-top:10px; font-size:12px; }
    th { background:#0f172a; color:#fff; text-align:left; padding:7px 9px; }
    td { border-bottom:1px solid #cbd5e1; padding:7px 9px; }
    .disclaimer { margin-top:22px; padding:12px; background:#f1f5f9; border:1px dashed #64748b; border-radius:8px; font-size:11px; color:#334155; }
    @media print { .no-print { display:none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px;">
    <button onclick="window.print()" style="background:#0f172a;color:#fff;border:none;padding:9px 16px;border-radius:6px;font-weight:700;cursor:pointer;">Imprimir / Guardar PDF Oficial para Órgano Competente</button>
  </div>
  <div class="hdr">
    <div>
      <span class="tag">CIVISDATA WAREHOUSE® · ACTA TÉCNICA DE REINCIDENCIA OBJETIVA</span>
      <h1>INFORME DE HECHOS OBJETIVOS Y PROPUESTA ORIENTATIVA DE ACTUACIÓN / SANCIÓN</h1>
      <div style="font-size:12.5px;color:#334155;"><strong>Expediente Seudonimizado:</strong> ${esc(d.dossier_code)} · <strong>Sistema Origen:</strong> ${esc(appShortTitle(d.app_slug))}</div>
    </div>
    <div style="text-align:right;font-size:11.5px;color:#475569;">
      <div><strong>Fecha:</strong> ${esc(seal.issued_date)}</div>
      <div><strong>Sello HMAC:</strong> ${esc(seal.seal_code)}</div>
      <div><strong>Repeticiones:</strong> ${d.incident_count} hechos objetivos</div>
    </div>
  </div>

  <div class="box">
    <div><strong>Unidad / Espacio / Foco Monitorizado:</strong> ${esc(d.zone_or_unit)}</div>
    <div><strong>Síntesis Objetiva Acumulada:</strong> ${esc(d.objective_summary)}</div>
    <div><strong>Órgano Legalmente Competente Destinatario:</strong> ${esc(pol.competent_authority || "")}</div>
    <div><strong>Plazo Legal de Retención y Bloqueo (RGPD):</strong> Conservado hasta ${esc(d.retention_until)} (${esc(pol.legal_basis_retention || "")})</div>
  </div>

  <div class="prop-box">
    <div style="font-weight:800;color:#991b1b;margin-bottom:4px;">ESCALÓN ALCANZADO: ${esc(stepLabel(d.escalation_step, d.app_slug))}</div>
    <div><strong>Propuesta Técnica Orientativa:</strong> ${esc(d.recommended_proposal)}</div>
    <div style="margin-top:4px;font-size:12px;color:#475569;"><strong>Marco Normativo de Referencia:</strong> ${esc(d.legal_norm_reference)}</div>
  </div>

  <h3 style="font-size:14px;margin-top:18px;">Evidencias Objetivas Registradas en Bóveda Criptográfica</h3>
  <table>
    <thead><tr><th>Fecha/Hora</th><th>Tipo de Métrica</th><th>Valor Objetivo Registrado</th><th>Huella SHA-256</th></tr></thead>
    <tbody>
      ${
        events.length > 0
          ? events
              .map(
                (ev) =>
                  `<tr><td>${esc(ev.occurred_at)}</td><td>${esc(ev.metric_type)}</td><td>${esc(ev.objective_value)}</td><td style="font-family:monospace;">${esc(ev.integrity_hash)}</td></tr>`
              )
              .join("")
          : `<tr><td>${esc(d.last_updated)}</td><td>acumulado_verificado</td><td>${esc(d.objective_summary)}</td><td style="font-family:monospace;">${esc(seal.sha256_prefix)}</td></tr>`
      }
    </tbody>
  </table>

  <div class="disclaimer">
    <strong>CLÁUSULA OBLIGATORIA DE DELIMITACIÓN COMPETENCIAL Y GARANTÍA RGPD:</strong><br/>
    1. La plataforma <em>CIVISDATA WAREHOUSE®</em> actúa exclusivamente como banco de retención probatoria objetiva y observatorio estadístico bajo seudonimización (Art. 4.5 y 32 RGPD; cero grabación de conversaciones y cero listas negras nominativas).<br/>
    2. <strong>Carencia de potestad sancionadora propia:</strong> Las propuestas contenidas en este informe tienen carácter estrictamente técnico-preventivo y orientativo. La apertura de procedimiento, el trámite de audiencia y contradicción, la tipificación jurídica y la eventual imposición de medidas correctoras o sanciones corresponden <strong>en exclusiva</strong> a <em>${esc(pol.competent_authority || "la autoridad competente")}</em>.
  </div>
</body>
</html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
    }
  };

  window.setTab = function (t) {
    ACTIVE_TAB = t;
    render();
  };

  window.setAppFilter = function (f) {
    APP_FILTER = f;
    render();
  };

  window.setChartApp = function (slug) {
    CHART_APP = slug;
    render();
  };

  window.syncEtlNow = function () {
    apiPost("api/sync-etl", {});
  };

  window.addRecurrenceHit = function (code) {
    const note = prompt(
      "Describe brevemente el nuevo dato objetivo verificado (ej. 'Pico sostenido 86 dB en grada · Nodo Satélite', sin nombres personales):",
      "Nueva repetición objetiva verificada por sensor / protocolo (0 datos nominativos)"
    );
    if (!note) return;
    apiPost("api/record-recurrence", { dossier_code: code, objective_value: note, severity: 3 });
  };

  window.submitNewDossier = function (ev) {
    ev.preventDefault();
    const slug = document.getElementById("newSlug").value;
    const zone = document.getElementById("newZone").value;
    const summary = document.getElementById("newSummary").value;
    const sev = Number(document.getElementById("newSev").value);
    if (!zone || !summary) return;
    apiPost("api/create-dossier", {
      app_slug: slug,
      zone_or_unit: zone,
      objective_summary: summary,
      severity: sev,
    });
  };

  window.runLegalPurge = function () {
    apiPost("api/run-retention-purge", {});
  };

  function renderTrendSvg(slug) {
    const rows = STATE.series.filter((s) => s.app_slug === slug);
    if (rows.length === 0) return "";
    const maxAlerts = Math.max(25, ...rows.map((r) => r.objective_alerts));
    const bars = rows
      .map((r, idx) => {
        const x = 65 + idx * 105;
        const barH = Math.round((r.objective_alerts / maxAlerts) * 115);
        const y = 145 - barH;
        const color = slug === "prisma_ergo" ? "#10b981" : "#dc2626";
        return `
          <g>
            <rect x="${x}" y="${y}" width="38" height="${barH}" rx="5" fill="${color}" opacity="0.85" />
            <text x="${x + 19}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${r.objective_alerts}</text>
            <text x="${x + 19}" y="164" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${esc(r.period_quarter)}</text>
            <text x="${x + 19}" y="179" text-anchor="middle" font-size="10" fill="#059669">${
              slug === "prisma_ergo" ? `${r.positive_or_technical_fixes} mejoras` : `Reinc: ${r.recurrence_pct}%`
            }</text>
          </g>
        `;
      })
      .join("");

    return `
      <svg viewBox="0 0 600 195" style="width:100%;height:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <line x1="40" y1="145" x2="565" y2="145" stroke="#94a3b8" stroke-width="1.5" />
        ${bars}
      </svg>
    `;
  }

  function render() {
    const root = document.getElementById("warehouse-root");
    if (!STATE || !root) return;

    const totalLiveRecords = STATE.connectors.reduce((acc, c) => acc + c.total_records, 0);
    const step3Count = STATE.dossiers.filter((d) => d.escalation_step === 3).length;
    const pendingPurgeCount = STATE.vault.filter((v) => v.expired_for_purge === 1 && v.detail_purged === 0).length;

    const filteredDossiers = STATE.dossiers.filter(
      (d) => APP_FILTER === "ALL" || d.app_slug === APP_FILTER
    );

    root.innerHTML = `
      <header class="wh-header">
        <div class="wh-brand">
          <div class="wh-logo">CDW</div>
          <div>
            <h1>
              ${esc(STATE.warehouse_meta.name)}
              <span class="wh-badge">CONSOLA INDEPENDIENTE · 4 APPS CONECTADAS</span>
            </h1>
            <p>${esc(STATE.warehouse_meta.subtitle)}</p>
          </div>
        </div>

        <nav class="wh-nav">
          <button class="wh-tab ${ACTIVE_TAB === "descargas" ? "active" : ""}" onclick="setTab('descargas')">
            ⬇️ Descargar Copias al Ordenador (.ZIP)
          </button>
          <button class="wh-tab ${ACTIVE_TAB === "reincidencia" ? "active" : ""}" onclick="setTab('reincidencia')">
            ⚖️ 1. Reincidencia (1º-2º-3º) & Propuestas Oficiales
          </button>
          <button class="wh-tab ${ACTIVE_TAB === "conectores" ? "active" : ""}" onclick="setTab('conectores')">
            📊 2. Conectores ETL en Vivo & Estadística (4 Apps)
          </button>
          <button class="wh-tab ${ACTIVE_TAB === "retencion" ? "active" : ""}" onclick="setTab('retencion')">
            🗄️ 3. Almacén, Plazos Legales RGPD y Purga (${pendingPurgeCount})
          </button>
        </nav>
      </header>

      <main class="wh-main">
        <div class="legal-disclaimer-banner">
          <div>
            <strong>PRINCIPIO RECTOR DEL ALMACÉN CENTRAL:</strong> Retiene datos objetivos y estadística verificable para que exista <strong>Acción → Consecuencia → Propuesta de Sanción si hay repetición</strong> en <em>SonoKalma, CivisWork y BideLagun</em> (quedando <strong>PRISMA-ERGO 100% exenta de sanción</strong>). Nosotros emitimos la propuesta técnica objetiva; la potestad sancionadora reside siempre en el órgano competente.
          </div>
          <button class="btn btn-amber" onclick="syncEtlNow()">🔄 Sincronizar Bases de Datos (ETL Vivo)</button>
        </div>

        <div class="kpi-strip">
          <div class="kpi-card">
            <div class="lbl">Apps Conectadas al Almacén</div>
            <div class="val">4 / 4</div>
            <small>3 con Escala Sancionadora · 1 Exenta (Ergo)</small>
          </div>
          <div class="kpi-card">
            <div class="lbl">Registros Reales Ingeridos</div>
            <div class="val">${totalLiveRecords}</div>
            <small>Sincronizado: ${esc(STATE.warehouse_meta.synced_at)}</small>
          </div>
          <div class="kpi-card">
            <div class="lbl">Casos en Escalón 3 (Propuesta Sanción)</div>
            <div class="val" style="color:#dc2626;">${step3Count}</div>
            <small>Listos para Acta Oficial al órgano competente</small>
          </div>
          <div class="kpi-card">
            <div class="lbl">Detalle Caducado RGPD</div>
            <div class="val" style="color:${pendingPurgeCount > 0 ? "#d97706" : "#059669"};">${pendingPurgeCount}</div>
            <small>${pendingPurgeCount > 0 ? "Pendientes de bloqueo/purga legal" : "Bóveda 100% depurada"}</small>
          </div>
        </div>

        ${
          ACTIVE_TAB === "reincidencia"
            ? `
          <div class="card">
            <div class="filter-bar">
              <div>
                <h3>Motor de Acción → Consecuencia → Reincidencia (Seudonimizado por Zonas y Expedientes EXP-*)</h3>
                <p class="muted" style="margin:0;">La identidad personal nunca sube a la nube: sólo el órgano competente custodia el libro de correspondencia del código <code>EXP-*</code>.</p>
              </div>
              <div class="filter-pills">
                <button class="f-pill ${APP_FILTER === "ALL" ? "active" : ""}" onclick="setAppFilter('ALL')">Todas las Apps (${STATE.dossiers.length})</button>
                <button class="f-pill ${APP_FILTER === "sonokalma" ? "active" : ""}" onclick="setAppFilter('sonokalma')">🏫 SonoKalma</button>
                <button class="f-pill ${APP_FILTER === "civiswork" ? "active" : ""}" onclick="setAppFilter('civiswork')">🏢 CivisWork PRL</button>
                <button class="f-pill ${APP_FILTER === "bidelagun" ? "active" : ""}" onclick="setAppFilter('bidelagun')">🟣 BideLagun</button>
                <button class="f-pill ${APP_FILTER === "prisma_ergo" ? "active" : ""}" onclick="setAppFilter('prisma_ergo')">🦾 Prisma-Ergo (Sin Sanción)</button>
              </div>
            </div>

            <div class="dossier-stack">
              ${filteredDossiers
                .map(
                  (d) => `
                <div class="dossier-card step-${d.escalation_step}">
                  <div class="dos-hdr">
                    <div>
                      <span class="dos-code">${esc(d.dossier_code)}</span>
                      <strong style="margin-left:8px;font-size:12.5px;">${esc(appShortTitle(d.app_slug))}</strong>
                    </div>
                    <span class="step-badge step-b-${d.escalation_step}">
                      ${esc(stepLabel(d.escalation_step, d.app_slug))} · (${d.incident_count} registros)
                    </span>
                  </div>

                  <div class="dos-zone">📍 ${esc(d.zone_or_unit)}</div>
                  <div class="dos-summary"><strong>Hechos Objetivos:</strong> ${esc(d.objective_summary)}</div>

                  <div class="dos-proposal-box">
                    <div><strong>Propuesta Orientativa del Sistema:</strong> ${esc(d.recommended_proposal)}</div>
                    <div style="color:#64748b;margin-top:3px;"><strong>Base Legal y Competencia:</strong> ${esc(d.legal_norm_reference)} · Retención hasta: <code>${esc(d.retention_until)}</code></div>
                  </div>

                  <div class="dos-actions">
                    <div>
                      <button class="btn" onclick="addRecurrenceHit('${esc(d.dossier_code)}')">
                        + Registrar Nueva Repetición Objetiva (+1)
                      </button>
                    </div>
                    <div>
                      ${
                        d.app_slug === "prisma_ergo"
                          ? `<span style="font-size:12px;font-weight:800;color:#059669;">🔒 Bloqueo Normativo: En Ergonomía jamás se emiten propuestas sancionadoras</span>`
                          : `<button class="btn ${d.escalation_step === 3 ? "btn-red" : "btn-dark"}" onclick="openOfficialProposalPdf('${esc(d.dossier_code)}')">
                               📄 Emitir Acta Oficial PDF de Propuesta (${d.escalation_step === 3 ? "Sanción / Derivación" : "Medida Preventiva"})
                             </button>`
                      }
                    </div>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>

            <form onsubmit="submitNewDossier(event)" style="margin-top:18px;padding-top:14px;border-top:1px solid #e2e8f0;">
              <h4 style="margin:0 0 6px;font-size:13.5px;">Abrir Nuevo Expediente Seudonimizado o Foco de Zona en el Almacén</h4>
              <div class="form-grid">
                <select id="newSlug">
                  <option value="sonokalma">🏫 SONOKALMA (Educación / Jantoki / Deporte)</option>
                  <option value="civiswork">🏢 CIVISWORK (PRL Anti-Mobbing / Mostradores)</option>
                  <option value="bidelagun">🟣 BIDELAGUN (Puntos Morados / Seguridad Nocturna)</option>
                  <option value="prisma_ergo">🦾 PRISMA-ERGO (Sólo Mejora Técnica · Sin Sanción)</option>
                </select>
                <select id="newSev">
                  <option value="2">Severidad Inicial 2 (Moderada)</option>
                  <option value="3">Severidad Inicial 3 (Grave / Prioritaria)</option>
                  <option value="1">Severidad Inicial 1 (Leve)</option>
                </select>
                <input id="newZone" type="text" placeholder="Zona, grada, mostrador o tramo urbano (sin nombres personales)..." required />
                <input id="newSummary" type="text" placeholder="Dato objetivo medido (ej. 85 dB sostenidos, coacción RAM, SOS)..." required />
              </div>
              <button type="submit" class="btn btn-dark" style="margin-top:8px;">Registrar Expediente Seudonimizado en Almacén</button>
            </form>
          </div>
        `
            : ""
        }

        ${
          ACTIVE_TAB === "conectores"
            ? `
          <div class="grid-2">
            <div class="card">
              <h3>Inventario Completo de las 4 Apps y Conectores SQLite en Vivo</h3>
              <p class="muted">Lectura directa en tiempo real sobre las bases de datos operativas desplegadas en tu entorno.</p>
              <div class="connector-list">
                ${STATE.connectors
                  .map(
                    (c) => `
                  <div class="conn-item ${c.app_slug === "prisma_ergo" ? "ergo-exempt" : ""}">
                    <div class="conn-top">
                      <strong>${esc(c.title)}</strong>
                      <span class="conn-live">● ${c.connected ? "CONECTADO EN VIVO" : "OFFLINE"}</span>
                    </div>
                    <div class="conn-regime">⚖️ Régimen: ${esc(c.sanction_regime)}</div>
                    <div style="font-size:12.5px;margin-top:4px;color:#0f172a;">📈 <strong>Datos retenidos:</strong> ${esc(c.live_records_summary)}</div>
                    <div class="conn-meta">Origen DB: ${esc(c.db_source)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>

            <div class="card">
              <h3>Evolución Trimestral Histórica (Serie Agregada Indefinida 2025–2026)</h3>
              <p class="muted">Demuestra objetivamente cómo la combinación de prevención + consecuencia reduce la reincidencia trimestre tras trimestre.</p>
              <div class="filter-pills" style="margin-bottom:12px;">
                <button class="f-pill ${CHART_APP === "sonokalma" ? "active" : ""}" onclick="setChartApp('sonokalma')">🏫 SonoKalma</button>
                <button class="f-pill ${CHART_APP === "civiswork" ? "active" : ""}" onclick="setChartApp('civiswork')">🏢 CivisWork</button>
                <button class="f-pill ${CHART_APP === "bidelagun" ? "active" : ""}" onclick="setChartApp('bidelagun')">🟣 BideLagun</button>
                <button class="f-pill ${CHART_APP === "prisma_ergo" ? "active" : ""}" onclick="setChartApp('prisma_ergo')">🦾 Prisma-Ergo</button>
              </div>
              ${renderTrendSvg(CHART_APP)}
            </div>
          </div>
        `
            : ""
        }

        ${
          ACTIVE_TAB === "retencion"
            ? `
          <div class="card">
            <div class="filter-bar">
              <div>
                <h3>Matriz de Retención Legal Híbrida por Sector (RGPD Art. 5.1.e y LOPDGDD Art. 32)</h3>
                <p class="muted" style="margin:0;">El detalle operativo se bloquea/purga automáticamente al vencer el plazo sectorial, pero la estadística agregada anónima se conserva indefinidamente.</p>
              </div>
              <button class="btn btn-amber" onclick="runLegalPurge()">
                🧹 Ejecutar Purga Legal de Detalles Caducados (${pendingPurgeCount} pendientes)
              </button>
            </div>

            <table class="wh-table">
              <thead>
                <tr>
                  <th>Aplicación</th>
                  <th>¿Aplica Escala Sancionadora?</th>
                  <th>Órgano con Competencia Real</th>
                  <th>Retención Detalle Operativo</th>
                  <th>Retención Estadística Agregada</th>
                </tr>
              </thead>
              <tbody>
                ${STATE.policies
                  .map(
                    (p) => `
                  <tr>
                    <td><strong>${esc(p.app_name)}</strong><br/><small style="color:#64748b;">${esc(p.workspace_path)}</small></td>
                    <td>${
                      p.sanction_applicable
                        ? '<strong style="color:#991b1b;">SÍ (Propuesta escalonada 1º-2º-3º)</strong>'
                        : '<strong style="color:#059669;">NO · EXENTA (Sólo mejora ergonómica)</strong>'
                    }</td>
                    <td>${esc(p.competent_authority)}</td>
                    <td><strong>${esc(p.operational_retention_label)}</strong><br/><small>${esc(p.legal_basis_retention)}</small></td>
                    <td><strong style="color:#047857;">${esc(p.historical_stats_retention)}</strong></td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>

            <h3 style="margin-top:22px;">Bóveda de Evidencias Objetivas y Estado de Purga RGPD</h3>
            <table class="wh-table">
              <thead>
                <tr><th>Fecha</th><th>Expediente</th><th>App</th><th>Valor Objetivo</th><th>Hash SHA-256</th><th>Estado Retención</th></tr>
              </thead>
              <tbody>
                ${STATE.vault
                  .map(
                    (v) => `
                  <tr>
                    <td>${esc(v.occurred_at)}</td>
                    <td><code>${esc(v.dossier_code)}</code></td>
                    <td>${esc(v.app_slug)}</td>
                    <td>${esc(v.objective_value)}</td>
                    <td style="font-family:monospace;font-size:11px;">${esc(v.integrity_hash)}</td>
                    <td>${
                      v.detail_purged
                        ? '<span style="color:#059669;font-weight:800;">✅ Detalle Purgado (Estadística conservada)</span>'
                        : v.expired_for_purge
                        ? '<span style="color:#d97706;font-weight:800;">⏳ Plazo vencido · Listo para purga</span>'
                        : '<span style="color:#1e40af;font-weight:700;">🔒 En plazo legal de custodia</span>'
                    }</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
            : ""
        }

        ${
          ACTIVE_TAB === "descargas"
            ? `
          <div class="card">
            <h3>⬇️ Centro Oficial de Copias de Seguridad y Descarga Directa al Ordenador (.ZIP)</h3>
            <p class="muted">Haz clic en cualquier paquete para guardarlo en tu carpeta de <strong>Descargas</strong>. Recomendamos descargar primero la <strong>Copia Maestra Integral (Todo en 1)</strong>, que incluye lanzador de doble clic para Windows (<code>INICIAR_EN_WINDOWS.bat</code>) y Mac/Linux (<code>iniciar_en_mac_o_linux.sh</code>).</p>

            <div class="dossier-stack">
              ${(STATE.downloads || [])
                .map((dl) => {
                  const isMaster = dl.filename.startsWith("ECOSISTEMA_COMPLETO");
                  return `
                    <div class="dossier-card ${isMaster ? "step-0" : "step-1"}" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                      <div>
                        <span class="dos-code" style="background:${isMaster ? "#059669" : "#0f172a"};">${
                          isMaster ? "⭐ COPIA MAESTRA TODO EN 1" : "📦 PAQUETE INDIVIDUAL"
                        }</span>
                        <div class="dos-zone" style="margin:6px 0 2px;">${esc(dl.filename)}</div>
                        <small style="color:#475569;">Tamaño comprimido limpio (sin caché pesada, con bundles compilados y bases de datos): <strong>${dl.size_kb} KB</strong></small>
                      </div>
                      <a href="${esc(dl.url)}" download="${esc(dl.filename)}" class="btn ${isMaster ? "btn-amber" : "btn-dark"}" style="text-decoration:none;padding:10px 18px;font-size:13px;">
                        ⬇️ Descargar en el Ordenador (.ZIP)
                      </a>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
            : ""
        }
      </main>

      <footer class="wh-footer">
        <div>
          <strong>Licencia Almacén Central:</strong> ${esc(STATE.warehouse_meta.license_key)} · <strong>Canario Forense:</strong> ${esc(STATE.warehouse_meta.canary_id)}
        </div>
        <div>
          Sello Criptográfico de Integridad: <code>${esc(STATE.warehouse_meta.seal.seal_code)}</code> · Cumplimiento RGPD Art. 4.5 (Seudonimización) y LOPDGDD Art. 32
        </div>
      </footer>
    `;
  }

  apiGet();
})();
