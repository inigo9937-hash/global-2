/**
 * PRISMA-ERGO Suite v1.0 — Aplicación Frontend Interactiva
 * Usa exclusivamente rutas relativas ("api/...") para compatibilidad total con proxy e iframe.
 */

(function () {
  const A = window.PrismaAlgorithms;

  const urlSurveyToken = new URLSearchParams(window.location.search).get("survey");

  const state = {
    data: null,
    appMode: urlSurveyToken ? "mobile_qr" : "landing", // landing | software | mobile_qr
    currentView: "dashboard",
    selectedCohortId: null,
    role: "tecnico", // tecnico | comision | trabajador
    billingAnnual: true,
    roiClient: { employees: 120, sickLeavesYear: 6, avgDaysLeave: 28, dailyCostEur: 115 },
    bizSim: { proSubs: 15, corpSubs: 4, singlePasses: 4, consultingProjects: 1, monthlyCosts: 180 },
    mobileQr: {
      tokenInput: urlSurveyToken || "PRISMA-ALM-01",
      step: 1, // 1: body, 2: exposures, 3: proposal & submit, 4: receipt
      selectedZone: "lumbar",
    },
    participatoryTab: "analytics", // analytics | survey
    techTab: "wizard", // wizard | epr | rula | reba | owas | rosa | niosh | pvd | iso14738
    selectedSurveyRegion: "lumbar",
    surveyDraft: null,
    wizardCriteria: {
      environment: "dinamico_inestable",
      body_focus: "cuerpo_entero",
      regime: "brusco_impredecible",
    },
    goniometer: {
      scene: "demo_almacen", // demo_almacen | demo_ensamblaje | demo_oficina | uploaded
      uploadedDataUrl: null,
      activeJoint: "trunk",
      clicks: [],
      measured: { neck: 22, trunk: 44, upper_arm: 58, elbow: 85, wrist: 18, knee: 36 },
      arcs: [],
    },
    calcInputs: {
      epr: { posture: "pie_inclinado", duration_idx: 3, micro_pauses: false },
      owas: {
        back: 4,
        arms: 1,
        legs: 4,
        load: 2,
        samples: [
          { back: 4, arms: 1, legs: 4, load: 2, label: "Obs. 1 — Recogida caja nivel bajo" },
          { back: 2, arms: 1, legs: 7, load: 2, label: "Obs. 2 — Desplazamiento a palé" },
          { back: 3, arms: 2, legs: 2, load: 1, label: "Obs. 3 — Retractilado superior" },
        ],
      },
      rosa: { seat_height: 2, seat_depth: 2, armrests: 2, backrest: 2, monitor: 3, phone: 1, mouse: 2, keyboard: 2, duration_mod: 1 },
      niosh: { weight: 18.5, lc: 23, h: 44, v: 22, d: 55, a: 35, freq: 3.5, duration: "2-8h", coupling: "malo", team: "individual" },
      rula: { upper_arm: 3, lower_arm: 2, wrist: 3, wrist_twist: 2, neck: 3, trunk: 2, legs: 1, muscle: 1, force: 1 },
      reba: { trunk: 4, neck: 2, legs: 2, upper_arm: 3, lower_arm: 2, wrist: 2, load: 1, coupling: 1, activity: 2 },
      pvd: { dist_cm: 58, neck_deg: 28, screen_top_offset_cm: 6, leg_width_cm: 54, leg_height_cm: 67, lux: 340, task_type: "mixto_papel_pantalla", glare: true, chair_ok: true, peripherals_ok: false, breaks_ok: false },
      iso14738: { stature_cm: 162, shoe_cm: 2.5, desk_fixed_cm: 74, task_mode: "pvd", popliteal_cm: "", elbow_seat_cm: "", eye_seat_cm: "" },
    },
  };

  function resetSurveyDraft() {
    state.surveyDraft = {
      tenure: "2–5 años",
      shift: "Mañana",
      daily_hours: 8,
      effective_rotation: false,
      symptoms: {
        cervical: { s: 0, f: 0, i: 0 },
        hombros: { s: 0, f: 0, i: 0 },
        dorsal: { s: 0, f: 0, i: 0 },
        lumbar: { s: 2, f: 2, i: 1 },
        codos: { s: 0, f: 0, i: 0 },
        munecas: { s: 0, f: 0, i: 0 },
        caderas: { s: 0, f: 0, i: 0 },
        rodillas: { s: 0, f: 0, i: 0 },
        pies: { s: 0, f: 0, i: 0 },
      },
      exposures: { E1: 20, E2: 50, E3: 20, E4: 80, E5: 50, E6: 20, E7: 80, E8: 0, E9: 20, E10: 50 },
      open_pain_tasks: "",
      open_proposals: "",
    };
  }
  resetSurveyDraft();

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function semBadge(sem, labelOverride) {
    const s = sem || "VERDE";
    const textMap = {
      VERDE: "VERDE · Aceptable",
      NARANJA: "NARANJA · Moderado",
      ROJO: "ROJO · Alto",
      MORADO: "MORADO · Crítico",
    };
    return `<span class="sem-badge sem-${esc(s)}"><span class="sem-dot"></span>${esc(labelOverride || textMap[s] || s)}</span>`;
  }

  function semColorHex(sem) {
    if (sem === "MORADO") return "#9333ea";
    if (sem === "ROJO") return "#ef4444";
    if (sem === "NARANJA") return "#f59e0b";
    return "#22c55e";
  }

  function semFillSoft(sem) {
    if (sem === "MORADO") return "#d8b4fe";
    if (sem === "ROJO") return "#fca5a5";
    if (sem === "NARANJA") return "#fcd34d";
    return "#86efac";
  }

  function activeCohort() {
    if (!state.data || !state.data.cohorts.length) return null;
    const found = state.data.cohorts.find((c) => c.id === Number(state.selectedCohortId));
    return found || state.data.cohorts[0];
  }

  async function apiCall(path, method = "GET", body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(path, opts);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || `Error HTTP ${res.status}`);
    return json;
  }

  async function loadState() {
    state.data = await apiCall("api/state");
    if (!state.selectedCohortId && state.data.cohorts.length) {
      state.selectedCohortId = state.data.cohorts[0].id;
    } else if (state.selectedCohortId && !state.data.cohorts.some((c) => c.id === Number(state.selectedCohortId))) {
      state.selectedCohortId = state.data.cohorts[0]?.id || null;
    }
    const actLic = state.data.security?.active_license;
    if (window.PrismaShield && actLic) {
      window.PrismaShield.configure({
        licenseHolder: actLic.org_name,
        licenseKey: actLic.license_key,
        canaryId: actLic.canary_id,
      });
    }
    syncHeaderControls();
    renderCurrentView();
  }

  function syncHeaderControls() {
    const sel = document.getElementById("globalCohortSelect");
    const badgeWrap = document.getElementById("activeCohortBadge");
    if (!state.data) return;

    sel.innerHTML = state.data.cohorts
      .map((c) => `<option value="${c.id}" ${c.id === Number(state.selectedCohortId) ? "selected" : ""}>${esc(c.code)} — ${esc(c.name)}</option>`)
      .join("");

    const c = activeCohort();
    if (c) {
      badgeWrap.innerHTML = `${semBadge(c.analytics.semaphore, `ICPE ${c.analytics.icpe_global} · ${c.analytics.semaphore}`)}`;
    } else {
      badgeWrap.innerHTML = "";
    }

    // Update sidebar active state & worker-role lock
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      const v = btn.getAttribute("data-view");
      btn.classList.toggle("active", v === state.currentView);
      if (state.role === "trabajador" && v !== "participatory") {
        btn.style.opacity = "0.42";
      } else {
        btn.style.opacity = "1";
      }
    });
  }

  // ==================== SVG MAPA CORPORAL 9 REGIONES ====================
  function renderBodyMapSVG(regionColorFn, selectedRegionKey, interactiveClass) {
    const cls = interactiveClass || "body-region";
    const sel = (rk) => (selectedRegionKey === rk ? "selected-zone" : "");
    return `
      <svg viewBox="0 0 230 355" width="215" height="330" aria-label="Mapa osteomuscular de 9 regiones">
        <!-- Silueta cabeza base -->
        <circle cx="115" cy="28" r="19" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>
        <!-- R1: Cervical -->
        <rect data-region="cervical" class="${cls} ${sel("cervical")}" x="102" y="47" width="26" height="20" rx="5"
              fill="${regionColorFn("cervical")}" stroke="#334155" stroke-width="1.5"/>
        <!-- R2: Hombros -->
        <g data-region="hombros" class="${cls} ${sel("hombros")}">
          <rect x="64" y="65" width="35" height="24" rx="9" fill="${regionColorFn("hombros")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="131" y="65" width="35" height="24" rx="9" fill="${regionColorFn("hombros")}" stroke="#334155" stroke-width="1.5"/>
        </g>
        <!-- R3: Dorsal -->
        <rect data-region="dorsal" class="${cls} ${sel("dorsal")}" x="91" y="68" width="48" height="44" rx="7"
              fill="${regionColorFn("dorsal")}" stroke="#334155" stroke-width="1.5"/>
        <!-- R4: Lumbar -->
        <rect data-region="lumbar" class="${cls} ${sel("lumbar")}" x="93" y="114" width="44" height="38" rx="7"
              fill="${regionColorFn("lumbar")}" stroke="#334155" stroke-width="1.5"/>
        <!-- R5: Codos y Antebrazos -->
        <g data-region="codos" class="${cls} ${sel("codos")}">
          <rect x="55" y="92" width="24" height="58" rx="9" fill="${regionColorFn("codos")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="151" y="92" width="24" height="58" rx="9" fill="${regionColorFn("codos")}" stroke="#334155" stroke-width="1.5"/>
        </g>
        <!-- R6: Muñecas y Manos -->
        <g data-region="munecas" class="${cls} ${sel("munecas")}">
          <rect x="49" y="153" width="26" height="32" rx="10" fill="${regionColorFn("munecas")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="155" y="153" width="26" height="32" rx="10" fill="${regionColorFn("munecas")}" stroke="#334155" stroke-width="1.5"/>
        </g>
        <!-- R7: Caderas y Muslos -->
        <g data-region="caderas" class="${cls} ${sel("caderas")}">
          <rect x="88" y="155" width="25" height="66" rx="9" fill="${regionColorFn("caderas")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="117" y="155" width="25" height="66" rx="9" fill="${regionColorFn("caderas")}" stroke="#334155" stroke-width="1.5"/>
        </g>
        <!-- R8: Rodillas -->
        <g data-region="rodillas" class="${cls} ${sel("rodillas")}">
          <rect x="89" y="224" width="23" height="30" rx="8" fill="${regionColorFn("rodillas")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="118" y="224" width="23" height="30" rx="8" fill="${regionColorFn("rodillas")}" stroke="#334155" stroke-width="1.5"/>
        </g>
        <!-- Pantorrillas neutras -->
        <rect x="91" y="257" width="19" height="46" rx="7" fill="#e2e8f0" stroke="#64748b" stroke-width="1.2"/>
        <rect x="120" y="257" width="19" height="46" rx="7" fill="#e2e8f0" stroke="#64748b" stroke-width="1.2"/>
        <!-- R9: Tobillos y Pies -->
        <g data-region="pies" class="${cls} ${sel("pies")}">
          <rect x="82" y="306" width="29" height="24" rx="7" fill="${regionColorFn("pies")}" stroke="#334155" stroke-width="1.5"/>
          <rect x="119" y="306" width="29" height="24" rx="7" fill="${regionColorFn("pies")}" stroke="#334155" stroke-width="1.5"/>
        </g>
      </svg>
    `;
  }

  // ==================== VISTA 1: PANEL GLOBAL ====================
  function renderDashboard(vp) {
    const d = state.data;
    const sum = d.summary;

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Panel Ejecutivo PRISMA-ERGO</h1>
          <p class="page-desc">
            Plataforma híbrida 100 % original de Ergonomía Participativa y Evaluación Técnica Normativa
            (<strong>${esc(d.study.company_name)}</strong> · ${esc(d.study.work_center)}).
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline" data-goto="participatory">Ir a Encuesta EPESO-9</button>
          <button class="btn btn-primary" data-goto="reports">Generar Informe Oficial</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Colectivos Homogéneos (GES)</div>
          <div class="kpi-val">${sum.cohorts_count}</div>
          <div class="kpi-sub">${sum.total_headcount} personas en plantilla analizada</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Participación Anónima</div>
          <div class="kpi-val">${sum.global_participation_pct}%</div>
          <div class="kpi-sub">${sum.total_surveys} cuestionarios EPESO-9 válidos (umbral RGPD ≥ ${d.study.min_anon_responses})</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Índice ICPE Medio Global</div>
          <div class="kpi-val">${sum.avg_icpe} <span style="font-size:14px; font-weight:600;">/ 100</span></div>
          <div class="kpi-sub" style="margin-top:6px;">${semBadge(sum.global_semaphore)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Reducción Media Verificada (ΔRR%)</div>
          <div class="kpi-val" style="color:#16a34a;">-${sum.avg_delta_rr_pct}%</div>
          <div class="kpi-sub">${sum.verified_actions} de ${sum.total_actions} medidas STOP re-evaluadas</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Semáforo Comparativo de Colectivos Homogéneos (GES)</div>
          <span style="font-size:12px; color:var(--text-muted);">Haz clic en un colectivo para inspeccionar su diagnóstico convergente</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Código / Colectivo (GES)</th>
                <th>Participación</th>
                <th>Síntomas (PPS)</th>
                <th>Exposición (IDEC)</th>
                <th>Técnica (CBT)</th>
                <th>ICPE Global</th>
                <th>Semáforo Oficial</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              ${d.cohorts
                .map((c) => {
                  const an = c.analytics;
                  return `
                    <tr>
                      <td>
                        <strong>${esc(c.code)} · ${esc(c.name)}</strong>
                        <div style="font-size:12px; color:var(--text-muted);">${esc(c.department)} · Plantilla: ${c.headcount}</div>
                      </td>
                      <td>
                        <strong>${an.participation_pct}%</strong> (${an.n_responses}/${c.headcount})
                        <div style="font-size:11px; color:${an.representativity_ok ? "#166534" : "#b45309"};">
                          ${an.anon_shield_active ? "🔒 Protegido RGPD (< mín)" : an.representativity_ok ? "✓ Representativa (≥60%)" : "⚠ Reforzar muestreo"}
                        </div>
                      </td>
                      <td><strong>${an.pps_top}</strong> / 100</td>
                      <td><strong>${an.idec_top}</strong> / 100</td>
                      <td><strong>${an.cbt_top}</strong> / 100 (${c.technical_evals.length} eval.)</td>
                      <td><strong style="font-size:15px;">${an.icpe_global}</strong></td>
                      <td>${semBadge(an.semaphore)}</td>
                      <td>
                        <button class="btn btn-outline" data-select-cohort="${c.id}" data-goto="participatory">Analizar →</button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:10px;">Arquitectura «Clean-Room»: Diferenciación frente a ERGOPAR</div>
          <p style="color:var(--text-muted); font-size:13px; margin-bottom:10px;">
            PRISMA-ERGO cumple el ciclo de ergonomía participativa de la Ley 31/1995 sin reproducir ningún elemento protegido por propiedad intelectual de terceros:
          </p>
          <ul style="padding-left:18px; font-size:13px; color:var(--text-main); display:grid; gap:6px;">
            <li><strong>Identidad propia:</strong> Comisión Operativa de Ergonomía (COE), Grupos de Exposición Similar (GES) y Talleres de Co-Diseño Preventivo (TCP).</li>
            <li><strong>Encuesta EPESO-9 original:</strong> 9 regiones anatómicas independientes con escala cuantitativa <em>Intensidad × Frecuencia × Limitación</em> y exposición en 5 tramos porcentuales de jornada.</li>
            <li><strong>Motor matemático ICPE (0–100):</strong> Convergencia objetiva entre percepción colectiva y motores normativos (NIOSH, RULA, REBA, PVD e ISO 14738) con semáforo de 4 colores.</li>
            <li><strong>Cierre cuantitativo:</strong> Matriz causal 6M + Jerarquía STOP + Índice de Reducción del Riesgo (ΔRR% Pre vs. Post).</li>
          </ul>
        </div>

        <div class="card">
          <div class="card-title" style="margin-bottom:10px;">Datos de la Empresa y Seguridad RGPD</div>
          <form id="studyConfigForm">
            <div class="form-row">
              <div class="field">
                <label>Empresa / Organización</label>
                <input type="text" name="company_name" value="${esc(d.study.company_name)}" required />
              </div>
              <div class="field">
                <label>Centro de Trabajo</label>
                <input type="text" name="work_center" value="${esc(d.study.work_center)}" required />
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Evaluador/a Acreditado/a</label>
                <input type="text" name="evaluator_name" value="${esc(d.study.evaluator_name)}" required />
              </div>
              <div class="field">
                <label>Mín. respuestas para desagregar (RGPD)</label>
                <input type="number" name="min_anon_responses" min="2" max="15" value="${d.study.min_anon_responses}" required />
              </div>
            </div>
            <input type="hidden" name="cif_sector" value="${esc(d.study.cif_sector)}" />
            <input type="hidden" name="evaluator_credential" value="${esc(d.study.evaluator_credential)}" />
            <button type="submit" class="btn btn-primary">Guardar Parámetros del Estudio</button>
          </form>
        </div>
      </div>
    `;

    vp.querySelector("#studyConfigForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.data = await apiCall("api/study", "PUT", Object.fromEntries(fd.entries()));
      showToast("Parámetros de empresa y umbral RGPD actualizados.");
      renderCurrentView();
    });
  }

  // ==================== VISTA 2: COLECTIVOS Y TAREAS ====================
  function renderCohorts(vp) {
    const c = activeCohort();
    const totalMin = c ? c.tasks.reduce((acc, t) => acc + Number(t.duration_min), 0) : 0;

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Colectivos Homogéneos (GES) y Desglose de Jornada</h1>
          <p class="page-desc">
            Agrupación de puestos con condiciones ergonómicas equivalentes y descomposición cronometrada de tareas, frecuencias y rotaciones.
          </p>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Colectivos Registrados (${state.data.cohorts.length})</div>
          </div>
          <div style="display:grid; gap:10px; margin-bottom:16px;">
            ${state.data.cohorts
              .map(
                (item) => `
              <div style="border:1px solid ${item.id === c?.id ? "var(--primary)" : "var(--border)"}; background:${item.id === c?.id ? "#f0f9ff" : "#fff"}; padding:12px; border-radius:8px; display:flex; justify-content:space-between; gap:10px; align-items:center;">
                <div style="cursor:pointer; flex:1;" data-select-cohort="${item.id}">
                  <div style="font-weight:700;">${esc(item.code)} — ${esc(item.name)}</div>
                  <div style="font-size:12px; color:var(--text-muted);">
                    ${esc(item.department)} · Plantilla: ${item.headcount} · Token anónimo: <code>${esc(item.survey_token)}</code>
                  </div>
                  <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">Rotación: ${esc(item.rotation_level)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  ${semBadge(item.analytics.semaphore, String(item.analytics.icpe_global))}
                  ${state.data.cohorts.length > 1 ? `<button class="btn btn-danger" data-del-cohort="${item.id}" title="Eliminar colectivo">✕</button>` : ""}
                </div>
              </div>
            `
              )
              .join("")}
          </div>

          <details>
            <summary style="cursor:pointer; font-weight:700; color:var(--primary); margin-bottom:10px;">+ Crear nuevo Colectivo Homogéneo (GES)</summary>
            <form id="newCohortForm" style="margin-top:10px;">
              <div class="form-row">
                <div class="field"><label>Código GES</label><input type="text" name="code" placeholder="GES-04" required /></div>
                <div class="field"><label>Nombre del Colectivo</label><input type="text" name="name" placeholder="Ej. Carretilleros y Muelle" required /></div>
              </div>
              <div class="form-row">
                <div class="field"><label>Departamento</label><input type="text" name="department" placeholder="Logística" required /></div>
                <div class="field"><label>Plantilla total (N)</label><input type="number" name="headcount" value="10" min="1" required /></div>
              </div>
              <div class="form-row">
                <div class="field"><label>Régimen de Turnos</label><input type="text" name="shift_pattern" value="Jornada completa 8 h" /></div>
                <div class="field"><label>Nivel de Rotación</label><input type="text" name="rotation_level" value="Rotación cada 4 horas" /></div>
              </div>
              <div class="field" style="margin-bottom:10px;">
                <label>Descripción funcional del puesto</label>
                <input type="text" name="description" placeholder="Resumen de equipos, entorno y exigencias..." />
              </div>
              <button type="submit" class="btn btn-primary">Registrar Colectivo GES</button>
            </form>
          </details>
        </div>

        <div class="card">
          ${
            c
              ? `
            <div class="card-header">
              <div>
                <div class="card-title">Desglose de Tareas: ${esc(c.code)} · ${esc(c.name)}</div>
                <div style="font-size:12px; color:var(--text-muted);">Tiempo total asignado: <strong>${totalMin} min/día</strong> (${((totalMin / 480) * 100).toFixed(0)}% sobre jornada estándar de 480 min)</div>
              </div>
            </div>
            <div class="table-wrap" style="margin-bottom:16px;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Tarea Habitual</th>
                    <th>Exposición / Ciclo</th>
                    <th>Exigencia Postural</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${c.tasks
                    .map((t) => {
                      const pct = Math.min(100, Math.round((t.duration_min / Math.max(480, totalMin)) * 100));
                      return `
                        <tr>
                          <td>
                            <strong>${esc(t.name)}</strong>
                            <div style="font-size:11.5px; color:var(--text-muted);">Rotación: ${esc(t.rotation_notes)}</div>
                          </td>
                          <td style="min-width:130px;">
                            <strong>${t.duration_min} min</strong> (${pct}%)
                            <div class="bar-track" style="margin:4px 0;"><div class="bar-fill" style="width:${pct}%; background:var(--primary);"></div></div>
                            <span style="font-size:11.5px; color:var(--text-muted);">${esc(t.frequency_desc)}</span>
                          </td>
                          <td style="font-size:12.5px;">${esc(t.posture_summary)}</td>
                          <td><button class="btn btn-danger" data-del-task="${t.id}">✕</button></td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>

            <form id="newTaskForm" style="background:#f8fafc; padding:12px; border-radius:8px; border:1px solid var(--border);">
              <div style="font-weight:700; margin-bottom:8px; font-size:13px;">+ Añadir Tarea al Colectivo ${esc(c.code)}</div>
              <div class="form-row">
                <div class="field"><label>Denominación de la Tarea</label><input type="text" name="name" placeholder="Ej. Paletizado final de cajas" required /></div>
                <div class="field"><label>Duración (min/jornada)</label><input type="number" name="duration_min" value="90" min="5" max="720" required /></div>
              </div>
              <div class="form-row">
                <div class="field"><label>Frecuencia / Ritmo</label><input type="text" name="frequency_desc" placeholder="Ej. 4 ciclos/min" required /></div>
                <div class="field"><label>Resumen postural / carga</label><input type="text" name="posture_summary" placeholder="Ej. Flexión tronco y agarre palmar" required /></div>
              </div>
              <input type="hidden" name="rotation_notes" value="Integrada en turno" />
              <button type="submit" class="btn btn-primary">Añadir Tarea</button>
            </form>
          `
              : `<p>No hay colectivos disponibles.</p>`
          }
        </div>
      </div>
    `;

    const fCohort = vp.querySelector("#newCohortForm");
    if (fCohort) {
      fCohort.addEventListener("submit", async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(fCohort).entries());
        state.data = await apiCall("api/cohorts", "POST", body);
        state.selectedCohortId = state.data.cohorts[state.data.cohorts.length - 1].id;
        syncHeaderControls();
        showToast("Nuevo Colectivo Homogéneo (GES) creado.");
        renderCurrentView();
      });
    }

    const fTask = vp.querySelector("#newTaskForm");
    if (fTask && c) {
      fTask.addEventListener("submit", async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(fTask).entries());
        body.cohort_id = c.id;
        state.data = await apiCall("api/tasks", "POST", body);
        syncHeaderControls();
        showToast("Tarea incorporada al desglose de jornada.");
        renderCurrentView();
      });
    }

    vp.querySelectorAll("[data-del-cohort]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-del-cohort");
        state.data = await apiCall(`api/cohorts/${id}`, "DELETE");
        state.selectedCohortId = state.data.cohorts[0]?.id || null;
        syncHeaderControls();
        showToast("Colectivo eliminado.");
        renderCurrentView();
      });
    });

    vp.querySelectorAll("[data-del-task]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-del-task");
        state.data = await apiCall(`api/tasks/${id}`, "DELETE");
        showToast("Tarea eliminada.");
        renderCurrentView();
      });
    });
  }

  // ==================== VISTA 3: ERGONOMÍA PARTICIPATIVA (EPESO-9 + ICPE) ====================
  function renderParticipatory(vp) {
    const c = activeCohort();
    if (!c) return;
    const an = c.analytics;

    if (state.role === "trabajador") {
      state.participatoryTab = "survey";
    }

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Ergonomía Participativa: ${esc(c.code)} · ${esc(c.name)}</h1>
          <p class="page-desc">
            Cuestionario anónimo original <strong>EPESO-9</strong> (9 regiones anatómicas + dosis porcentual de jornada) y motor matemático de priorización <strong>ICPE (0–100)</strong>.
          </p>
        </div>
        <div>${semBadge(an.semaphore, `ICPE Colectivo: ${an.icpe_global} / 100`)}</div>
      </div>

      ${
        state.role !== "trabajador"
          ? `
        <div class="subtabs">
          <button class="subtab-btn ${state.participatoryTab === "analytics" ? "active" : ""}" data-ptab="analytics">
            📊 Mapa de Calor Osteomuscular y Priorización ICPE (${an.n_responses} respuestas)
          </button>
          <button class="subtab-btn ${state.participatoryTab === "survey" ? "active" : ""}" data-ptab="survey">
            ✍️ Cumplimentar Nueva Encuesta Anónima EPESO-9 (En Vivo)
          </button>
        </div>
      `
          : `
        <div class="callout-banner">
          <strong>Modo Confidencial de Participación Directa (RGPD):</strong> Tus respuestas son 100 % anónimas. No se almacena tu nombre, DNI ni dirección IP. Código activo del colectivo: <code>${esc(c.survey_token)}</code>.
        </div>
      `
      }

      <div id="partSubViewport"></div>
    `;

    vp.querySelectorAll("[data-ptab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.participatoryTab = btn.getAttribute("data-ptab");
        renderParticipatory(vp);
      });
    });

    const sub = vp.querySelector("#partSubViewport");
    if (state.participatoryTab === "survey") {
      renderSurveyForm(sub, c);
    } else {
      renderParticipatoryAnalytics(sub, c);
    }
  }

  function renderParticipatoryAnalytics(sub, c) {
    const an = c.analytics;
    if (an.anon_shield_active) {
      sub.innerHTML = `
        <div class="card">
          <div class="card-title">🔒 Blindaje de Confidencialidad RGPD Activo</div>
          <p style="margin-top:8px; color:var(--text-muted);">
            Este colectivo cuenta actualmente con <strong>${an.n_responses}</strong> respuesta(s), por debajo del mínimo configurado (${state.data.study.min_anon_responses}) para evitar la re-identificación indirecta de datos de salud.
            Añade más respuestas en la pestaña <em>Cumplimentar Nueva Encuesta Anónima EPESO-9</em> para desbloquear el desglose estadístico.
          </p>
        </div>
      `;
      return;
    }

    const regMap = {};
    an.regions.forEach((r) => (regMap[r.key] = r));

    sub.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Mapa Anatómico de Síntomas (PPS 0–100)</div>
            <span style="font-size:12px; color:var(--text-muted);">Muestra: ${an.n_responses}/${c.headcount} (${an.participation_pct}%)</span>
          </div>
          <div style="display:grid; grid-template-columns: 225px 1fr; gap:16px; align-items:center;">
            <div class="bodymap-box">
              ${renderBodyMapSVG((rk) => semFillSoft(regMap[rk]?.semaphore || "VERDE"), null, "body-region")}
              <div style="font-size:11px; color:var(--text-muted); text-align:center; margin-top:6px;">
                Coloreado automático según Prevalencia Ponderada (PPS)
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Región (9 Zonas)</th>
                    <th>Prevalencia</th>
                    <th>Limitación Alta</th>
                    <th>Score PPS</th>
                  </tr>
                </thead>
                <tbody>
                  ${an.regions
                    .slice()
                    .sort((a, b) => b.pps - a.pps)
                    .map(
                      (r) => `
                    <tr>
                      <td><strong>${esc(r.label)}</strong></td>
                      <td>${r.prevalence_pct}%</td>
                      <td>${r.severe_limit_pct}%</td>
                      <td>${semBadge(r.semaphore, `${r.pps}`)}</td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Motor de Priorización Automática (ICPE 0–100)</div>
          </div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:10px;">
            Fórmula PRISMA-ERGO: cruza <strong>Síntomas (PPS)</strong> + <strong>Dosis de Exposición (IDEC)</strong> + <strong>Convergencia Biomecánica Técnica (CBT)</strong> cuando consta evaluación objetiva.
          </p>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Factor de Riesgo Evaluado</th>
                  <th>Dosis ≥50%</th>
                  <th>IDEC</th>
                  <th>Técnica CBT</th>
                  <th>Prioridad ICPE</th>
                </tr>
              </thead>
              <tbody>
                ${an.priorities
                  .map(
                    (p) => `
                  <tr>
                    <td><strong>${esc(p.key)}.</strong> ${esc(p.label)}</td>
                    <td>${p.high_dose_pct}%</td>
                    <td>${p.idec}</td>
                    <td>${p.matched_cbt !== null ? `<strong>${p.matched_cbt}</strong>` : `<span style="color:#94a3b8;">Pend.</span>`}</td>
                    <td>${semBadge(p.semaphore, `${p.icpe}`)}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Voz Directa de la Plantilla (Observaciones y Propuestas Anónimas)</div>
          <button class="btn btn-outline" data-goto="causes">Llevar a Taller de Causas 6M →</button>
        </div>
        <div class="grid-3">
          ${an.open_comments
            .slice(0, 6)
            .map(
              (cm, idx) => `
            <div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:12px; font-size:12.5px;">
              <div style="font-weight:700; color:#0f172a; margin-bottom:4px;">Encuesta anónima #${idx + 1}</div>
              <div style="color:#991b1b; margin-bottom:6px;"><strong>Tarea crítica:</strong> ${esc(cm.pain || "—")}</div>
              <div style="color:#0369a1;"><strong>Propuesta preventiva:</strong> ${esc(cm.proposal || "—")}</div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function renderSurveyForm(sub, c) {
    const draft = state.surveyDraft;
    const activeReg = state.selectedSurveyRegion;
    const regCatalog = state.data.catalogs.regions;
    const expCatalog = state.data.catalogs.exposures;

    const getDraftZoneColor = (rk) => {
      const z = draft.symptoms[rk] || { s: 0, f: 0, i: 0 };
      const csi = ((z.s / 3) * 0.45 + (z.f / 3) * 0.35 + (z.i / 2) * 0.2) * 100;
      if (csi === 0) return "#e2e8f0";
      return semFillSoft(A.semaphoreFromScore(csi));
    };

    const curSym = draft.symptoms[activeReg] || { s: 0, f: 0, i: 0 };
    const activeRegLabel = regCatalog.find((r) => r.key === activeReg)?.label || activeReg;

    sub.innerHTML = `
      <form id="epesoSurveyForm">
        <div class="grid-2">
          <div class="card">
            <div class="card-title" style="margin-bottom:6px;">1. Mapa Corporal Interactivo EPESO-9</div>
            <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
              Haz clic sobre cualquier región del diagrama corporal para puntuar las molestias asociadas a tu puesto en <strong>${esc(c.name)}</strong>.
            </p>
            <div style="display:grid; grid-template-columns: 220px 1fr; gap:16px; align-items:start;">
              <div class="bodymap-box" id="interactiveBodyContainer">
                ${renderBodyMapSVG(getDraftZoneColor, activeReg, "body-region")}
                <span style="font-size:11px; color:var(--primary); font-weight:700; margin-top:4px;">Pulsa una zona para editarla</span>
              </div>

              <div>
                <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:14px; margin-bottom:12px;">
                  <div style="font-weight:800; color:#0369a1; font-size:14px; margin-bottom:10px;">
                    Región seleccionada: ${esc(activeRegLabel)}
                  </div>
                  <div class="field" style="margin-bottom:10px;">
                    <label>Intensidad de molestia/dolor atribuida al trabajo (0–3)</label>
                    <select id="symIntensity">
                      <option value="0" ${curSym.s === 0 ? "selected" : ""}>0 — Sin molestia ni dolor</option>
                      <option value="1" ${curSym.s === 1 ? "selected" : ""}>1 — Molestia leve / sobrecarga</option>
                      <option value="2" ${curSym.s === 2 ? "selected" : ""}>2 — Dolor moderado</option>
                      <option value="3" ${curSym.s === 3 ? "selected" : ""}>3 — Dolor intenso</option>
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:10px;">
                    <label>Frecuencia de aparición (0–3)</label>
                    <select id="symFreq">
                      <option value="0" ${curSym.f === 0 ? "selected" : ""}>0 — Nunca</option>
                      <option value="1" ${curSym.f === 1 ? "selected" : ""}>1 — Ocasional (&lt; 1 vez/semana)</option>
                      <option value="2" ${curSym.f === 2 ? "selected" : ""}>2 — Frecuente (varios días/semana)</option>
                      <option value="3" ${curSym.f === 3 ? "selected" : ""}>3 — Diaria o continua en el turno</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>Interferencia funcional en la tarea (0–2)</label>
                    <select id="symInterf">
                      <option value="0" ${curSym.i === 0 ? "selected" : ""}>0 — No limita mi actividad</option>
                      <option value="1" ${curSym.i === 1 ? "selected" : ""}>1 — Obliga a bajar ritmo o cambiar postura</option>
                      <option value="2" ${curSym.i === 2 ? "selected" : ""}>2 — Me ha impedido ejecutar tareas / baja</option>
                    </select>
                  </div>
                </div>

                <div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:6px;">Acceso rápido por botones de zona:</div>
                <div style="display:flex; flex-wrap:wrap; gap:5px;">
                  ${regCatalog
                    .map((r) => {
                      const z = draft.symptoms[r.key];
                      const active = r.key === activeReg;
                      return `<button type="button" class="dose-pill ${active ? "active" : ""}" data-pick-zone="${r.key}">
                        ${esc(r.label.split("/")[0].trim())} ${z.s > 0 ? `(${z.s})` : ""}
                      </button>`;
                    })
                    .join("")}
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-title" style="margin-bottom:6px;">2. Dosis de Exposición por Fracción de Jornada</div>
            <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
              Indica qué porcentaje aproximado de tu jornada habitual estás expuesto/a a cada factor:
            </p>
            <div style="display:grid; gap:9px; max-height:420px; overflow-y:auto; padding-right:4px;">
              ${expCatalog
                .map((ex) => {
                  const curVal = draft.exposures[ex.key] ?? 0;
                  const opts = [
                    [0, "0% Nula"],
                    [20, "<25%"],
                    [50, "25–50%"],
                    [80, "50–75%"],
                    [100, ">75%"],
                  ];
                  return `
                    <div style="border-bottom:1px solid var(--border); padding-bottom:8px;">
                      <div style="font-size:12.5px; font-weight:600; margin-bottom:5px;">${esc(ex.key)}. ${esc(ex.label)}</div>
                      <div class="dose-pills">
                        ${opts
                          .map(
                            ([val, lbl]) => `
                          <button type="button" class="dose-pill ${curVal === val ? "active" : ""}" data-exp-key="${ex.key}" data-exp-val="${val}">
                            ${lbl}
                          </button>
                        `
                          )
                          .join("")}
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-title" style="margin-bottom:10px;">3. Contexto del Turno y Propuestas de Mejora</div>
          <div class="form-row">
            <div class="field">
              <label>Antigüedad en el colectivo</label>
              <select id="svTenure">
                ${["< 6 meses", "6–24 meses", "2–5 años", "> 5 años"]
                  .map((t) => `<option value="${t}" ${draft.tenure === t ? "selected" : ""}>${t}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label>Turno habitual</label>
              <select id="svShift">
                ${["Mañana", "Tarde", "Noche", "Rotativo"]
                  .map((s) => `<option value="${s}" ${draft.shift === s ? "selected" : ""}>${s}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label>¿Existe rotación real que alivie la carga física?</label>
              <select id="svRot">
                <option value="0" ${!draft.effective_rotation ? "selected" : ""}>No / Tareas con igual exigencia</option>
                <option value="1" ${draft.effective_rotation ? "selected" : ""}>Sí, alterno grupos musculares</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>¿Qué operación o tarea concreta te genera mayor sobrecarga?</label>
              <input type="text" id="svPainTxt" value="${esc(draft.open_pain_tasks)}" placeholder="Describe brevemente la tarea o postura crítica..." />
            </div>
            <div class="field">
              <label>¿Qué cambio práctico propondrías en tu puesto?</label>
              <input type="text" id="svPropTxt" value="${esc(draft.open_proposals)}" placeholder="Ej. ayuda mecánica, ajuste de altura, iluminación, rotación..." />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Enviar Cuestionario Anónimo y Recalcular ICPE</button>
        </div>
      </form>
    `;

    // Bind interactive SVG & quick zone buttons
    sub.querySelectorAll("[data-region]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedSurveyRegion = el.getAttribute("data-region");
        renderSurveyForm(sub, c);
      });
    });
    sub.querySelectorAll("[data-pick-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSurveyRegion = btn.getAttribute("data-pick-zone");
        renderSurveyForm(sub, c);
      });
    });

    // Bind symptom selectors
    const syncSym = () => {
      const s = Number(sub.querySelector("#symIntensity").value);
      const f = Number(sub.querySelector("#symFreq").value);
      const i = Number(sub.querySelector("#symInterf").value);
      draft.symptoms[activeReg] = { s, f: s === 0 ? 0 : Math.max(1, f), i: s === 0 ? 0 : i };
      renderSurveyForm(sub, c);
    };
    sub.querySelector("#symIntensity").addEventListener("change", syncSym);
    sub.querySelector("#symFreq").addEventListener("change", syncSym);
    sub.querySelector("#symInterf").addEventListener("change", syncSym);

    // Bind exposure pills
    sub.querySelectorAll("[data-exp-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.exposures[btn.getAttribute("data-exp-key")] = Number(btn.getAttribute("data-exp-val"));
        renderSurveyForm(sub, c);
      });
    });

    // Keep text inputs synced
    sub.querySelector("#svTenure").addEventListener("change", (e) => (draft.tenure = e.target.value));
    sub.querySelector("#svShift").addEventListener("change", (e) => (draft.shift = e.target.value));
    sub.querySelector("#svRot").addEventListener("change", (e) => (draft.effective_rotation = e.target.value === "1"));
    sub.querySelector("#svPainTxt").addEventListener("input", (e) => (draft.open_pain_tasks = e.target.value));
    sub.querySelector("#svPropTxt").addEventListener("input", (e) => (draft.open_proposals = e.target.value));

    sub.querySelector("#epesoSurveyForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        cohort_id: c.id,
        tenure: draft.tenure,
        shift: draft.shift,
        daily_hours: 8,
        effective_rotation: draft.effective_rotation,
        symptoms: draft.symptoms,
        exposures: draft.exposures,
        open_pain_tasks: draft.open_pain_tasks,
        open_proposals: draft.open_proposals,
      };
      state.data = await apiCall("api/surveys", "POST", payload);
      resetSurveyDraft();
      syncHeaderControls();
      showToast("Encuesta anónima registrada. Índices PPS, IDEC e ICPE actualizados.");
      if (state.role !== "trabajador") {
        state.participatoryTab = "analytics";
      }
      renderCurrentView();
    });
  }

  // ==================== VISTA 4: MÉTODOS OBSERVACIONALES Y NORMATIVOS ====================
  function renderTechnical(vp) {
    const c = activeCohort();
    if (!c) return;

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Métodos Observacionales Posturales y Calculadoras Normativas</h1>
          <p class="page-desc">
            Ciclo completo en <strong>4 fases</strong> (1. Observación y selección · 2. Medición goniométrica sobre imagen · 3. Puntuación · 4. Intervención) para <strong>${esc(c.code)} · ${esc(c.name)}</strong>.
          </p>
        </div>
        <button class="btn btn-outline" data-goto="actions">Fase 4: Ir al Plan de Intervención STOP →</button>
      </div>

      <div class="subtabs">
        <button class="subtab-btn ${state.techTab === "wizard" ? "active" : ""}" data-ttab="wizard">🧭 Selector + Goniómetro (4 Fases)</button>
        <button class="subtab-btn ${state.techTab === "epr" ? "active" : ""}" data-ttab="epr">⚡ EPR (Estático)</button>
        <button class="subtab-btn ${state.techTab === "rula" ? "active" : ""}" data-ttab="rula">🦾 RULA (MMSS)</button>
        <button class="subtab-btn ${state.techTab === "reba" ? "active" : ""}" data-ttab="reba">🧍 REBA (Dinámico)</button>
        <button class="subtab-btn ${state.techTab === "owas" ? "active" : ""}" data-ttab="owas">🔢 OWAS (4 Dígitos / Ciclo)</button>
        <button class="subtab-btn ${state.techTab === "rosa" ? "active" : ""}" data-ttab="rosa">🖥️ ROSA (Oficina)</button>
        <button class="subtab-btn ${state.techTab === "niosh" ? "active" : ""}" data-ttab="niosh">📦 NIOSH (Cargas)</button>
        <button class="subtab-btn ${state.techTab === "pvd" ? "active" : ""}" data-ttab="pvd">📋 PVD (RD 488/97)</button>
        <button class="subtab-btn ${state.techTab === "iso14738" ? "active" : ""}" data-ttab="iso14738">📏 ISO 14738</button>
      </div>

      <div id="techCalcContainer"></div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Evaluaciones Observacionales y Técnicas Guardadas en ${esc(c.code)} (${c.technical_evals.length})</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Método</th>
                <th>Tarea Evaluada</th>
                <th>Resultado Técnico / Nivel de Riesgo</th>
                <th>CBT (0–100)</th>
                <th>Semáforo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${
                c.technical_evals.length
                  ? c.technical_evals
                      .map(
                        (ev) => `
                    <tr>
                      <td><strong>${esc(ev.method)}</strong><div style="font-size:11px; color:var(--text-muted);">${esc(ev.evaluated_at)}</div></td>
                      <td>${esc(ev.task_name)}</td>
                      <td>${esc(ev.result_summary)}</td>
                      <td><strong>${ev.normalized_cbt}</strong></td>
                      <td>${semBadge(ev.semaphore)}</td>
                      <td><button class="btn btn-danger" data-del-tech="${ev.id}">✕</button></td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="6" style="color:var(--text-muted);">Aún no hay evaluaciones técnicas guardadas en este colectivo.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    vp.querySelectorAll("[data-ttab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.techTab = btn.getAttribute("data-ttab");
        renderTechnical(vp);
      });
    });

    vp.querySelectorAll("[data-del-tech]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.data = await apiCall(`api/technical-evals/${btn.getAttribute("data-del-tech")}`, "DELETE");
        syncHeaderControls();
        showToast("Evaluación técnica eliminada.");
        renderCurrentView();
      });
    });

    const box = vp.querySelector("#techCalcContainer");
    const taskOptionsHtml = c.tasks.length
      ? c.tasks.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join("")
      : `<option value="Tarea general de ${esc(c.name)}">Tarea general de ${esc(c.name)}</option>`;

    if (state.techTab === "wizard") renderWizardAndGoniometer(box, c);
    else if (state.techTab === "epr") renderEprCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "owas") renderOwasCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "rosa") renderRosaCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "niosh") renderNioshCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "rula") renderRulaCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "reba") renderRebaCalc(box, c, taskOptionsHtml);
    else if (state.techTab === "pvd") renderPvdCalc(box, c, taskOptionsHtml);
    else renderAnthropCalc(box, c, taskOptionsHtml);
  }

  // ==================== SELECTOR INTELIGENTE + GONIÓMETRO DIGITAL EN 4 FASES ====================
  function renderWizardAndGoniometer(box, c) {
    const w = state.wizardCriteria;
    const rec = A.recommendMethod(w);
    const g = state.goniometer;

    const jointLabels = {
      neck: "Cuello / Cabeza (flexión)",
      trunk: "Tronco / Espalda (inclinación)",
      upper_arm: "Hombro / Brazo (elevación)",
      elbow: "Codo / Antebrazo (flexión interior)",
      wrist: "Muñeca (desviación/flexión)",
      knee: "Rodilla (flexión)",
    };

    box.innerHTML = `
      <div class="grid-2">
        <!-- FASE 1: Selector de Método y Matriz Comparativa -->
        <div class="card">
          <div class="card-title" style="margin-bottom:6px;">Asistente de Elección del Método Observacional</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Selecciona las características del puesto para identificar el método postural óptimo según la zona expuesta y el carácter estático o dinámico:
          </p>
          <div class="form-row">
            <div class="field">
              <label>Naturaleza del Puesto / Entorno</label>
              <select id="wizEnv">
                <option value="oficina" ${w.environment === "oficina" ? "selected" : ""}>Oficina / Pantallas de visualización (PVD)</option>
                <option value="industrial_ciclo" ${w.environment === "industrial_ciclo" ? "selected" : ""}>Trabajo sentado o banco de ensamblaje ligero</option>
                <option value="dinamico_inestable" ${w.environment === "dinamico_inestable" ? "selected" : ""}>Dinámico / impredecible (sanidad, almacén, educación)</option>
                <option value="multita_variado" ${w.environment === "multita_variado" ? "selected" : ""}>Muchas tareas variadas (construcción, industria, agro)</option>
                <option value="cribado_rapido" ${w.environment === "cribado_rapido" ? "selected" : ""}>Valoración rápida inicial antes de profundizar</option>
              </select>
            </div>
            <div class="field">
              <label>Parte del Cuerpo más Expuesta</label>
              <select id="wizBody">
                <option value="mms_cuello" ${w.body_focus === "mms_cuello" ? "selected" : ""}>Extremidades superiores, cuello y muñecas</option>
                <option value="cuerpo_entero" ${w.body_focus === "cuerpo_entero" ? "selected" : ""}>Cuerpo entero (espalda, brazos y piernas)</option>
                <option value="mobiliario_pvd" ${w.body_focus === "mobiliario_pvd" ? "selected" : ""}>Interacción con silla, monitor, teclado y ratón</option>
              </select>
            </div>
            <div class="field">
              <label>Dinámica del Movimiento</label>
              <select id="wizRegime">
                <option value="estatico" ${w.regime === "estatico" ? "selected" : ""}>Posturas estáticas mantenidas en el tiempo</option>
                <option value="repetitivo" ${w.regime === "repetitivo" ? "selected" : ""}>Ciclos repetitivos de miembro superior</option>
                <option value="brusco_impredecible" ${w.regime === "brusco_impredecible" ? "selected" : ""}>Cambios bruscos, asimetría o agarres deficientes</option>
                <option value="muestreo_turno" ${w.regime === "muestreo_turno" ? "selected" : ""}>Muestreo aleatorio por intervalos del turno</option>
              </select>
            </div>
          </div>

          <div class="callout-banner" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
            <div style="flex:1; min-width:220px;">
              <div style="font-weight:800; font-size:14px; color:#0369a1;">Método Recomendado: ${esc(rec.title)}</div>
              <div style="font-size:12.5px; margin-top:2px;">${esc(rec.reason)} <span style="color:var(--text-muted);">(Complementario: ${esc(rec.secondary)})</span></div>
            </div>
            <button type="button" class="btn btn-primary" id="btnOpenRecommended">Abrir ${esc(rec.primary)} →</button>
          </div>

          <div class="table-wrap">
            <table class="data-table" style="font-size:12px;">
              <thead>
                <tr><th>Método</th><th>Enfoque</th><th>Uso Ideal</th><th>Variables Clave</th></tr>
              </thead>
              <tbody>
                <tr><td><strong>RULA</strong></td><td>MMSS</td><td>Sentado, PVD, ensamblaje ligero</td><td>Brazo, antebrazo, muñeca, cuello, tronco, fuerza</td></tr>
                <tr><td><strong>REBA</strong></td><td>Cuerpo entero (dinámico)</td><td>Posturas forzadas, sanidad, almacén</td><td>Tronco, cuello, piernas, brazos, agarre, brusquedad</td></tr>
                <tr><td><strong>OWAS</strong></td><td>Cuerpo entero (global)</td><td>Construcción, industria, agro (muestreo)</td><td>Código 4 dígitos: espalda, brazos, piernas y carga</td></tr>
                <tr><td><strong>ROSA</strong></td><td>Puestos de oficina</td><td>Ordenadores / mobiliario PVD</td><td>Silla, monitor, teléfono, teclado, ratón y horas/día</td></tr>
                <tr><td><strong>EPR</strong></td><td>Carga estática</td><td>Cribado rápido inicial</td><td>Posturas mantenidas (de pie, sentado, agachado, arrodillado)</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- FASES 1, 2 Y 3: Fotogrametría / Goniómetro Digital sobre Imagen -->
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div class="card-title">Fases 1–3: Goniómetro Digital sobre Fotografía del Puesto</div>
            <span style="font-size:11.5px; color:var(--primary); font-weight:700;">Marca 3 puntos sobre la imagen</span>
          </div>
          <p style="font-size:12px; color:var(--text-muted); margin-bottom:10px;">
            <strong>Fase 1:</strong> Sube una foto lateral/frontal del puesto (o usa una escena de muestra). <strong>Fase 2:</strong> Elige el segmento y pulsa 3 puntos (<em>Extremo 1 → Vértice articular → Extremo 2</em>) para medir su ángulo exacto. <strong>Fase 3:</strong> Vuelca los ángulos directamente a RULA, REBA u OWAS.
          </p>

          <div class="form-row" style="margin-bottom:8px;">
            <div class="field">
              <label>Escena / Fotografía de Trabajo</label>
              <select id="gonioSceneSel">
                <option value="demo_almacen" ${g.scene === "demo_almacen" ? "selected" : ""}>Escena Lateral A: Levantamiento en Almacén</option>
                <option value="demo_ensamblaje" ${g.scene === "demo_ensamblaje" ? "selected" : ""}>Escena Lateral B: Banco de Ensamblaje</option>
                <option value="demo_oficina" ${g.scene === "demo_oficina" ? "selected" : ""}>Escena Lateral C: Puesto Oficina PVD</option>
                ${g.uploadedDataUrl ? `<option value="uploaded" ${g.scene === "uploaded" ? "selected" : ""}>📷 Fotografía subida por el usuario</option>` : ""}
              </select>
            </div>
            <div class="field">
              <label>Foto o Cámara del Dispositivo</label>
              <div style="display:flex; gap:6px;">
                <input type="file" id="gonioFileInput" accept="image/*" capture="environment" style="padding:5px; flex:1;" />
                <button type="button" class="btn btn-outline" id="btnLiveCam" title="Abrir cámara en vivo">📷 Cámara</button>
              </div>
            </div>
          </div>
          <div id="liveCamBox" style="display:none; background:#020617; padding:8px; border-radius:8px; text-align:center; margin-bottom:8px;">
            <video id="gonioVideo" autoplay playsinline style="max-width:100%; max-height:210px; border-radius:6px;"></video>
            <div style="margin-top:6px; display:flex; justify-content:center; gap:8px;">
              <button type="button" class="btn btn-primary" id="btnSnapFrame">Capturar Fotograma</button>
              <button type="button" class="btn btn-outline" id="btnCloseCam">Cerrar</button>
            </div>
          </div>

          <div class="form-row" style="margin-bottom:8px;">
            <div class="field">
              <label>Articulación a medir con el goniómetro</label>
              <select id="gonioJointSel">
                ${Object.entries(jointLabels)
                  .map(([k, lbl]) => `<option value="${k}" ${g.activeJoint === k ? "selected" : ""}>${lbl} — Actual: ${g.measured[k]}°</option>`)
                  .join("")}
              </select>
            </div>
            <div style="display:flex; align-items:end; gap:6px;">
              <button type="button" class="btn btn-outline" id="btnClearArcs">Limpiar trazos</button>
            </div>
          </div>

          <div style="background:#0f172a; border-radius:8px; padding:6px; text-align:center; margin-bottom:10px;">
            <canvas id="gonioCanvas" width="490" height="265" style="max-width:100%; cursor:crosshair; border-radius:6px; background:#1e293b;"></canvas>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
            ${Object.entries(g.measured)
              .map(
                ([k, deg]) => `
              <span class="dose-pill ${g.activeJoint === k ? "active" : ""}" data-quick-joint="${k}">
                ${k === "neck" ? "Cuello" : k === "trunk" ? "Tronco" : k === "upper_arm" ? "Brazo" : k === "elbow" ? "Codo" : k === "wrist" ? "Muñeca" : "Rodilla"}: <strong>${deg}°</strong>
              </span>
            `
              )
              .join("")}
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="btn btn-primary" data-apply-angles="rula">Volcar ángulos a RULA →</button>
            <button type="button" class="btn btn-primary" data-apply-angles="reba">Volcar ángulos a REBA →</button>
            <button type="button" class="btn btn-outline" data-apply-angles="owas">Volcar ángulos a OWAS →</button>
          </div>
        </div>
      </div>
    `;

    // Wizard events
    const syncWiz = () => {
      w.environment = box.querySelector("#wizEnv").value;
      w.body_focus = box.querySelector("#wizBody").value;
      w.regime = box.querySelector("#wizRegime").value;
      renderWizardAndGoniometer(box, c);
    };
    box.querySelector("#wizEnv").addEventListener("change", syncWiz);
    box.querySelector("#wizBody").addEventListener("change", syncWiz);
    box.querySelector("#wizRegime").addEventListener("change", syncWiz);

    box.querySelector("#btnOpenRecommended").addEventListener("click", () => {
      state.techTab = rec.primary.toLowerCase();
      renderCurrentView();
    });

    // Goniometer Canvas Drawing
    const canvas = box.querySelector("#gonioCanvas");
    const ctx = canvas.getContext("2d");

    function drawDemoPostureScene() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Grid
      ctx.strokeStyle = "rgba(148,163,184,0.16)";
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 35) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 35) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }

      // Floor
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, 240); ctx.lineTo(470, 240); ctx.stroke();

      // Plumb vertical reference guide
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#38bdf8";
      ctx.beginPath(); ctx.moveTo(205, 25); ctx.lineTo(205, 240); ctx.stroke();
      ctx.setLineDash([]);

      let pts = {};
      if (g.scene === "demo_almacen") {
        // Box on low pallet
        ctx.fillStyle = "#92400e";
        ctx.fillRect(285, 224, 95, 16);
        ctx.fillStyle = "#d97706";
        ctx.fillRect(298, 184, 62, 40);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText("18.5 kg", 308, 208);
        pts = { ankle: [185, 238], knee: [212, 188], hip: [190, 136], shoulder: [248, 86], head: [272, 66], elbow: [272, 138], wrist: [302, 188] };
      } else if (g.scene === "demo_ensamblaje") {
        // Fixed workbench
        ctx.fillStyle = "#475569";
        ctx.fillRect(275, 148, 140, 8);
        ctx.fillRect(395, 156, 8, 84);
        pts = { ankle: [195, 238], knee: [200, 185], hip: [198, 132], shoulder: [218, 76], head: [242, 54], elbow: [248, 118], wrist: [292, 142] };
      } else {
        // Office PVD scene
        ctx.fillStyle = "#334155";
        ctx.fillRect(165, 175, 48, 8);
        ctx.fillRect(186, 183, 6, 57);
        ctx.fillStyle = "#0284c7";
        ctx.fillRect(272, 145, 125, 7);
        ctx.fillRect(365, 152, 6, 88);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(338, 102, 8, 38);
        pts = { ankle: [232, 238], knee: [232, 178], hip: [185, 174], shoulder: [192, 102], head: [212, 76], elbow: [222, 142], wrist: [276, 142] };
      }

      // Draw kinematic stick figure
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 4;
      const segs = [
        [pts.ankle, pts.knee],
        [pts.knee, pts.hip],
        [pts.hip, pts.shoulder],
        [pts.shoulder, pts.head],
        [pts.shoulder, pts.elbow],
        [pts.elbow, pts.wrist],
      ];
      segs.forEach(([p1, p2]) => {
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      });
      Object.values(pts).forEach(([px, py]) => {
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
      });

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "11px sans-serif";
      ctx.fillText("Línea plomada vertical (0°) · Haz 3 clics: Punto A -> Vértice -> Punto B", 14, 18);
    }

    function drawOverlays() {
      // Draw saved arcs
      g.arcs.forEach((arc) => {
        const [p1, v, p2] = arc.pts;
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(v.x, v.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(`${arc.joint}: ${arc.deg}°`, v.x + 8, v.y - 8);
      });

      // Draw active clicks
      g.clicks.forEach((pt, idx) => {
        ctx.fillStyle = idx === 1 ? "#ef4444" : "#22c55e";
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2); ctx.fill();
      });
    }

    function redrawCanvas() {
      if (g.scene === "uploaded" && g.uploadedDataUrl) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const wDraw = img.width * scale;
          const hDraw = img.height * scale;
          ctx.drawImage(img, (canvas.width - wDraw) / 2, (canvas.height - hDraw) / 2, wDraw, hDraw);
          drawOverlays();
        };
        img.src = g.uploadedDataUrl;
      } else {
        drawDemoPostureScene();
        drawOverlays();
      }
    }
    redrawCanvas();

    canvas.addEventListener("click", (ev) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (ev.clientX - rect.left) * scaleX;
      const y = (ev.clientY - rect.top) * scaleY;
      g.clicks.push({ x, y });

      if (g.clicks.length === 3) {
        const [p1, v, p2] = g.clicks;
        const u = { x: p1.x - v.x, y: p1.y - v.y };
        const wVec = { x: p2.x - v.x, y: p2.y - v.y };
        const dot = u.x * wVec.x + u.y * wVec.y;
        const mag = Math.hypot(u.x, u.y) * Math.hypot(wVec.x, wVec.y) || 1;
        const rawDeg = Math.round((Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI);
        // For elbow use interior angle; for flexion relative to straight segment allow supplementary if > 110
        const deg = g.activeJoint === "elbow" ? rawDeg : rawDeg > 115 ? 180 - rawDeg : rawDeg;
        g.measured[g.activeJoint] = deg;
        g.arcs.push({ joint: g.activeJoint, deg, pts: [p1, v, p2] });
        g.clicks = [];
        showToast(`Ángulo medido (${jointLabels[g.activeJoint]}): ${deg}°`);
        renderWizardAndGoniometer(box, c);
        return;
      }
      redrawCanvas();
    });

    box.querySelector("#gonioSceneSel").addEventListener("change", (e) => {
      g.scene = e.target.value;
      g.clicks = [];
      g.arcs = [];
      renderWizardAndGoniometer(box, c);
    });

    box.querySelector("#gonioFileInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        g.uploadedDataUrl = reader.result;
        g.scene = "uploaded";
        g.clicks = [];
        g.arcs = [];
        renderWizardAndGoniometer(box, c);
      };
      reader.readAsDataURL(file);
    });

    let camStream = null;
    const stopCam = () => {
      if (camStream) {
        camStream.getTracks().forEach((t) => t.stop());
        camStream = null;
      }
      const lbox = box.querySelector("#liveCamBox");
      if (lbox) lbox.style.display = "none";
    };

    box.querySelector("#btnLiveCam").addEventListener("click", async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast("Tu navegador no expone cámara en este entorno; usa el botón de subir foto.");
        return;
      }
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const vid = box.querySelector("#gonioVideo");
        vid.srcObject = camStream;
        box.querySelector("#liveCamBox").style.display = "block";
      } catch (err) {
        showToast("Permiso de cámara denegado o sin cámara disponible.");
      }
    });

    box.querySelector("#btnSnapFrame").addEventListener("click", () => {
      const vid = box.querySelector("#gonioVideo");
      const tmp = document.createElement("canvas");
      tmp.width = vid.videoWidth || 640;
      tmp.height = vid.videoHeight || 480;
      tmp.getContext("2d").drawImage(vid, 0, 0, tmp.width, tmp.height);
      g.uploadedDataUrl = tmp.toDataURL("image/jpeg", 0.9);
      g.scene = "uploaded";
      g.clicks = [];
      g.arcs = [];
      stopCam();
      showToast("Fotograma capturado en el goniómetro.");
      renderWizardAndGoniometer(box, c);
    });

    box.querySelector("#btnCloseCam").addEventListener("click", stopCam);

    box.querySelector("#gonioJointSel").addEventListener("change", (e) => {
      g.activeJoint = e.target.value;
      g.clicks = [];
      renderWizardAndGoniometer(box, c);
    });

    box.querySelectorAll("[data-quick-joint]").forEach((el) => {
      el.addEventListener("click", () => {
        g.activeJoint = el.getAttribute("data-quick-joint");
        g.clicks = [];
        renderWizardAndGoniometer(box, c);
      });
    });

    box.querySelector("#btnClearArcs").addEventListener("click", () => {
      g.clicks = [];
      g.arcs = [];
      redrawCanvas();
    });

    box.querySelectorAll("[data-apply-angles]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-apply-angles");
        const mapped = A.mapAnglesToScores(g.measured);
        if (target === "rula") Object.assign(state.calcInputs.rula, mapped.rula);
        if (target === "reba") Object.assign(state.calcInputs.reba, mapped.reba);
        if (target === "owas") Object.assign(state.calcInputs.owas, mapped.owas);
        state.techTab = target;
        showToast(`Ángulos goniométricos transferidos automáticamente a ${target.toUpperCase()}.`);
        renderCurrentView();
      });
    });
  }

  // ==================== CALCULADORA EPR (CRIBADO CARGA ESTÁTICA) ====================
  function renderEprCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.epr;
    const res = A.calcEPR(inp);
    const postures = A.EPR_POSTURES;

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:10px;">Método EPR — Evaluación Postural Rápida (Carga Estática)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Cribado inicial ágil de posturas mantenidas en el tiempo (basado en LEST) para decidir cuándo es obligatorio aplicar métodos detallados (RULA, REBA u OWAS).
          </p>
          <div class="field" style="margin-bottom:10px;"><label>Tarea evaluada</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="field" style="margin-bottom:10px;">
            <label>Postura Estática Predominante</label>
            <select id="eprPosture">
              ${Object.entries(postures)
                .map(([k, obj]) => `<option value="${k}" ${inp.posture === k ? "selected" : ""}>${esc(obj.label)}</option>`)
                .join("")}
            </select>
          </div>
          <div class="field" style="margin-bottom:12px;">
            <label>Tiempo Total Mantenido en la Jornada</label>
            <select id="eprDur">
              <option value="0" ${Number(inp.duration_idx) === 0 ? "selected" : ""}>Menos de 30 minutos</option>
              <option value="1" ${Number(inp.duration_idx) === 1 ? "selected" : ""}>Entre 30 y 60 minutos</option>
              <option value="2" ${Number(inp.duration_idx) === 2 ? "selected" : ""}>Entre 1 y 2 horas</option>
              <option value="3" ${Number(inp.duration_idx) === 3 ? "selected" : ""}>Entre 2 y 4 horas</option>
              <option value="4" ${Number(inp.duration_idx) === 4 ? "selected" : ""}>Más de 4 horas</option>
            </select>
          </div>
          <label style="font-size:13px; display:block;">
            <input type="checkbox" id="eprPauses" ${inp.micro_pauses ? "checked" : ""} />
            Existen micro-pausas o cambios posturales efectivos cada ≤ 45 minutos
          </label>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Dictamen de Cribado EPR</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="kpi-label">Nivel Carga Estática</div><div class="kpi-val" style="color:${semColorHex(res.semaphore)};">Nivel ${res.level} / 4</div></div>
            <div class="kpi-card"><div class="kpi-label">Convergencia CBT</div><div class="kpi-val">${res.cbt} / 100</div></div>
          </div>
          <div class="callout-banner" style="margin-bottom:14px;">${esc(res.actionText)}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="btnSaveEpr">Guardar EPR en ${esc(c.code)}</button>
            ${res.level >= 3 ? `<button type="button" class="btn btn-outline" id="btnEprToRula">Profundizar con RULA →</button><button type="button" class="btn btn-outline" id="btnEprToReba">Profundizar con REBA →</button>` : ""}
          </div>
        </div>
      </div>
    `;

    box.querySelector("#eprPosture").addEventListener("change", (e) => { inp.posture = e.target.value; renderEprCalc(box, c, taskOptionsHtml); });
    box.querySelector("#eprDur").addEventListener("change", (e) => { inp.duration_idx = Number(e.target.value); renderEprCalc(box, c, taskOptionsHtml); });
    box.querySelector("#eprPauses").addEventListener("change", (e) => { inp.micro_pauses = e.target.checked; renderEprCalc(box, c, taskOptionsHtml); });
    box.querySelector("#btnSaveEpr").addEventListener("click", () => saveTechEval(c.id, box.querySelector("#techTaskSel").value, "EPR", { ...inp }, res));
    box.querySelector("#btnEprToRula")?.addEventListener("click", () => { state.techTab = "rula"; renderCurrentView(); });
    box.querySelector("#btnEprToReba")?.addEventListener("click", () => { state.techTab = "reba"; renderCurrentView(); });
  }

  // ==================== CALCULADORA OWAS (4 DÍGITOS + MUESTREO DE CICLO) ====================
  function renderOwasCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.owas;
    const res = A.calcOWAS(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:8px;">Método OWAS — Cuerpo Entero Global (Códigos de 4 Dígitos)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Ideal para puestos con tareas variadas en industria, construcción, almacenes o agricultura mediante muestreo por intervalos.
          </p>
          <div class="field" style="margin-bottom:10px;"><label>Tarea / Ciclo evaluado</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field">
              <label>1er Dígito — Espalda (1–4)</label>
              <select data-ow="back">
                <option value="1" ${inp.back === 1 ? "selected" : ""}>1 — Derecha / erguida</option>
                <option value="2" ${inp.back === 2 ? "selected" : ""}>2 — Doblada / inclinada (&gt;20°)</option>
                <option value="3" ${inp.back === 3 ? "selected" : ""}>3 — Girada o inclinada lateralmente</option>
                <option value="4" ${inp.back === 4 ? "selected" : ""}>4 — Doblada y girada simultáneamente</option>
              </select>
            </div>
            <div class="field">
              <label>2º Dígito — Brazos (1–3)</label>
              <select data-ow="arms">
                <option value="1" ${inp.arms === 1 ? "selected" : ""}>1 — Ambos bajo nivel de hombros</option>
                <option value="2" ${inp.arms === 2 ? "selected" : ""}>2 — Un brazo a nivel o sobre hombro</option>
                <option value="3" ${inp.arms === 3 ? "selected" : ""}>3 — Ambos brazos a nivel o sobre hombros</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>3er Dígito — Piernas (1–7)</label>
              <select data-ow="legs">
                <option value="1" ${inp.legs === 1 ? "selected" : ""}>1 — Sentado</option>
                <option value="2" ${inp.legs === 2 ? "selected" : ""}>2 — De pie con ambas piernas rectas</option>
                <option value="3" ${inp.legs === 3 ? "selected" : ""}>3 — De pie sobre una pierna recta</option>
                <option value="4" ${inp.legs === 4 ? "selected" : ""}>4 — De pie / agachado con ambas rodillas flex.</option>
                <option value="5" ${inp.legs === 5 ? "selected" : ""}>5 — De pie / agachado con una rodilla flex.</option>
                <option value="6" ${inp.legs === 6 ? "selected" : ""}>6 — Arrodillado (una o ambas rodillas)</option>
                <option value="7" ${inp.legs === 7 ? "selected" : ""}>7 — Caminando o desplazándose</option>
              </select>
            </div>
            <div class="field">
              <label>4º Dígito — Carga / Fuerza (1–3)</label>
              <select data-ow="load">
                <option value="1" ${inp.load === 1 ? "selected" : ""}>1 — Menos de 10 kg</option>
                <option value="2" ${inp.load === 2 ? "selected" : ""}>2 — Entre 10 y 20 kg</option>
                <option value="3" ${inp.load === 3 ? "selected" : ""}>3 — Más de 20 kg</option>
              </select>
            </div>
          </div>

          <div style="display:flex; gap:8px; align-items:center; margin-top:6px;">
            <input type="text" id="owasObsLabel" placeholder="Etiqueta de observación en el ciclo (ej. Minuto 15: carga)" style="flex:1;" />
            <button type="button" class="btn btn-outline" id="btnAddOwasSample">+ Añadir al Muestreo</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Código OWAS [${res.code}] y Muestreo del Ciclo</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">Código Actual → Cat.</div>
              <div class="kpi-val" style="font-size:22px; letter-spacing:0.12em;">[${res.code}] → C${res.category}</div>
            </div>
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">Ciclo (${res.samplesCount} obs.)</div>
              <div class="kpi-val" style="font-size:22px; color:${semColorHex(res.semaphore)};">Máx C${res.maxCategory} (${res.highRiskPct}% ≥C3)</div>
            </div>
          </div>
          <div class="callout-banner" style="margin-bottom:12px;">${esc(res.actionText)}</div>

          <div class="table-wrap" style="margin-bottom:12px; max-height:165px; overflow-y:auto;">
            <table class="data-table" style="font-size:12px;">
              <thead><tr><th>Observación del Turno</th><th>Código</th><th>Categoría</th><th></th></tr></thead>
              <tbody>
                ${res.samples
                  .map(
                    (s, idx) => `
                  <tr>
                    <td>${esc(s.label || `Observación #${idx + 1}`)}</td>
                    <td><strong>[${s.code}]</strong></td>
                    <td><strong>Cat. ${s.category}</strong></td>
                    <td>${inp.samples.length > 1 ? `<button type="button" class="btn btn-danger" data-del-owas-sample="${idx}">✕</button>` : ""}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <button type="button" class="btn btn-primary" id="btnSaveOwas">Guardar Evaluación OWAS en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-ow]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-ow")] = Number(el.value);
        renderOwasCalc(box, c, taskOptionsHtml);
      });
    });

    box.querySelector("#btnAddOwasSample").addEventListener("click", () => {
      const lbl = box.querySelector("#owasObsLabel").value.trim() || `Obs. ${inp.samples.length + 1}`;
      inp.samples.push({ back: inp.back, arms: inp.arms, legs: inp.legs, load: inp.load, label: lbl });
      renderOwasCalc(box, c, taskOptionsHtml);
    });

    box.querySelectorAll("[data-del-owas-sample]").forEach((btn) => {
      btn.addEventListener("click", () => {
        inp.samples.splice(Number(btn.getAttribute("data-del-owas-sample")), 1);
        renderOwasCalc(box, c, taskOptionsHtml);
      });
    });

    box.querySelector("#btnSaveOwas").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "OWAS", { ...inp }, res);
    });
  }

  // ==================== CALCULADORA ROSA (PUESTOS DE OFICINA) ====================
  function renderRosaCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.rosa;
    const res = A.calcROSA(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:8px;">Método ROSA — Rapid Office Strain Assessment (Sonne et al.)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Evalúa específicamente el ajuste ergonómico de silla, pantalla, teléfono, ratón y teclado ponderado por el tiempo diario de exposición.
          </p>
          <div class="field" style="margin-bottom:10px;"><label>Tarea de oficina evaluada</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field">
              <label>Altura del Asiento (1–4)</label>
              <select data-rs="seat_height">
                <option value="1" ${inp.seat_height === 1 ? "selected" : ""}>1 — Rodillas a ~90° con pies apoyados</option>
                <option value="2" ${inp.seat_height === 2 ? "selected" : ""}>2 — Baja (&lt;90°) o alta (&gt;90°)</option>
                <option value="3" ${inp.seat_height === 3 ? "selected" : ""}>3 — Pies sin contacto con suelo / sin holgura</option>
                <option value="4" ${inp.seat_height === 4 ? "selected" : ""}>4 — Sin contacto + asiento no regulable</option>
              </select>
            </div>
            <div class="field">
              <label>Profundidad del Asiento (1–3)</label>
              <select data-rs="seat_depth">
                <option value="1" ${inp.seat_depth === 1 ? "selected" : ""}>1 — ~8 cm libres tras la rodilla</option>
                <option value="2" ${inp.seat_depth === 2 ? "selected" : ""}>2 — Muy largo (&lt;8 cm) o corto (&gt;8 cm)</option>
                <option value="3" ${inp.seat_depth === 3 ? "selected" : ""}>3 — Inadecuado + no regulable</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Reposabrazos (1–4)</label>
              <select data-rs="armrests">
                <option value="1" ${inp.armrests === 1 ? "selected" : ""}>1 — Codos apoyados con hombros relajados</option>
                <option value="2" ${inp.armrests === 2 ? "selected" : ""}>2 — Demasiado altos o bajos</option>
                <option value="3" ${inp.armrests === 3 ? "selected" : ""}>3 — Altos/bajos + duros o muy separados</option>
                <option value="4" ${inp.armrests === 4 ? "selected" : ""}>4 — Desajustados + fijos no regulables</option>
              </select>
            </div>
            <div class="field">
              <label>Respaldo Lumbar (1–4)</label>
              <select data-rs="backrest">
                <option value="1" ${inp.backrest === 1 ? "selected" : ""}>1 — Apoyo lumbar adecuado (95°–110°)</option>
                <option value="2" ${inp.backrest === 2 ? "selected" : ""}>2 — Sin apoyo lumbar o muy reclinado</option>
                <option value="3" ${inp.backrest === 3 ? "selected" : ""}>3 — Sin apoyo + mesa alta eleva hombros</option>
                <option value="4" ${inp.backrest === 4 ? "selected" : ""}>4 — Deficiente + fijo no regulable</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Monitor / Pantalla (1–5)</label>
              <select data-rs="monitor">
                <option value="1" ${inp.monitor === 1 ? "selected" : ""}>1 — A 40–75 cm y borde sup. a nivel ojos</option>
                <option value="2" ${inp.monitor === 2 ? "selected" : ""}>2 — Pantalla baja (&gt;20° flexión)</option>
                <option value="3" ${inp.monitor === 3 ? "selected" : ""}>3 — Pantalla alta o con giro cervical &gt;30°</option>
                <option value="4" ${inp.monitor === 4 ? "selected" : ""}>4 — Giro + reflejos + sin atril papel</option>
              </select>
            </div>
            <div class="field">
              <label>Teléfono / Auricular (1–4)</label>
              <select data-rs="phone">
                <option value="1" ${inp.phone === 1 ? "selected" : ""}>1 — Auriculares / manos libres (&lt;30 cm)</option>
                <option value="2" ${inp.phone === 2 ? "selected" : ""}>2 — Alcance lejano (&gt;30 cm)</option>
                <option value="3" ${inp.phone === 3 ? "selected" : ""}>3 — Sujetado entre cuello y hombro</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Ratón (1–4)</label>
              <select data-rs="mouse">
                <option value="1" ${inp.mouse === 1 ? "selected" : ""}>1 — Alineado con hombro y agarre relajado</option>
                <option value="2" ${inp.mouse === 2 ? "selected" : ""}>2 — Alejado (abducción) o agarre en pinza</option>
                <option value="3" ${inp.mouse === 3 ? "selected" : ""}>3 — Alejado + distinta altura o borde duro</option>
              </select>
            </div>
            <div class="field">
              <label>Teclado (1–4)</label>
              <select data-rs="keyboard">
                <option value="1" ${inp.keyboard === 1 ? "selected" : ""}>1 — Muñecas rectas y hombros neutros</option>
                <option value="2" ${inp.keyboard === 2 ? "selected" : ""}>2 — Muñecas extendidas &gt;15° (patas subidas)</option>
                <option value="3" ${inp.keyboard === 3 ? "selected" : ""}>3 — Extensión + desviación cubital / alto</option>
              </select>
            </div>
            <div class="field">
              <label>Tiempo Diario de Uso</label>
              <select data-rs="duration_mod">
                <option value="-1" ${inp.duration_mod === -1 ? "selected" : ""}>-1 — &lt; 1 h/día (o &lt; 30 min seguidos)</option>
                <option value="0" ${inp.duration_mod === 0 ? "selected" : ""}>0 — 1 a 4 h/día (o 30–60 min seguidos)</option>
                <option value="1" ${inp.duration_mod === 1 ? "selected" : ""}>+1 — &gt; 4 h/día (o &gt; 1 h continua)</option>
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Resultado ROSA (Puestos de Oficina)</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="kpi-label">Puntuación Final ROSA</div><div class="kpi-val" style="color:${semColorHex(res.semaphore)};">${res.finalScore} / 10</div></div>
            <div class="kpi-card"><div class="kpi-label">Desglose Secciones</div><div class="kpi-val" style="font-size:17px;">Silla ${res.chairScore} · Mon/Tel ${res.secB} · Rat/Tec ${res.secC}</div></div>
          </div>
          <div class="callout-banner" style="margin-bottom:14px;">${esc(res.riskText)}</div>
          <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">Puntuaciones ROSA ≥ 5 indican necesidad demostrada de intervención ergonómica inmediata sobre los elementos con mayor penalización. <strong>CBT = ${res.cbt}/100</strong>.</p>
          <button type="button" class="btn btn-primary" id="btnSaveRosa">Guardar Evaluación ROSA en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-rs]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-rs")] = Number(el.value);
        renderRosaCalc(box, c, taskOptionsHtml);
      });
    });

    box.querySelector("#btnSaveRosa").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "ROSA", { ...inp }, res);
    });
  }

  async function saveTechEval(cohortId, taskName, method, inputs, resultObj) {
    state.data = await apiCall("api/technical-evals", "POST", {
      cohort_id: cohortId,
      task_name: taskName,
      method,
      inputs,
      result_summary: resultObj.summary,
      normalized_cbt: resultObj.cbt,
      semaphore: resultObj.semaphore,
      evaluator: state.data.study.evaluator_name,
    });
    syncHeaderControls();
    showToast(`Evaluación ${method} guardada en el colectivo. ICPE actualizado.`);
    renderCurrentView();
  }

  function renderNioshCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.niosh;
    const res = A.calcNIOSH(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:12px;">Parámetros de Manipulación Manual de Cargas (NIOSH / ISO 11228-1)</div>
          <div class="field" style="margin-bottom:10px;">
            <label>Tarea del colectivo a evaluar</label>
            <select id="techTaskSel">${taskOptionsHtml}</select>
          </div>
          <div class="form-row">
            <div class="field"><label>Peso Real de la Carga L (kg)</label><input type="number" step="0.5" data-nk="weight" value="${inp.weight}" /></div>
            <div class="field">
              <label>Constante Poblacional LC</label>
              <select data-nk="lc">
                <option value="23" ${Number(inp.lc) === 23 ? "selected" : ""}>23 kg (Estándar NIOSH / ISO)</option>
                <option value="25" ${Number(inp.lc) === 25 ? "selected" : ""}>25 kg (General RD 487/97 INSST)</option>
                <option value="15" ${Number(inp.lc) === 15 ? "selected" : ""}>15 kg (Mayor protección: mujeres/jóvenes/mayores)</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field"><label>Distancia Horizontal H (25–63 cm)</label><input type="number" data-nk="h" value="${inp.h}" /></div>
            <div class="field"><label>Altura Vertical Origen V (0–175 cm)</label><input type="number" data-nk="v" value="${inp.v}" /></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Desplazamiento Vertical D (cm)</label><input type="number" data-nk="d" value="${inp.d}" /></div>
            <div class="field"><label>Ángulo de Asimetría/Giro A (0°–135°)</label><input type="number" data-nk="a" value="${inp.a}" /></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Frecuencia (levantamientos/min)</label><input type="number" step="0.2" data-nk="freq" value="${inp.freq}" /></div>
            <div class="field">
              <label>Duración de la exposición</label>
              <select data-nk="duration">
                <option value="<=1h" ${inp.duration === "<=1h" ? "selected" : ""}>Corta (≤ 1 hora)</option>
                <option value="1-2h" ${inp.duration === "1-2h" ? "selected" : ""}>Moderada (1 a 2 horas)</option>
                <option value="2-8h" ${inp.duration === "2-8h" ? "selected" : ""}>Larga (2 a 8 horas)</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Calidad del Agarre (CM)</label>
              <select data-nk="coupling">
                <option value="bueno" ${inp.coupling === "bueno" ? "selected" : ""}>Bueno (asas anatómicas)</option>
                <option value="regular" ${inp.coupling === "regular" ? "selected" : ""}>Regular (hendiduras o flexión 90°)</option>
                <option value="malo" ${inp.coupling === "malo" ? "selected" : ""}>Malo (caja voluminosa sin asas)</option>
              </select>
            </div>
            <div class="field">
              <label>Modalidad Operativa</label>
              <select data-nk="team">
                <option value="individual" ${inp.team === "individual" ? "selected" : ""}>Individual (1 persona)</option>
                <option value="2_personas" ${inp.team === "2_personas" ? "selected" : ""}>En equipo (2 personas, coef. 0,85)</option>
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Diagnóstico Biomecánico NIOSH</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid" style="margin-bottom:14px;">
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">Límite Recomendado (RWL)</div>
              <div class="kpi-val" style="font-size:24px;">${res.rwl} kg</div>
            </div>
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">Índice Levantamiento (LI)</div>
              <div class="kpi-val" style="font-size:24px; color:${semColorHex(res.semaphore)};">${res.li}</div>
            </div>
          </div>
          <p style="font-size:13px; margin-bottom:12px;">${esc(res.interpretation)}</p>

          <div style="display:grid; gap:8px; margin-bottom:16px;">
            ${res.multipliers
              .map(
                (m) => `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:12px;">
                  <span><strong>${m.key}</strong> · ${esc(m.label)} <span style="color:var(--text-muted);">(${esc(m.hint)})</span></span>
                  <strong>${m.val}</strong>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round(m.val * 100)}%; background:${m.val < 0.7 ? "#ef4444" : m.val < 0.85 ? "#f59e0b" : "#22c55e"};"></div></div>
              </div>
            `
              )
              .join("")}
          </div>
          <div class="callout-banner" style="margin-bottom:12px;">
            <strong>Prioridad de rediseño:</strong> El factor que más reduce la capacidad es <strong>${res.worst.label} (${res.worst.val})</strong>.
          </div>
          <button type="button" class="btn btn-primary" id="btnSaveNiosh">Guardar Evaluación NIOSH en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-nk]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-nk")] = el.value;
        renderNioshCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelector("#btnSaveNiosh").addEventListener("click", () => {
      const tName = box.querySelector("#techTaskSel").value;
      saveTechEval(c.id, tName, "NIOSH", { ...inp }, res);
    });
  }

  function renderRulaCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.rula;
    const res = A.calcRULA(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:12px;">Evaluación de Miembro Superior — Método RULA</div>
          <div class="field" style="margin-bottom:10px;"><label>Tarea evaluada</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field">
              <label>Brazo / Hombro (1–6)</label>
              <select data-rk="upper_arm">
                <option value="1" ${Number(inp.upper_arm) === 1 ? "selected" : ""}>1 — Neutro (-20° a +20°)</option>
                <option value="2" ${Number(inp.upper_arm) === 2 ? "selected" : ""}>2 — Flexión 20°–45° o extensión</option>
                <option value="3" ${Number(inp.upper_arm) === 3 ? "selected" : ""}>3 — Flexión 45°–90°</option>
                <option value="4" ${Number(inp.upper_arm) === 4 ? "selected" : ""}>4 — Elevación &gt;90° (+abducción)</option>
                <option value="5" ${Number(inp.upper_arm) === 5 ? "selected" : ""}>5 — Elevación &gt;90° + hombro elevado</option>
              </select>
            </div>
            <div class="field">
              <label>Antebrazo / Codo (1–3)</label>
              <select data-rk="lower_arm">
                <option value="1" ${Number(inp.lower_arm) === 1 ? "selected" : ""}>1 — Flexión 60°–100°</option>
                <option value="2" ${Number(inp.lower_arm) === 2 ? "selected" : ""}>2 — Flexión &lt;60° o &gt;100°</option>
                <option value="3" ${Number(inp.lower_arm) === 3 ? "selected" : ""}>3 — Fuera de plano + cruce línea media</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Muñeca + Desviación (1–4)</label>
              <select data-rk="wrist">
                <option value="1" ${Number(inp.wrist) === 1 ? "selected" : ""}>1 — Neutra (0°)</option>
                <option value="2" ${Number(inp.wrist) === 2 ? "selected" : ""}>2 — Flexión/extensión 0°–15°</option>
                <option value="3" ${Number(inp.wrist) === 3 ? "selected" : ""}>3 — Flexión/extensión &gt;15°</option>
                <option value="4" ${Number(inp.wrist) === 4 ? "selected" : ""}>4 — &gt;15° + desviación radial/ulnar</option>
              </select>
            </div>
            <div class="field">
              <label>Pronosupinación Muñeca (1–2)</label>
              <select data-rk="wrist_twist">
                <option value="1" ${Number(inp.wrist_twist) === 1 ? "selected" : ""}>1 — Rango medio</option>
                <option value="2" ${Number(inp.wrist_twist) === 2 ? "selected" : ""}>2 — Giro extremo</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Cuello (1–6)</label>
              <select data-rk="neck">
                <option value="1" ${Number(inp.neck) === 1 ? "selected" : ""}>1 — Flexión 0°–10°</option>
                <option value="2" ${Number(inp.neck) === 2 ? "selected" : ""}>2 — Flexión 10°–20°</option>
                <option value="3" ${Number(inp.neck) === 3 ? "selected" : ""}>3 — Flexión &gt;20°</option>
                <option value="4" ${Number(inp.neck) === 4 ? "selected" : ""}>4 — Extensión o &gt;20° con giro/inclinación</option>
              </select>
            </div>
            <div class="field">
              <label>Tronco (1–6)</label>
              <select data-rk="trunk">
                <option value="1" ${Number(inp.trunk) === 1 ? "selected" : ""}>1 — Erguido / bien apoyado</option>
                <option value="2" ${Number(inp.trunk) === 2 ? "selected" : ""}>2 — Flexión 0°–20°</option>
                <option value="3" ${Number(inp.trunk) === 3 ? "selected" : ""}>3 — Flexión 20°–60°</option>
                <option value="4" ${Number(inp.trunk) === 4 ? "selected" : ""}>4 — Flexión &gt;60° o torsión</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Piernas (1–2)</label>
              <select data-rk="legs">
                <option value="1" ${Number(inp.legs) === 1 ? "selected" : ""}>1 — Equilibradas / sentado con apoyo</option>
                <option value="2" ${Number(inp.legs) === 2 ? "selected" : ""}>2 — Apoyo unilateral / inestable</option>
              </select>
            </div>
            <div class="field">
              <label>Actividad Muscular (Estatismo / Repet.)</label>
              <select data-rk="muscle">
                <option value="0" ${Number(inp.muscle) === 0 ? "selected" : ""}>0 — Dinámica ocasional</option>
                <option value="1" ${Number(inp.muscle) === 1 ? "selected" : ""}>+1 — Estática &gt;1 min o &gt;4 rep/min</option>
              </select>
            </div>
            <div class="field">
              <label>Fuerza / Carga (0–3)</label>
              <select data-rk="force">
                <option value="0" ${Number(inp.force) === 0 ? "selected" : ""}>0 — &lt; 2 kg intermitente</option>
                <option value="1" ${Number(inp.force) === 1 ? "selected" : ""}>+1 — 2 a 10 kg intermitente</option>
                <option value="2" ${Number(inp.force) === 2 ? "selected" : ""}>+2 — 2 a 10 kg estático/repetido</option>
                <option value="3" ${Number(inp.force) === 3 ? "selected" : ""}>+3 — &gt;10 kg repetido o impactos</option>
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Resultado RULA (McAtamney & Corlett)</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="kpi-label">Puntuación Final RULA</div><div class="kpi-val" style="color:${semColorHex(res.semaphore)};">${res.finalScore} / 7</div></div>
            <div class="kpi-card"><div class="kpi-label">Subgrupos C y D</div><div class="kpi-val" style="font-size:20px;">C=${res.scoreC} · D=${res.scoreD}</div></div>
          </div>
          <div class="callout-banner" style="margin-bottom:14px;">${esc(res.actionText)}</div>
          <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">Índice de convergencia técnica aportado al motor ICPE: <strong>CBT = ${res.cbt} / 100</strong>.</p>
          <button type="button" class="btn btn-primary" id="btnSaveRula">Guardar Evaluación RULA en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-rk]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-rk")] = Number(el.value);
        renderRulaCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelector("#btnSaveRula").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "RULA", { ...inp }, res);
    });
  }

  function renderRebaCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.reba;
    const res = A.calcREBA(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:12px;">Evaluación de Cuerpo Entero — Método REBA</div>
          <div class="field" style="margin-bottom:10px;"><label>Tarea evaluada</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field">
              <label>Tronco (1–5)</label>
              <select data-eb="trunk">
                <option value="1" ${inp.trunk === 1 ? "selected" : ""}>1 — Erguido (0°)</option>
                <option value="2" ${inp.trunk === 2 ? "selected" : ""}>2 — Flexión/extensión 0°–20°</option>
                <option value="3" ${inp.trunk === 3 ? "selected" : ""}>3 — Flexión 20°–60°</option>
                <option value="4" ${inp.trunk === 4 ? "selected" : ""}>4 — Flexión &gt;60° (+torsión = 5)</option>
                <option value="5" ${inp.trunk === 5 ? "selected" : ""}>5 — Flexión &gt;60° + torsión lateral</option>
              </select>
            </div>
            <div class="field">
              <label>Cuello (1–3)</label>
              <select data-eb="neck">
                <option value="1" ${inp.neck === 1 ? "selected" : ""}>1 — Flexión 0°–20°</option>
                <option value="2" ${inp.neck === 2 ? "selected" : ""}>2 — Flexión &gt;20° o extensión</option>
                <option value="3" ${inp.neck === 3 ? "selected" : ""}>3 — &gt;20° + giro o inclinación</option>
              </select>
            </div>
            <div class="field">
              <label>Piernas (1–4)</label>
              <select data-eb="legs">
                <option value="1" ${inp.legs === 1 ? "selected" : ""}>1 — Bipedestación bilateral simétrica</option>
                <option value="2" ${inp.legs === 2 ? "selected" : ""}>2 — Apoyo unilateral / flexión rodillas 30°–60°</option>
                <option value="3" ${inp.legs === 3 ? "selected" : ""}>3 — Flexión rodillas &gt;60°</option>
                <option value="4" ${inp.legs === 4 ? "selected" : ""}>4 — En cuclillas / inestable aguda</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Brazo (1–6)</label>
              <select data-eb="upper_arm">
                <option value="1" ${inp.upper_arm === 1 ? "selected" : ""}>1 — 0°–20°</option>
                <option value="2" ${inp.upper_arm === 2 ? "selected" : ""}>2 — 20°–45°</option>
                <option value="3" ${inp.upper_arm === 3 ? "selected" : ""}>3 — 45°–90°</option>
                <option value="4" ${inp.upper_arm === 4 ? "selected" : ""}>4 — &gt;90°</option>
                <option value="5" ${inp.upper_arm === 5 ? "selected" : ""}>5 — &gt;90° + abducción/elevación</option>
              </select>
            </div>
            <div class="field">
              <label>Antebrazo (1–2)</label>
              <select data-eb="lower_arm">
                <option value="1" ${inp.lower_arm === 1 ? "selected" : ""}>1 — 60°–100°</option>
                <option value="2" ${inp.lower_arm === 2 ? "selected" : ""}>2 — &lt;60° o &gt;100°</option>
              </select>
            </div>
            <div class="field">
              <label>Muñeca (1–3)</label>
              <select data-eb="wrist">
                <option value="1" ${inp.wrist === 1 ? "selected" : ""}>1 — 0°–15°</option>
                <option value="2" ${inp.wrist === 2 ? "selected" : ""}>2 — &gt;15°</option>
                <option value="3" ${inp.wrist === 3 ? "selected" : ""}>3 — &gt;15° + desviación/giro</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Carga / Fuerza (0–3)</label>
              <select data-eb="load">
                <option value="0" ${inp.load === 0 ? "selected" : ""}>0 — &lt; 5 kg</option>
                <option value="1" ${inp.load === 1 ? "selected" : ""}>+1 — 5 a 10 kg</option>
                <option value="2" ${inp.load === 2 ? "selected" : ""}>+2 — &gt; 10 kg</option>
                <option value="3" ${inp.load === 3 ? "selected" : ""}>+3 — &gt; 10 kg brusco</option>
              </select>
            </div>
            <div class="field">
              <label>Agarre (0–3)</label>
              <select data-eb="coupling">
                <option value="0" ${inp.coupling === 0 ? "selected" : ""}>0 — Bueno</option>
                <option value="1" ${inp.coupling === 1 ? "selected" : ""}>+1 — Regular</option>
                <option value="2" ${inp.coupling === 2 ? "selected" : ""}>+2 — Malo</option>
                <option value="3" ${inp.coupling === 3 ? "selected" : ""}>+3 — Inaceptable</option>
              </select>
            </div>
            <div class="field">
              <label>Actividad Muscular (0–3)</label>
              <select data-eb="activity">
                <option value="0" ${inp.activity === 0 ? "selected" : ""}>0 — Sin penalización</option>
                <option value="1" ${inp.activity === 1 ? "selected" : ""}>+1 — Estática &gt;1 min o repetida</option>
                <option value="2" ${inp.activity === 2 ? "selected" : ""}>+2 — Estática + repetida (&gt;4/min)</option>
                <option value="3" ${inp.activity === 3 ? "selected" : ""}>+3 — Estática + repetida + cambios bruscos</option>
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Resultado REBA (Hignett & McAtamney)</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="kpi-label">Puntuación Final REBA</div><div class="kpi-val" style="color:${semColorHex(res.semaphore)};">${res.finalScore} / 15</div></div>
            <div class="kpi-card"><div class="kpi-label">Tablas A, B y C</div><div class="kpi-val" style="font-size:20px;">A=${res.scoreA} · B=${res.scoreB} · C=${res.scoreC}</div></div>
          </div>
          <div class="callout-banner" style="margin-bottom:14px;">${esc(res.riskLabel)}</div>
          <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">Índice de convergencia técnica: <strong>CBT = ${res.cbt} / 100</strong>.</p>
          <button type="button" class="btn btn-primary" id="btnSaveReba">Guardar Evaluación REBA en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-eb]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-eb")] = Number(el.value);
        renderRebaCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelector("#btnSaveReba").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "REBA", { ...inp }, res);
    });
  }

  function renderPvdCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.pvd;
    const res = A.calcPVD(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:12px;">Validador Normativo PVD y Teletrabajo (RD 488/1997 · ISO 9241)</div>
          <div class="field" style="margin-bottom:10px;"><label>Tarea evaluada</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field"><label>Distancia visual ojo-pantalla (cm)</label><input type="number" data-pk="dist_cm" value="${inp.dist_cm}" /></div>
            <div class="field"><label>Ángulo cervical / giro (°)</label><input type="number" data-pk="neck_deg" value="${inp.neck_deg}" /></div>
            <div class="field"><label>Cota borde sup. pantalla vs ojos (cm)</label><input type="number" data-pk="screen_top_offset_cm" value="${inp.screen_top_offset_cm}" /></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Holgura piernas Ancho (cm)</label><input type="number" data-pk="leg_width_cm" value="${inp.leg_width_cm}" /></div>
            <div class="field"><label>Holgura piernas Alto (cm)</label><input type="number" data-pk="leg_height_cm" value="${inp.leg_height_cm}" /></div>
            <div class="field"><label>Iluminancia medida (lux)</label><input type="number" data-pk="lux" value="${inp.lux}" /></div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Exigencia visual de la tarea</label>
              <select data-pk="task_type">
                <option value="solo_pantalla" ${inp.task_type === "solo_pantalla" ? "selected" : ""}>Lectura principalmente en pantalla (≥300 lux)</option>
                <option value="mixto_papel_pantalla" ${inp.task_type === "mixto_papel_pantalla" ? "selected" : ""}>Lectura mixta documento impreso + pantalla (≥500 lux)</option>
              </select>
            </div>
          </div>
          <div style="display:grid; gap:7px; margin-top:8px; font-size:13px;">
            <label><input type="checkbox" data-pbool="glare" ${inp.glare ? "checked" : ""} /> Existen reflejos o deslumbramientos molestos en la pantalla</label>
            <label><input type="checkbox" data-pbool="chair_ok" ${inp.chair_ok ? "checked" : ""} /> Silla de 5 ruedas con ajuste de altura y respaldo lumbar conforme</label>
            <label><input type="checkbox" data-pbool="peripherals_ok" ${inp.peripherals_ok ? "checked" : ""} /> Teclado/ratón independientes + elevador de portátil en teletrabajo</label>
            <label><input type="checkbox" data-pbool="breaks_ok" ${inp.breaks_ok ? "checked" : ""} /> Pausas PVD periódicas y protocolo efectivo de desconexión digital</label>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Conformidad Reglamentaria PVD: ${res.compliancePct}%</div>
            ${semBadge(res.semaphore, `Riesgo PVD: ${res.cbt}/100`)}
          </div>
          <div style="display:grid; gap:7px; margin-bottom:14px;">
            ${res.checks
              .map(
                (ck) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:7px 10px; border-radius:6px; background:${ck.ok ? "#f0fdf4" : "#fef2f2"}; border:1px solid ${ck.ok ? "#bbf7d0" : "#fecaca"}; font-size:12.5px;">
                <span>${ck.ok ? "✅" : "❌"} <strong>${esc(ck.name)}</strong></span>
                <span style="color:var(--text-muted);">${esc(ck.detail)}</span>
              </div>
            `
              )
              .join("")}
          </div>
          <button type="button" class="btn btn-primary" id="btnSavePvd">Guardar Evaluación PVD en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-pk]").forEach((el) => {
      el.addEventListener("change", () => {
        const k = el.getAttribute("data-pk");
        inp[k] = k === "task_type" ? el.value : Number(el.value);
        renderPvdCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelectorAll("[data-pbool]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-pbool")] = el.checked;
        renderPvdCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelector("#btnSavePvd").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "PVD", { ...inp }, res);
    });
  }

  function renderAnthropCalc(box, c, taskOptionsHtml) {
    const inp = state.calcInputs.iso14738;
    const res = A.calcISO14738(inp);

    box.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title" style="margin-bottom:10px;">Cálculo Antropométrico Personalizado (UNE-EN ISO 14738)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Introduce la estatura de la persona trabajadora (y opcionalmente sus segmentos medidos; si los dejas vacíos se estiman antropométricamente).
          </p>
          <div class="field" style="margin-bottom:10px;"><label>Puesto / Tarea de referencia</label><select id="techTaskSel">${taskOptionsHtml}</select></div>
          <div class="form-row">
            <div class="field"><label>Estatura sin calzado (cm)</label><input type="number" data-ak="stature_cm" value="${inp.stature_cm}" min="142" max="205" /></div>
            <div class="field"><label>Altura actual de mesa fija (cm)</label><input type="number" data-ak="desk_fixed_cm" value="${inp.desk_fixed_cm}" /></div>
            <div class="field">
              <label>Tipo de exigencia de tarea</label>
              <select data-ak="task_mode">
                <option value="pvd" ${inp.task_mode === "pvd" ? "selected" : ""}>Oficina / PVD / Digitación</option>
                <option value="precision" ${inp.task_mode === "precision" ? "selected" : ""}>Ensamblaje fino de precisión</option>
                <option value="ligera" ${inp.task_mode === "ligera" ? "selected" : ""}>Manipulación ligera</option>
                <option value="pesada" ${inp.task_mode === "pesada" ? "selected" : ""}>Esfuerzo muscular / empaquetado pesado</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field"><label>Alt. poplítea (opc., est. ${res.popliteal} cm)</label><input type="number" step="0.5" data-ak="popliteal_cm" value="${inp.popliteal_cm}" placeholder="${res.popliteal}" /></div>
            <div class="field"><label>Codo-asiento (opc., est. ${res.elbowSeat} cm)</label><input type="number" step="0.5" data-ak="elbow_seat_cm" value="${inp.elbow_seat_cm}" placeholder="${res.elbowSeat}" /></div>
            <div class="field"><label>Ojos-asiento (opc., est. ${res.eyeSeat} cm)</label><input type="number" step="0.5" data-ak="eye_seat_cm" value="${inp.eye_seat_cm}" placeholder="${res.eyeSeat}" /></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Cotas de Regulación Recomendadas</div>
            ${semBadge(res.semaphore)}
          </div>
          <div class="grid-3" style="margin-bottom:12px;">
            <div class="kpi-card" style="padding:10px;">
              <div class="kpi-label">Asiento Óptimo</div>
              <div class="kpi-val" style="font-size:20px;">${res.idealSeatHeight} cm</div>
              <div class="kpi-sub">Con mesa fija: ${res.adjustedSeatForFixedDesk} cm</div>
            </div>
            <div class="kpi-card" style="padding:10px;">
              <div class="kpi-label">Plano Trabajo Ideal</div>
              <div class="kpi-val" style="font-size:20px;">${res.idealDeskSeated} cm</div>
              <div class="kpi-sub">En bipedestación: ${res.idealDeskStanding} cm</div>
            </div>
            <div class="kpi-card" style="padding:10px;">
              <div class="kpi-label">Reposapiés</div>
              <div class="kpi-val" style="font-size:20px; color:${res.needsFootrest ? "#d97706" : "#16a34a"};">
                ${res.needsFootrest ? `+${res.footrestHeight} cm` : "No requiere"}
              </div>
              <div class="kpi-sub">Alcance óptimo: ${res.optimalReachCm} cm</div>
            </div>
          </div>

          <div style="display:flex; gap:14px; align-items:center; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid var(--border); margin-bottom:12px;">
            <svg viewBox="0 0 210 145" width="190" height="130">
              <!-- Suelo -->
              <line x1="10" y1="132" x2="200" y2="132" stroke="#475569" stroke-width="2"/>
              <!-- Mesa -->
              <line x1="110" y1="68" x2="195" y2="68" stroke="#0284c7" stroke-width="4"/>
              <line x1="180" y1="68" x2="180" y2="132" stroke="#0284c7" stroke-width="3"/>
              <!-- Monitor -->
              <rect x="155" y="34" width="8" height="26" fill="#0f172a"/>
              <line x1="159" y1="60" x2="159" y2="68" stroke="#0f172a" stroke-width="2"/>
              <!-- Silla -->
              <line x1="52" y1="94" x2="88" y2="94" stroke="#334155" stroke-width="4"/>
              <line x1="54" y1="56" x2="54" y2="94" stroke="#334155" stroke-width="4"/>
              <line x1="70" y1="94" x2="70" y2="132" stroke="#334155" stroke-width="3"/>
              <!-- Persona esquemática -->
              <circle cx="72" cy="34" r="9" fill="#38bdf8"/>
              <line x1="72" y1="43" x2="72" y2="90" stroke="#0284c7" stroke-width="4"/>
              <line x1="72" y1="54" x2="96" y2="68" stroke="#0284c7" stroke-width="3"/>
              <line x1="96" y1="68" x2="125" y2="68" stroke="#0284c7" stroke-width="3"/>
              <line x1="72" y1="90" x2="104" y2="90" stroke="#0284c7" stroke-width="4"/>
              <line x1="104" y1="90" x2="104" y2="${res.needsFootrest ? "120" : "131"}" stroke="#0284c7" stroke-width="4"/>
              ${res.needsFootrest ? `<rect x="92" y="120" width="28" height="12" rx="2" fill="#f59e0b"/>` : ""}
              <!-- Línea visual -->
              <line x1="81" y1="34" x2="154" y2="40" stroke="#22c55e" stroke-dasharray="3,3" stroke-width="1.5"/>
            </svg>
            <div style="font-size:12.5px;">
              <strong>Prescripción de ajuste:</strong><br/>
              ${esc(res.diagnosis)}<br/>
              <span style="color:var(--text-muted);">Borde sup. pantalla sentado: <strong>${res.idealMonitorTopSeated} cm</strong> sobre suelo. Alcance máx.: <strong>${res.maxReachCm} cm</strong>.</span>
            </div>
          </div>

          <button type="button" class="btn btn-primary" id="btnSaveIso">Guardar Ajuste Antropométrico en ${esc(c.code)}</button>
        </div>
      </div>
    `;

    box.querySelectorAll("[data-ak]").forEach((el) => {
      el.addEventListener("change", () => {
        inp[el.getAttribute("data-ak")] = el.value;
        renderAnthropCalc(box, c, taskOptionsHtml);
      });
    });
    box.querySelector("#btnSaveIso").addEventListener("click", () => {
      saveTechEval(c.id, box.querySelector("#techTaskSel").value, "ISO14738", { ...inp }, res);
    });
  }

  // ==================== VISTA 5: MATRIZ 6M DE CAUSA RAÍZ ====================
  function renderCauses(vp) {
    const c = activeCohort();
    if (!c) return;

    const taskOpts = c.tasks.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join("");
    const prioOpts = c.analytics.priorities
      .slice(0, 6)
      .map((p) => `<option value="${esc(p.label)} (ICPE ${p.icpe})">${esc(p.key)} · ${esc(p.label)} (ICPE ${p.icpe})</option>`)
      .join("");

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Talleres de Co-Diseño (TCP) y Matriz 6M de Causa Raíz</h1>
          <p class="page-desc">
            Asociación estructurada entre tareas, factores prioritarios del colectivo <strong>${esc(c.code)} · ${esc(c.name)}</strong> y sus causas sistémicas de origen.
          </p>
        </div>
        <button class="btn btn-primary" data-goto="actions">Pasar a Planificación STOP →</button>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">Registrar Nuevo Análisis Causal en Taller Participativo</div>
        <form id="newCauseForm">
          <div class="form-row">
            <div class="field">
              <label>Tarea Analizada</label>
              <select name="task_name">${taskOpts || `<option value="General">General del puesto</option>`}</select>
            </div>
            <div class="field">
              <label>Factor de Riesgo Prioritario</label>
              <select name="priority_factor">${prioOpts || `<option value="Sobrecarga biomecánica">Sobrecarga biomecánica</option>`}</select>
            </div>
            <div class="field">
              <label>Vector Sistémico (Modelo 6M PRISMA-ERGO)</label>
              <select name="vector_6m">
                <option>M1. Diseño del Puesto y Espacio</option>
                <option>M2. Equipos, Útiles y Cargas</option>
                <option>M3. Método y Secuencia Operativa</option>
                <option>M4. Organización, Ritmo y Pausas</option>
                <option>M5. Ambiente Físico (Luz/Ruido/Clima)</option>
                <option>M6. Capacitación y Ajuste Individual</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Cadena de «Porqués» (Secuencia de exposición)</label>
              <input type="text" name="why_chain" placeholder="Ej. Dolor cervical -> Giro 30° continuo -> Segundo monitor desplazado sin brazo articulado" required />
            </div>
            <div class="field">
              <label>Causa Raíz Estructural Identificada</label>
              <input type="text" name="root_cause" placeholder="Ej. Carencia de soporte doble VESA y mesa de fondo estrecho" required />
            </div>
          </div>
          <div class="field" style="margin-bottom:12px;">
            <label>Solución Co-Diseñada en el Taller Participativo</label>
            <input type="text" name="workshop_proposal" placeholder="Propuesta consensuada para trasladar al Plan de Acción STOP..." required />
          </div>
          <button type="submit" class="btn btn-primary">Registrar Ficha de Causa Raíz 6M</button>
        </form>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:12px;">Matriz de Causas Raíz Identificadas en ${esc(c.code)} (${c.root_causes.length})</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Vector 6M</th>
                <th>Tarea y Factor Prioritario</th>
                <th>Cadena Causal (5 Porqués) y Causa Raíz</th>
                <th>Propuesta del Taller TCP</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${
                c.root_causes.length
                  ? c.root_causes
                      .map(
                        (rc) => `
                    <tr>
                      <td><strong>${esc(rc.vector_6m)}</strong></td>
                      <td>
                        <strong>${esc(rc.task_name)}</strong>
                        <div style="font-size:12px; color:var(--text-muted);">${esc(rc.priority_factor)}</div>
                      </td>
                      <td>
                        <div style="font-size:12px; color:var(--text-muted);">${esc(rc.why_chain)}</div>
                        <div style="margin-top:3px;"><strong>Raíz:</strong> ${esc(rc.root_cause)}</div>
                      </td>
                      <td style="color:#0369a1; font-weight:600;">${esc(rc.workshop_proposal)}</td>
                      <td><button class="btn btn-danger" data-del-cause="${rc.id}">✕</button></td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="5" style="color:var(--text-muted);">Sin fichas de causa raíz registradas en este colectivo.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    vp.querySelector("#newCauseForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      body.cohort_id = c.id;
      state.data = await apiCall("api/causes", "POST", body);
      showToast("Causa raíz 6M incorporada al estudio.");
      renderCurrentView();
    });

    vp.querySelectorAll("[data-del-cause]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.data = await apiCall(`api/causes/${btn.getAttribute("data-del-cause")}`, "DELETE");
        showToast("Registro de causa eliminado.");
        renderCurrentView();
      });
    });
  }

  // ==================== VISTA 6: PLAN STOP Y RE-EVALUACIÓN ====================
  function renderActions(vp) {
    const c = activeCohort();
    if (!c) return;

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Planificación Preventiva STOP y Ciclo de Re-evaluación (ΔRR%)</h1>
          <p class="page-desc">
            Gestión de medidas según jerarquía preventiva (Art. 15 LPRL) y contraste porcentual objetivo de reducción del riesgo antes vs. después en <strong>${esc(c.code)} · ${esc(c.name)}</strong>.
          </p>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">Incorporar Nueva Medida Preventiva al Plan de Acción</div>
        <form id="newActionForm">
          <div class="form-row">
            <div class="field">
              <label>Causa Raíz que ataca</label>
              <input type="text" name="cause_ref" value="${esc(c.root_causes[0]?.root_cause || "Sobrecarga ergonómica prioritaria")}" required />
            </div>
            <div class="field">
              <label>Medida Preventiva Concreta</label>
              <input type="text" name="measure_title" placeholder="Descripción técnica/organizativa verificable..." required />
            </div>
          </div>
          <div class="form-row">
            <div class="field">
              <label>Nivel Jerárquico STOP</label>
              <select name="stop_level" id="stopLevelSelect">
                <option value="S - Eliminación" data-eff="92">S — Sustitución / Eliminación en origen (85–100%)</option>
                <option value="T - Ingeniería" data-eff="72" selected>T — Medida Técnica / Ingeniería / Ayuda mecánica (65–85%)</option>
                <option value="O - Organizativa" data-eff="48">O — Medida Organizativa / Rotación / Pausas (35–65%)</option>
                <option value="P - Formación/Ajuste" data-eff="25">P — Formación / Ajuste individual / EPI (15–35%)</option>
              </select>
            </div>
            <div class="field"><label>Reducción estimada (%)</label><input type="number" name="estimated_reduction_pct" id="estRedInput" value="72" min="5" max="100" /></div>
            <div class="field">
              <label>Viabilidad</label>
              <select name="viability"><option>Alta</option><option>Media</option><option>Baja</option></select>
            </div>
            <div class="field"><label>ICPE Pre-intervención</label><input type="number" step="0.1" name="icpe_pre" value="${c.analytics.icpe_global}" required /></div>
          </div>
          <div class="form-row">
            <div class="field"><label>Coste Estimado</label><input type="text" name="cost_estimate" placeholder="Ej. 3.500 €" value="2.800 €" /></div>
            <div class="field"><label>Responsable de Ejecución</label><input type="text" name="responsible" value="Dirección Técnica / PRL" required /></div>
            <div class="field"><label>Fecha Compromiso</label><input type="date" name="due_date" value="2027-01-31" required /></div>
            <div class="field">
              <label>Estado Inicial</label>
              <select name="status"><option>Propuesta</option><option selected>Aprobada</option><option>En curso</option><option>Implantada</option></select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Añadir al Plan Preventivo</button>
        </form>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:12px;">Seguimiento de Medidas y Re-evaluación Post-Implantación (${c.action_plans.length})</div>
        <div style="display:grid; gap:14px;">
          ${
            c.action_plans.length
              ? c.action_plans
                  .map((a) => {
                    const hasPost = a.delta_rr_pct !== null;
                    return `
                  <div style="border:1px solid var(--border); border-radius:10px; padding:14px; background:#fff;">
                    <div style="display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:8px;">
                      <div>
                        <span style="font-size:11.5px; font-weight:800; background:#e0f2fe; color:#0369a1; padding:2px 8px; border-radius:999px;">${esc(a.stop_level)}</span>
                        <strong style="font-size:14.5px; margin-left:6px;">${esc(a.measure_title)}</strong>
                        <div style="font-size:12px; color:var(--text-muted); margin-top:3px;">
                          Causa origen: ${esc(a.cause_ref)} · Responsable: <strong>${esc(a.responsible)}</strong> · Plazo: ${esc(a.due_date)} · Presupuesto: ${esc(a.cost_estimate)}
                        </div>
                      </div>
                      <div style="display:flex; align-items:center; gap:8px;">
                        ${
                          hasPost
                            ? `<span class="sem-badge sem-VERDE">✓ Reducción Real ΔRR: -${a.delta_rr_pct}% (${a.icpe_pre} → ${a.icpe_post})</span>`
                            : `<span class="sem-badge sem-NARANJA">Estado: ${esc(a.status)} (Eficacia est. -${a.estimated_reduction_pct}%)</span>`
                        }
                        <button class="btn btn-danger" data-del-action="${a.id}">✕</button>
                      </div>
                    </div>

                    <form class="reeval-form" data-action-id="${a.id}" style="background:#f8fafc; padding:10px 12px; border-radius:8px; margin-top:8px; display:grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); gap:10px; align-items:end;">
                      <div class="field">
                        <label>Estado de Ejecución</label>
                        <select name="status">
                          ${["Propuesta", "Aprobada", "En curso", "Implantada", "Verificada"]
                            .map((st) => `<option value="${st}" ${a.status === st ? "selected" : ""}>${st}</option>`)
                            .join("")}
                        </select>
                      </div>
                      <div class="field">
                        <label>ICPE Pre (${a.icpe_pre}) → ICPE Post</label>
                        <input type="number" step="0.1" name="icpe_post" value="${a.icpe_post ?? ""}" placeholder="Ej. 26.0" />
                      </div>
                      <div class="field">
                        <label>Validación Plantilla (%)</label>
                        <input type="number" name="worker_validation_pct" min="0" max="100" value="${a.worker_validation_pct ?? ""}" placeholder="Ej. 90" />
                      </div>
                      <div class="field">
                        <label>Observaciones de Eficacia</label>
                        <input type="text" name="notes" value="${esc(a.notes || "")}" placeholder="Resultado medido tras implantar..." />
                      </div>
                      <button type="submit" class="btn btn-outline">Guardar Re-evaluación</button>
                    </form>
                  </div>
                `;
                  })
                  .join("")
              : `<p style="color:var(--text-muted);">No hay medidas registradas para este colectivo.</p>`
          }
        </div>
      </div>
    `;

    const selStop = vp.querySelector("#stopLevelSelect");
    const estInput = vp.querySelector("#estRedInput");
    selStop.addEventListener("change", () => {
      const opt = selStop.options[selStop.selectedIndex];
      estInput.value = opt.getAttribute("data-eff") || 65;
    });

    vp.querySelector("#newActionForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      body.cohort_id = c.id;
      state.data = await apiCall("api/actions", "POST", body);
      showToast("Medida preventiva incorporada al Plan STOP.");
      renderCurrentView();
    });

    vp.querySelectorAll(".reeval-form").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const aid = form.getAttribute("data-action-id");
        const body = Object.fromEntries(new FormData(form).entries());
        if (body.icpe_post !== "") body.status = "Verificada";
        state.data = await apiCall(`api/actions/${aid}`, "PATCH", body);
        showToast("Ciclo de re-evaluación actualizado y ΔRR% recalculado.");
        renderCurrentView();
      });
    });

    vp.querySelectorAll("[data-del-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.data = await apiCall(`api/actions/${btn.getAttribute("data-del-action")}`, "DELETE");
        showToast("Medida eliminada.");
        renderCurrentView();
      });
    });
  }

  // ==================== VISTA 7: INFORMES OFICIALES Y PI ====================
  function renderReports(vp) {
    const d = state.data;
    const c = activeCohort();

    vp.innerHTML = `
      <div class="page-header no-print">
        <div>
          <h1 class="page-title">Informe Técnico Oficial y Kit Metodológico Original</h1>
          <p class="page-desc">
            Vista parametrizada lista para firma técnica, auditoría preventiva, exportación de datos o descarga de los manuales editables.
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a class="btn btn-outline" href="docs/Manual_Metodo_PRISMA-ERGO_v1.docx" download>📄 Manual Word (.docx)</a>
          <a class="btn btn-outline" href="docs/Kit_Operativo_PRISMA-ERGO.xlsx" download>📊 Kit Excel (.xlsx)</a>
          <button class="btn btn-outline" id="btnExportJson">⬇ Exportar JSON</button>
          <button class="btn btn-primary" id="btnPrintReport">🖨 Imprimir / Guardar PDF Oficial</button>
        </div>
      </div>

      <div class="card report-protected-sheet">
        <div class="report-watermark">
          LICENCIA OFICIAL PRISMA-ERGO · ${esc(d.security?.active_license?.org_name || "USO AUTORIZADO")} · ${esc(d.security?.active_license?.canary_id || "")}
        </div>
        <div style="border-bottom:2px solid #0f172a; padding-bottom:14px; margin-bottom:16px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px;">
          <div>
            <div style="font-size:11px; font-weight:800; color:#0284c7; text-transform:uppercase; letter-spacing:0.06em;">
              INFORME TÉCNICO DE EVALUACIÓN ERGONÓMICA HÍBRIDA · SISTEMA PRISMA-ERGO v1.0
            </div>
            <h2 style="font-size:20px; margin-top:4px;">${esc(d.study.company_name)} — ${esc(d.study.work_center)}</h2>
            <div style="font-size:12.5px; color:var(--text-muted);">${esc(d.study.cif_sector)} · Fecha de emisión: ${new Date().toISOString().slice(0, 10)}</div>
          </div>
          <div style="text-align:right; font-size:12.5px;">
            <strong>Evaluador/a Acreditado/a:</strong><br/>
            ${esc(d.study.evaluator_name)}<br/>
            <span style="color:var(--text-muted);">${esc(d.study.evaluator_credential)}</span>
          </div>
        </div>

        <h3 style="font-size:15px; margin-bottom:8px;">1. Resumen Ejecutivo por Colectivos Homogéneos (Semáforo Oficial)</h3>
        <div class="table-wrap" style="margin-bottom:18px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Colectivo (GES)</th>
                <th>Muestra EPESO-9</th>
                <th>PPS Síntomas</th>
                <th>IDEC Exposición</th>
                <th>CBT Técnica</th>
                <th>ICPE Final</th>
                <th>Nivel de Riesgo</th>
              </tr>
            </thead>
            <tbody>
              ${d.cohorts
                .map(
                  (ch) => `
                <tr>
                  <td><strong>${esc(ch.code)} · ${esc(ch.name)}</strong></td>
                  <td>${ch.analytics.n_responses}/${ch.headcount} (${ch.analytics.participation_pct}%)</td>
                  <td>${ch.analytics.pps_top}</td>
                  <td>${ch.analytics.idec_top}</td>
                  <td>${ch.analytics.cbt_top}</td>
                  <td><strong>${ch.analytics.icpe_global}</strong></td>
                  <td>${semBadge(ch.analytics.semaphore)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>

        ${
          c
            ? `
          <h3 style="font-size:15px; margin-bottom:8px;">2. Ficha Detallada del Colectivo Activo: ${esc(c.code)} — ${esc(c.name)}</h3>
          <p style="font-size:13px; color:var(--text-muted); margin-bottom:12px;">
            Departamento: ${esc(c.department)} · Turnos: ${esc(c.shift_pattern)} · Régimen de rotación: ${esc(c.rotation_level)}.
          </p>

          <div class="table-wrap" style="margin-bottom:16px;">
            <table class="data-table">
              <thead><tr><th>Método Normativo Aplicado</th><th>Tarea Evaluada</th><th>Dictamen Cuantitativo</th><th>Semáforo</th></tr></thead>
              <tbody>
                ${c.technical_evals
                  .map(
                    (ev) => `
                  <tr>
                    <td><strong>${esc(ev.method)}</strong></td>
                    <td>${esc(ev.task_name)}</td>
                    <td>${esc(ev.result_summary)}</td>
                    <td>${semBadge(ev.semaphore)}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <h3 style="font-size:15px; margin-bottom:8px;">3. Planificación Preventiva STOP y Contraste de Mejora Continua (ΔRR%)</h3>
          <div class="table-wrap" style="margin-bottom:18px;">
            <table class="data-table">
              <thead><tr><th>Jerarquía STOP</th><th>Medida Preventiva</th><th>Responsable / Plazo</th><th>Estado</th><th>ICPE Pre → Post</th></tr></thead>
              <tbody>
                ${c.action_plans
                  .map(
                    (ap) => `
                  <tr>
                    <td><strong>${esc(ap.stop_level)}</strong></td>
                    <td>${esc(ap.measure_title)}<div style="font-size:11.5px; color:var(--text-muted);">${esc(ap.notes || "")}</div></td>
                    <td>${esc(ap.responsible)}<br/><span style="font-size:11.5px; color:var(--text-muted);">${esc(ap.due_date)} (${esc(ap.cost_estimate)})</span></td>
                    <td><strong>${esc(ap.status)}</strong></td>
                    <td>${ap.delta_rr_pct !== null ? `<strong>${ap.icpe_pre} → ${ap.icpe_post} (-${ap.delta_rr_pct}%)</strong>` : `${ap.icpe_pre} → Pend. (est. -${ap.estimated_reduction_pct}%)`}</td>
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
          c?.report_seal
            ? `
          <div class="seal-box">
            <div style="font-size:11.5px;">
              <div style="font-weight:800; color:#0f172a; margin-bottom:2px;">
                🛡️ SELLO CRIPTOGRÁFICO DE AUTENTICIDAD Y PROPIEDAD INTELECTUAL (HMAC-SHA256)
              </div>
              <div>Código de Verificación: <code>${esc(c.report_seal.seal_code)}</code> · Huella: <code>${esc(c.report_seal.sha256_prefix)}</code></div>
              <div style="color:var(--text-muted); margin-top:2px;">
                Titular de Licencia: <strong>${esc(d.security?.active_license?.org_name || "Propietario")}</strong> (<code>${esc(d.security?.active_license?.license_key || "")}</code> · Traza Forense: <code>${esc(d.security?.active_license?.canary_id || "")}</code>). Prohibida su reproducción o plagio (TRLPI RDL 1/1996).
              </div>
            </div>
            <img src="api/qr?text=${encodeURIComponent(c.report_seal.seal_code)}" alt="QR Sello" width="68" height="68" style="border:1px solid #cbd5e1; border-radius:6px; background:#fff; padding:3px;" />
          </div>
        `
            : ""
        }

        <div style="margin-top:16px; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; font-size:12px; color:var(--text-muted);">
          <div>Conformidad metodológica: Ley 31/1995 (LPRL), RD 39/1997, RD 487/1997, RD 488/1997, UNE-EN ISO 14738, ISO 11228.</div>
          <div>Firma Técnica Acreditada y Comisión Operativa de Ergonomía (COE)</div>
        </div>
      </div>
    `;

    vp.querySelector("#btnPrintReport").addEventListener("click", () => window.print());
    vp.querySelector("#btnExportJson").addEventListener("click", () => {
      const exportPayload = Object.assign(
        {
          _intellectual_property_notice:
            "Archivo protegido por Propiedad Intelectual PRISMA-ERGO (RDL 1/1996 TRLPI y Ley 1/2019 de Secretos Empresariales). Prohibida su copia o redistribución no autorizada.",
          _forensic_license_trace: {
            license_holder: d.security?.active_license?.org_name,
            license_key: d.security?.active_license?.license_key,
            canary_fingerprint: d.security?.active_license?.canary_id,
            exported_at_utc: new Date().toISOString(),
          },
        },
        d
      );
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `PRISMA-ERGO_Estudio_Firmado_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  // ==================== ENRUTADOR DE VISTAS ====================
  function renderCurrentView() {
    const vp = document.getElementById("appViewport");
    if (!state.data) return;

    if (state.role === "trabajador" && state.currentView !== "participatory") {
      state.currentView = "participatory";
      syncHeaderControls();
    }

    if (state.currentView === "dashboard") renderDashboard(vp);
    else if (state.currentView === "cohorts") renderCohorts(vp);
    else if (state.currentView === "participatory") renderParticipatory(vp);
    else if (state.currentView === "technical") renderTechnical(vp);
    else if (state.currentView === "causes") renderCauses(vp);
    else if (state.currentView === "actions") renderActions(vp);
    else if (state.currentView === "reports") renderReports(vp);
    else if (state.currentView === "business") renderBusiness(vp);
    else if (state.currentView === "security") renderSecurity(vp);

    // Delegate quick navigation buttons inside views
    vp.querySelectorAll("[data-select-cohort]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedCohortId = Number(el.getAttribute("data-select-cohort"));
        syncHeaderControls();
        const goto = el.getAttribute("data-goto");
        if (goto) {
          state.currentView = goto;
          syncHeaderControls();
        }
        renderCurrentView();
      });
    });

    vp.querySelectorAll("[data-goto]").forEach((el) => {
      if (el.hasAttribute("data-select-cohort")) return;
      el.addEventListener("click", () => {
        state.currentView = el.getAttribute("data-goto");
        syncHeaderControls();
        renderCurrentView();
      });
    });
  }

  // ==================== VISTA 8: NEGOCIO, CARTELES QR Y CRM ====================
  function renderBusiness(vp) {
    const d = state.data;
    const c = activeCohort();
    const bz = state.bizSim;

    const mrr = bz.proSubs * 59 + bz.corpSubs * 199;
    const variableMonthly = bz.singlePasses * 149 + bz.consultingProjects * 1850;
    const grossMonthly = mrr + variableMonthly;
    const netMonthly = grossMonthly - bz.monthlyCosts;
    const netAnnual = netMonthly * 12;
    const marginPct = grossMonthly > 0 ? Math.round((netMonthly / grossMonthly) * 100) : 0;

    const baseUrl = window.location.origin + window.location.pathname;
    const surveyLink = c ? `${baseUrl}?survey=${encodeURIComponent(c.survey_token)}` : baseUrl;

    vp.innerHTML = `
      <div class="page-header no-print">
        <div>
          <h1 class="page-title">Centro de Negocio, Carteles QR y Monetización Híbrida</h1>
          <p class="page-desc">
            Despliegue en planta mediante códigos QR reales, calculadora financiera de tu negocio (SaaS + Servicios) y bandeja CRM de clientes captados en la Web Comercial.
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a class="btn btn-outline" href="docs/Plan_Negocio_y_Monetizacion_PRISMA-ERGO.docx" download>💰 Descargar Plan de Negocio (.docx)</a>
          <button class="btn btn-primary" id="btnPreviewLanding">🌐 Ver Página Web Comercial</button>
        </div>
      </div>

      <div class="grid-2">
        <!-- Cartel QR Imprimible para el Colectivo Activo -->
        <div class="card">
          <div class="card-header no-print">
            <div class="card-title">Cartel QR Imprimible para Planta / Vestuario</div>
            <button type="button" class="btn btn-outline" id="btnSimulateQrScan">📱 Probar Escaneo Móvil</button>
          </div>
          ${
            c
              ? `
            <div class="qr-poster">
              <div style="font-size:11px; font-weight:800; color:#0284c7; letter-spacing:0.06em; text-transform:uppercase;">
                ENCUESTA ERGONÓMICA ANÓNIMA Y VOLUNTARIA · PRISMA-ERGO
              </div>
              <h3 style="font-size:18px; margin:6px 0 2px;">${esc(c.name)} (${esc(c.code)})</h3>
              <div style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">${esc(d.study.company_name)} · ${esc(d.study.work_center)}</div>
              <img src="api/qr?text=${encodeURIComponent(surveyLink)}" alt="Código QR del puesto" width="175" height="175" style="border:1px solid #cbd5e1; border-radius:10px; padding:6px;" />
              <div style="margin-top:10px; font-size:13px;">
                Escanea con la cámara de tu móvil (sin instalar nada) o introduce el código:
              </div>
              <div style="margin-top:6px; font-size:18px; font-weight:800; letter-spacing:0.06em; background:#f1f5f9; display:inline-block; padding:4px 14px; border-radius:8px;">
                ${esc(c.survey_token)}
              </div>
              <div style="margin-top:8px; font-size:11px; color:var(--text-muted);">
                🔒 100 % Confidencial (RGPD): No recoge tu nombre, DNI ni teléfono. Tiempo: 2–3 minutos.
              </div>
            </div>
            <div class="no-print" style="margin-top:12px; display:flex; gap:8px; justify-content:center;">
              <button type="button" class="btn btn-primary" id="btnPrintPoster">🖨 Imprimir Cartel QR A4</button>
            </div>
          `
              : ""
          }
        </div>

        <!-- Simulador Financiero para el Propietario -->
        <div class="card no-print">
          <div class="card-title" style="margin-bottom:8px;">Simulador de Beneficio Económico (Tu Modelo Combinado)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Ajusta tu combinación mensual de licencias de software recurrentes (SaaS) e implantaciones de consultoría llave en mano:
          </p>

          <div class="kpi-grid" style="margin-bottom:14px;">
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">MRR Fijo (Solo SaaS)</div>
              <div class="kpi-val" style="font-size:22px; color:#0284c7;">${mrr.toLocaleString("es-ES")} €/mes</div>
            </div>
            <div class="kpi-card" style="padding:12px;">
              <div class="kpi-label">Beneficio Neto Anual</div>
              <div class="kpi-val" style="font-size:22px; color:#16a34a;">${netAnnual.toLocaleString("es-ES")} €/año</div>
              <div class="kpi-sub">${netMonthly.toLocaleString("es-ES")} €/mes netos (Margen ${marginPct}%)</div>
            </div>
          </div>

          <div style="display:grid; gap:10px; font-size:12.5px;">
            <div>
              <div style="display:flex; justify-content:space-between;"><span><strong>Licencias SaaS Pro Consultor</strong> (59 €/mes)</span><strong>${bz.proSubs} activos = ${bz.proSubs * 59} €</strong></div>
              <input type="range" min="0" max="80" value="${bz.proSubs}" data-bz="proSubs" style="width:100%;" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between;"><span><strong>Licencias Corporate / SPA</strong> (199 €/mes)</span><strong>${bz.corpSubs} activos = ${bz.corpSubs * 199} €</strong></div>
              <input type="range" min="0" max="30" value="${bz.corpSubs}" data-bz="corpSubs" style="width:100%;" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between;"><span><strong>Pases por Estudio Puntual</strong> (149 €/estudio)</span><strong>${bz.singlePasses}/mes = ${bz.singlePasses * 149} €</strong></div>
              <input type="range" min="0" max="25" value="${bz.singlePasses}" data-bz="singlePasses" style="width:100%;" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between;"><span><strong>Implantaciones Llave en Mano</strong> (1.850 €/proy.)</span><strong>${bz.consultingProjects}/mes = ${bz.consultingProjects * 1850} €</strong></div>
              <input type="range" min="0" max="6" value="${bz.consultingProjects}" data-bz="consultingProjects" style="width:100%;" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between;"><span><strong>Costes Servidor Cloud UE + Difusión</strong></span><strong>-${bz.monthlyCosts} €/mes</strong></div>
              <input type="range" min="30" max="1200" step="10" value="${bz.monthlyCosts}" data-bz="monthlyCosts" style="width:100%;" />
            </div>
          </div>
        </div>
      </div>

      <!-- CRM de Clientes y Solicitudes Comerciales -->
      <div class="card no-print">
        <div class="card-header">
          <div class="card-title">Cartera B2B: Suscripciones y Solicitudes desde la Web Comercial (${(d.leads || []).length})</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Contacto / Empresa</th>
                <th>Modalidad Contratada o Solicitada</th>
                <th>MRR / Proyecto</th>
                <th>Estado</th>
                <th>Notas</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${(d.leads || [])
                .map(
                  (ld) => `
                <tr>
                  <td>
                    <strong>${esc(ld.organization)}</strong>
                    <div style="font-size:12px; color:var(--text-muted);">${esc(ld.contact_name)} · ${esc(ld.email)}</div>
                  </td>
                  <td><strong>${esc(ld.plan_selected)}</strong></td>
                  <td>
                    ${ld.estimated_mrr > 0 ? `<div><strong>${ld.estimated_mrr} €/mes</strong></div>` : ""}
                    ${ld.one_off_eur > 0 ? `<div style="color:#16a34a; font-weight:700;">+${ld.one_off_eur} € único</div>` : ""}
                  </td>
                  <td><span class="sem-badge ${ld.status.includes("Activo") ? "sem-VERDE" : "sem-NARANJA"}">${esc(ld.status)}</span></td>
                  <td style="font-size:12px;">${esc(ld.notes)}</td>
                  <td><button class="btn btn-danger" data-del-lead="${ld.id}">✕</button></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    vp.querySelector("#btnPreviewLanding")?.addEventListener("click", () => switchAppMode("landing"));
    vp.querySelector("#btnPrintPoster")?.addEventListener("click", () => window.print());
    vp.querySelector("#btnSimulateQrScan")?.addEventListener("click", () => {
      if (c) state.mobileQr.tokenInput = c.survey_token;
      state.mobileQr.step = 1;
      switchAppMode("mobile_qr");
    });

    vp.querySelectorAll("[data-bz]").forEach((rng) => {
      rng.addEventListener("input", () => {
        bz[rng.getAttribute("data-bz")] = Number(rng.value);
        renderBusiness(vp);
      });
    });

    vp.querySelectorAll("[data-del-lead]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.data = await apiCall(`api/leads/${btn.getAttribute("data-del-lead")}`, "DELETE");
        showToast("Registro comercial eliminado.");
        renderBusiness(vp);
      });
    });
  }

  // ==================== CARA 1: PÁGINA WEB COMERCIAL (VENTA B2B) ====================
  function renderLandingMode(extVp) {
    const rc = state.roiClient;
    const annualSickLoss = Math.round(rc.sickLeavesYear * rc.avgDaysLeave * rc.dailyCostEur * 1.45); // x1.45 indirect cost factor
    const estimatedSavings = Math.round(annualSickLoss * 0.52);
    const proPrice = state.billingAnnual ? 47 : 59;
    const corpPrice = state.billingAnnual ? 159 : 199;

    extVp.innerHTML = `
      <div class="landing-wrap">
        <section class="landing-hero">
          <div class="landing-container">
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap:28px; align-items:center;">
              <div>
                <span class="brand-badge" style="font-size:11px;">SaaS B2B + App PWA + Encuestas Móviles QR</span>
                <h1 style="font-size:34px; font-weight:900; line-height:1.15; margin:10px 0 14px;">
                  Ergonomía Participativa y Biomecánica Oficial en una sola Plataforma
                </h1>
                <p style="font-size:15.5px; color:#cbd5e1; margin-bottom:22px; max-width:580px;">
                  Olvida repartir cuestionarios en papel y cruzar hojas de cálculo. Recoge la percepción anónima de tu plantilla por <strong>Código QR en 3 minutos</strong>, mide ángulos con el <strong>Goniómetro Digital</strong> (RULA, REBA, OWAS, ROSA, EPR, NIOSH) y emite informes listos para Inspección.
                </p>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary" id="heroEnterPro" style="padding:12px 20px; font-size:14.5px;">
                    💻 Abrir Software Profesional (Demo Viva)
                  </button>
                  <a href="#planesComerciales" class="btn btn-outline" style="padding:12px 18px; font-size:14px; background:rgba(255,255,255,0.1); color:#fff; border-color:rgba(255,255,255,0.3);">
                    Ver Planes y Precios ↓
                  </a>
                </div>
              </div>

              <!-- Acceso rápido para Trabajadores por Código QR -->
              <div style="background:#ffffff; color:#0f172a; border-radius:16px; padding:22px; box-shadow:0 16px 40px rgba(0,0,0,0.3);">
                <div style="font-size:11.5px; font-weight:800; color:#0284c7; text-transform:uppercase;">Acceso Rápido Sin Registro</div>
                <h3 style="font-size:18px; margin:4px 0 8px;">¿Eres trabajador/a con código de puesto?</h3>
                <p style="font-size:12.5px; color:#475569; margin-bottom:12px;">
                  Introduce el código del cartel de tu centro para abrir la encuesta móvil 100 % anónima (prueba p. ej. <code>PRISMA-ALM-01</code>):
                </p>
                <div style="display:flex; gap:8px; margin-bottom:14px;">
                  <input type="text" id="landingWorkerToken" value="${esc(state.mobileQr.tokenInput)}" placeholder="Ej. PRISMA-ALM-01" style="font-weight:700;" />
                  <button type="button" class="btn btn-primary" id="btnHeroOpenWorker">Entrar →</button>
                </div>
                <div style="border-top:1px solid #e2e8f0; padding-top:12px; display:grid; grid-template-columns:repeat(3,1fr); gap:8px; text-align:center; font-size:11.5px;">
                  <div><strong style="font-size:16px; color:#0284c7;">8</strong><br/>Motores Normativos</div>
                  <div><strong style="font-size:16px; color:#16a34a;">-64%</strong><br/>Reducción Riesgo ΔRR</div>
                  <div><strong style="font-size:16px; color:#7e22ce;">100%</strong><br/>Anónimo RGPD</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div class="landing-container" style="padding:36px 24px 56px;">
          <!-- Cómo funciona la combinación -->
          <div style="text-align:center; margin-bottom:26px;">
            <h2 style="font-size:24px; font-weight:800;">¿Cómo funciona en una empresa real? (3 formatos conectados)</h2>
            <p style="color:var(--text-muted); font-size:14px; margin-top:4px;">Un único sistema en la nube que da a cada perfil exactamente lo que necesita sin fricciones</p>
          </div>

          <div class="grid-3" style="margin-bottom:36px;">
            <div class="card" style="margin-bottom:0;">
              <div style="font-size:26px; margin-bottom:6px;">📱</div>
              <div class="card-title">1. Móvil por QR (Para la Plantilla)</div>
              <p style="font-size:13px; color:var(--text-muted); margin-top:6px;">
                Se cuelga un cartel A4 con QR en el puesto. Los trabajadores escanean con su móvil <strong>sin descargar ninguna app ni crear cuenta</strong> y señalan molestias y esfuerzos en 3 minutos.
              </p>
            </div>
            <div class="card" style="margin-bottom:0;">
              <div style="font-size:26px; margin-bottom:6px;">💻</div>
              <div class="card-title">2. App PWA con Cámara (Para el Técnico)</div>
              <p style="font-size:13px; color:var(--text-muted); margin-top:6px;">
                Se instala en 1 clic en Windows, Mac o tablet. El técnico fotografía el puesto, mide ángulos con el <strong>Goniómetro Digital</strong> y calcula RULA, REBA, OWAS, ROSA, EPR, NIOSH e ISO 14738.
              </p>
            </div>
            <div class="card" style="margin-bottom:0;">
              <div style="font-size:26px; margin-bottom:6px;">📊</div>
              <div class="card-title">3. Informes y ROI (Para Dirección y CSS)</div>
              <p style="font-size:13px; color:var(--text-muted); margin-top:6px;">
                Cruza automáticamente percepción y biomecánica en el semáforo de 4 niveles, guía el plan de medidas STOP y demuestra el <strong>% real de reducción del riesgo</strong> tras intervenir.
              </p>
            </div>
          </div>

          <!-- Calculadora de Ahorro por Bajas TME para convencer al cliente -->
          <div class="card" style="background:linear-gradient(135deg,#ffffff 0%,#f0f9ff 100%); border-color:#bae6fd; margin-bottom:36px;">
            <div class="grid-2" style="align-items:center;">
              <div>
                <span style="font-size:11px; font-weight:800; color:#0284c7; text-transform:uppercase;">Argumentario de Venta Automático</span>
                <h3 style="font-size:20px; font-weight:800; margin:4px 0 8px;">Calculadora de Coste Oculto por Bajas Musculoesqueléticas (TME)</h3>
                <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
                  Descubre cuánto pierde tu empresa cada año por bajas lumbares, cervicales y tendinitis, y por qué la inversión preventiva se paga sola desde la primera baja evitada:
                </p>
                <div class="form-row">
                  <div class="field"><label>Plantilla total</label><input type="number" data-rc="employees" value="${rc.employees}" min="5" /></div>
                  <div class="field"><label>Bajas TME / año</label><input type="number" data-rc="sickLeavesYear" value="${rc.sickLeavesYear}" min="1" /></div>
                  <div class="field"><label>Duración media (días)</label><input type="number" data-rc="avgDaysLeave" value="${rc.avgDaysLeave}" min="5" /></div>
                </div>
              </div>
              <div style="background:#0f172a; color:#fff; border-radius:12px; padding:20px; text-align:center;">
                <div style="font-size:12px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Coste Anual Estimado Actual (Directo + Sustitución)</div>
                <div style="font-size:30px; font-weight:900; color:#f87171; margin:4px 0 10px;">${annualSickLoss.toLocaleString("es-ES")} € / año</div>
                <div style="font-size:12px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Ahorro Potencial Estimado con PRISMA-ERGO (-52%)</div>
                <div style="font-size:26px; font-weight:900; color:#4ade80; margin-top:4px;">+${estimatedSavings.toLocaleString("es-ES")} € / año</div>
              </div>
            </div>
          </div>

          <!-- Planes Comerciales Combinados -->
          <div id="planesComerciales" style="text-align:center; margin-bottom:18px;">
            <h2 style="font-size:24px; font-weight:800;">Modalidades de Contratación (Software SaaS o Servicio Llave en Mano)</h2>
            <div style="margin-top:10px; display:inline-flex; gap:6px; background:#e2e8f0; padding:4px; border-radius:999px;">
              <button type="button" class="dose-pill ${!state.billingAnnual ? "active" : ""}" id="billMonthly">Facturación Mensual</button>
              <button type="button" class="dose-pill ${state.billingAnnual ? "active" : ""}" id="billAnnual">Anual (-20% Descuento)</button>
            </div>
          </div>

          <div class="pricing-grid" style="margin-bottom:32px;">
            <div class="price-card">
              <div>
                <div style="font-size:12px; font-weight:800; color:var(--text-muted); text-transform:uppercase;">Pago por Uso</div>
                <h3 style="font-size:18px; margin-top:4px;">Pase Estudio Puntual</h3>
                <div style="font-size:28px; font-weight:900; margin:10px 0;">149 € <span style="font-size:13px; font-weight:500; color:var(--text-muted);">/ empresa</span></div>
                <ul style="padding-left:18px; font-size:12.5px; color:var(--text-muted); display:grid; gap:6px; margin-bottom:16px;">
                  <li>Hasta 3 Colectivos Homogéneos (GES)</li>
                  <li>Carteles QR y encuestas ilimitadas</li>
                  <li>8 Calculadoras + Goniómetro Digital</li>
                  <li>Informe Oficial PDF firmado</li>
                </ul>
              </div>
              <button type="button" class="btn btn-outline" data-pick-plan="Pase Estudio Puntual (149 €)" data-mrr="0" data-one="149">Solicitar Pase</button>
            </div>

            <div class="price-card featured">
              <div>
                <div style="font-size:11px; font-weight:800; color:#0284c7; text-transform:uppercase;">★ Más Rentable Técnicos PRL</div>
                <h3 style="font-size:18px; margin-top:4px;">Licencia Pro Consultor</h3>
                <div style="font-size:28px; font-weight:900; margin:10px 0;">${proPrice} € <span style="font-size:13px; font-weight:500; color:var(--text-muted);">/ mes</span></div>
                <ul style="padding-left:18px; font-size:12.5px; color:var(--text-muted); display:grid; gap:6px; margin-bottom:16px;">
                  <li>Hasta 15 empresas clientes activas</li>
                  <li>App PWA instalable en PC y Tablet</li>
                  <li>Informes con tu propio logotipo</li>
                  <li>Histórico de Re-evaluación ΔRR%</li>
                </ul>
              </div>
              <button type="button" class="btn btn-primary" data-pick-plan="Licencia Pro Consultor (${proPrice} €/mes)" data-mrr="${proPrice}" data-one="0">Activar Licencia Pro</button>
            </div>

            <div class="price-card">
              <div>
                <div style="font-size:12px; font-weight:800; color:var(--text-muted); text-transform:uppercase;">Servicios de Prevención / Multi-sede</div>
                <h3 style="font-size:18px; margin-top:4px;">Corporate / SPA</h3>
                <div style="font-size:28px; font-weight:900; margin:10px 0;">${corpPrice} € <span style="font-size:13px; font-weight:500; color:var(--text-muted);">/ mes</span></div>
                <ul style="padding-left:18px; font-size:12.5px; color:var(--text-muted); display:grid; gap:6px; margin-bottom:16px;">
                  <li>Empresas y centros ilimitados</li>
                  <li>Hasta 10 técnicos concurrentes</li>
                  <li>Exportación masiva JSON / Excel</li>
                  <li>Acuerdo RGPD Art. 28 incluido</li>
                </ul>
              </div>
              <button type="button" class="btn btn-outline" data-pick-plan="Licencia Corporate / SPA (${corpPrice} €/mes)" data-mrr="${corpPrice}" data-one="0">Solicitar Corporate</button>
            </div>

            <div class="price-card" style="background:#0f172a; color:#ffffff;">
              <div>
                <div style="font-size:11px; font-weight:800; color:#38bdf8; text-transform:uppercase;">Consultoría + Software</div>
                <h3 style="font-size:18px; margin-top:4px; color:#fff;">Implantación Llave en Mano</h3>
                <div style="font-size:26px; font-weight:900; margin:10px 0; color:#4ade80;">Desde 1.850 €</div>
                <ul style="padding-left:18px; font-size:12.5px; color:#cbd5e1; display:grid; gap:6px; margin-bottom:16px;">
                  <li>Constitución de Comisión y Talleres 6M</li>
                  <li>Medición biomecánica presencial en planta</li>
                  <li>Formación práctica bonificable FUNDAE</li>
                  <li>Incluye 6 meses de acceso a plataforma</li>
                </ul>
              </div>
              <button type="button" class="btn btn-primary" data-pick-plan="Implantación Llave en Mano (1.850 € + SaaS)" data-mrr="59" data-one="1850">Pedir Presupuesto</button>
            </div>
          </div>

          <!-- Formulario de Captación Comercial B2B -->
          <div class="card" id="leadCaptureCard">
            <div class="card-title" style="margin-bottom:6px;">Solicitar Activación o Propuesta Comercial</div>
            <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
              Prueba el circuito comercial real: al enviar este formulario, el cliente aparece registrado automáticamente en tu CRM dentro de <em>💻 Software Técnico → 💼 Carteles QR, CRM y Negocio</em>.
            </p>
            <form id="landingLeadForm">
              <div class="form-row">
                <div class="field"><label>Nombre y Cargo</label><input type="text" name="contact_name" placeholder="Ej. Marta Ruiz · Directora RR. HH." required /></div>
                <div class="field"><label>Empresa o Servicio de Prevención</label><input type="text" name="organization" placeholder="Ej. Industrias Metálicas Sur S.L." required /></div>
                <div class="field"><label>Email Corporativo</label><input type="email" name="email" placeholder="marta@empresa.es" required /></div>
              </div>
              <div class="form-row">
                <div class="field">
                  <label>Plan o Servicio de Interés</label>
                  <input type="text" name="plan_selected" id="leadPlanInput" value="Licencia Pro Consultor (${proPrice} €/mes)" required />
                </div>
                <div class="field">
                  <label>Necesidad / Nº de trabajadores aproximado</label>
                  <input type="text" name="notes" placeholder="Ej. 95 empleados en planta y oficinas..." />
                </div>
              </div>
              <input type="hidden" name="estimated_mrr" id="leadMrrInput" value="${proPrice}" />
              <input type="hidden" name="one_off_eur" id="leadOneInput" value="0" />
              <button type="submit" class="btn btn-primary">Enviar Solicitud Comercial →</button>
            </form>
          </div>
        </div>
      </div>
    `;

    extVp.querySelector("#heroEnterPro").addEventListener("click", () => switchAppMode("software"));
    extVp.querySelector("#btnHeroOpenWorker").addEventListener("click", () => {
      state.mobileQr.tokenInput = extVp.querySelector("#landingWorkerToken").value.trim() || "PRISMA-ALM-01";
      state.mobileQr.step = 1;
      switchAppMode("mobile_qr");
    });

    extVp.querySelectorAll("[data-rc]").forEach((inp) => {
      inp.addEventListener("input", () => {
        rc[inp.getAttribute("data-rc")] = Math.max(1, Number(inp.value) || 1);
        renderLandingMode(extVp);
      });
    });

    extVp.querySelector("#billMonthly").addEventListener("click", () => { state.billingAnnual = false; renderLandingMode(extVp); });
    extVp.querySelector("#billAnnual").addEventListener("click", () => { state.billingAnnual = true; renderLandingMode(extVp); });

    extVp.querySelectorAll("[data-pick-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        extVp.querySelector("#leadPlanInput").value = btn.getAttribute("data-pick-plan");
        extVp.querySelector("#leadMrrInput").value = btn.getAttribute("data-mrr");
        extVp.querySelector("#leadOneInput").value = btn.getAttribute("data-one");
        extVp.querySelector("#leadCaptureCard").scrollIntoView({ behavior: "smooth" });
      });
    });

    extVp.querySelector("#landingLeadForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      state.data = await apiCall("api/leads", "POST", body);
      showToast("¡Nuevo cliente potencial guardado en tu CRM! Abriendo panel de Negocio...");
      state.currentView = "business";
      switchAppMode("software");
    });
  }

  // ==================== CARA 3: APP MÓVIL QR TRABAJADOR (FORMATO SMARTPHONE) ====================
  function renderMobileQrMode(extVp) {
    const mq = state.mobileQr;
    const draft = state.surveyDraft;
    const cohorts = state.data?.cohorts || [];
    const matched = cohorts.find(
      (c) => c.survey_token.toUpperCase() === mq.tokenInput.trim().toUpperCase() || c.code.toUpperCase() === mq.tokenInput.trim().toUpperCase()
    ) || cohorts[0];

    const regCatalog = state.data.catalogs.regions;
    const expCatalog = state.data.catalogs.exposures;

    const getDraftColor = (rk) => {
      const z = draft.symptoms[rk] || { s: 0, f: 0, i: 0 };
      if (z.s === 0) return "#e2e8f0";
      const csi = ((z.s / 3) * 0.45 + (z.f / 3) * 0.35 + (z.i / 2) * 0.2) * 100;
      return semFillSoft(A.semaphoreFromScore(csi));
    };

    const zCur = draft.symptoms[mq.selectedZone] || { s: 0, f: 0, i: 0 };
    const zLabel = regCatalog.find((r) => r.key === mq.selectedZone)?.label || mq.selectedZone;

    extVp.innerHTML = `
      <div class="mobile-portal-bg">
        <div class="mobile-phone-frame">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:11px; font-weight:800; color:#0284c7;">🔒 ENCUESTA MÓVIL ANÓNIMA</span>
            <select id="mobTokenSelect" style="width:auto; font-size:11.5px; padding:3px 6px; font-weight:700;">
              ${cohorts
                .map((ch) => `<option value="${esc(ch.survey_token)}" ${ch.id === matched?.id ? "selected" : ""}>${esc(ch.survey_token)} (${esc(ch.code)})</option>`)
                .join("")}
            </select>
          </div>

          <div style="background:#f8fafc; border:1px solid var(--border); border-radius:10px; padding:10px 12px; margin-bottom:12px;">
            <div style="font-weight:800; font-size:14.5px;">${esc(matched?.name || "Puesto de Trabajo")}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${esc(state.data.study.company_name)} · Sin registro personal</div>
          </div>

          ${
            mq.step < 4
              ? `
            <div style="display:flex; gap:4px; margin-bottom:14px;">
              ${[1, 2, 3]
                .map((st) => `<div style="flex:1; height:6px; border-radius:99px; background:${mq.step >= st ? "#0284c7" : "#e2e8f0"};"></div>`)
                .join("")}
            </div>
          `
              : ""
          }

          ${
            mq.step === 1
              ? `
            <div style="font-weight:800; font-size:14px; margin-bottom:4px;">Paso 1 de 3 · ¿Dónde sientes molestias por tu trabajo?</div>
            <p style="font-size:12px; color:var(--text-muted); margin-bottom:8px;">Toca la zona en el muñeco y marca la intensidad:</p>
            <div style="display:flex; justify-content:center; margin-bottom:10px;">
              ${renderBodyMapSVG(getDraftColor, mq.selectedZone, "body-region")}
            </div>
            <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:10px; padding:10px; margin-bottom:12px;">
              <div style="font-weight:800; font-size:13px; color:#0369a1; margin-bottom:6px;">Zona: ${esc(zLabel)}</div>
              <div class="dose-pills" style="margin-bottom:6px;">
                ${[
                  [0, "Nada"],
                  [1, "Molestia leve"],
                  [2, "Dolor mod."],
                  [3, "Dolor fuerte"],
                ]
                  .map(([val, lbl]) => `<button type="button" class="dose-pill ${zCur.s === val ? "active" : ""}" data-mob-s="${val}">${lbl}</button>`)
                  .join("")}
              </div>
              ${
                zCur.s > 0
                  ? `
                <label style="font-size:12px; display:block; margin-top:6px;">
                  <input type="checkbox" id="mobSevereLim" ${zCur.i >= 2 ? "checked" : ""} /> Me ha impedido hacer mi tarea habitual alguna vez
                </label>
              `
                  : ""
              }
            </div>
            <button type="button" class="btn btn-primary" style="width:100%; padding:11px;" id="mobNext1">Siguiente: Esfuerzos del turno →</button>
          `
              : mq.step === 2
              ? `
            <div style="font-weight:800; font-size:14px; margin-bottom:6px;">Paso 2 de 3 · ¿Cuánto tiempo de tu turno haces esto?</div>
            <div style="display:grid; gap:8px; max-height:360px; overflow-y:auto; margin-bottom:12px; padding-right:2px;">
              ${expCatalog
                .slice(0, 7)
                .map((ex) => {
                  const v = draft.exposures[ex.key] ?? 0;
                  return `
                    <div style="border-bottom:1px solid var(--border); padding-bottom:6px;">
                      <div style="font-size:12px; font-weight:700; margin-bottom:4px;">${esc(ex.label)}</div>
                      <div class="dose-pills">
                        ${[
                          [0, "Nunca"],
                          [20, "<25%"],
                          [50, "Mitad"],
                          [80, "Casi todo"],
                        ]
                          .map(([val, lbl]) => `<button type="button" class="dose-pill ${v === val ? "active" : ""}" data-mob-ek="${ex.key}" data-mob-ev="${val}">${lbl}</button>`)
                          .join("")}
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-outline" id="mobBack2">← Atrás</button>
              <button type="button" class="btn btn-primary" style="flex:1;" id="mobNext2">Siguiente: Tu propuesta →</button>
            </div>
          `
              : mq.step === 3
              ? `
            <div style="font-weight:800; font-size:14px; margin-bottom:8px;">Paso 3 de 3 · Tu opinión mejora el puesto</div>
            <div class="field" style="margin-bottom:10px;">
              <label>¿Qué tarea concreta te resulta más pesada o incómoda?</label>
              <textarea id="mobPain" rows="2" placeholder="Ej. Levantar las cajas de la fila de abajo...">${esc(draft.open_pain_tasks)}</textarea>
            </div>
            <div class="field" style="margin-bottom:14px;">
              <label>¿Qué mejora o ayuda propondrías?</label>
              <textarea id="mobProp" rows="2" placeholder="Ej. Poner mesa elevadora o rotar cada 2 horas...">${esc(draft.open_proposals)}</textarea>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-outline" id="mobBack3">← Atrás</button>
              <button type="button" class="btn btn-primary" style="flex:1; padding:11px;" id="mobSubmit">✓ Enviar de forma Anónima</button>
            </div>
          `
              : `
            <div style="text-align:center; padding:24px 8px;">
              <div style="font-size:42px; margin-bottom:8px;">✅</div>
              <h3 style="font-size:18px; font-weight:800; margin-bottom:6px;">¡Respuesta Anónima Registrada!</h3>
              <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">
                Tus datos ya se han sumado de forma agregada al estudio de <strong>${esc(matched?.name)}</strong> sin guardar ningún dato personal.
              </p>
              <div style="display:grid; gap:8px;">
                <button type="button" class="btn btn-primary" id="mobViewImpact">💻 Ver cómo ha cambiado el Semáforo en el Software</button>
                <button type="button" class="btn btn-outline" id="mobNewSurvey">Responder otra encuesta</button>
              </div>
            </div>
          `
          }
        </div>
      </div>
    `;

    extVp.querySelector("#mobTokenSelect").addEventListener("change", (e) => {
      mq.tokenInput = e.target.value;
      mq.step = 1;
      renderMobileQrMode(extVp);
    });

    extVp.querySelectorAll("[data-region]").forEach((el) => {
      el.addEventListener("click", () => {
        mq.selectedZone = el.getAttribute("data-region");
        renderMobileQrMode(extVp);
      });
    });

    extVp.querySelectorAll("[data-mob-s]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sv = Number(btn.getAttribute("data-mob-s"));
        draft.symptoms[mq.selectedZone] = { s: sv, f: sv > 0 ? Math.max(2, sv) : 0, i: sv >= 3 ? 2 : sv > 0 ? 1 : 0 };
        renderMobileQrMode(extVp);
      });
    });

    extVp.querySelector("#mobSevereLim")?.addEventListener("change", (e) => {
      draft.symptoms[mq.selectedZone].i = e.target.checked ? 2 : 1;
    });

    extVp.querySelector("#mobNext1")?.addEventListener("click", () => { mq.step = 2; renderMobileQrMode(extVp); });
    extVp.querySelector("#mobBack2")?.addEventListener("click", () => { mq.step = 1; renderMobileQrMode(extVp); });
    extVp.querySelector("#mobNext2")?.addEventListener("click", () => { mq.step = 3; renderMobileQrMode(extVp); });
    extVp.querySelector("#mobBack3")?.addEventListener("click", () => { mq.step = 2; renderMobileQrMode(extVp); });

    extVp.querySelectorAll("[data-mob-ek]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.exposures[btn.getAttribute("data-mob-ek")] = Number(btn.getAttribute("data-mob-ev"));
        renderMobileQrMode(extVp);
      });
    });

    extVp.querySelector("#mobPain")?.addEventListener("input", (e) => (draft.open_pain_tasks = e.target.value));
    extVp.querySelector("#mobProp")?.addEventListener("input", (e) => (draft.open_proposals = e.target.value));

    extVp.querySelector("#mobSubmit")?.addEventListener("click", async () => {
      if (!matched) return;
      state.data = await apiCall("api/surveys", "POST", {
        cohort_id: matched.id,
        tenure: "2–5 años",
        shift: "Mañana",
        daily_hours: 8,
        effective_rotation: false,
        symptoms: draft.symptoms,
        exposures: draft.exposures,
        open_pain_tasks: draft.open_pain_tasks,
        open_proposals: draft.open_proposals,
      });
      state.selectedCohortId = matched.id;
      resetSurveyDraft();
      syncHeaderControls();
      mq.step = 4;
      renderMobileQrMode(extVp);
    });

    extVp.querySelector("#mobViewImpact")?.addEventListener("click", () => {
      state.currentView = "participatory";
      state.participatoryTab = "analytics";
      switchAppMode("software");
    });

    extVp.querySelector("#mobNewSurvey")?.addEventListener("click", () => {
      mq.step = 1;
      renderMobileQrMode(extVp);
    });
  }

  function switchAppMode(mode) {
    state.appMode = mode;
    document.querySelectorAll("[data-appmode]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-appmode") === mode);
    });
    const extVp = document.getElementById("externalExperienceViewport");
    const proShell = document.getElementById("proAppShell");
    if (mode === "software") {
      extVp.style.display = "none";
      proShell.style.display = "flex";
      syncHeaderControls();
      renderCurrentView();
    } else {
      proShell.style.display = "none";
      extVp.style.display = "block";
      if (mode === "landing") renderLandingMode(extVp);
      else renderMobileQrMode(extVp);
    }
  }

  // ==================== EVENTOS GLOBALES ====================
  document.querySelectorAll("[data-appmode]").forEach((btn) => {
    btn.addEventListener("click", () => switchAppMode(btn.getAttribute("data-appmode")));
  });

  // Registro PWA e instalación
  let deferredInstallPrompt = null;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  document.getElementById("btnInstallPwa").addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt = null;
    } else {
      showToast("Para instalar como App de escritorio/móvil: abre la vista previa en pestaña nueva y pulsa el icono 'Instalar PRISMA-ERGO' en la barra de Chrome/Edge/Safari.");
    }
  });

  // ==================== VISTA 9: ESCUDO ANTI-COPIA, LICENCIAS Y AUDITORÍA ====================
  function renderSecurity(vp) {
    const sec = state.data.security || { licenses: [], events: [], protection_layers: [] };
    const shieldOn = window.PrismaShield ? !!window.PrismaShield.strictMode : true;
    const c = activeCohort();

    vp.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">🛡️ Centro de Blindaje Técnico, Licencias Criptográficas y Anti-Copia</h1>
          <p class="page-desc">
            Protección activa de tu Propiedad Intelectual frente a copia de código, scraping, falsificación de informes y uso compartido no autorizado de cuentas.
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a class="btn btn-primary" href="docs/Kit_Blindaje_Legal_y_AntiCopia_PRISMA-ERGO.docx" download>
            🛡️ Descargar Contratos y Registro PI (.docx)
          </a>
        </div>
      </div>

      <!-- Estado de las 5 capas activas -->
      <div class="card" style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%); color:#ffffff;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
          <div>
            <span class="brand-badge" style="background:rgba(34,197,94,0.2); color:#86efac;">PROTECCIÓN 5 CAPAS ACTIVA</span>
            <h3 style="font-size:18px; color:#fff; margin-top:6px;">Arquitectura Anti-Clonación PRISMA-ERGO</h3>
          </div>
          <div style="display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.08); padding:8px 14px; border-radius:10px;">
            <span style="font-size:12.5px;">Escudo Cliente (Bloqueo Clic Derecho / Ctrl+U / Ctrl+S / F12):</span>
            <button type="button" class="btn ${shieldOn ? "btn-primary" : "btn-outline"}" id="btnToggleClientShield" style="padding:5px 12px;">
              ${shieldOn ? "ACTIVO (Estricto)" : "PAUSADO (Modo Propietario)"}
            </button>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:10px; font-size:12.5px; color:#cbd5e1;">
          ${(sec.protection_layers || [])
            .map(
              (lyr, i) => `
            <div style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); border-radius:8px; padding:10px 12px;">
              <strong style="color:#38bdf8;">Capa ${i + 1}:</strong> ${esc(lyr)}
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="grid-2">
        <!-- Emisor de Licencias Criptográficas HMAC-SHA256 -->
        <div class="card">
          <div class="card-title" style="margin-bottom:6px;">Emisor de Claves de Licencia Firmadas (HMAC-SHA256)</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">
            Cada cliente recibe una clave matemática única vinculada al nombre de su entidad y una <strong>Huella Forense Canaria (<code>WM-XXXX</code>)</strong> oculta en sus informes y exportaciones. Si alguien filtra o revende tus archivos, sabes exactamente de qué cliente salieron.
          </p>
          <form id="newLicenseForm">
            <div class="form-row">
              <div class="field">
                <label>Empresa o Consultor Licenciatario</label>
                <input type="text" name="org_name" placeholder="Ej. Prevención Norte S.L." required />
              </div>
              <div class="field">
                <label>Modalidad</label>
                <select name="plan_tier">
                  <option value="PRO">PRO Consultor (59 €/mes)</option>
                  <option value="CORP">CORPORATE / SPA (199 €/mes)</option>
                  <option value="PASE">PASE Estudio (149 €)</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Nº Máximo de Técnicos</label>
                <input type="number" name="max_seats" value="3" min="1" max="200" />
              </div>
              <div class="field">
                <label>Fecha de Caducidad</label>
                <input type="date" name="expires_ymd" value="2027-12-31" required />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">+ Emitir Licencia Criptográfica</button>
          </form>
        </div>

        <!-- Verificador Anti-Piratería de Claves y Sellos de Informe -->
        <div class="card">
          <div class="card-title" style="margin-bottom:6px;">Verificador Anti-Falsificación de Claves e Informes</div>
          <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:10px;">
            Comprueba en segundos si una clave de cliente es auténtica o inventada, o verifica si el sello de un Informe PDF (<code>SEAL-...</code>) ha sido manipulado:
          </p>
          <div class="form-row">
            <div class="field">
              <label>Entidad Titular</label>
              <input type="text" id="verOrg" value="${esc(sec.active_license?.org_name || "")}" />
            </div>
            <div class="field">
              <label>Clave de Licencia a auditar</label>
              <input type="text" id="verKey" value="${esc(sec.active_license?.license_key || "")}" />
            </div>
          </div>
          <div style="display:flex; gap:8px; align-items:center; margin-bottom:12px;">
            <button type="button" class="btn btn-outline" id="btnCheckLic">Auditar Clave HMAC</button>
            <button type="button" class="btn btn-outline" id="btnTestFakeLic">Simular Clave Pirata</button>
          </div>
          <div id="licCheckResult" style="font-size:12.5px; padding:10px; border-radius:8px; background:#f8fafc; border:1px solid var(--border);">
            Pulsa «Auditar Clave HMAC» o «Simular Clave Pirata» para probar la validación criptográfica en servidor.
          </div>

          ${
            c?.report_seal
              ? `
            <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border); font-size:12px;">
              <strong>Sello actual del Colectivo ${esc(c.code)}:</strong> <code>${esc(c.report_seal.seal_code)}</code>
              <button type="button" class="btn btn-outline" id="btnCheckReportSeal" style="margin-left:8px; padding:4px 10px; font-size:11.5px;">Verificar Sello Informe</button>
            </div>
          `
              : ""
          }
        </div>
      </div>

      <!-- Tabla de Licencias Emitidas y Revocación en 1 clic -->
      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">Control de Licencias Activas y Revocación Remota (${sec.licenses.length})</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Titular</th>
                <th>Clave Criptográfica (HMAC)</th>
                <th>Huella Forense Canaria</th>
                <th>Puestos / Caducidad</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${sec.licenses
                .map(
                  (l) => `
                <tr>
                  <td><strong>${esc(l.org_name)}</strong> <span style="font-size:11px; color:var(--text-muted);">(${esc(l.plan_tier)})</span></td>
                  <td><code>${esc(l.license_key)}</code></td>
                  <td><code>${esc(l.canary_id)}</code></td>
                  <td>${l.max_seats} téc. · ${esc(l.expires_ymd)}</td>
                  <td>
                    <span class="sem-badge ${l.is_active ? "sem-VERDE" : "sem-ROJO"}">${l.is_active ? "ACTIVA" : "REVOCADA"}</span>
                  </td>
                  <td style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-outline" data-toggle-lic="${l.id}" style="padding:4px 9px; font-size:11.5px;">
                      ${l.is_active ? "Revocar Acceso" : "Reactivar"}
                    </button>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Registro de Auditoría Anti-Intrusión -->
      <div class="card">
        <div class="card-title" style="margin-bottom:8px;">Registro en Vivo de Seguridad y Bloqueos Anti-Extracción</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Fecha / Hora</th><th>Tipo de Evento</th><th>IP Origen</th><th>Detalle Registrado</th></tr></thead>
            <tbody>
              ${(sec.events || [])
                .map(
                  (ev) => `
                <tr>
                  <td style="white-space:nowrap; font-size:12px;">${esc(ev.created_at)}</td>
                  <td><code>${esc(ev.event_type)}</code></td>
                  <td style="font-size:12px;">${esc(ev.client_ip)}</td>
                  <td style="font-size:12.5px;">${esc(ev.detail)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    vp.querySelector("#btnToggleClientShield").addEventListener("click", () => {
      if (window.PrismaShield) {
        window.PrismaShield.configure({ strictMode: !window.PrismaShield.strictMode });
        const topBtn = document.getElementById("btnOpenSecurityQuick");
        if (topBtn) {
          topBtn.textContent = window.PrismaShield.strictMode ? "🛡️ Escudo Anti-Copia Activo" : "🔓 Escudo en Pausa (Propietario)";
        }
        renderSecurity(vp);
      }
    });

    vp.querySelector("#newLicenseForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      state.data = await apiCall("api/licenses", "POST", body);
      showToast("Licencia criptográfica HMAC emitida correctamente.");
      renderSecurity(vp);
    });

    vp.querySelectorAll("[data-toggle-lic]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.data = await apiCall("api/licenses/toggle", "POST", { id: Number(btn.getAttribute("data-toggle-lic")) });
        showToast("Estado de licencia actualizado.");
        renderSecurity(vp);
      });
    });

    const resBox = vp.querySelector("#licCheckResult");
    vp.querySelector("#btnCheckLic").addEventListener("click", async () => {
      const r = await apiCall("api/verify-license", "POST", {
        org_name: vp.querySelector("#verOrg").value,
        license_key: vp.querySelector("#verKey").value,
      });
      resBox.style.background = r.valid ? "#dcfce7" : "#fee2e2";
      resBox.style.color = r.valid ? "#14532d" : "#991b1b";
      resBox.innerHTML = r.valid
        ? `✓ <strong>CLAVE AUTÉNTICA Y VIGENTE:</strong> Firma HMAC-SHA256 verificada (${esc(r.signature)}) · Plan ${esc(r.tier)} · Hasta ${r.max_seats} puestos · Vence ${esc(r.expires_ymd)}.`
        : `✕ <strong>CLAVE RECHAZADA:</strong> ${esc(r.reason)}`;
      state.data = await apiCall("api/state");
    });

    vp.querySelector("#btnTestFakeLic").addEventListener("click", async () => {
      vp.querySelector("#verKey").value = "PRISMA-PRO-20291231-99S-PIRATA0000";
      vp.querySelector("#btnCheckLic").click();
    });

    vp.querySelector("#btnCheckReportSeal")?.addEventListener("click", async () => {
      const r = await apiCall("api/verify-seal", "POST", {
        company_name: state.data.study.company_name,
        cohort_code: c.code,
        icpe_score: c.analytics.icpe_global,
        license_key: sec.active_license?.license_key || "",
        issued_date: c.report_seal.issued_date,
        seal_code: c.report_seal.seal_code,
      });
      resBox.style.background = r.valid ? "#dcfce7" : "#fee2e2";
      resBox.style.color = r.valid ? "#14532d" : "#991b1b";
      resBox.innerHTML = `🛡️ <strong>${esc(r.message)}</strong>`;
    });
  }

  document.getElementById("btnOpenSecurityQuick")?.addEventListener("click", () => {
    state.currentView = "security";
    switchAppMode("software");
  });

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-view");
      if (state.role === "trabajador" && target !== "participatory") {
        showToast("En Modo Anónimo Trabajador solo está habilitada la encuesta EPESO-9 (protección RGPD).");
        return;
      }
      state.currentView = target;
      syncHeaderControls();
      renderCurrentView();
    });
  });

  document.getElementById("globalCohortSelect").addEventListener("change", (e) => {
    state.selectedCohortId = Number(e.target.value);
    syncHeaderControls();
    renderCurrentView();
  });

  document.getElementById("roleSelect").addEventListener("change", (e) => {
    state.role = e.target.value;
    if (state.role === "trabajador") {
      state.currentView = "participatory";
      state.participatoryTab = "survey";
      showToast("Activada vista restringida de Encuesta Anónima para Trabajadores.");
    } else {
      showToast(`Rol cambiado a: ${e.target.options[e.target.selectedIndex].text}`);
    }
    syncHeaderControls();
    renderCurrentView();
  });

  document.getElementById("btnResetDemo").addEventListener("click", async () => {
    state.data = await apiCall("api/reset-demo", "POST", {});
    state.selectedCohortId = state.data.cohorts[0]?.id || null;
    syncHeaderControls();
    renderCurrentView();
    showToast("Datos de demostración restaurados correctamente.");
  });

  loadState()
    .then(() => switchAppMode(state.appMode))
    .catch((err) => {
      document.getElementById("appViewport").innerHTML = `<div class="card" style="color:#b91c1c;">Error al iniciar PRISMA-ERGO: ${esc(err.message)}</div>`;
    });
})();
