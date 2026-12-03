/**
 * SONOKALMA® — Aplicación Frontend 3-en-1:
 * 1. Software Pizarra Digital / Pantalla Jantoki (PWA Escritorio + Micrófono Real RAM)
 * 2. App Móvil Monitora / Docente (Mando Remoto QR en Pista/Comedor)
 * 3. Página Web Comercial B2B/B2G + Panel Cloud Dirección + Blindaje Anti-Copia
 */
(function () {
  const E = window.SonoKalmaEngine;
  const urlParams = new URLSearchParams(window.location.search);
  const initialMode = urlParams.get("remote") ? "mobile" : "software";

  const processor = E.createAntiSpikeProcessor({ holdLimitSec: 5.0, secondsPerStar: 15 }); // 15s en demo ágil (conmutable a 60s real)

  const state = {
    data: null,
    mode: initialMode, // software | mobile | landing | admin
    adminTab: "analytics", // analytics | convivencia | business | security
    fastStarDemo: true,
    audioSourceMode: "simulator", // simulator | local_mic | remote_satellite
    micActive: false,
    satSelectedNode: "SAT-01",
    satTransmitterMic: false,
    mobileSubTab: "remote", // remote | satellite | convivencia
    calibrationOffset: 0,
    simMode: "calm_jantoki",
    spikePulseFrames: 0,
    screamPulseFrames: 0,
    metrics: {
      instantDb: 56.0,
      sustainedDb: 56.0,
      avgDb: 56.0,
      peakDb: 62.0,
      calmPct: 100,
      zone: "CALMA",
      overThresholdSec: 0,
      holdProgressPct: 0,
      starProgressPct: 0,
      sustainedAlert: false,
      starsEarned: 0,
      spikesIgnored: 0,
      screamEvents: 0,
      lastStimulusKind: "NORMAL",
    },
    waveHistory: new Array(60).fill(54),
    microPausesUsed: 0,
    pauseModal: {
      open: false,
      kind: "respiracion", // respiracion | mimica | congelados
      secondsLeft: 60,
      mimeIndex: 0,
    },
    bizSim: { teachers: 25, schools: 18, caterings: 4, municipalities: 2, monthlyCloudCost: 120 },
    roiCalc: { diningRooms: 6, teachersCount: 35, currentDb: 83 },
    lastCmdTs: 0,
  };

  let audioStream = null;
  let audioCtx = null;
  let analyser = null;
  let timeBuf = null;
  let freqBuf = null;
  let lastSpectralKind = "NORMAL";

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(() => t.classList.remove("show"), 3200);
  }

  async function api(path, method = "GET", body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(path, opts);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  }

  function activeSpace() {
    if (!state.data?.spaces?.length) return null;
    const sid = Number(state.data.live?.active_space_id || 1);
    return state.data.spaces.find((s) => s.id === sid) || state.data.spaces[0];
  }

  // ==================== MICRÓFONO REAL (100% RAM LOCAL, CERO GRABACIÓN) ====================
  async function toggleRealMic(forSatellite = false) {
    if (state.micActive) {
      if (audioStream) audioStream.getTracks().forEach((tr) => tr.stop());
      audioStream = null;
      state.micActive = false;
      state.satTransmitterMic = false;
      if (state.audioSourceMode === "local_mic") state.audioSourceMode = "simulator";
      showToast("Micrófono desconectado.");
      render();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Este navegador no expone micrófono aquí; usa los botones de estímulo en vivo.");
      return;
    }
    try {
      audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      const src = audioCtx.createMediaStreamSource(audioStream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      timeBuf = new Float32Array(analyser.fftSize);
      freqBuf = new Uint8Array(analyser.frequencyBinCount);
      src.connect(analyser);
      state.micActive = true;
      if (forSatellite) {
        state.satTransmitterMic = true;
        showToast(`📡 Emitiendo desde este dispositivo como ${state.satSelectedNode} hacia el Semáforo Remoto.`);
      } else {
        state.audioSourceMode = "local_mic";
        showToast("🎙️ Micrófono Real + Detector Espectral de Gritos (FFT en RAM · 0% grabación de voz).");
      }
      render();
    } catch (err) {
      showToast("Permiso de micrófono no concedido. Puedes probar todo con los botones de estímulo.");
    }
  }

  function sampleCurrentDb() {
    lastSpectralKind = "NORMAL";

    // Modo 1: Semáforo SIN micrófono propio -> recibe el estímulo transferido por los Nodos Micrófono Satélite
    if (state.audioSourceMode === "remote_satellite" && !state.satTransmitterMic) {
      const remDb = Number(state.data?.live?.remote_stimulus_db || 61.5);
      lastSpectralKind = state.data?.live?.remote_stimulus_kind || "NORMAL";
      return remDb + (Math.random() - 0.5) * 1.2;
    }

    // Modo 2: Micrófono físico activo (en pizarra o en móvil actuando como Nodo Satélite)
    if (state.micActive && analyser && timeBuf) {
      analyser.getFloatTimeDomainData(timeBuf);
      if (freqBuf) analyser.getByteFrequencyData(freqBuf);
      let sumSq = 0;
      for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i];
      const rms = Math.sqrt(sumSq / timeBuf.length);
      const dbNow = E.rmsToDecibels(rms, state.calibrationOffset);
      const spec = E.analyzeSpectralStimulus(freqBuf, audioCtx?.sampleRate || 48000, dbNow, state.metrics.instantDb, 0.1);
      lastSpectralKind = spec.eventKind;
      return dbNow;
    }

    // Modo 3: Simulador Acústico
    const jitter = (Math.random() - 0.5) * 2.6;
    if (state.screamPulseFrames > 0) {
      state.screamPulseFrames -= 1;
      lastSpectralKind = "SCREAM_ALERT";
      return 85.8 + jitter;
    }
    if (state.spikePulseFrames > 0) {
      state.spikePulseFrames -= 1;
      return 86.5 + jitter;
    }
    if (state.simMode === "silence") return 43.0 + jitter;
    if (state.simMode === "coop") return 57.5 + jitter;
    if (state.simMode === "loud_sustained") return 82.5 + jitter;
    return 64.0 + jitter;
  }

  // ==================== BUCLE TIEMPO REAL (10 Hz) ====================
  setInterval(() => {
    if (!state.data) return;
    const threshold = Number(state.data.live?.threshold_db || 70);
    const rawDb = sampleCurrentDb();
    const res = processor.step(rawDb, threshold, 0.1, lastSpectralKind);
    state.metrics = res;
    state.waveHistory.push(res.instantDb);
    if (state.waveHistory.length > 60) state.waveHistory.shift();

    if (res.justDetectedScream) {
      E.SoundSynth.playCue("gota");
      showToast("⚡ ¡Detectado GRITO AGUDO / SUBIDA BRUSCA DE TONO! Alerta enviada a monitora de zona.");
    }
    if (res.justTriggeredAlert) {
      E.SoundSynth.playCue(state.data.live?.sound_cue || "cuenco");
      showToast("🔔 Umbral superado > 5 s seguidos: contador en pausa suave.");
    }
    if (res.justEarnedStar) {
      E.SoundSynth.playCue("estrella");
      const nextStars = Number(state.data.live?.group_stars || 0) + 1;
      state.data.live.group_stars = nextStars;
      api("api/live-control", "POST", { group_stars: nextStars, last_db: res.sustainedDb }).catch(() => {});
      showToast("⭐ ¡+1 Estrella Cooperativa ganada por mantener la calma!");
    }

    if (state.mode === "software") updateSoftwareLiveDom();
    if (state.pauseModal.open && state.pauseModal.kind === "congelados") updateFreezeModalDom();
  }, 100);

  // Si este dispositivo actúa como Nodo Micrófono Satélite en vivo, envía su estímulo cada 1.4s al Semáforo sin micro
  setInterval(() => {
    if (!state.data || !state.satTransmitterMic || !state.micActive) return;
    api("api/satellite-telemetry", "POST", {
      node_code: state.satSelectedNode,
      db: state.metrics.instantDb,
      stimulus_kind: state.metrics.lastStimulusKind,
      auto_log_scream: state.metrics.lastStimulusKind !== "NORMAL",
    }).catch(() => {});
  }, 1400);

  // Sincronización cada 2.0s entre Nodos Satélite, App Móvil Monitora y Pantalla del Semáforo
  setInterval(async () => {
    if (!state.data) return;
    try {
      const sync = await api("api/live-poll");
      const prevStars = state.data.live?.group_stars;
      state.data.live = sync.live;
      state.data.tables = sync.tables;
      if (sync.satellite_nodes) state.data.satellite_nodes = sync.satellite_nodes;

      const pcmd = sync.live?.pending_command;
      if (pcmd && pcmd.ts > state.lastCmdTs) {
        state.lastCmdTs = pcmd.ts;
        api("api/live-control", "POST", { ack_command: true }).catch(() => {});
        if (pcmd.cmd === "chime") {
          E.SoundSynth.playCue(sync.live.sound_cue || "cuenco");
          showToast("📱 Mando Monitora: Cuenco Tibetano activado en sala");
        } else if (pcmd.cmd.startsWith("pause_")) {
          openMicroPause(pcmd.cmd.replace("pause_", ""));
        }
      }
      if (state.mode === "software" && sync.live.visual_world === "mesas") {
        renderTablesGridOnly();
      }
      if (prevStars !== sync.live.group_stars && state.mode === "software") {
        updateSoftwareLiveDom();
      }
    } catch (_) {}
  }, 2200);

  // Temporizador de Micro-Pausa de 60 segundos
  setInterval(() => {
    if (!state.pauseModal.open) return;
    if (state.pauseModal.kind === "congelados" && state.metrics.instantDb > 55) {
      // En "Congelados Acústicos", si hay ruido el reloj se congela un instante
      return;
    }
    state.pauseModal.secondsLeft -= 1;
    if (state.pauseModal.secondsLeft <= 0) {
      closeMicroPause(true);
    } else {
      const timerEl = document.getElementById("pauseCountdownVal");
      if (timerEl) timerEl.textContent = `${state.pauseModal.secondsLeft}s`;
      const breathEl = document.getElementById("breathCircleEl");
      if (breathEl) {
        const cycle = (60 - state.pauseModal.secondsLeft) % 10;
        if (cycle < 4) {
          breathEl.style.transform = "scale(1.28)";
          breathEl.textContent = "🌬️ Inspira suave...";
        } else if (cycle < 6) {
          breathEl.style.transform = "scale(1.28)";
          breathEl.textContent = "✨ Mantén el aire...";
        } else {
          breathEl.style.transform = "scale(0.82)";
          breathEl.textContent = "🍃 Suelta despacio...";
        }
      }
    }
  }, 1000);

  function openMicroPause(kind) {
    state.pauseModal.open = true;
    state.pauseModal.kind = kind || "respiracion";
    state.pauseModal.secondsLeft = 60;
    state.pauseModal.mimeIndex = Math.floor(Math.random() * E.MIME_CHALLENGES.length);
    state.microPausesUsed += 1;
    E.SoundSynth.playCue("cuenco");
    renderMicroPauseModal();
  }

  function closeMicroPause(completed) {
    state.pauseModal.open = false;
    const modal = document.getElementById("microPauseModal");
    if (modal) modal.style.display = "none";
    if (completed) {
      E.SoundSynth.playCue("estrella");
      state.simMode = "coop";
      showToast("✨ ¡Vuelta a la calma completada! El grupo gana +2 Estrellas extra.");
      const nextStars = Number(state.data.live?.group_stars || 0) + 2;
      state.data.live.group_stars = nextStars;
      api("api/live-control", "POST", { group_stars: nextStars }).catch(() => {});
      render();
    }
  }

  function renderMicroPauseModal() {
    const modal = document.getElementById("microPauseModal");
    if (!state.pauseModal.open) {
      modal.style.display = "none";
      return;
    }
    modal.style.display = "flex";
    const k = state.pauseModal.kind;

    modal.innerHTML = `
      <div style="max-width:680px; width:100%;">
        <div style="display:flex; justify-content:center; gap:8px; margin-bottom:16px; flex-wrap:wrap;">
          <button class="eco-pill ${k === "respiracion" ? "active" : ""}" data-pk="respiracion">🌬️ Respiración Guiada 4-2-4</button>
          <button class="eco-pill ${k === "mimica" ? "active" : ""}" data-pk="mimica">🤫 Reto Mímica en Silencio</button>
          <button class="eco-pill ${k === "congelados" ? "active" : ""}" data-pk="congelados">🧊 Estatuas Acústicas</button>
        </div>

        <div style="font-size:54px; font-weight:900; color:#5eead4;" id="pauseCountdownVal">${state.pauseModal.secondsLeft}s</div>
        <h2 style="font-size:26px; margin:6px 0 12px;">Micro-Pausa Cooperativa de Vuelta a la Calma</h2>

        ${
          k === "respiracion"
            ? `
          <p style="color:#cbd5e1; font-size:16px;">Sigue la esfera con tu respiración en completo silencio:</p>
          <div class="breath-circle" id="breathCircleEl">🌬️ Inspira suave...</div>
        `
            : k === "mimica"
            ? `
          <div style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); border-radius:18px; padding:26px; margin:20px 0;">
            <div style="font-size:13px; color:#5eead4; font-weight:800; text-transform:uppercase;">Reto Cooperativo Sin Voz</div>
            <div style="font-size:24px; font-weight:800; margin:12px 0;" id="mimeChallengeText">
              ${esc(E.MIME_CHALLENGES[state.pauseModal.mimeIndex])}
            </div>
            <button type="button" class="btn btn-amber" id="btnNextMime">🎲 Otro reto de mímica</button>
          </div>
        `
            : `
          <div style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); border-radius:18px; padding:24px; margin:20px 0;">
            <p style="font-size:17px; margin-bottom:12px;">
              ¡El reloj <strong>solo descuenta segundos cuando toda la sala baja de 55 dB</strong>! Si hay ruido, nos quedamos congelados:
            </p>
            <div id="freezeLiveStatus" style="font-size:22px; font-weight:900; color:#4ade80;">
              Midiendo silencio de la sala...
            </div>
          </div>
        `
        }

        <div style="margin-top:16px; display:flex; justify-content:center; gap:12px;">
          <button type="button" class="btn btn-primary" id="btnFinishPauseBonus">✓ Completar con éxito (+2 ⭐)</button>
          <button type="button" class="btn btn-outline" id="btnCancelPause" style="background:transparent; color:#fff;">Cerrar</button>
        </div>
      </div>
    `;

    modal.querySelectorAll("[data-pk]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pauseModal.kind = b.getAttribute("data-pk");
        renderMicroPauseModal();
      });
    });
    modal.querySelector("#btnNextMime")?.addEventListener("click", () => {
      state.pauseModal.mimeIndex = (state.pauseModal.mimeIndex + 1) % E.MIME_CHALLENGES.length;
      renderMicroPauseModal();
    });
    modal.querySelector("#btnFinishPauseBonus").addEventListener("click", () => closeMicroPause(true));
    modal.querySelector("#btnCancelPause").addEventListener("click", () => closeMicroPause(false));
  }

  function updateFreezeModalDom() {
    const el = document.getElementById("freezeLiveStatus");
    if (!el) return;
    const db = state.metrics.instantDb;
    if (db <= 55) {
      el.style.color = "#4ade80";
      el.textContent = `✅ ¡Silencio genial (${db} dB)! El reloj avanza...`;
    } else {
      el.style.color = "#f87171";
      el.textContent = `🧊 ¡Reloj CONGELADO (${db} dB)! Bajad la voz por debajo de 55 dB...`;
    }
  }

  // ==================== CARA 1: SOFTWARE DE PIZARRA DIGITAL / PANTALLA JANTOKI ====================
  function renderSoftwareMode(vp) {
    const d = state.data;
    const lv = d.live;
    const sp = activeSpace();
    const m = state.metrics;

    vp.innerHTML = `
      <div class="container">
        <!-- Cabecera de Sala, Micrófono Real y Simulador Acústico -->
        <div class="card no-print" style="padding:14px 18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div>
                <div style="font-size:11px; font-weight:800; color:var(--teal); text-transform:uppercase;">💻 Software de Pizarra Digital / Pantalla Comedor</div>
                <select id="spaceSelect" style="font-weight:800; min-width:290px; margin-top:2px;">
                  ${d.spaces
                    .map((s) => `<option value="${s.id}" ${s.id === sp?.id ? "selected" : ""}>${esc(s.name)} (${s.students_count} alum.)</option>`)
                    .join("")}
                </select>
              </div>

              <div>
                <div style="font-size:11px; font-weight:700; color:var(--muted);">Momento / Umbral (dB)</div>
                <div style="display:flex; gap:5px; margin-top:2px; flex-wrap:wrap;">
                  ${Object.values(E.CONTEXT_PRESETS)
                    .map(
                      (pr) => `
                    <button type="button" class="btn ${lv.context_key === pr.key ? "btn-dark" : "btn-outline"}" data-ctx="${pr.key}" style="padding:6px 10px; font-size:12px;">
                      ${pr.label} (${pr.thresholdDb} dB)
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <button type="button" class="btn ${state.audioSourceMode === "remote_satellite" ? "btn-sky" : "btn-outline"}" id="btnRemoteSatMode" title="El Semáforo funciona en una TV/pantalla SIN micrófono recibiendo el estímulo de móviles/nodos remotos">
                📡 ${state.audioSourceMode === "remote_satellite" ? "Receptor Nodos Satélite ACTIVO" : "Modo Semáforo SIN Micro (Nodos Remotos)"}
              </button>
              <button type="button" class="btn ${state.micActive && state.audioSourceMode === "local_mic" ? "btn-amber" : "btn-primary"}" id="btnMicToggle">
                ${state.micActive && state.audioSourceMode === "local_mic" ? "🎙️ Micro Local + FFT Gritos (Parar)" : "🎙️ Micro Local + Detector Gritos"}
              </button>
              <button type="button" class="btn btn-outline" id="btnSaveSession" title="Guardar métricas actuales en el historial del centro">
                💾 Guardar Sesión
              </button>
            </div>
          </div>

          <!-- Barra de prueba rápida / calibración / fuente remota -->
          <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:12px;">
            ${
              state.audioSourceMode === "remote_satellite"
                ? `
              <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                <strong style="color:#0284c7;">📡 Semáforo operando SIN micrófono local — Recibiendo estímulo inalámbrico desde:</strong>
                <code style="background:#e0f2fe; color:#075985; padding:3px 8px; border-radius:6px; font-weight:800;" id="remoteNodeActiveLbl">${esc(lv.remote_source_node || "SAT-01")} (${lv.remote_stimulus_db || 61.5} dB)</code>
                <button type="button" class="btn btn-outline" id="btnJumpSatPhone" style="padding:3px 9px; font-size:11.5px;">📱 Ir a enviar estímulo desde un Nodo Móvil →</button>
              </div>
            `
                : state.micActive
                ? `
              <div style="display:flex; align-items:center; gap:10px;">
                <strong style="color:#16a34a;">● Captando sonido y espectro FFT de gritos en RAM (0% grabación de voz):</strong>
                <span>Calibración micro: <strong>${state.calibrationOffset >= 0 ? "+" : ""}${state.calibrationOffset} dB</strong></span>
                <input type="range" id="calSlider" min="-15" max="15" value="${state.calibrationOffset}" style="width:130px;" />
              </div>
            `
                : `
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <strong>🎛️ Simulador Acústico:</strong>
                <button type="button" class="btn ${state.simMode === "silence" ? "btn-sky" : "btn-outline"}" data-sim="silence" style="padding:4px 9px; font-size:11.5px;">🤫 Silencio (43 dB)</button>
                <button type="button" class="btn ${state.simMode === "coop" ? "btn-sky" : "btn-outline"}" data-sim="coop" style="padding:4px 9px; font-size:11.5px;">💬 Equipo (58 dB)</button>
                <button type="button" class="btn ${state.simMode === "calm_jantoki" ? "btn-sky" : "btn-outline"}" data-sim="calm_jantoki" style="padding:4px 9px; font-size:11.5px;">🍽️ Jantoki (64 dB)</button>
                <button type="button" class="btn btn-outline" id="btnCutlerySpike" style="padding:4px 9px; font-size:11.5px; border-color:#f59e0b;">🥄 Cubierto 1s (Ignora)</button>
                <button type="button" class="btn btn-outline" id="btnScreamSim" style="padding:4px 9px; font-size:11.5px; border-color:#dc2626; color:#b91c1c;">⚡ Grito Agudo / Conflicto</button>
                <button type="button" class="btn ${state.simMode === "loud_sustained" ? "btn-amber" : "btn-outline"}" data-sim="loud_sustained" style="padding:4px 9px; font-size:11.5px;">📢 Bullicio >82 dB</button>
              </div>
            `
            }
            <div style="display:flex; align-items:center; gap:8px;">
              <label style="cursor:pointer;"><input type="checkbox" id="chkFastStars" ${state.fastStarDemo ? "checked" : ""} /> ⚡ Demo rápida (1 ⭐ / 15 s)</label>
            </div>
          </div>
        </div>

        <!-- PANTALLA GRANDE GAMIFICADA PROYECTADA EN PIZARRA / COMEDOR -->
        <div class="stage-frame">
          <!-- Selector de Mundo Visual + Barra de Recompensa Colectiva -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" class="eco-pill ${lv.visual_world === "globo" ? "active" : ""}" data-world="globo">🎈 Mundo Globo Aerostático</button>
              <button type="button" class="eco-pill ${lv.visual_world === "bosque" ? "active" : ""}" data-world="bosque">🦊 Bosque Mágico (3–6 años)</button>
              <button type="button" class="eco-pill ${lv.visual_world === "semaforo" ? "active" : ""}" data-world="semaforo">🚦 Semáforo Pro + Onda</button>
              <button type="button" class="eco-pill ${lv.visual_world === "mesas" ? "active" : ""}" data-world="mesas">🍽️ Competición 6 Mesas Jantoki</button>
            </div>

            <div style="display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.1); padding:7px 14px; border-radius:999px;">
              <span style="font-size:13px;">🏆 Reto: <strong>${esc(lv.active_reward)}</strong></span>
              <span style="background:#f59e0b; color:#0f172a; font-weight:900; padding:3px 10px; border-radius:999px; font-size:13.5px;" id="liveStarsCounter">
                ⭐ ${lv.group_stars} / ${lv.reward_goal_stars}
              </span>
            </div>
          </div>

          <!-- Cuerpo central: Escena Visual + Lectura Acústica lateral -->
          <div style="display:grid; grid-template-columns: 1fr 310px; gap:18px; align-items:stretch;">
            <!-- Lienzo del mundo elegido -->
            <div id="visualWorldContainer" style="background:rgba(2,6,23,0.42); border:1px solid rgba(255,255,255,0.14); border-radius:16px; padding:16px; min-height:330px; display:flex; flex-direction:column; justify-content:center;">
              ${renderVisualWorldInner(lv.visual_world)}
            </div>

            <!-- Panel derecho de lectura acústica y filtro anti-picos -->
            <div style="background:rgba(15,23,42,0.75); border:1px solid rgba(255,255,255,0.14); border-radius:16px; padding:16px; display:flex; flex-direction:column; justify-content:space-between;">
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                  <span style="font-size:12px; color:#94a3b8; font-weight:700;">NIVEL SOSTENIDO SALA</span>
                  <span class="zone-pill zone-${m.zone}" id="liveZoneBadge">${m.zone === "CALMA" ? "🟢 EN CALMA" : m.zone === "ATENCION" ? "🟡 MURMULLO ALTO" : "🔴 SOBRE UMBRAL"}</span>
                </div>

                <div style="display:flex; align-items:baseline; gap:10px; margin-bottom:10px;">
                  <div class="db-badge-giant" id="liveDbVal">${m.sustainedDb.toFixed(1)}</div>
                  <div style="font-size:15px; color:#cbd5e1;">dB <span style="font-size:12px; color:#94a3b8;">/ límite <strong id="liveThresholdLbl">${lv.threshold_db} dB</strong></span></div>
                </div>

                <div style="margin-bottom:12px;">
                  <label style="font-size:11.5px; color:#cbd5e1; display:flex; justify-content:space-between;">
                    <span>Ajustar Umbral Máximo:</span>
                    <strong><span id="sliderThrVal">${lv.threshold_db}</span> dB</strong>
                  </label>
                  <input type="range" id="thresholdSlider" min="42" max="82" value="${lv.threshold_db}" style="width:100%; margin-top:4px;" />
                </div>

                <!-- Barra de Progreso hacia la próxima Estrella -->
                <div style="margin-bottom:12px;">
                  <div style="display:flex; justify-content:space-between; font-size:11.5px; color:#a7f3d0; margin-bottom:4px;">
                    <span>⭐ Progreso próxima estrella</span>
                    <span id="starProgTxt">${Math.round(m.starProgressPct)}%</span>
                  </div>
                  <div style="height:9px; background:rgba(255,255,255,0.12); border-radius:99px; overflow:hidden;">
                    <div id="starProgBar" style="height:100%; width:${m.starProgressPct}%; background:linear-gradient(90deg,#34d399,#fbbf24); transition:width 0.15s;"></div>
                  </div>
                </div>

                <!-- Filtro Anti-Picos de 5 segundos -->
                <div style="background:rgba(255,255,255,0.06); border-radius:10px; padding:10px; font-size:11.5px;">
                  <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                    <span>🛡️ Filtro Anti-Picos (5 s):</span>
                    <span id="holdTimerTxt">${m.overThresholdSec} / 5.0 s</span>
                  </div>
                  <div style="height:7px; background:rgba(255,255,255,0.12); border-radius:99px; overflow:hidden; margin-bottom:6px;">
                    <div id="holdProgBar" style="height:100%; width:${m.holdProgressPct}%; background:#ef4444; transition:width 0.12s;"></div>
                  </div>
                  <div style="color:#94a3b8;">Picos breves ignorados (cubiertos): <strong style="color:#fff;" id="spikesIgnoredVal">${m.spikesIgnored}</strong></div>
                  <div style="color:#fca5a5; margin-top:3px;">⚡ Gritos agudos / subidas bruscas: <strong style="color:#fde047;" id="screamEventsVal">${m.screamEvents || 0}</strong></div>
                </div>
              </div>

              <!-- Sonido amable y botón directo Vuelta a la Calma -->
              <div style="margin-top:14px; padding-top:12px; border-top:1px solid rgba(255,255,255,0.12);">
                <div style="display:flex; gap:6px; align-items:center; margin-bottom:8px;">
                  <select id="soundCueSelect" style="background:#0f172a; color:#fff; border-color:#334155; font-size:12px; padding:6px;">
                    <option value="cuenco" ${lv.sound_cue === "cuenco" ? "selected" : ""}>🔔 Aviso: Cuenco Tibetano (432 Hz)</option>
                    <option value="gota" ${lv.sound_cue === "gota" ? "selected" : ""}>💧 Aviso: Gota de Agua Zen</option>
                    <option value="silencio_visual" ${lv.sound_cue === "silencio_visual" ? "selected" : ""}>👁️ Solo Visual (TEA / Hipersens.)</option>
                  </select>
                  <button type="button" class="btn btn-outline" id="btnTestChime" style="padding:6px 10px; font-size:12px; background:rgba(255,255,255,0.1); color:#fff;" title="Escuchar sonido suave">▶</button>
                </div>

                <button type="button" class="btn btn-amber" id="btnLaunchCalm60" style="width:100%;">
                  🧘 Micro-Pausa Vuelta a la Calma (60 s)
                </button>
              </div>
            </div>
          </div>

          <!-- Sugerencia automática cuando hay zona roja sostenida -->
          <div id="redZoneSuggestionBanner" style="display:${m.sustainedAlert ? "flex" : "none"}; margin-top:14px; background:#7f1d1d; border:1px solid #f87171; border-radius:12px; padding:12px 16px; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <strong>💡 Copiloto Pedagógico:</strong> Se detecta ruido sostenido por encima del umbral. En vez de alzar la voz, resetea el grupo en 60 segundos:
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-amber" data-quick-pause="respiracion">🌬️ Respiración 60s</button>
              <button type="button" class="btn btn-primary" data-quick-pause="congelados">🧊 Juego Congelados</button>
              <button type="button" class="btn btn-outline" data-quick-pause="mimica" style="color:#0f172a;">🤫 Mímica</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind events
    vp.querySelector("#btnRemoteSatMode").addEventListener("click", () => {
      if (state.audioSourceMode === "remote_satellite") {
        state.audioSourceMode = "simulator";
        showToast("Semáforo vuelto al modo local.");
      } else {
        if (state.micActive) toggleRealMic(false);
        state.audioSourceMode = "remote_satellite";
        showToast("📡 Modo Semáforo SIN Micrófono activado: recibiendo estímulo inalámbrico de los Nodos Satélite.");
      }
      render();
    });

    vp.querySelector("#btnJumpSatPhone")?.addEventListener("click", () => {
      state.mobileSubTab = "satellite";
      switchMode("mobile");
    });

    vp.querySelector("#btnMicToggle").addEventListener("click", () => toggleRealMic(false));
    vp.querySelector("#calSlider")?.addEventListener("input", (e) => {
      state.calibrationOffset = Number(e.target.value);
      render();
    });

    vp.querySelectorAll("[data-sim]").forEach((b) => {
      b.addEventListener("click", () => {
        state.simMode = b.getAttribute("data-sim");
        render();
      });
    });

    vp.querySelector("#btnCutlerySpike")?.addEventListener("click", () => {
      state.spikePulseFrames = 8;
      showToast("🥄 Simulando caída puntual de cubierto (0,8 s a 86 dB): el filtro NO pausa las estrellas.");
    });

    vp.querySelector("#btnScreamSim")?.addEventListener("click", async () => {
      state.screamPulseFrames = 14;
      await api("api/satellite-telemetry", "POST", {
        node_code: "SAT-01",
        db: 85.8,
        stimulus_kind: "SCREAM_ALERT",
        auto_log_scream: true,
      });
      state.data = await api("api/state");
      showToast("⚡ Detectado GRITO AGUDO (1.5–3.8 kHz): transferido al Semáforo y registrado anónimamente como alerta de zona.");
    });

    vp.querySelector("#chkFastStars").addEventListener("change", (e) => {
      state.fastStarDemo = e.target.checked;
      processor.setConfig({ secondsPerStar: state.fastStarDemo ? 15 : 60 });
      showToast(state.fastStarDemo ? "Modo Demo Rápido: 1 Estrella cada 15 s en calma." : "Modo Aula Real: 1 Estrella cada 60 s en calma.");
    });

    vp.querySelector("#spaceSelect").addEventListener("change", async (e) => {
      const sid = Number(e.target.value);
      const chosen = d.spaces.find((s) => s.id === sid);
      state.data = await api("api/live-control", "POST", {
        active_space_id: sid,
        threshold_db: chosen ? chosen.default_threshold_db : 70,
      });
      render();
    });

    vp.querySelectorAll("[data-ctx]").forEach((b) => {
      b.addEventListener("click", async () => {
        const key = b.getAttribute("data-ctx");
        const pr = E.CONTEXT_PRESETS[key];
        state.data = await api("api/live-control", "POST", {
          context_key: key,
          threshold_db: pr.thresholdDb,
        });
        render();
      });
    });

    vp.querySelectorAll("[data-world]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.data = await api("api/live-control", "POST", { visual_world: b.getAttribute("data-world") });
        render();
      });
    });

    vp.querySelector("#thresholdSlider").addEventListener("input", async (e) => {
      const val = Number(e.target.value);
      state.data.live.threshold_db = val;
      vp.querySelector("#sliderThrVal").textContent = val;
      vp.querySelector("#liveThresholdLbl").textContent = `${val} dB`;
      api("api/live-control", "POST", { threshold_db: val }).catch(() => {});
    });

    vp.querySelector("#soundCueSelect").addEventListener("change", async (e) => {
      state.data = await api("api/live-control", "POST", { sound_cue: e.target.value });
    });

    vp.querySelector("#btnTestChime").addEventListener("click", () => {
      E.SoundSynth.playCue(state.data.live.sound_cue || "cuenco");
    });

    vp.querySelector("#btnLaunchCalm60").addEventListener("click", () => openMicroPause("respiracion"));
    vp.querySelectorAll("[data-quick-pause]").forEach((b) => {
      b.addEventListener("click", () => openMicroPause(b.getAttribute("data-quick-pause")));
    });

    vp.querySelector("#btnSaveSession").addEventListener("click", async () => {
      const spCur = activeSpace();
      state.data = await api("api/sessions", "POST", {
        space_id: spCur?.id || 1,
        day_label: "Hoy (En vivo)",
        slot_label: E.CONTEXT_PRESETS[state.data.live.context_key]?.label || "Sesión Acústica",
        duration_min: Math.max(5, Math.round(processor.state.totalElapsedSec / 60) || 25),
        avg_db: state.metrics.avgDb,
        peak_db: state.metrics.peakDb,
        calm_pct: state.metrics.calmPct,
        stars_earned: state.data.live.group_stars,
        micro_pauses_used: state.microPausesUsed,
      });
      showToast("✅ Sesión guardada en el Historial del Centro. Puedes verla en '4. Panel Dirección e Informes'.");
    });

    bindTableButtons(vp);
    updateSoftwareLiveDom();
  }

  function renderVisualWorldInner(world) {
    if (world === "globo") {
      return `
        <div style="text-align:center;">
          <svg viewBox="0 0 680 280" style="width:100%; max-height:285px;">
            <defs>
              <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0284c7"/>
                <stop offset="100%" stop-color="#bae6fd"/>
              </linearGradient>
            </defs>
            <rect width="680" height="280" rx="14" fill="url(#skyGrad)"/>
            <!-- Nubes suaves -->
            <g fill="rgba(255,255,255,0.78)">
              <ellipse cx="120" cy="75" rx="55" ry="22"/>
              <ellipse cx="150" cy="68" rx="40" ry="20"/>
              <ellipse cx="530" cy="95" rx="62" ry="24"/>
              <ellipse cx="565" cy="86" rx="42" ry="18"/>
            </g>
            <!-- Colinas verdes inferiores -->
            <path d="M0 250 Q170 205 340 245 T680 240 L680 280 L0 280 Z" fill="#15803d"/>
            <!-- Globo aerostático animado según nivel de calma -->
            <g id="svgBalloonGroup" transform="translate(340, 115)">
              <ellipse cx="0" cy="-22" rx="46" ry="54" fill="#f97316" stroke="#fff" stroke-width="3"/>
              <path d="M-22 -70 Q-8 -22 -14 28 M22 -70 Q8 -22 14 28" fill="none" stroke="#fde047" stroke-width="5"/>
              <line x1="-16" y1="30" x2="-10" y2="48" stroke="#fef3c7" stroke-width="2.5"/>
              <line x1="16" y1="30" x2="10" y2="48" stroke="#fef3c7" stroke-width="2.5"/>
              <rect x="-14" y="48" width="28" height="20" rx="5" fill="#78350f" stroke="#fde68a" stroke-width="2"/>
            </g>
            <text x="20" y="32" fill="#ffffff" font-size="14" font-weight="800" id="balloonStatusCaption">
              🎈 Cuanta más calma hay en la sala, más alto vuela nuestro globo entre las estrellas
            </text>
          </svg>
        </div>
      `;
    }

    if (world === "bosque") {
      return `
        <div style="text-align:center;">
          <svg viewBox="0 0 680 280" style="width:100%; max-height:285px;">
            <rect width="680" height="280" rx="14" fill="#064e3b"/>
            <!-- Árboles de fondo -->
            <polygon points="90,45 35,210 145,210" fill="#065f46"/>
            <polygon points="580,40 520,215 640,215" fill="#065f46"/>
            <polygon points="210,70 165,215 255,215" fill="#047857"/>
            <rect y="205" width="680" height="75" rx="8" fill="#166534"/>
            <!-- Animales amigos que salen cuando hay silencio/calma y se esconden si hay gritos -->
            <g id="forestAnimalsGroup" style="transition: opacity 0.4s, transform 0.4s;">
              <text x="155" y="195" font-size="48">🦌</text>
              <text x="315" y="205" font-size="46">🦊</text>
              <text x="465" y="198" font-size="42">🐰</text>
              <text x="560" y="105" font-size="34">🦉</text>
              <text x="260" y="115" font-size="28">🦋</text>
              <text x="410" y="100" font-size="26">✨</text>
            </g>
            <text x="20" y="32" fill="#a7f3d0" font-size="14" font-weight="800" id="forestCaption">
              🦊 ¡Silencio mágico! Los animales del bosque han salido a acompañarnos
            </text>
          </svg>
        </div>
      `;
    }

    if (world === "semaforo") {
      return `
        <div style="display:grid; grid-template-columns: 120px 1fr; gap:18px; align-items:center;">
          <div style="background:#020617; padding:14px; border-radius:22px; border:3px solid #334155; display:grid; gap:12px; justify-items:center;">
            <div id="lampRed" style="width:64px; height:64px; border-radius:50%; background:#450a0a; transition:all 0.2s;"></div>
            <div id="lampAmber" style="width:64px; height:64px; border-radius:50%; background:#451a03; transition:all 0.2s;"></div>
            <div id="lampGreen" style="width:64px; height:64px; border-radius:50%; background:#22c55e; box-shadow:0 0 28px #22c55e; transition:all 0.2s;"></div>
          </div>
          <div>
            <div style="font-size:14px; font-weight:800; color:#cbd5e1; margin-bottom:8px;">
              Onda Acústica en Tiempo Real (Línea punteada = Umbral permitido)
            </div>
            <canvas id="waveCanvas" width="490" height="205" style="width:100%; background:#020617; border-radius:12px; border:1px solid #334155;"></canvas>
          </div>
        </div>
      `;
    }

    // Mundo 4: Competición Cooperativa Multi-Mesa Jantoki (6 mesas simultáneas)
    return `<div id="jantokiTablesContainer">${renderTablesGridHtml()}</div>`;
  }

  function renderTablesGridHtml() {
    const tables = state.data?.tables || [];
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:13.5px; font-weight:800; color:#a7f3d0;">
          🍽️ Marcador en Vivo por Mesas/Filas del Jantoki (Sincronizado con el Móvil de las Monitoras)
        </span>
      </div>
      <div class="grid-tables">
        ${tables
          .map(
            (tb) => `
          <div style="background:#ffffff; color:#0f172a; border-radius:12px; padding:12px; border-top:6px solid ${esc(tb.color_hex)};">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:13.5px;">${esc(tb.name)}</strong>
              <span style="background:${esc(tb.bg_soft)}; color:${esc(tb.color_hex)}; font-weight:900; padding:2px 9px; border-radius:99px; font-size:13px;">
                ⭐ ${tb.stars}
              </span>
            </div>
            <div style="font-size:11.5px; color:#475569; margin:6px 0 10px;">${esc(tb.status_note)}</div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-primary" data-tb-star="${tb.id}" style="flex:1; padding:5px 8px; font-size:11.5px;">+1 ⭐ Calma</button>
              <button type="button" class="btn btn-outline" data-tb-warn="${tb.id}" style="padding:5px 8px; font-size:11.5px;">Aviso (${tb.warnings})</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderTablesGridOnly() {
    const box = document.getElementById("jantokiTablesContainer");
    if (!box) return;
    box.innerHTML = renderTablesGridHtml();
    bindTableButtons(box);
  }

  function bindTableButtons(rootEl) {
    rootEl.querySelectorAll("[data-tb-star]").forEach((b) => {
      b.addEventListener("click", async () => {
        E.SoundSynth.playCue("estrella");
        state.data = await api("api/table-score", "POST", { table_id: Number(b.getAttribute("data-tb-star")), delta_stars: 1 });
        render();
      });
    });
    rootEl.querySelectorAll("[data-tb-warn]").forEach((b) => {
      b.addEventListener("click", async () => {
        E.SoundSynth.playCue("gota");
        state.data = await api("api/table-score", "POST", { table_id: Number(b.getAttribute("data-tb-warn")), delta_warnings: 1 });
        render();
      });
    });
  }

  function updateSoftwareLiveDom() {
    const m = state.metrics;
    const lv = state.data?.live;
    if (!lv) return;

    const dbEl = document.getElementById("liveDbVal");
    if (dbEl) dbEl.textContent = m.sustainedDb.toFixed(1);

    const zEl = document.getElementById("liveZoneBadge");
    if (zEl) {
      zEl.className = `zone-pill zone-${m.zone}`;
      zEl.textContent = m.zone === "CALMA" ? "🟢 EN CALMA" : m.zone === "ATENCION" ? "🟡 MURMULLO ALTO" : "🔴 SOBRE UMBRAL";
    }

    const stCounter = document.getElementById("liveStarsCounter");
    if (stCounter) stCounter.textContent = `⭐ ${lv.group_stars} / ${lv.reward_goal_stars}`;

    const sBar = document.getElementById("starProgBar");
    const sTxt = document.getElementById("starProgTxt");
    if (sBar) sBar.style.width = `${m.starProgressPct}%`;
    if (sTxt) sTxt.textContent = `${Math.round(m.starProgressPct)}%`;

    const hBar = document.getElementById("holdProgBar");
    const hTxt = document.getElementById("holdTimerTxt");
    if (hBar) hBar.style.width = `${m.holdProgressPct}%`;
    if (hTxt) hTxt.textContent = `${m.overThresholdSec.toFixed(1)} / 5.0 s`;

    const spk = document.getElementById("spikesIgnoredVal");
    if (spk) spk.textContent = String(m.spikesIgnored);

    const scrEl = document.getElementById("screamEventsVal");
    if (scrEl) scrEl.textContent = String(m.screamEvents || 0);

    const remLbl = document.getElementById("remoteNodeActiveLbl");
    if (remLbl && lv.remote_source_node) {
      remLbl.textContent = `${lv.remote_source_node} (${lv.remote_stimulus_db} dB)`;
    }

    const redBan = document.getElementById("redZoneSuggestionBanner");
    if (redBan) redBan.style.display = m.sustainedAlert ? "flex" : "none";

    // Animar Globo Aerostático
    const balloon = document.getElementById("svgBalloonGroup");
    if (balloon) {
      const diff = lv.threshold_db - m.sustainedDb; // positivo = en calma -> sube (y menor)
      const yPos = Math.max(72, Math.min(195, 145 - diff * 3.2));
      balloon.setAttribute("transform", `translate(340, ${yPos.toFixed(1)})`);
      const cap = document.getElementById("balloonStatusCaption");
      if (cap) {
        cap.textContent =
          m.zone === "CALMA"
            ? "🎈 ¡Vuelo alto y sereno! Seguid así para ganar la próxima estrella"
            : m.zone === "ATENCION"
            ? "🌤️ Cuidado, el globo empieza a perder altura... bajemos un poquito el tono"
            : "🔻 ¡Mucho ruido! El globo aterriza hasta que recuperemos la calma";
      }
    }

    // Animar Bosque Mágico
    const animals = document.getElementById("forestAnimalsGroup");
    if (animals) {
      animals.style.opacity = m.zone === "EXCESO" ? "0.15" : m.zone === "ATENCION" ? "0.65" : "1";
      animals.style.transform = m.zone === "EXCESO" ? "translateY(28px)" : "translateY(0px)";
      const fCap = document.getElementById("forestCaption");
      if (fCap) {
        fCap.textContent =
          m.zone === "EXCESO"
            ? "🌿 ¡Shhh! Los animales se han escondido tras los arbustos por el ruido..."
            : "🦊 ¡Qué bien! El bosque está tranquilo y todos los animales nos acompañan";
      }
    }

    // Animar Semáforo + Onda
    const lR = document.getElementById("lampRed");
    const lA = document.getElementById("lampAmber");
    const lG = document.getElementById("lampGreen");
    if (lR && lA && lG) {
      lR.style.background = m.zone === "EXCESO" ? "#ef4444" : "#450a0a";
      lR.style.boxShadow = m.zone === "EXCESO" ? "0 0 28px #ef4444" : "none";
      lA.style.background = m.zone === "ATENCION" ? "#f59e0b" : "#451a03";
      lA.style.boxShadow = m.zone === "ATENCION" ? "0 0 28px #f59e0b" : "none";
      lG.style.background = m.zone === "CALMA" ? "#22c55e" : "#052e16";
      lG.style.boxShadow = m.zone === "CALMA" ? "0 0 28px #22c55e" : "none";
    }

    const wCanvas = document.getElementById("waveCanvas");
    if (wCanvas) {
      const ctx = wCanvas.getContext("2d");
      const W = wCanvas.width;
      const H = wCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const yOf = (db) => H - ((db - 30) / 68) * (H - 20) - 10;

      // Línea de umbral
      const yThr = yOf(lv.threshold_db);
      ctx.strokeStyle = "#f59e0b";
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, yThr);
      ctx.lineTo(W, yThr);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curva de dB
      ctx.strokeStyle = m.zone === "EXCESO" ? "#ef4444" : m.zone === "ATENCION" ? "#fbbf24" : "#2dd4bf";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      state.waveHistory.forEach((v, idx) => {
        const x = (idx / Math.max(1, state.waveHistory.length - 1)) * W;
        const y = yOf(v);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }

  // ==================== CARA 2: APP MÓVIL + NODOS MICRÓFONO SATÉLITE + PROTOCOLO LOPIVI ====================
  function renderMobileMode(vp) {
    const d = state.data;
    const lv = d.live;
    const mt = state.mobileSubTab;
    const sats = d.satellite_nodes || [];
    const remoteUrl = `${window.location.origin}${window.location.pathname}?remote=JANTOKI-01`;

    vp.innerHTML = `
      <div class="phone-bg">
        <!-- Explicación + Mapa vivo de Nodos Micrófono Satélite -->
        <div class="card" style="max-width:410px; background:#0f172a; color:#f8fafc; border-color:#334155;">
          <div style="font-size:11px; font-weight:800; color:#5eead4; text-transform:uppercase;">📡 RED INALÁMBRICA DE MICRÓFONOS SATÉLITE</div>
          <h2 style="font-size:19px; margin:6px 0 8px; color:#fff;">El Semáforo puede estar en una pared SIN micrófono</h2>
          <p style="font-size:12.5px; color:#cbd5e1; margin-bottom:12px;">
            Coloca cualquier móvil antiguo, tablet o el teléfono de las monitoras en esquinas, mesas lejanas o pasillos. Captan el estímulo acústico (dB y gritos agudos por frecuencia) y <strong>lo transfieren por Wi-Fi/4G al Semáforo Central</strong> al instante:
          </p>

          <div style="display:grid; gap:7px; margin-bottom:12px;">
            ${sats
              .map(
                (nd) => `
              <div style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.14); border-radius:10px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
                <div>
                  <strong style="color:#fff;">${esc(nd.name)}</strong>
                  <div style="font-size:11px; color:#94a3b8;">${esc(nd.location)} · ${esc(nd.updated_at)}</div>
                </div>
                <span style="font-weight:900; color:${nd.last_db > lv.threshold_db ? "#f87171" : "#4ade80"};">${nd.last_db} dB</span>
              </div>
            `
              )
              .join("")}
          </div>

          <div style="background:#ffffff; padding:10px; border-radius:12px; text-align:center; color:#0f172a;">
            <img src="api/qr?text=${encodeURIComponent(remoteUrl)}" alt="QR Nodo Satélite" width="120" height="120" />
            <div style="font-weight:800; font-size:12px; margin-top:4px;">Escanea para añadir otro móvil como Mando o Micrófono Satélite</div>
          </div>
        </div>

        <!-- Smartphone Interactivo con 3 funciones -->
        <div class="phone-shell">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:11px; font-weight:900; color:var(--teal);">📱 APP MONITORA Y NODO SATÉLITE</span>
            <span style="font-size:11.5px; font-weight:800; background:#f1f5f9; padding:3px 8px; border-radius:99px;">⭐ ${lv.group_stars}/${lv.reward_goal_stars}</span>
          </div>

          <!-- Pestañas internas del móvil -->
          <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:5px; margin-bottom:12px;">
            <button type="button" class="btn ${mt === "remote" ? "btn-dark" : "btn-outline"}" data-mtab="remote" style="padding:6px 4px; font-size:11.5px;">🎛️ Mando</button>
            <button type="button" class="btn ${mt === "satellite" ? "btn-sky" : "btn-outline"}" data-mtab="satellite" style="padding:6px 4px; font-size:11.5px;">📡 Micro Remoto</button>
            <button type="button" class="btn ${mt === "convivencia" ? "btn-amber" : "btn-outline"}" data-mtab="convivencia" style="padding:6px 4px; font-size:11.5px;">🛡️ Bullying</button>
          </div>

          ${
            mt === "remote"
              ? `
            <div style="background:#0f172a; color:#fff; border-radius:14px; padding:11px 13px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:10.5px; color:#94a3b8;">Sala Controlada</div>
                <div style="font-weight:800; font-size:13px;">${esc(activeSpace()?.name || "Comedor Jantoki")}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:21px; font-weight:900; color:#5eead4;">${state.metrics.sustainedDb.toFixed(0)} dB</div>
              </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-bottom:12px;">
              <button type="button" class="btn btn-dark" data-rcmd="chime" style="font-size:12px;">🔔 Sonar Cuenco</button>
              <button type="button" class="btn btn-amber" data-rcmd="pause_respiracion" style="font-size:12px;">🌬️ Pausa 60s</button>
              <button type="button" class="btn btn-outline" data-rworld="mesas" style="font-size:12px;">🍽️ Ver 6 Mesas</button>
              <button type="button" class="btn btn-outline" data-rworld="globo" style="font-size:12px;">🎈 Ver Globo</button>
            </div>

            <div style="font-size:11.5px; font-weight:800; color:var(--muted); margin-bottom:6px;">Premiar Mesas con el Pulgar:</div>
            <div style="display:grid; gap:7px; max-height:300px; overflow-y:auto;">
              ${d.tables
                .map(
                  (tb) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid var(--border); border-left:5px solid ${esc(tb.color_hex)}; border-radius:10px;">
                  <div>
                    <div style="font-weight:800; font-size:12.5px;">${esc(tb.name)}</div>
                    <div style="font-size:11px; color:var(--muted);">⭐ ${tb.stars} · ${tb.warnings} avisos</div>
                  </div>
                  <div style="display:flex; gap:5px;">
                    <button type="button" class="btn btn-primary" data-tb-star="${tb.id}" style="padding:5px 9px; font-size:11.5px;">+1 ⭐</button>
                    <button type="button" class="btn btn-outline" data-tb-warn="${tb.id}" style="padding:5px 8px; font-size:11.5px;">⚠️</button>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          `
              : mt === "satellite"
              ? `
            <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:12px; padding:12px; margin-bottom:12px;">
              <div style="font-size:11.5px; font-weight:800; color:#0369a1; margin-bottom:4px;">📡 CONVERTIR ESTE MÓVIL EN MICRÓFONO SATÉLITE</div>
              <p style="font-size:12px; color:#334155; margin-bottom:8px;">
                Elige en qué punto del comedor o pasillo está este micrófono. Todo estímulo que detecte <strong>se transfiere en vivo al Semáforo</strong> (aunque el Semáforo esté en una TV sin micrófono):
              </p>
              <select id="satNodeSelect" style="font-weight:700; margin-bottom:10px;">
                ${sats.map((nd) => `<option value="${esc(nd.code)}" ${nd.code === state.satSelectedNode ? "selected" : ""}>${esc(nd.name)}</option>`).join("")}
              </select>

              <button type="button" class="btn ${state.satTransmitterMic ? "btn-amber" : "btn-primary"}" id="btnToggleSatMic" style="width:100%; margin-bottom:8px;">
                ${state.satTransmitterMic ? "🎙️ Emitiendo Micrófono Real al Semáforo (Parar)" : "🎙️ Activar Micrófono de este Móvil hacia el Semáforo"}
              </button>
            </div>

            <div style="font-size:11.5px; font-weight:800; color:var(--muted); margin-bottom:6px;">Probar transferencia instantánea de estímulo (sin hablar):</div>
            <div style="display:grid; gap:8px;">
              <button type="button" class="btn btn-outline" data-push-db="54" data-push-kind="NORMAL">🟢 Enviar Calma desde este Nodo (54 dB)</button>
              <button type="button" class="btn btn-outline" data-push-db="76" data-push-kind="TONE_SURGE" style="border-color:#f59e0b;">🟡 Enviar Subida Brusca de Tono (76 dB)</button>
              <button type="button" class="btn btn-amber" data-push-db="86" data-push-kind="SCREAM_ALERT">🚨 Enviar Grito Agudo / Pelea (86 dB + Alerta)</button>
            </div>
          `
              : `
            <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:12px; padding:11px; margin-bottom:10px; font-size:11.5px; color:#7f1d1d;">
              <strong>⚖️ Blindaje RGPD Menores + LOPIVI:</strong> La ley prohíbe grabar o transcribir conversaciones de menores de continuo. En su lugar, el micrófono detecta el <strong>grito/tensión física</strong> y la monitora registra aquí en 2 toques la incidencia (racismo, falta de respeto o bullying) de forma <strong>codificada y 100 % legal</strong>:
            </div>

            <form id="mobConvivenciaForm" style="display:grid; gap:9px;">
              <div class="field">
                <label>Zona / Nodo donde ocurrió</label>
                <select name="node_zone">
                  ${sats.map((nd) => `<option value="${esc(nd.name)}">${esc(nd.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>Tipo de Incidencia Detectada</label>
                <select name="cat_idx" id="mobCatIdx">
                  ${E.CONVIVENCIA_CATEGORIES.map((c, idx) => `<option value="${idx}">${esc(c.label)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>Medida Educativa / Protocolo Aplicado (Sin nombres de menores)</label>
                <input type="text" name="action_taken" value="Intervención inmediata in situ + Parte codificado al Coordinador de Bienestar (LOPIVI)" required />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;">🛡️ Registrar en Libro Oficial LOPIVI</button>
            </form>
          `
          }
        </div>
      </div>
    `;

    vp.querySelectorAll("[data-mtab]").forEach((b) => {
      b.addEventListener("click", () => {
        state.mobileSubTab = b.getAttribute("data-mtab");
        renderMobileMode(vp);
      });
    });

    vp.querySelectorAll("[data-rcmd]").forEach((b) => {
      b.addEventListener("click", async () => {
        const cmd = b.getAttribute("data-rcmd");
        state.data = await api("api/live-control", "POST", { command: cmd });
        if (cmd === "chime") E.SoundSynth.playCue("cuenco");
        showToast("📡 Comando enviado en tiempo real a la Pantalla Grande.");
      });
    });

    vp.querySelectorAll("[data-rworld]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.data = await api("api/live-control", "POST", { visual_world: b.getAttribute("data-rworld") });
        showToast("📺 Vista de la Pantalla Grande cambiada desde el móvil.");
      });
    });

    vp.querySelector("#satNodeSelect")?.addEventListener("change", (e) => {
      state.satSelectedNode = e.target.value;
    });

    vp.querySelector("#btnToggleSatMic")?.addEventListener("click", () => toggleRealMic(true));

    vp.querySelectorAll("[data-push-db]").forEach((b) => {
      b.addEventListener("click", async () => {
        const dbVal = Number(b.getAttribute("data-push-db"));
        const kind = b.getAttribute("data-push-kind");
        state.data = await api("api/satellite-telemetry", "POST", {
          node_code: state.satSelectedNode,
          db: dbVal,
          stimulus_kind: kind,
          auto_log_scream: kind === "SCREAM_ALERT",
        });
        state.audioSourceMode = "remote_satellite";
        if (kind === "SCREAM_ALERT") E.SoundSynth.playCue("gota");
        showToast(`📡 Estímulo (${dbVal} dB · ${kind}) transferido al Semáforo sin micrófono. Abre '1. Software Pizarra' para verlo.`);
        renderMobileMode(vp);
      });
    });

    vp.querySelector("#mobConvivenciaForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cat = E.CONVIVENCIA_CATEGORIES[Number(fd.get("cat_idx")) || 0];
      state.data = await api("api/convivencia", "POST", {
        node_zone: fd.get("node_zone"),
        trigger_mode: cat.autoAllowed ? "Automático Espectral Micrófono Satélite" : "Alerta Acústica + Verificación Monitora (Protocolo LOPIVI)",
        category_key: cat.key,
        category_label: cat.label,
        severity: cat.severity,
        peak_db: state.metrics.peakDb,
        action_taken: fd.get("action_taken"),
      });
      showToast("🛡️ Incidencia registrada legalmente (0% audio, 0% datos filiatorios). Abriendo Libro LOPIVI...");
      state.adminTab = "convivencia";
      switchMode("admin");
    });

    bindTableButtons(vp);
  }

  // ==================== CARA 3: PÁGINA WEB COMERCIAL B2B / B2G ====================
  function renderLandingMode(vp) {
    const rc = state.roiCalc;
    const savedSickDays = Math.round(rc.teachersCount * 1.4);
    const savedEuros = savedSickDays * 105;

    vp.innerHTML = `
      <div>
        <section style="background:linear-gradient(135deg,#0f172a 0%,#115e59 100%); color:#fff; padding:52px 20px;">
          <div class="container" style="padding:0;">
            <div class="grid-2" style="align-items:center;">
              <div>
                <span style="background:rgba(45,212,191,0.2); color:#5eead4; padding:5px 12px; border-radius:99px; font-size:11.5px; font-weight:800;">
                  SOFTWARE PURO · CERO HARDWARE CARO · CERO GRABACIÓN DE VOZ
                </span>
                <h1 style="font-size:34px; font-weight:900; line-height:1.15; margin:12px 0;">
                  Transforma el Ruido de Aulas y Jantokis en Autorregulación Cooperativa
                </h1>
                <p style="font-size:15.5px; color:#cbd5e1; margin-bottom:20px;">
                  <strong>SONOKALMA®</strong> combina <strong>Software de Pizarra Digital</strong>, <strong>App Móvil de Bolsillo para Monitoras</strong> y <strong>Analítica Cloud de Salud Acústica</strong> usando únicamente el micrófono que ya existe en el centro.
                </p>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary" id="btnTryPizarra" style="padding:12px 20px; font-size:14.5px;">
                    💻 Probar Software de Pizarra en Vivo
                  </button>
                  <button type="button" class="btn btn-amber" id="btnTryMobileApp" style="padding:12px 18px; font-size:14.5px;">
                    📱 Ver App Móvil de Monitoras
                  </button>
                </div>
              </div>

              <div class="card" style="color:#0f172a; margin-bottom:0;">
                <div style="font-size:11.5px; font-weight:800; color:var(--teal); text-transform:uppercase;">Cómo se conectan las 3 piezas</div>
                <div style="display:grid; gap:12px; margin-top:10px; font-size:13px;">
                  <div style="padding:10px; background:#f0fdfa; border-radius:10px; border-left:4px solid #0d9488;">
                    <strong>1. 💻 Software en Pizarra / TV del Comedor:</strong> Mide dB en vivo (ignorando golpes de cubiertos &lt;1,5 s), proyecta el Globo/Bosque o las 6 Mesas y guía micro-pausas de 60 s.
                  </div>
                  <div style="padding:10px; background:#f0f9ff; border-radius:10px; border-left:4px solid #0284c7;">
                    <strong>2. 📱 App Móvil QR para Monitoras:</strong> La monitora camina entre las mesas y desde su teléfono reparte estrellas por colores o activa el cuenco tibetano a distancia.
                  </div>
                  <div style="padding:10px; background:#fefce8; border-radius:10px; border-left:4px solid #ca8a04;">
                    <strong>3. 🌐 Panel Web para Dirección y Catering:</strong> Genera gráficas semanales por turnos e informes PDF oficiales para ganar licitaciones públicas de comedores.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div class="container" style="padding-top:34px;">
          <!-- Calculadora de Impacto para Colegios y Empresas de Catering -->
          <div class="card" style="background:linear-gradient(135deg,#ffffff 0%,#f0fdfa 100%); border-color:#99f6e4;">
            <div class="grid-2" style="align-items:center;">
              <div>
                <span style="font-size:11px; font-weight:800; color:var(--teal); text-transform:uppercase;">Argumento de Venta Inmediato</span>
                <h3 style="font-size:20px; font-weight:800; margin:4px 0 8px;">Calculadora de Impacto Acústico y Salud Vocal Docente</h3>
                <div class="form-row" style="margin-top:10px;">
                  <div class="field"><label>Nº Comedores / Aulas</label><input type="number" id="rcRooms" value="${rc.diningRooms}" min="1" /></div>
                  <div class="field"><label>Docentes y Monitoras</label><input type="number" id="rcStaff" value="${rc.teachersCount}" min="3" /></div>
                  <div class="field"><label>Ruido actual comedor (dB)</label><input type="number" id="rcDb" value="${rc.currentDb}" min="65" max="95" /></div>
                </div>
              </div>
              <div style="background:#0f172a; color:#fff; border-radius:14px; padding:18px; text-align:center;">
                <div style="font-size:12px; color:#94a3b8;">Reducción Media con SONOKALMA (-14 dB = 75% menos presión sonora)</div>
                <div style="font-size:28px; font-weight:900; color:#4ade80; margin:6px 0;">De ${rc.currentDb} dB → ${Math.max(62, rc.currentDb - 14)} dB</div>
                <div style="font-size:13px; color:#cbd5e1;">Ahorro estimado por fatiga vocal / sustituciones: <strong style="color:#fde047;">~${savedEuros.toLocaleString("es-ES")} €/año</strong></div>
              </div>
            </div>
          </div>

          <!-- Planes de Precios B2B / B2G -->
          <h2 style="text-align:center; font-size:24px; font-weight:900; margin:26px 0 16px;">Planes Comerciales Anuales (Alta Recurrencia B2B y Licitaciones)</h2>
          <div class="grid-3" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); margin-bottom:26px;">
            <div class="card">
              <div style="font-size:11px; font-weight:800; color:var(--muted);">DOCENTE INDIVIDUAL</div>
              <h3 style="font-size:18px; margin:4px 0;">Plan Aula Pro</h3>
              <div style="font-size:28px; font-weight:900; margin:8px 0;">79 € <span style="font-size:13px; font-weight:500;">/ año (o 9 €/mes)</span></div>
              <p style="font-size:12.5px; color:var(--muted); margin-bottom:14px;">1 aula + 3 mundos visuales + micro-pausas 60s + mando móvil docente.</p>
              <button class="btn btn-outline" style="width:100%;" data-plan="Plan Aula Pro (79 €/año)" data-eur="79" data-seg="Docente">Elegir Aula Pro</button>
            </div>

            <div class="card" style="border:2px solid var(--teal);">
              <div style="font-size:11px; font-weight:800; color:var(--teal);">★ MÁS VENDIDO EN COLEGIOS</div>
              <h3 style="font-size:18px; margin:4px 0;">Plan Colegio + Jantoki</h3>
              <div style="font-size:28px; font-weight:900; margin:8px 0;">390 € <span style="font-size:13px; font-weight:500;">/ año</span></div>
              <p style="font-size:12.5px; color:var(--muted); margin-bottom:14px;">Todas las pizarras del colegio + Comedor 6 mesas + Informes PDF + Certificado RGPD Menores.</p>
              <button class="btn btn-primary" style="width:100%;" data-plan="Plan Colegio + Jantoki (390 €/año)" data-eur="390" data-seg="Centro Educativo">Contratar Centro</button>
            </div>

            <div class="card" style="background:#0f172a; color:#fff;">
              <div style="font-size:11px; font-weight:800; color:#5eead4;">★ ALTO TICKET COLECTIVIDADES</div>
              <h3 style="font-size:18px; margin:4px 0; color:#fff;">Empresa de Catering</h3>
              <div style="font-size:28px; font-weight:900; margin:8px 0; color:#4ade80;">1.490 € <span style="font-size:13px; font-weight:500; color:#cbd5e1;">/ año</span></div>
              <p style="font-size:12.5px; color:#cbd5e1; margin-bottom:14px;">Hasta 15 jantokis gestionados + Marca personalizada para ganar pliegos públicos escolares.</p>
              <button class="btn btn-amber" style="width:100%;" data-plan="Plan Empresa Catering (1.490 €/año)" data-eur="1490" data-seg="Empresa de Catering / Jantokis">Solicitar Licencia Catering</button>
            </div>

            <div class="card">
              <div style="font-size:11px; font-weight:800; color:var(--muted);">AYUNTAMIENTOS Y REDES</div>
              <h3 style="font-size:18px; margin:4px 0;">Red Municipal Salud</h3>
              <div style="font-size:28px; font-weight:900; margin:8px 0;">Desde 2.900 € <span style="font-size:13px; font-weight:500;">/ año</span></div>
              <p style="font-size:12.5px; color:var(--muted); margin-bottom:14px;">Despliegue en todos los colegios del municipio + Auditoría acústica anual agregada.</p>
              <button class="btn btn-outline" style="width:100%;" data-plan="Plan Red Municipal (2.900 €/año)" data-eur="2900" data-seg="Ayuntamiento">Pedir Dossier Público</button>
            </div>
          </div>

          <!-- Formulario de Captación B2B -->
          <div class="card" id="b2bFormCard">
            <h3 style="font-size:17px; margin-bottom:8px;">Solicitar Licencia o Piloto Escolar Gratuito de 14 Días</h3>
            <form id="b2bLeadForm">
              <div class="form-row">
                <div class="field"><label>Nombre y Cargo</label><input type="text" name="contact_name" placeholder="Ej. Leire Agirre · Coordinadora Jantoki" required /></div>
                <div class="field"><label>Colegio / Empresa de Catering / Ayto.</label><input type="text" name="organization" placeholder="Ej. Ikastola Lauro / Serunion Norte" required /></div>
                <div class="field"><label>Email Profesional</label><input type="email" name="email" placeholder="coordinacion@centro.eus" required /></div>
              </div>
              <div class="form-row">
                <div class="field"><label>Modalidad Seleccionada</label><input type="text" name="plan_selected" id="planSelInput" value="Plan Colegio + Jantoki (390 €/año)" required /></div>
                <div class="field"><label>Comentarios / Nº Comensales</label><input type="text" name="notes" placeholder="Ej. 2 turnos de comedor de 130 alumnos..." /></div>
              </div>
              <input type="hidden" name="annual_eur" id="planEurInput" value="390" />
              <input type="hidden" name="segment" id="planSegInput" value="Centro Educativo" />
              <button type="submit" class="btn btn-primary">Enviar Solicitud al CRM →</button>
            </form>
          </div>
        </div>
      </div>
    `;

    vp.querySelector("#btnTryPizarra").addEventListener("click", () => switchMode("software"));
    vp.querySelector("#btnTryMobileApp").addEventListener("click", () => switchMode("mobile"));

    ["rcRooms", "rcStaff", "rcDb"].forEach((id) => {
      vp.querySelector(`#${id}`).addEventListener("input", () => {
        rc.diningRooms = Number(vp.querySelector("#rcRooms").value) || 1;
        rc.teachersCount = Number(vp.querySelector("#rcStaff").value) || 5;
        rc.currentDb = Number(vp.querySelector("#rcDb").value) || 80;
        renderLandingMode(vp);
      });
    });

    vp.querySelectorAll("[data-plan]").forEach((b) => {
      b.addEventListener("click", () => {
        vp.querySelector("#planSelInput").value = b.getAttribute("data-plan");
        vp.querySelector("#planEurInput").value = b.getAttribute("data-eur");
        vp.querySelector("#planSegInput").value = b.getAttribute("data-seg");
        vp.querySelector("#b2bFormCard").scrollIntoView({ behavior: "smooth" });
      });
    });

    vp.querySelector("#b2bLeadForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      state.data = await api("api/leads", "POST", Object.fromEntries(new FormData(e.target).entries()));
      showToast("¡Solicitud guardada en tu CRM! Abriendo Panel de Negocio...");
      state.adminTab = "business";
      switchMode("admin");
    });
  }

  // ==================== CARA 4: PANEL DIRECCIÓN, INFORMES PDF, NEGOCIO Y BLINDAJE ====================
  function renderAdminMode(vp) {
    const d = state.data;
    const sec = d.security;
    const bz = state.bizSim;
    const annualGross = bz.teachers * 79 + bz.schools * 390 + bz.caterings * 1490 + bz.municipalities * 2900;
    const annualNet = annualGross - bz.monthlyCloudCost * 12;

    vp.innerHTML = `
      <div class="container">
        <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn ${state.adminTab === "analytics" ? "btn-dark" : "btn-outline"}" data-atab="analytics">📈 1. Analítica e Informe PDF</button>
            <button class="btn ${state.adminTab === "convivencia" ? "btn-amber" : "btn-outline"}" data-atab="convivencia">🛡️ 2. Prevención Bullying, Racismo y Nodos (LOPIVI)</button>
            <button class="btn ${state.adminTab === "business" ? "btn-dark" : "btn-outline"}" data-atab="business">💰 3. Rentabilidad y CRM</button>
            <button class="btn ${state.adminTab === "security" ? "btn-primary" : "btn-outline"}" data-atab="security">🔒 4. Escudo Anti-Copia</button>
          </div>
          <div style="display:flex; gap:8px;">
            <a class="btn btn-outline" href="docs/Plan_3en1_Negocio_RGPD_Menores_y_Blindaje_SONOKALMA.docx" download>
              📄 Descargar Plan Completo + RGPD Menores + Contratos (.docx)
            </a>
            ${state.adminTab === "analytics" ? `<button class="btn btn-primary" id="btnPrintPdf">🖨 Imprimir Memoria PDF Oficial</button>` : ""}
          </div>
        </div>

        ${
          state.adminTab === "analytics"
            ? `
          <div class="card report-sheet">
            <div class="report-wm">SONOKALMA® OFICIAL · ${esc(sec.active_license?.org_name || "")} · ${esc(sec.active_license?.canary_id || "")}</div>
            <div style="border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:16px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px;">
              <div>
                <div style="font-size:11px; font-weight:800; color:var(--teal);">MEMORIA AUDITABLE DE SALUD ACÚSTICA Y CONVIVENCIA ESCOLAR · SONOKALMA®</div>
                <h2 style="font-size:21px; margin-top:4px;">${esc(d.center.center_name)}</h2>
                <div style="font-size:12.5px; color:var(--muted);">${esc(d.center.entity_type)} · Empresa Comedor: ${esc(d.center.catering_partner)}</div>
              </div>
              <div style="text-align:right; font-size:12px;">
                <strong>Coordinación:</strong> ${esc(d.center.coordinator_name)}<br/>
                <span style="color:#16a34a; font-weight:800;">✓ Cumplimiento LOPDGDD Menores: 0% Grabación de Voz</span>
              </div>
            </div>

            <div class="grid-3" style="margin-bottom:18px;">
              <div style="background:#f0fdfa; padding:14px; border-radius:12px; border:1px solid #99f6e4;">
                <div style="font-size:11.5px; color:var(--muted); font-weight:700;">REDUCCIÓN EN 2º TURNO JANTOKI</div>
                <div style="font-size:28px; font-weight:900; color:#0d9488;">-${d.summary.jantoki_db_reduction} dB</div>
                <div style="font-size:12px; color:var(--muted);">De 81,4 dB (riesgo vocal) a 66,2 dB saludables</div>
              </div>
              <div style="background:#f8fafc; padding:14px; border-radius:12px; border:1px solid var(--border);">
                <div style="font-size:11.5px; color:var(--muted); font-weight:700;">PROMEDIO GLOBAL DEL CENTRO</div>
                <div style="font-size:28px; font-weight:900;">${d.summary.avg_db} dB</div>
                <div style="font-size:12px; color:var(--muted);">${d.summary.total_sessions} sesiones registradas</div>
              </div>
              <div style="background:#fefce8; padding:14px; border-radius:12px; border:1px solid #fde68a;">
                <div style="font-size:11.5px; color:var(--muted); font-weight:700;">TIEMPO EN ZONA DE CALMA</div>
                <div style="font-size:28px; font-weight:900; color:#ca8a04;">${d.summary.avg_calm_pct}%</div>
                <div style="font-size:12px; color:var(--muted);">${d.summary.total_table_stars} ⭐ acumuladas por las mesas</div>
              </div>
            </div>

            <h3 style="font-size:15px; margin-bottom:8px;">Evolución Acústica por Espacios, Días y Turnos de Comedor</h3>
            <table class="data-table" style="margin-bottom:18px;">
              <thead>
                <tr><th>Espacio / Turno</th><th>Día y Franja</th><th>Media dB</th><th>Pico Máx.</th><th>% Tiempo en Calma</th><th>Estrellas / Pausas 60s</th></tr>
              </thead>
              <tbody>
                ${d.logs
                  .map(
                    (lg) => `
                  <tr>
                    <td><strong>${esc(lg.space_name)}</strong></td>
                    <td>${esc(lg.day_label)} · ${esc(lg.slot_label)}</td>
                    <td><strong style="color:${lg.avg_db > 74 ? "#dc2626" : lg.avg_db > 68 ? "#d97706" : "#16a34a"};">${lg.avg_db} dB</strong></td>
                    <td>${lg.peak_db} dB</td>
                    <td><strong>${lg.calm_pct}%</strong></td>
                    <td>⭐ ${lg.stars_earned} · 🧘 ${lg.micro_pauses_used}</td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>

            <div style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid var(--teal); border-radius:10px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:12px;">
              <div style="font-size:11.5px;">
                <strong>🛡️ SELLO CRIPTOGRÁFICO OFICIAL ANTI-FALSIFICACIÓN (HMAC-SHA256):</strong> <code>${esc(sec.report_seal.seal_code)}</code><br/>
                Licencia Activa: <strong>${esc(sec.active_license?.org_name)}</strong> (<code>${esc(sec.active_license?.license_key)}</code> · Huella Forense: <code>${esc(sec.active_license?.canary_id)}</code>). Documento válido para memorias de convivencia, PRL docente y pliegos técnicos de comedores escolares.
              </div>
              <img src="api/qr?text=${encodeURIComponent(sec.report_seal.seal_code)}" alt="QR Sello" width="64" height="64" />
            </div>
          </div>
        `
            : state.adminTab === "convivencia"
            ? `
          <div class="grid-2">
            <!-- Explicación Legal Clara: Qué SÍ es legal vs Qué prohíbe la AEPD -->
            <div class="card" style="background:#f0fdf4; border-color:#86efac;">
              <div style="font-size:11px; font-weight:800; color:#15803d; text-transform:uppercase;">✅ 100 % LEGAL Y REGISTRABLE EN COLEGIOS (SONOKALMA)</div>
              <h3 style="font-size:17px; margin:4px 0 8px;">Detección Física Espectral + Protocolo Humano LOPIVI</h3>
              <ul style="padding-left:18px; font-size:12.5px; display:grid; gap:6px; color:#1e293b;">
                <li><strong>Gritos agudos y subidas bruscas de tono:</strong> Se detectan por física pura del sonido (energía en 1,2–3,9 kHz + pendiente +dB/s en RAM) <strong>sin escuchar ni transcribir palabras</strong>. Se pueden registrar libremente por zonas y horas.</li>
                <li><strong>Nodos Micrófono Satélite hacia Semáforo sin micro:</strong> Varios micrófonos remotos (móviles/tablets) transfieren solo números (<code>dB</code> + alerta de grito) a una TV/Semáforo colgada donde no llega ningún micro.</li>
                <li><strong>Registro de racismo, faltas de respeto y bullying:</strong> La alerta acústica avisa en 2 segundos al móvil de la monitora, quien acude y <strong>tipifica la conducta sin grabar voces ni guardar nombres de menores en la nube</strong> (cumpliendo el Art. 35 de la Ley Orgánica 8/2021 LOPIVI).</li>
              </ul>
            </div>

            <div class="card" style="background:#fef2f2; border-color:#fca5a5;">
              <div style="font-size:11px; font-weight:800; color:#b91c1c; text-transform:uppercase;">⛔ QUÉ PROHÍBE LA LEY CON MENORES (BLOQUEADO POR DISEÑO)</div>
              <h3 style="font-size:17px; margin:4px 0 8px;">Por qué NO debemos activar escucha IA de palabras</h3>
              <ul style="padding-left:18px; font-size:12.5px; display:grid; gap:6px; color:#450a0a;">
                <li><strong>AEPD + RGPD (Arts. 5.1.c y 8) + LOPDGDD (Art. 7):</strong> Grabar audio ambiental continuo o usar reconocimiento automático del habla (<em>Speech-to-Text</em>) para vigilar conversaciones de menores en comedores o patios es desproporcionado e ilegal (sanciones graves).</li>
                <li><strong>Reglamento Europeo de IA (UE 2024/1689, Art. 5.1.f):</strong> Prohíbe expresamente sistemas de IA que infieran emociones de alumnos en centros educativos.</li>
                <li><strong>Tu ventaja comercial:</strong> Al usar nuestro sistema híbrido (<em>Alerta Espectral sin voz + Verificación LOPIVI</em>), ningún colegio ni AMPA podrá vetar tu app por espionaje acústico.</li>
              </ul>
            </div>
          </div>

          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
              <div>
                <h3 style="font-size:17px;">Libro Oficial de Puntos Calientes, Convivencia y Prevención de Bullying (LOPIVI)</h3>
                <p style="font-size:12.5px; color:var(--muted);">Datos 100 % anonimizados por zona y turno para el Coordinador/a de Bienestar y Protección del centro:</p>
              </div>
              <button type="button" class="btn btn-amber" id="btnGoLogMobile">📱 Registrar Nueva Incidencia desde App Monitora</button>
            </div>

            <table class="data-table">
              <thead>
                <tr><th>Fecha / Hora</th><th>Nodo Micrófono / Zona</th><th>Vía de Detección</th><th>Tipificación (Sin datos filiatorios)</th><th>Pico dB</th><th>Actuación Educativa</th><th></th></tr>
              </thead>
              <tbody>
                ${(d.convivencia || [])
                  .map(
                    (cv) => `
                  <tr>
                    <td style="white-space:nowrap; font-size:12px;">${esc(cv.created_at)}</td>
                    <td><strong>${esc(cv.node_zone)}</strong></td>
                    <td style="font-size:12px;">${esc(cv.trigger_mode)}</td>
                    <td>
                      <span class="zone-pill ${cv.severity === "CRITICA" ? "zone-EXCESO" : "zone-ATENCION"}" style="font-size:11px;">
                        ${esc(cv.category_label)}
                      </span>
                    </td>
                    <td><strong>${cv.peak_db} dB</strong></td>
                    <td style="font-size:12px;">${esc(cv.action_taken)}</td>
                    <td><button class="btn btn-outline" data-del-cv="${cv.id}" style="padding:3px 8px; font-size:11px;">✕</button></td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
            : state.adminTab === "business"
            ? `
          <div class="grid-2">
            <div class="card">
              <h3 style="font-size:17px; margin-bottom:8px;">Simulador de Beneficio Neto Anual (Tu Negocio SONOKALMA)</h3>
              <p style="font-size:12.5px; color:var(--muted); margin-bottom:14px;">
                Al no requerir ningún hardware físico (0 € en semáforos físicos de pared), tu margen bruto supera el <strong>93 %</strong>:
              </p>
              <div style="background:#0f172a; color:#fff; border-radius:12px; padding:16px; margin-bottom:14px; display:flex; justify-content:space-between;">
                <div>
                  <div style="font-size:11.5px; color:#94a3b8;">FACTURACIÓN ANUAL RECURRENTE (ARR)</div>
                  <div style="font-size:26px; font-weight:900; color:#5eead4;">${annualGross.toLocaleString("es-ES")} € / año</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:11.5px; color:#94a3b8;">BENEFICIO NETO ANUAL</div>
                  <div style="font-size:26px; font-weight:900; color:#4ade80;">${annualNet.toLocaleString("es-ES")} € / año</div>
                </div>
              </div>
              <div style="display:grid; gap:10px; font-size:12.5px;">
                <div><div style="display:flex; justify-content:space-between;"><span>Docentes Individuales (79 €/año)</span><strong>${bz.teachers} = ${bz.teachers * 79} €</strong></div><input type="range" min="0" max="200" value="${bz.teachers}" data-bz="teachers" style="width:100%;" /></div>
                <div><div style="display:flex; justify-content:space-between;"><span>Colegios + Jantoki (390 €/año)</span><strong>${bz.schools} = ${bz.schools * 390} €</strong></div><input type="range" min="0" max="120" value="${bz.schools}" data-bz="schools" style="width:100%;" /></div>
                <div><div style="display:flex; justify-content:space-between;"><span>Empresas de Catering (1.490 €/año)</span><strong>${bz.caterings} = ${bz.caterings * 1490} €</strong></div><input type="range" min="0" max="30" value="${bz.caterings}" data-bz="caterings" style="width:100%;" /></div>
                <div><div style="display:flex; justify-content:space-between;"><span>Redes Municipales / Aytos. (2.900 €/año)</span><strong>${bz.municipalities} = ${bz.municipalities * 2900} €</strong></div><input type="range" min="0" max="15" value="${bz.municipalities}" data-bz="municipalities" style="width:100%;" /></div>
              </div>
            </div>

            <div class="card">
              <h3 style="font-size:17px; margin-bottom:10px;">Cartera CRM de Colegios, Catering y Ayuntamientos (${d.leads.length})</h3>
              <table class="data-table">
                <thead><tr><th>Entidad</th><th>Plan</th><th>Importe</th><th>Estado</th></tr></thead>
                <tbody>
                  ${d.leads
                    .map(
                      (ld) => `
                    <tr>
                      <td><strong>${esc(ld.organization)}</strong><div style="font-size:11.5px; color:var(--muted);">${esc(ld.contact_name)}</div></td>
                      <td style="font-size:12px;">${esc(ld.plan_selected)}</td>
                      <td><strong>${ld.annual_eur} €/año</strong></td>
                      <td><span class="zone-pill zone-CALMA" style="font-size:11px;">${esc(ld.status)}</span></td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `
            : `
          <!-- Pestaña 3: Escudo Anti-Copia y Protección de Menores -->
          <div class="card" style="background:#0f172a; color:#fff;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <span style="font-size:11px; font-weight:800; color:#4ade80;">🛡️ BLINDAJE ANTI-COPIA DE 5 CAPAS + PRIVACIDAD MENORES ACTIVO</span>
                <h3 style="font-size:19px; margin-top:4px; color:#fff;">Protección Técnica y Legal de SONOKALMA®</h3>
                <p style="font-size:12.5px; color:#cbd5e1; margin-top:4px;">
                  1) Motor DSP aislado en <code>src_private/</code> y ofuscado en <code>public/acoustic_engine.js</code> · 2) Claves HMAC-SHA256 por colegio/catering · 3) Sello SHA-256 en memorias PDF · 4) Huella forense canaria · 5) Bloqueo de clic derecho, Ctrl+U, Ctrl+S y F12.
                </p>
              </div>
              <button type="button" class="btn btn-amber" id="btnToggleStrictGuard">
                ${window.SonoShield?.strictMode ? "🛡️ Escudo Navegador: ACTIVO" : "🔓 Escudo Navegador: EN PAUSA"}
              </button>
            </div>
          </div>

          <div class="grid-2">
            <div class="card">
              <h3 style="font-size:16px; margin-bottom:8px;">Emitir Nueva Licencia Escolar / Catering (HMAC-SHA256)</h3>
              <form id="issueLicForm">
                <div class="form-row">
                  <div class="field"><label>Colegio o Empresa de Catering</label><input type="text" name="org_name" placeholder="Ej. Ikastola Zurriola" required /></div>
                  <div class="field">
                    <label>Tipo de Plan</label>
                    <select name="plan_tier">
                      <option value="COLE">COLE (Colegio + Jantoki)</option>
                      <option value="CATR">CATR (Empresa Catering)</option>
                      <option value="AYTO">AYTO (Red Municipal)</option>
                    </select>
                  </div>
                </div>
                <div class="form-row">
                  <div class="field"><label>Máx. Salas / Pizarras</label><input type="number" name="max_rooms" value="25" /></div>
                  <div class="field"><label>Vencimiento</label><input type="date" name="expires_ymd" value="2027-12-31" /></div>
                </div>
                <button type="submit" class="btn btn-primary">+ Generar Clave Firmada</button>
              </form>
            </div>

            <div class="card">
              <h3 style="font-size:16px; margin-bottom:8px;">Control y Revocación Remota de Licencias</h3>
              <table class="data-table">
                <thead><tr><th>Entidad</th><th>Clave HMAC</th><th>Estado</th><th></th></tr></thead>
                <tbody>
                  ${sec.licenses
                    .map(
                      (l) => `
                    <tr>
                      <td><strong>${esc(l.org_name)}</strong><div style="font-size:11px; color:var(--muted);">Traza: ${esc(l.canary_id)}</div></td>
                      <td><code style="font-size:11px;">${esc(l.license_key)}</code></td>
                      <td><span class="zone-pill ${l.is_active ? "zone-CALMA" : "zone-EXCESO"}" style="font-size:11px;">${l.is_active ? "ACTIVA" : "REVOCADA"}</span></td>
                      <td><button class="btn btn-outline" data-rev="${l.id}" style="padding:4px 8px; font-size:11px;">${l.is_active ? "Revocar" : "Activar"}</button></td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `
        }
      </div>
    `;

    vp.querySelectorAll("[data-atab]").forEach((b) => {
      b.addEventListener("click", () => {
        state.adminTab = b.getAttribute("data-atab");
        renderAdminMode(vp);
      });
    });

    vp.querySelector("#btnPrintPdf")?.addEventListener("click", () => window.print());

    vp.querySelectorAll("[data-bz]").forEach((r) => {
      r.addEventListener("input", () => {
        bz[r.getAttribute("data-bz")] = Number(r.value);
        renderAdminMode(vp);
      });
    });

    vp.querySelector("#btnToggleStrictGuard")?.addEventListener("click", () => {
      if (window.SonoShield) {
        window.SonoShield.configure({ strictMode: !window.SonoShield.strictMode });
        renderAdminMode(vp);
      }
    });

    vp.querySelector("#issueLicForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      state.data = await api("api/licenses", "POST", Object.fromEntries(new FormData(e.target).entries()));
      showToast("Licencia escolar criptográfica emitida.");
      renderAdminMode(vp);
    });

    vp.querySelector("#btnGoLogMobile")?.addEventListener("click", () => {
      state.mobileSubTab = "convivencia";
      switchMode("mobile");
    });

    vp.querySelectorAll("[data-del-cv]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.data = await api(`api/convivencia/${b.getAttribute("data-del-cv")}`, "DELETE");
        renderAdminMode(vp);
      });
    });

    vp.querySelectorAll("[data-rev]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.data = await api("api/licenses/toggle", "POST", { id: Number(b.getAttribute("data-rev")) });
        renderAdminMode(vp);
      });
    });
  }

  // ==================== ENRUTADOR PRINCIPAL 3 EN 1 ====================
  function switchMode(newMode) {
    state.mode = newMode;
    document.querySelectorAll("[data-mode]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-mode") === newMode);
    });
    render();
  }

  function render() {
    const vp = document.getElementById("mainViewport");
    if (!state.data) return;
    if (state.mode === "software") renderSoftwareMode(vp);
    else if (state.mode === "mobile") renderMobileMode(vp);
    else if (state.mode === "landing") renderLandingMode(vp);
    else renderAdminMode(vp);
  }

  document.querySelectorAll("[data-mode]").forEach((b) => {
    b.addEventListener("click", () => switchMode(b.getAttribute("data-mode")));
  });

  // Instalación PWA (Windows, Mac, Chromebook, Android, iPad)
  let deferredPrompt = null;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
  document.getElementById("btnInstallPwa").addEventListener("click", () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt = null;
    } else {
      showToast("📲 Lista como PWA: abre en pestaña nueva de Chrome/Edge/Safari y pulsa 'Instalar SONOKALMA' para tenerla en escritorio o tablet.");
    }
  });

  api("api/state")
    .then((d) => {
      state.data = d;
      const lic = d.security?.active_license;
      if (window.SonoShield && lic) {
        window.SonoShield.configure({
          licenseHolder: lic.org_name,
          licenseKey: lic.license_key,
          canaryId: lic.canary_id,
        });
      }
      switchMode(state.mode);
    })
    .catch((err) => {
      document.getElementById("mainViewport").innerHTML = `<div class="container"><div class="card" style="color:#dc2626;">Error iniciando SONOKALMA: ${esc(err.message)}</div></div>`;
    });
})();
