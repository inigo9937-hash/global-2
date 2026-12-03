/**
 * SONOKALMA® v2.0 — Motor Acústico DSP, Detector Espectral de Gritos/Subidas de Tono (FFT),
 * Telemetría Multi-Nodo Satélite y Sintetizador Armónico.
 * Código Maestro Privado (custodiado en src_private/).
 * Cumplimiento estricto RGPD / LOPDGDD / EU AI Act: 0% grabación de audio, 0% transcripción de menores.
 */
(function (root) {
  const CONTEXT_PRESETS = {
    silencio: {
      key: "silencio",
      label: "📖 Silencio / Concentración",
      thresholdDb: 50,
      desc: "Lectura individual, atención plena o pruebas escritas",
      recommendedWorld: "bosque",
    },
    cooperativo: {
      key: "cooperativo",
      label: "🧩 Trabajo en Equipo (Aula)",
      thresholdDb: 62,
      desc: "Diálogo suave entre iguales sin elevar la voz docente",
      recommendedWorld: "globo",
    },
    jantoki: {
      key: "jantoki",
      label: "🍽️ Comedor Escolar (Jantoki)",
      thresholdDb: 70,
      desc: "Conversación saludable de mesa evitando la barrera de fatiga (>80 dB)",
      recommendedWorld: "semaforo",
    },
  };

  const CONVIVENCIA_CATEGORIES = [
    { key: "GRITO_TENSION", label: "⚡ Grito agudo / subida brusca de tono (Automático acústico)", severity: "MEDIA", autoAllowed: true },
    { key: "FALTA_RESPETO", label: "🗣️ Falta de respeto / insulto verbal (Verificado por monitor/a)", severity: "ALTA", autoAllowed: false },
    { key: "RACISMO_ODIO", label: "🛑 Insulto racista / xenófobo / discurso de odio (Protocolo LOPIVI)", severity: "CRITICA", autoAllowed: false },
    { key: "ACOSO_EXCLUSION", label: "🛡️ Indicio de acoso escolar / exclusión en mesa o patio (LOPIVI)", severity: "CRITICA", autoAllowed: false },
  ];

  const MIME_CHALLENGES = [
    "🧑‍🚀 Camina en tu sitio como un astronauta flotando sin gravedad (¡en silencio total!)",
    "🍝 Come un plato gigante de espaguetis invisibles sin hacer ni un solo ruido",
    "🦋 Mueve tus brazos súper despacio como las alas de una mariposa gigante",
    "🐢 Conviértete en una tortuga marina nadando a cámara lenta debajo del agua",
    "🎈 Infla un globo imaginario gigante con tus manos y suéltalo suavemente hacia el techo",
    "🦉 Mira a izquierda y derecha como un búho sabio del bosque sin despegar los labios",
  ];

  function clamp(v, mn, mx) {
    return Math.max(mn, Math.min(mx, v));
  }

  function rmsToDecibels(rms, offsetDb) {
    const safeRms = Math.max(0.00008, Number(rms) || 0.00008);
    const rawDb = 20 * Math.log10(safeRms) + 96 + (Number(offsetDb) || 0);
    return Math.round(clamp(rawDb, 30, 98) * 10) / 10;
  }

  function zoneFromDb(db, thresholdDb) {
    if (db <= thresholdDb - 6) return "CALMA";
    if (db <= thresholdDb) return "ATENCION";
    return "EXCESO";
  }

  /**
   * Analiza el espectro de frecuencias (FFT en RAM, sin reconocer palabras)
   * para distinguir entre conversación normal, golpe seco de cubierto y GRITO AGUDO / SUBIDA DE TONO.
   */
  function analyzeSpectralStimulus(freqBytes, sampleRate, currentDb, prevDb, dtSec) {
    const slope = (currentDb - prevDb) / Math.max(0.05, dtSec);
    let hfRatio = 0.22;
    if (freqBytes && freqBytes.length > 32) {
      const nyquist = (sampleRate || 48000) / 2;
      const binHz = nyquist / freqBytes.length;
      let lowMidEnergy = 1;
      let screamBandEnergy = 0;
      for (let i = 1; i < freqBytes.length; i++) {
        const hz = i * binHz;
        const v = freqBytes[i];
        if (hz >= 140 && hz < 1150) lowMidEnergy += v;
        else if (hz >= 1150 && hz <= 3900) screamBandEnergy += v;
      }
      hfRatio = Math.round((screamBandEnergy / (lowMidEnergy + screamBandEnergy)) * 100) / 100;
    }

    let eventKind = "NORMAL";
    if (currentDb >= 76 && hfRatio >= 0.41) {
      eventKind = "SCREAM_ALERT"; // Chillido / grito agudo humano (banda 1.2–3.9 kHz elevada)
    } else if (currentDb >= 73 && slope >= 15) {
      eventKind = "TONE_SURGE"; // Subida brusca de tono / discusión repentina
    }
    return {
      slopeDbPerSec: Math.round(slope * 10) / 10,
      hfRatio,
      eventKind,
    };
  }

  function createAntiSpikeProcessor(opts) {
    const cfg = Object.assign({ holdLimitSec: 5.0, secondsPerStar: 60 }, opts || {});
    const st = {
      instantDb: 42,
      sustainedDb: 42,
      overThresholdSec: 0,
      sustainedAlert: false,
      calmAccumSec: 0,
      totalCalmSec: 0,
      totalOverSec: 0,
      totalElapsedSec: 0,
      starsEarned: 0,
      spikesIgnored: 0,
      screamEvents: 0,
      lastStimulusKind: "NORMAL",
      _inTransientSpike: false,
      _transientTimer: 0,
      _screamCooldown: 0,
      peakDb: 42,
      sumDb: 0,
      samples: 0,
    };

    return {
      state: st,
      setConfig(newOpts) {
        Object.assign(cfg, newOpts || {});
      },
      reset() {
        st.instantDb = 42;
        st.sustainedDb = 42;
        st.overThresholdSec = 0;
        st.sustainedAlert = false;
        st.calmAccumSec = 0;
        st.totalCalmSec = 0;
        st.totalOverSec = 0;
        st.totalElapsedSec = 0;
        st.starsEarned = 0;
        st.spikesIgnored = 0;
        st.screamEvents = 0;
        st.lastStimulusKind = "NORMAL";
        st._inTransientSpike = false;
        st._transientTimer = 0;
        st._screamCooldown = 0;
        st.peakDb = 42;
        st.sumDb = 0;
        st.samples = 0;
      },
      step(rawDb, thresholdDb, dtSec, spectralHint) {
        const dt = clamp(dtSec, 0.02, 0.5);
        const prevInst = st.instantDb;
        st.instantDb = Math.round((st.instantDb * 0.62 + rawDb * 0.38) * 10) / 10;
        const alphaSlow = rawDb > st.sustainedDb ? 0.085 : 0.16;
        st.sustainedDb = Math.round((st.sustainedDb * (1 - alphaSlow) + rawDb * alphaSlow) * 10) / 10;

        st.totalElapsedSec += dt;
        st.peakDb = Math.max(st.peakDb, st.instantDb);
        st.sumDb += st.instantDb;
        st.samples += 1;
        if (st._screamCooldown > 0) st._screamCooldown = Math.max(0, st._screamCooldown - dt);

        let justTriggeredAlert = false;
        let justEarnedStar = false;
        let justDetectedScream = false;

        // Detección espectral de grito agudo o subida brusca de tono
        const specKind = spectralHint || (st.instantDb - prevInst > 7.5 && st.instantDb >= 76 ? "TONE_SURGE" : "NORMAL");
        if ((specKind === "SCREAM_ALERT" || specKind === "TONE_SURGE") && st._screamCooldown <= 0) {
          st.screamEvents += 1;
          st.lastStimulusKind = specKind;
          st._screamCooldown = 4.5;
          justDetectedScream = true;
        } else if (st._screamCooldown <= 0) {
          st.lastStimulusKind = "NORMAL";
        }

        // Detección de pico puntual ignorado (cubierto/bandeja <1.8s sin perfil de grito sostenido)
        if (st.instantDb > thresholdDb + 4 && !st._inTransientSpike) {
          st._inTransientSpike = true;
          st._transientTimer = 0;
        } else if (st._inTransientSpike) {
          st._transientTimer += dt;
          if (st.instantDb <= thresholdDb) {
            if (st._transientTimer < 1.9 && !st.sustainedAlert && specKind !== "SCREAM_ALERT") {
              st.spikesIgnored += 1;
            }
            st._inTransientSpike = false;
          }
        }

        if (st.sustainedDb > thresholdDb || (st.instantDb > thresholdDb + 2 && st._transientTimer >= 1.4)) {
          const prevAlert = st.sustainedAlert;
          st.overThresholdSec = Math.min(cfg.holdLimitSec + 2, st.overThresholdSec + dt);
          st.totalOverSec += dt;
          if (st.overThresholdSec >= cfg.holdLimitSec) {
            st.sustainedAlert = true;
            if (!prevAlert) justTriggeredAlert = true;
          }
        } else {
          st.overThresholdSec = Math.max(0, st.overThresholdSec - dt * 1.7);
          if (st.overThresholdSec < cfg.holdLimitSec * 0.4) {
            st.sustainedAlert = false;
          }
          if (!st.sustainedAlert) {
            st.totalCalmSec += dt;
            st.calmAccumSec += dt;
            if (st.calmAccumSec >= cfg.secondsPerStar) {
              st.calmAccumSec -= cfg.secondsPerStar;
              st.starsEarned += 1;
              justEarnedStar = true;
            }
          }
        }

        const avgDb = st.samples > 0 ? Math.round((st.sumDb / st.samples) * 10) / 10 : st.instantDb;
        const calmPct = st.totalElapsedSec > 0 ? Math.round((st.totalCalmSec / st.totalElapsedSec) * 1000) / 10 : 100;

        return {
          instantDb: st.instantDb,
          sustainedDb: st.sustainedDb,
          avgDb,
          peakDb: Math.round(st.peakDb * 10) / 10,
          calmPct,
          zone: zoneFromDb(st.sustainedDb, thresholdDb),
          overThresholdSec: Math.round(st.overThresholdSec * 10) / 10,
          holdProgressPct: clamp((st.overThresholdSec / cfg.holdLimitSec) * 100, 0, 100),
          starProgressPct: clamp((st.calmAccumSec / cfg.secondsPerStar) * 100, 0, 100),
          sustainedAlert: st.sustainedAlert,
          starsEarned: st.starsEarned,
          spikesIgnored: st.spikesIgnored,
          screamEvents: st.screamEvents,
          lastStimulusKind: st.lastStimulusKind,
          justTriggeredAlert,
          justEarnedStar,
          justDetectedScream,
        };
      },
    };
  }

  const SoundSynth = {
    _ctx: null,
    _ensureCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this._ctx) this._ctx = new AC();
      if (this._ctx.state === "suspended") this._ctx.resume().catch(() => {});
      return this._ctx;
    },
    playCue(kind) {
      if (kind === "silencio_visual") return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (kind === "gota") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.38);
        return;
      }

      if (kind === "estrella") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          const t0 = now + idx * 0.09;
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.001, t0);
          gain.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.55);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.58);
        });
        return;
      }

      [
        [432, 0.20, 3.1],
        [1170.7, 0.07, 2.2],
        [2086.5, 0.03, 1.4],
      ].forEach(([freq, amp, dur]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0008, now);
        gain.gain.linearRampToValueAtTime(amp, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
    },
  };

  const api = {
    CONTEXT_PRESETS,
    CONVIVENCIA_CATEGORIES,
    MIME_CHALLENGES,
    rmsToDecibels,
    zoneFromDb,
    analyzeSpectralStimulus,
    createAntiSpikeProcessor,
    SoundSynth,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SonoKalmaEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
