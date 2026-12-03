/**
 * PRISMA-ERGO v1.1 — Motores Algorítmicos Normativos, Posturales y Antropométricos
 * Basados exclusivamente en publicaciones científicas abiertas y normativa oficial:
 *  - Ecuación NIOSH revisada (Waters et al., 1993) + RD 487/1997 / ISO 11228-1
 *  - Método RULA (McAtamney & Corlett, Applied Ergonomics, 1993)
 *  - Método REBA (Hignett & McAtamney, Applied Ergonomics, 2000)
 *  - Método OWAS (Karhu, Kansi & Kuorinka, Applied Ergonomics, 1977) — Matriz completa 4x3x7x3 + muestreo
 *  - Método ROSA (Sonne, Villalta & Andrews, Applied Ergonomics, 2012) — Puestos de oficina
 *  - Método EPR (Evaluación Postural Rápida — Cribado de carga postural estática basado en LEST)
 *  - PVD y Teletrabajo (RD 488/1997, Guía Técnica INSST, UNE-EN ISO 9241, Ley 10/2021)
 *  - Ajuste Antropométrico (UNE-EN ISO 14738 y criterios antropométricos INSST)
 */

window.PrismaAlgorithms = (function () {
  function semaphoreFromScore(score) {
    if (score >= 75) return "MORADO";
    if (score >= 50) return "ROJO";
    if (score >= 25) return "NARANJA";
    return "VERDE";
  }

  // ==================== ASISTENTE DE SELECCIÓN DE MÉTODO OBSERVACIONAL ====================
  function recommendMethod(criteria) {
    const env = criteria.environment || "oficina"; // oficina | industrial_ciclo | dinamico_inestable | multita_variado | cribado_rapido
    const bodyFocus = criteria.body_focus || "cuerpo_entero"; // mms_cuello | cuerpo_entero | mobiliario_pvd
    const regime = criteria.regime || "estatico"; // estatico | repetitivo | brusco_impredecible | muestreo_turno

    if (env === "cribado_rapido") {
      return {
        primary: "EPR",
        secondary: "RULA / OWAS",
        title: "EPR (Evaluación Postural Rápida)",
        reason: "Ideal como valoración inicial rápida de posturas estáticas mantenidas antes de decidir si profundizar con RULA, REBA u OWAS.",
      };
    }
    if (env === "oficina" || bodyFocus === "mobiliario_pvd") {
      if (bodyFocus === "mms_cuello" && regime === "repetitivo") {
        return {
          primary: "RULA",
          secondary: "ROSA",
          title: "RULA + complemento ROSA",
          reason: "Al centrarse el foco en ángulos de cuello y muñecas con repetitividad, RULA aporta precisión articular y ROSA audita el ajuste de silla y periféricos.",
        };
      }
      return {
        primary: "ROSA",
        secondary: "RULA",
        title: "ROSA (Rapid Office Strain Assessment)",
        reason: "El puesto transcurre frente a ordenador: ROSA evalúa específicamente silla, altura de pantalla, teléfono, ratón, teclado y horas diarias de uso.",
      };
    }
    if (env === "dinamico_inestable" || regime === "brusco_impredecible") {
      return {
        primary: "REBA",
        secondary: "NIOSH",
        title: "REBA (Rapid Entire Body Assessment)",
        reason: "Existen posturas impredecibles, cambios bruscos o agarres deficientes (habitual en almacenes, sanidad o atención asistencial).",
      };
    }
    if (env === "multita_variado" || regime === "muestreo_turno") {
      return {
        primary: "OWAS",
        secondary: "REBA",
        title: "OWAS (Muestreo de Cuerpo Entero por Códigos de 4 Dígitos)",
        reason: "El turno combina múltiples tareas variadas (industria, construcción, logística o mantenimiento): el muestreo OWAS ofrece la visión global del ciclo.",
      };
    }
    if (bodyFocus === "mms_cuello") {
      return {
        primary: "RULA",
        secondary: "EPR",
        title: "RULA (Rapid Upper Limb Assessment)",
        reason: "La carga recae principalmente en extremidades superiores, cuello y tronco en banco de ensamblaje o puesto sentado/de pie fijo.",
      };
    }
    return {
      primary: "REBA",
      secondary: "OWAS",
      title: "REBA / OWAS",
      reason: "Exposición de cuerpo entero con carga y demanda articular combinada.",
    };
  }

  // ==================== CONVERSIÓN DE ÁNGULOS GONIOMÉTRICOS A PUNTUACIONES ====================
  function mapAnglesToScores(angles) {
    // angles in degrees: neckFlex, trunkFlex, upperArmFlex, elbowFlex, wristFlex, kneeFlex
    const neck = Number(angles.neck ?? 15);
    const trunk = Number(angles.trunk ?? 25);
    const arm = Number(angles.upper_arm ?? 50);
    const elbow = Number(angles.elbow ?? 85);
    const wrist = Number(angles.wrist ?? 12);
    const knee = Number(angles.knee ?? 15);

    return {
      rula: {
        upper_arm: arm < 20 ? 1 : arm <= 45 ? 2 : arm <= 90 ? 3 : 4,
        lower_arm: elbow >= 60 && elbow <= 100 ? 1 : 2,
        wrist: wrist === 0 ? 1 : wrist <= 15 ? 2 : 3,
        neck: neck < 0 ? 4 : neck <= 10 ? 1 : neck <= 20 ? 2 : 3,
        trunk: trunk <= 2 ? 1 : trunk <= 20 ? 2 : trunk <= 60 ? 3 : 4,
      },
      reba: {
        trunk: trunk <= 2 ? 1 : trunk <= 20 ? 2 : trunk <= 60 ? 3 : 4,
        neck: neck < 0 || neck > 20 ? 2 : 1,
        legs: knee > 60 ? 3 : knee >= 30 ? 2 : 1,
        upper_arm: arm <= 20 ? 1 : arm <= 45 ? 2 : arm <= 90 ? 3 : 4,
        lower_arm: elbow >= 60 && elbow <= 100 ? 1 : 2,
        wrist: wrist <= 15 ? 1 : 2,
      },
      owas: {
        back: trunk > 20 ? 2 : 1,
        arms: arm >= 90 ? 2 : 1,
        legs: knee >= 30 ? 4 : 2,
      },
    };
  }

  // ==================== 1. ECUACIÓN NIOSH / MMC ====================
  function getNioshFM(freq, duration, v) {
    const vLow = v < 75;
    const rows = [
      { maxF: 0.2, s: [1.0, 1.0], m: [0.95, 0.95], l: [0.85, 0.85] },
      { maxF: 0.5, s: [0.97, 0.97], m: [0.92, 0.92], l: [0.81, 0.81] },
      { maxF: 1.0, s: [0.94, 0.94], m: [0.88, 0.88], l: [0.75, 0.75] },
      { maxF: 2.0, s: [0.91, 0.91], m: [0.84, 0.84], l: [0.65, 0.65] },
      { maxF: 3.0, s: [0.88, 0.88], m: [0.79, 0.79], l: [0.55, 0.55] },
      { maxF: 4.0, s: [0.84, 0.84], m: [0.72, 0.72], l: [0.45, 0.45] },
      { maxF: 5.0, s: [0.80, 0.80], m: [0.60, 0.60], l: [0.35, 0.35] },
      { maxF: 6.0, s: [0.75, 0.75], m: [0.50, 0.50], l: [0.27, 0.27] },
      { maxF: 7.0, s: [0.70, 0.70], m: [0.42, 0.42], l: [0.22, 0.22] },
      { maxF: 8.0, s: [0.60, 0.60], m: [0.35, 0.35], l: [0.18, 0.18] },
      { maxF: 9.0, s: [0.52, 0.52], m: [0.30, 0.30], l: [0.00, 0.15] },
      { maxF: 10.0, s: [0.45, 0.45], m: [0.26, 0.26], l: [0.00, 0.13] },
      { maxF: 11.0, s: [0.41, 0.41], m: [0.00, 0.23], l: [0.00, 0.00] },
      { maxF: 12.0, s: [0.37, 0.37], m: [0.00, 0.21], l: [0.00, 0.00] },
      { maxF: 13.0, s: [0.00, 0.34], m: [0.00, 0.00], l: [0.00, 0.00] },
      { maxF: 15.0, s: [0.00, 0.28], m: [0.00, 0.00], l: [0.00, 0.00] },
    ];
    const colKey = duration === "<=1h" ? "s" : duration === "1-2h" ? "m" : "l";
    const idx = vLow ? 0 : 1;
    for (const r of rows) {
      if (freq <= r.maxF) return r[colKey][idx];
    }
    return 0.0;
  }

  function getNioshCM(coupling, v) {
    if (coupling === "bueno") return 1.0;
    if (coupling === "regular") return v < 75 ? 0.95 : 1.0;
    return 0.90;
  }

  function calcNIOSH(p) {
    const weight = Math.max(0.5, Number(p.weight) || 15);
    const lc = Number(p.lc) || 23;
    const h = Math.max(25, Math.min(80, Number(p.h) || 35));
    const v = Math.max(0, Math.min(175, Number(p.v) || 75));
    const d = Math.max(25, Math.min(175, Number(p.d) || 30));
    const a = Math.max(0, Math.min(135, Number(p.a) || 0));
    const freq = Math.max(0.1, Number(p.freq) || 1);
    const duration = p.duration || "2-8h";
    const coupling = p.coupling || "regular";
    const team = p.team === "2_personas" ? 2 : 1;

    const hm = h > 63 ? 0 : Math.min(1.0, 25 / h);
    const vm = v > 175 ? 0 : Math.max(0, 1 - 0.003 * Math.abs(v - 75));
    const dm = d > 175 ? 0 : Math.min(1.0, 0.82 + 4.5 / Math.max(25, d));
    const am = a > 135 ? 0 : Math.max(0, 1 - 0.0032 * a);
    const fm = getNioshFM(freq, duration, v);
    const cm = getNioshCM(coupling, v);
    const teamFactor = team === 2 ? 2 * 0.85 : 1.0;

    const rwl = Number((lc * hm * vm * dm * am * fm * cm * teamFactor).toFixed(2));
    const li = rwl > 0.05 ? Number((weight / rwl).toFixed(2)) : 9.99;

    const mults = [
      { key: "HM", label: "Distancia Horizontal (HM)", val: Number(hm.toFixed(2)), hint: `H = ${h} cm (óptimo ≤ 25 cm)` },
      { key: "VM", label: "Altura Vertical Origen (VM)", val: Number(vm.toFixed(2)), hint: `V = ${v} cm (óptimo = 75 cm)` },
      { key: "DM", label: "Desplazamiento Vertical (DM)", val: Number(dm.toFixed(2)), hint: `D = ${d} cm (óptimo ≤ 25 cm)` },
      { key: "AM", label: "Asimetría / Torsión (AM)", val: Number(am.toFixed(2)), hint: `A = ${a}° (óptimo = 0°)` },
      { key: "FM", label: "Frecuencia y Duración (FM)", val: Number(fm.toFixed(2)), hint: `${freq} lev/min (${duration})` },
      { key: "CM", label: "Calidad de Agarre (CM)", val: Number(cm.toFixed(2)), hint: `Agarre ${coupling}` },
    ];
    const worst = [...mults].sort((x, y) => x.val - y.val)[0];

    let cbt = 15;
    let semaphore = "VERDE";
    let interpretation = "Riesgo aceptable para la mayoría de la población trabajadora sana.";
    if (li > 2.5) {
      cbt = Math.min(100, Math.round(75 + (li - 2.5) * 14));
      semaphore = "MORADO";
      interpretation = "Riesgo biomecánico CRÍTICO / intolerable. Exige mecanización o rediseño inmediato en origen.";
    } else if (li > 1.6) {
      cbt = Math.round(50 + ((li - 1.6) / 0.9) * 24);
      semaphore = "ROJO";
      interpretation = "Riesgo ALTO de lesión dorsolumbar. Intervención técnica prioritaria sobre los multiplicadores críticos.";
    } else if (li > 1.0) {
      cbt = Math.round(25 + ((li - 1.0) / 0.6) * 24);
      semaphore = "NARANJA";
      interpretation = "Riesgo MODERADO. Puede afectar a trabajadores sensibles; programar ajustes organizativos o de cota.";
    } else {
      cbt = Math.round(Math.min(24, li * 22));
    }

    return {
      rwl,
      li,
      multipliers: mults,
      worst,
      cbt,
      semaphore,
      interpretation,
      summary: `RWL = ${rwl} kg | LI = ${li} (${semaphore}) — Factor más penalizador: ${worst.key} (${worst.val})`,
    };
  }

  // ==================== 2. RULA (McAtamney & Corlett, 1993) ====================
  const RULA_TABLE_A = [
    [[1,2],[2,2],[2,3],[3,3]], [[2,2],[2,2],[3,3],[3,3]], [[2,3],[3,3],[3,3],[4,4]],
    [[2,3],[3,3],[3,4],[4,4]], [[3,3],[3,4],[4,4],[4,4]], [[3,4],[4,4],[4,4],[5,5]],
    [[3,3],[4,4],[4,4],[5,5]], [[3,4],[4,4],[4,4],[5,5]], [[4,4],[4,4],[4,5],[5,5]],
    [[4,4],[4,4],[4,5],[5,5]], [[4,4],[4,4],[4,5],[5,5]], [[4,4],[4,5],[5,5],[6,6]],
    [[5,5],[5,5],[5,6],[6,7]], [[5,6],[6,6],[6,7],[7,7]], [[6,6],[6,7],[7,7],[7,8]],
    [[7,7],[7,7],[7,8],[8,9]], [[8,8],[8,8],[8,9],[9,9]], [[9,9],[9,9],[9,9],[9,9]],
  ];

  const RULA_TABLE_B = [
    [[1,3],[2,3],[3,4],[5,5],[6,6],[7,7]],
    [[2,3],[2,3],[4,5],[5,5],[6,7],[7,7]],
    [[3,3],[3,4],[4,5],[5,6],[6,7],[7,7]],
    [[5,5],[5,6],[6,7],[7,7],[7,7],[8,8]],
    [[7,7],[7,7],[7,8],[8,8],[8,8],[8,8]],
    [[8,8],[8,8],[8,8],[8,9],[9,9],[9,9]],
  ];

  const RULA_TABLE_C = [
    [1,2,3,3,4,5,5],
    [2,2,3,4,4,5,5],
    [3,3,3,4,4,5,6],
    [3,3,3,4,5,6,6],
    [4,4,4,5,6,7,7],
    [4,4,5,6,6,7,7],
    [5,5,6,6,7,7,7],
    [5,5,6,7,7,7,7],
  ];

  function calcRULA(p) {
    const ua = Math.min(6, Math.max(1, Number(p.upper_arm) || 2));
    const la = Math.min(3, Math.max(1, Number(p.lower_arm) || 2));
    const wr = Math.min(4, Math.max(1, Number(p.wrist) || 2));
    const wt = Math.min(2, Math.max(1, Number(p.wrist_twist) || 1));
    const nk = Math.min(6, Math.max(1, Number(p.neck) || 2));
    const tr = Math.min(6, Math.max(1, Number(p.trunk) || 2));
    const lg = Math.min(2, Math.max(1, Number(p.legs) || 1));
    const muscle = Math.min(1, Math.max(0, Number(p.muscle) || 0));
    const force = Math.min(3, Math.max(0, Number(p.force) || 0));

    const rowA = (ua - 1) * 3 + (la - 1);
    const postureA = RULA_TABLE_A[rowA][wr - 1][wt - 1];
    const scoreC = postureA + muscle + force;

    const postureB = RULA_TABLE_B[nk - 1][tr - 1][lg - 1];
    const scoreD = postureB + muscle + force;

    const cIdx = Math.min(8, Math.max(1, scoreC)) - 1;
    const dIdx = Math.min(7, Math.max(1, scoreD)) - 1;
    const finalScore = RULA_TABLE_C[cIdx][dIdx];

    let actionLevel = 1;
    let actionText = "Nivel 1 (1–2): Postura aceptable si no se mantiene o repite largos periodos.";
    let cbt = 16;
    if (finalScore <= 2) {
      actionLevel = 1;
      cbt = finalScore * 10;
    } else if (finalScore <= 4) {
      actionLevel = 2;
      cbt = finalScore === 3 ? 34 : 46;
      actionText = "Nivel 2 (3–4): Requiere estudio complementario y posibles modificaciones.";
    } else if (finalScore <= 6) {
      actionLevel = 3;
      cbt = finalScore === 5 ? 62 : 73;
      actionText = "Nivel 3 (5–6): Se requiere rediseño e intervención ergonómica a corto plazo.";
    } else {
      actionLevel = 4;
      cbt = 88;
      actionText = "Nivel 4 (7): Riesgo crítico en miembro superior/cervical. Investigar y corregir de inmediato.";
    }

    const semaphore = semaphoreFromScore(cbt);
    return {
      postureA,
      postureB,
      scoreC,
      scoreD,
      finalScore,
      actionLevel,
      actionText,
      cbt,
      semaphore,
      summary: `RULA = ${finalScore} / 7 (Grupo A=${scoreC}, Grupo B=${scoreD}) — Nivel de actuación ${actionLevel} (${semaphore})`,
    };
  }

  // ==================== 3. REBA (Hignett & McAtamney, 2000) ====================
  const REBA_TABLE_A = [
    [[1,2,3,4],[1,2,3,4],[3,3,5,6]],
    [[2,3,4,5],[3,4,5,6],[4,5,6,7]],
    [[2,4,5,6],[4,5,6,7],[5,6,7,8]],
    [[3,5,6,7],[5,6,7,8],[6,7,8,9]],
    [[4,6,7,8],[6,7,8,9],[7,8,9,9]],
  ];

  const REBA_TABLE_B = [
    [[1,2,2],[1,2,3]],
    [[1,2,3],[2,3,4]],
    [[3,4,5],[4,5,5]],
    [[4,5,5],[5,6,7]],
    [[6,7,8],[7,8,8]],
    [[7,8,8],[8,9,9]],
  ];

  const REBA_TABLE_C = [
    [1,1,1,2,3,3,4,5,6,7,7,7],
    [1,2,2,3,4,4,5,6,6,7,7,8],
    [2,3,3,3,4,5,6,7,7,8,8,8],
    [3,4,4,4,5,6,7,8,8,9,9,9],
    [4,4,4,5,6,7,8,8,9,9,9,9],
    [6,6,6,7,8,8,9,9,10,10,10,10],
    [7,7,7,8,9,9,9,10,10,11,11,11],
    [8,8,8,9,10,10,10,10,10,11,11,11],
    [9,9,9,10,10,10,11,11,11,12,12,12],
    [10,10,10,11,11,11,11,12,12,12,12,12],
    [11,11,11,11,12,12,12,12,12,12,12,12],
    [12,12,12,12,12,12,12,12,12,12,12,12],
  ];

  function calcREBA(p) {
    const tr = Math.min(5, Math.max(1, Number(p.trunk) || 2));
    const nk = Math.min(3, Math.max(1, Number(p.neck) || 1));
    const lg = Math.min(4, Math.max(1, Number(p.legs) || 1));
    const ua = Math.min(6, Math.max(1, Number(p.upper_arm) || 2));
    const la = Math.min(2, Math.max(1, Number(p.lower_arm) || 1));
    const wr = Math.min(3, Math.max(1, Number(p.wrist) || 1));
    const load = Math.min(3, Math.max(0, Number(p.load) || 0));
    const coupling = Math.min(3, Math.max(0, Number(p.coupling) || 0));
    const activity = Math.min(3, Math.max(0, Number(p.activity) || 1));

    const scoreA = Math.min(12, REBA_TABLE_A[tr - 1][nk - 1][lg - 1] + load);
    const scoreB = Math.min(12, REBA_TABLE_B[ua - 1][la - 1][wr - 1] + coupling);
    const scoreC = REBA_TABLE_C[scoreA - 1][scoreB - 1];
    const finalScore = scoreC + activity;

    let riskLabel = "Inapreciable";
    let cbt = 10;
    if (finalScore === 1) {
      riskLabel = "Nivel 0 (1): Riesgo inapreciable — No requiere acción.";
      cbt = 10;
    } else if (finalScore <= 3) {
      riskLabel = "Nivel 1 (2–3): Riesgo bajo — Puede ser necesaria alguna corrección.";
      cbt = 32;
    } else if (finalScore <= 7) {
      riskLabel = "Nivel 2 (4–7): Riesgo medio/alto — Es necesaria la intervención preventiva.";
      cbt = Math.round(50 + ((finalScore - 4) / 3) * 22);
    } else if (finalScore <= 10) {
      riskLabel = "Nivel 3 (8–10): Riesgo muy alto — Se requiere actuación pronta.";
      cbt = Math.round(76 + ((finalScore - 8) / 2) * 12);
    } else {
      riskLabel = "Nivel 4 (11–15): Riesgo crítico — Actuación inmediata obligatoria.";
      cbt = 95;
    }

    const semaphore = semaphoreFromScore(cbt);
    return {
      scoreA,
      scoreB,
      scoreC,
      finalScore,
      riskLabel,
      cbt,
      semaphore,
      summary: `REBA = ${finalScore} / 15 (A=${scoreA}, B=${scoreB}, Act=+${activity}) — ${semaphore}`,
    };
  }

  // ==================== 4. OWAS (Karhu, Kansi & Kuorinka, 1977) ====================
  // Matriz oficial OWAS [back 1..4][arms 1..3] -> string de 21 dígitos correspondientes a legs(1..7)*3 + load(1..3)
  const OWAS_MATRIX = {
    "1-1": "111111111222222111111",
    "1-2": "111111111222222111111",
    "1-3": "111111111223223111112",
    "2-1": "223223223333333222233",
    "2-2": "223223233344344334234",
    "2-3": "334223333344444444234",
    "3-1": "111111112333444111111",
    "3-2": "223111112444444333111",
    "3-3": "223112233444444444111",
    "4-1": "233223223444444444234",
    "4-2": "334234334444444444234",
    "4-3": "444234334444444444234",
  };

  function owasSingleCategory(back, arms, legs, load) {
    const b = Math.min(4, Math.max(1, Number(back) || 1));
    const a = Math.min(3, Math.max(1, Number(arms) || 1));
    const l = Math.min(7, Math.max(1, Number(legs) || 2));
    const w = Math.min(3, Math.max(1, Number(load) || 1));
    const rowStr = OWAS_MATRIX[`${b}-${a}`];
    const idx = (l - 1) * 3 + (w - 1);
    return Number(rowStr[idx]);
  }

  function calcOWAS(p) {
    const back = Math.min(4, Math.max(1, Number(p.back) || 2));
    const arms = Math.min(3, Math.max(1, Number(p.arms) || 1));
    const legs = Math.min(7, Math.max(1, Number(p.legs) || 4));
    const load = Math.min(3, Math.max(1, Number(p.load) || 2));
    const code = `${back}${arms}${legs}${load}`;
    const cat = owasSingleCategory(back, arms, legs, load);

    // Muestreo multi-observación opcional
    const samples = Array.isArray(p.samples) && p.samples.length > 0 ? p.samples : [{ back, arms, legs, load, label: "Postura actual" }];
    const enrichedSamples = samples.map((s) => {
      const c = owasSingleCategory(s.back, s.arms, s.legs, s.load);
      return { ...s, code: `${s.back}${s.arms}${s.legs}${s.load}`, category: c };
    });

    const maxCat = Math.max(cat, ...enrichedSamples.map((s) => s.category));
    const highRiskPct = Math.round((enrichedSamples.filter((s) => s.category >= 3).length / enrichedSamples.length) * 100);

    // Índice global OWAS ponderado (100 a 400 -> normalizado)
    const meanCat = enrichedSamples.reduce((acc, s) => acc + s.category, 0) / enrichedSamples.length;
    const owasIndex = Math.round(meanCat * 100);

    const actionTexts = {
      1: "Categoría 1: Postura normal y natural sin efectos dañinos — No requiere acción.",
      2: "Categoría 2: Postura con posibilidad de causar daño — Se requieren acciones correctivas en un futuro cercano.",
      3: "Categoría 3: Postura con efectos claramente dañinos — Se requieren acciones correctivas tan pronto como sea posible.",
      4: "Categoría 4: Carga postural extrema — Se requieren acciones correctivas INMEDIATAS.",
    };

    const effectiveCat = enrichedSamples.length > 1 ? maxCat : cat;
    const cbtMap = { 1: 14, 2: 40, 3: 68, 4: 92 };
    const cbt = cbtMap[effectiveCat] || 40;
    const semaphore = semaphoreFromScore(cbt);

    return {
      code,
      category: cat,
      maxCategory: effectiveCat,
      owasIndex,
      highRiskPct,
      samplesCount: enrichedSamples.length,
      samples: enrichedSamples,
      actionText: actionTexts[effectiveCat],
      cbt,
      semaphore,
      summary: `OWAS Código [${code}] → Categoría ${effectiveCat}/4 (${enrichedSamples.length} obs., ${highRiskPct}% en Cat. 3–4, Índice=${owasIndex}) — ${semaphore}`,
    };
  }

  // ==================== 5. ROSA (Sonne, Villalta & Andrews, 2012) ====================
  // Tabla A ROSA: filas Seat Pan Height+Depth (2..8+), cols Armrest+Backrest (2..9+)
  const ROSA_TABLE_A = [
    [2, 2, 3, 4, 5, 6, 7, 8],
    [2, 2, 3, 4, 5, 6, 7, 8],
    [3, 3, 3, 4, 5, 6, 7, 8],
    [4, 4, 4, 4, 5, 6, 7, 8],
    [5, 5, 5, 5, 6, 7, 8, 9],
    [6, 6, 6, 7, 7, 8, 8, 9],
    [7, 7, 7, 8, 8, 9, 9, 9],
  ];

  // Tabla B ROSA (Monitor x Teléfono)
  const ROSA_TABLE_B = [
    [1, 1, 1, 2, 3, 4, 5, 6],
    [1, 1, 2, 2, 3, 4, 5, 6],
    [1, 2, 2, 3, 3, 4, 6, 7],
    [2, 2, 3, 3, 4, 5, 6, 8],
    [3, 3, 4, 4, 5, 6, 7, 8],
    [4, 4, 5, 5, 6, 7, 8, 9],
    [5, 5, 6, 7, 8, 8, 9, 9],
  ];

  // Tabla C ROSA (Ratón x Teclado)
  const ROSA_TABLE_C = [
    [1, 1, 1, 2, 3, 4, 5, 6],
    [1, 1, 2, 3, 4, 5, 6, 7],
    [1, 2, 2, 3, 4, 5, 6, 7],
    [2, 3, 3, 3, 5, 6, 7, 8],
    [3, 4, 4, 5, 5, 6, 7, 8],
    [4, 5, 5, 6, 6, 7, 8, 9],
    [5, 6, 6, 7, 7, 8, 8, 9],
  ];

  // Matriz final ROSA (Silla 1..10 x Periféricos/Pantalla 1..10)
  const ROSA_FINAL = [
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    [2, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    [3, 3, 3, 4, 5, 6, 7, 8, 9, 10],
    [4, 4, 4, 4, 5, 6, 7, 8, 9, 10],
    [5, 5, 5, 5, 5, 6, 7, 8, 9, 10],
    [6, 6, 6, 6, 6, 6, 7, 8, 9, 10],
    [7, 7, 7, 7, 7, 7, 7, 8, 9, 10],
    [8, 8, 8, 8, 8, 8, 8, 8, 9, 10],
    [9, 9, 9, 9, 9, 9, 9, 9, 9, 10],
    [10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
  ];

  function calcROSA(p) {
    const durMod = Number(p.duration_mod ?? 1); // -1 (<1h), 0 (1-4h), +1 (>4h)
    const seatHeight = Math.max(1, Number(p.seat_height) || 2); // 1..4
    const seatDepth = Math.max(1, Number(p.seat_depth) || 2); // 1..3
    const armrests = Math.max(1, Number(p.armrests) || 2); // 1..4
    const backrest = Math.max(1, Number(p.backrest) || 2); // 1..4

    const monitor = Math.max(1, Number(p.monitor) || 2); // 1..6
    const phone = Math.max(1, Number(p.phone) || 1); // 1..5
    const mouse = Math.max(1, Number(p.mouse) || 2); // 1..5
    const keyboard = Math.max(1, Number(p.keyboard) || 2); // 1..5

    const sumHD = Math.min(8, Math.max(2, seatHeight + seatDepth));
    const sumAB = Math.min(9, Math.max(2, armrests + backrest));
    const chairRaw = ROSA_TABLE_A[sumHD - 2][sumAB - 2];
    const chairScore = Math.min(10, Math.max(1, chairRaw + durMod));

    const monScore = Math.min(7, Math.max(1, monitor + durMod));
    const phoScore = Math.min(8, Math.max(1, phone + durMod));
    const secB = ROSA_TABLE_B[monScore - 1][phoScore - 1];

    const mouScore = Math.min(7, Math.max(1, mouse + durMod));
    const keyScore = Math.min(8, Math.max(1, keyboard + durMod));
    const secC = ROSA_TABLE_C[mouScore - 1][keyScore - 1];

    const periphScore = ROSA_FINAL[Math.min(10, secB) - 1][Math.min(10, secC) - 1];
    const finalScore = ROSA_FINAL[chairScore - 1][periphScore - 1];

    let cbt = 18;
    let riskText = "Nivel aceptable (1–2): Mobiliario de oficina bien configurado.";
    if (finalScore <= 2) {
      cbt = 16;
    } else if (finalScore <= 4) {
      cbt = finalScore === 3 ? 32 : 45;
      riskText = "Riesgo moderado (3–4): Ajustar elementos puntuados ≥ 2 y vigilar tiempo continuado.";
    } else if (finalScore <= 7) {
      cbt = 52 + (finalScore - 5) * 9;
      riskText = "Riesgo ALTO (≥ 5, umbral crítico Sonne et al.): Rediseño ergonómico prioritario del puesto de oficina.";
    } else {
      cbt = 86;
      riskText = "Riesgo CRÍTICO (8–10): Intervención ergonómica inmediata en silla y periféricos PVD.";
    }

    const semaphore = semaphoreFromScore(cbt);
    return {
      chairScore,
      secB,
      secC,
      periphScore,
      finalScore,
      riskText,
      cbt,
      semaphore,
      summary: `ROSA = ${finalScore} / 10 (Silla=${chairScore}, Monitor/Tel=${secB}, Ratón/Teclado=${secC}) — ${semaphore}`,
    };
  }

  // ==================== 6. EPR (Evaluación Postural Rápida — Cribado Estático) ====================
  const EPR_POSTURES = {
    sentado_normal: { label: "Sentado: espalda erguida y apoyada", scores: [1, 1, 1, 2, 3] },
    sentado_inclinado: { label: "Sentado: tronco inclinado hacia delante", scores: [1, 2, 2, 3, 4] },
    sentado_brazos_alto: { label: "Sentado: brazos por encima de los hombros", scores: [1, 2, 3, 4, 4] },
    pie_normal: { label: "De pie: erguido con brazos junto al cuerpo", scores: [1, 1, 2, 3, 3] },
    pie_brazos_ext: { label: "De pie: brazos extendidos frontalmente", scores: [1, 2, 3, 4, 4] },
    pie_brazos_alto: { label: "De pie: brazos por encima del nivel de hombros", scores: [2, 3, 4, 4, 4] },
    pie_inclinado: { label: "De pie: tronco inclinado (>30°)", scores: [1, 2, 3, 4, 4] },
    pie_muy_inclinado: { label: "De pie: tronco muy inclinado / doblado", scores: [2, 3, 4, 4, 4] },
    arrodillado_cuclillas: { label: "Arrodillado o en cuclillas mantenidas", scores: [2, 3, 4, 4, 4] },
    tumbado_forzado: { label: "Tumbado con brazos elevados / bajo máquina", scores: [2, 3, 4, 4, 4] },
  };

  function calcEPR(p) {
    const postureKey = p.posture || "pie_inclinado";
    const durIdx = Math.min(4, Math.max(0, Number(p.duration_idx ?? 3))); // 0:<30m, 1:30-60m, 2:1-2h, 3:2-4h, 4:>4h
    const microPauses = Boolean(p.micro_pauses);
    const info = EPR_POSTURES[postureKey] || EPR_POSTURES.pie_inclinado;

    let level = info.scores[durIdx];
    if (microPauses && level > 1 && durIdx <= 3) {
      level = Math.max(1, level - 1);
    }

    const durLabels = ["< 30 min", "30 a 60 min", "1 a 2 horas", "2 a 4 horas", "> 4 horas"];
    const levelMap = {
      1: { cbt: 15, text: "Nivel 1 (Carga estática débil): Postura admisible; no requiere método específico salvo quejas." },
      2: { cbt: 36, text: "Nivel 2 (Carga estática moderada): Recomendable introducir micro-pausas o alternancia postural." },
      3: { cbt: 64, text: "Nivel 3 (Carga estática fuerte): Cribado POSITIVO — Aplicar RULA / REBA / OWAS para rediseñar el puesto." },
      4: { cbt: 85, text: "Nivel 4 (Carga estática extrema/nociva): Urgencia alta — Aplicar evaluación específica e intervenir de inmediato." },
    };

    const meta = levelMap[level];
    const semaphore = semaphoreFromScore(meta.cbt);

    return {
      postureLabel: info.label,
      durationLabel: durLabels[durIdx],
      level,
      actionText: meta.text,
      cbt: meta.cbt,
      semaphore,
      summary: `EPR Cribado Estático = Nivel ${level}/4 (${info.label}, ${durLabels[durIdx]}) — ${semaphore}`,
    };
  }

  // ==================== 7. PVD Y TELETRABAJO (RD 488/1997 / ISO 9241) ====================
  function calcPVD(p) {
    const dist = Number(p.dist_cm) || 55;
    const neck = Number(p.neck_deg) || 15;
    const screenOffset = Number(p.screen_top_offset_cm) || 0;
    const legW = Number(p.leg_width_cm) || 65;
    const legH = Number(p.leg_height_cm) || 68;
    const lux = Number(p.lux) || 500;
    const taskType = p.task_type || "mixto_papel_pantalla";
    const glare = Boolean(p.glare);
    const chairOk = Boolean(p.chair_ok);
    const peripheralsOk = Boolean(p.peripherals_ok);
    const breaksOk = Boolean(p.breaks_ok);

    const minLux = taskType === "mixto_papel_pantalla" ? 500 : 300;

    const checks = [
      { name: "Distancia visual ojo-pantalla (40–70 cm)", ok: dist >= 40 && dist <= 70, detail: `${dist} cm`, weight: 12 },
      { name: "Ángulo visual / flexión-giro cervical (0°–25°)", ok: neck >= 0 && neck <= 25, detail: `${neck}°`, weight: 14 },
      { name: "Altura borde superior del monitor (≤ nivel ojos)", ok: screenOffset <= 2 && screenOffset >= -15, detail: `${screenOffset > 0 ? "+" + screenOffset : screenOffset} cm`, weight: 12 },
      { name: "Holgura libre de piernas (≥ 60 cm ancho × ≥ 65 cm alto)", ok: legW >= 60 && legH >= 65, detail: `${legW}×${legH} cm`, weight: 12 },
      { name: `Iluminancia mínima normativa (≥ ${minLux} lux)`, ok: lux >= minLux && lux <= 1000, detail: `${lux} lux`, weight: 12 },
      { name: "Ausencia de reflejos y deslumbramientos directos", ok: !glare, detail: glare ? "Con reflejos" : "Sin reflejos", weight: 12 },
      { name: "Silla pentápoda estable con regulación asiento y lumbar", ok: chairOk, detail: chairOk ? "Conforme" : "Deficiente", weight: 10 },
      { name: "Teclado/ratón independientes + soporte elevador si portátil", ok: peripheralsOk, detail: peripheralsOk ? "Desacoplados" : "Portátil directo", weight: 8 },
      { name: "Pausas periódicas PVD y derecho a desconexión digital", ok: breaksOk, detail: breaksOk ? "Estructuradas" : "Sin pausas", weight: 8 },
    ];

    const compliancePct = checks.reduce((acc, c) => acc + (c.ok ? c.weight : 0), 0);
    const cbt = Math.max(0, 100 - compliancePct);
    const semaphore = semaphoreFromScore(cbt);
    const failed = checks.filter((c) => !c.ok).map((c) => c.name.split("(")[0].trim());

    return {
      checks,
      compliancePct,
      cbt,
      semaphore,
      summary: `Conformidad PVD = ${compliancePct} % (Riesgo CBT=${cbt}/100, ${semaphore})${failed.length ? " — Incumple: " + failed.slice(0, 3).join("; ") : " — Plena conformidad"}`,
    };
  }

  // ==================== 8. ANTROPOMETRÍA PERSONALIZADA (UNE-EN ISO 14738) ====================
  function calcISO14738(p) {
    const stature = Math.min(205, Math.max(142, Number(p.stature_cm) || 168));
    const shoeCm = Number(p.shoe_cm ?? 2.5);
    const fixedDesk = Number(p.desk_fixed_cm) || 74;
    const taskMode = p.task_mode || "pvd";

    const popliteal = Number(p.popliteal_cm) > 25 ? Number(p.popliteal_cm) : Number((stature * 0.252).toFixed(1));
    const elbowSeat = Number(p.elbow_seat_cm) > 15 ? Number(p.elbow_seat_cm) : Number((stature * 0.145).toFixed(1));
    const eyeSeat = Number(p.eye_seat_cm) > 55 ? Number(p.eye_seat_cm) : Number((stature * 0.465).toFixed(1));
    const elbowStand = Number((stature * 0.625 + shoeCm).toFixed(1));
    const armLen = Number((stature * 0.435).toFixed(1));

    const idealSeatHeight = Number((popliteal + shoeCm).toFixed(1));
    let taskOffset = 0;
    if (taskMode === "precision") taskOffset = 7;
    else if (taskMode === "pvd") taskOffset = 1.5;
    else if (taskMode === "ligera") taskOffset = -4;
    else if (taskMode === "pesada") taskOffset = -12;

    const idealDeskSeated = Number((idealSeatHeight + elbowSeat + Math.max(-3, taskOffset)).toFixed(1));
    const idealDeskStanding = Number((elbowStand + taskOffset).toFixed(1));
    const idealMonitorTopSeated = Number((idealSeatHeight + eyeSeat - 2).toFixed(1));

    const diffDesk = Number((fixedDesk - idealDeskSeated).toFixed(1));
    const needsFootrest = diffDesk > 2.5;
    const adjustedSeatForFixedDesk = needsFootrest ? Number((idealSeatHeight + diffDesk).toFixed(1)) : idealSeatHeight;
    const footrestHeight = needsFootrest ? Number(diffDesk.toFixed(1)) : 0;
    const deskTooLow = diffDesk < -2.5;

    const optimalReachCm = Number((armLen * 0.52).toFixed(0));
    const maxReachCm = Number((armLen * 0.78).toFixed(0));

    let cbt = 14;
    if (Math.abs(diffDesk) > 8) cbt = 54;
    else if (Math.abs(diffDesk) > 3) cbt = 32;

    const semaphore = semaphoreFromScore(cbt);
    let diagnosis = "La mesa actual coincide con la antropometría de la persona sin requerir suplementos.";
    if (needsFootrest) {
      diagnosis = `Mesa fija alta (+${diffDesk} cm): elevar asiento a ${adjustedSeatForFixedDesk} cm e instalar REPOSAPIÉS regulable de ${footrestHeight} cm.`;
    } else if (deskTooLow) {
      diagnosis = `Mesa fija demasiado baja (${diffDesk} cm): suplementar tablero ${Math.abs(diffDesk).toFixed(1)} cm o sustituir por mesa regulable.`;
    }

    return {
      stature,
      popliteal,
      elbowSeat,
      eyeSeat,
      idealSeatHeight,
      idealDeskSeated,
      idealDeskStanding,
      idealMonitorTopSeated,
      fixedDesk,
      adjustedSeatForFixedDesk,
      needsFootrest,
      footrestHeight,
      deskTooLow,
      optimalReachCm,
      maxReachCm,
      cbt,
      semaphore,
      diagnosis,
      summary: `Estatura ${stature} cm → Asiento ideal ${idealSeatHeight} cm | Plano sentado ${idealDeskSeated} cm (de pie ${idealDeskStanding} cm) | ${needsFootrest ? "Reposapiés obligatorio: " + footrestHeight + " cm" : deskTooLow ? "Elevar mesa +" + Math.abs(diffDesk).toFixed(1) + " cm" : "Ajuste directo conforme"}`,
    };
  }

  return {
    semaphoreFromScore,
    recommendMethod,
    mapAnglesToScores,
    EPR_POSTURES,
    calcNIOSH,
    calcRULA,
    calcREBA,
    calcOWAS,
    calcROSA,
    calcEPR,
    calcPVD,
    calcISO14738,
  };
})();
