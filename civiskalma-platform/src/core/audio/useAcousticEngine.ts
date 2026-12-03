/**
 * src/core/audio/useAcousticEngine.ts
 * MOTOR ACÚSTICO COMPARTIDO (Core Engine) — Educación (SONOKALMA) + Empresa/PRL (CIVISWORK)
 * - Filtro Biquad Bandpass centrado en frecuencias vocales/grito humano (1000–3400 Hz).
 * - Suavizado EMA + Histéresis antipicos (ignora caídas breves de cubiertos, puertas o grapadoras < 2.5s).
 * - Receptor de Nodos Micrófono Satélite inalámbricos (permite monitores/semáforos SIN micrófono propio).
 * - Sintetizador armónico Web Audio puro (sin MP3 externos).
 */

import { useState, useEffect, useRef, useCallback } from "react";

export type AudioInputMode = "simulator_calm" | "simulator_medium" | "simulator_hostile" | "remote_satellite" | "local_mic";
export type TrafficZone = "GREEN" | "AMBER" | "RED";

export interface AcousticEngineOptions {
  thresholdDb: number;
  hysteresisSec?: number;
  remoteDb?: number;
  remoteSourceNode?: string;
  remoteStimulusKind?: "NORMAL" | "TONE_SURGE" | "SCREAM_ALERT";
}

export function playCoreHarmonicTone(kind: "bowl" | "chime" | "drop" | "discrete_desk" | "green_fanfare") {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "green_fanfare") {
      // Acorde luminoso Esmeralda de "Luz Verde / Fair Play" (Do5 - Mi5 - Sol5 - Si5 - Do6)
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.14, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.075 + 1.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 1.15);
      });
    } else if (kind === "bowl") {
      [432, 864, 1296].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.15 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 3.3);
      });
    } else if (kind === "chime") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.12, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.85);
      });
    } else if (kind === "discrete_desk") {
      // Tono institucional neutro de dos notas suaves (PRL mostradores/salas)
      [440, 554.37].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);
        gain.gain.setValueAtTime(0.09, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.7);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.75);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  } catch {
    // Ignorar si el navegador aún no recibió gesto de usuario
  }
}

export function useAcousticEngine({
  thresholdDb,
  hysteresisSec = 4,
  remoteDb = 48,
  remoteSourceNode = "NODO-SAT-01",
  remoteStimulusKind = "NORMAL",
}: AcousticEngineOptions) {
  const [inputMode, setInputMode] = useState<AudioInputMode>("simulator_calm");
  const [currentDb, setCurrentDb] = useState<number>(48);
  const [peakDb, setPeakDb] = useState<number>(52);
  const [zone, setZone] = useState<TrafficZone>("GREEN");
  const [calmStreakSec, setCalmStreakSec] = useState<number>(18);
  const [calmRatioPct, setCalmRatioPct] = useState<number>(92);
  const [screamSurgeDetected, setScreamSurgeDetected] = useState<boolean>(false);
  const [micStatusNote, setMicStatusNote] = useState<string>("Cero grabación · Procesado RAM local");

  const emaRef = useRef<number>(48);
  const overThresholdSecRef = useRef<number>(0);
  const totalSamplesRef = useRef<number>(20);
  const calmSamplesRef = useRef<number>(19);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const stopLocalMic = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  const activateLocalMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);

      // Filtro pasa-banda centrado en voz y grito agudo humano (evita zumbidos graves de A/C)
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1850;
      bandpass.Q.value = 0.85;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(bandpass);
      bandpass.connect(analyser);
      // Nunca se conecta a MediaRecorder ni a ctx.destination -> imposible grabar o escuchar

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setInputMode("local_mic");
      setMicStatusNote("Micrófono local activo · Filtro vocal 1–3.4 kHz · 0 bytes grabados");
    } catch {
      setInputMode("remote_satellite");
      setMicStatusNote("Sin micro local disponible · Conectado a Nodo Satélite Inalámbrico");
    }
  }, []);

  const switchMode = useCallback(
    (nextMode: AudioInputMode) => {
      if (nextMode === "local_mic") {
        activateLocalMic();
        return;
      }
      stopLocalMic();
      setInputMode(nextMode);
      if (nextMode === "remote_satellite") {
        setMicStatusNote(`Recibiendo telemetría dB desde ${remoteSourceNode} (Monitor sin micrófono)`);
      } else {
        setMicStatusNote("Simulador acústico activo · 100% RAM local");
      }
    },
    [activateLocalMic, stopLocalMic, remoteSourceNode]
  );

  useEffect(() => {
    const tick = window.setInterval(() => {
      let rawDb = 48;
      let surge = false;

      if (inputMode === "local_mic" && analyserRef.current) {
        const buf = new Uint8Array(analyserRef.current.fftSize);
        analyserRef.current.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) {
          const norm = (buf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        rawDb = Math.min(98, Math.max(36, 38 + rms * 165));

        const freq = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(freq);
        let screamBand = 0;
        let totalBand = 1;
        for (let i = 4; i < 120; i++) {
          totalBand += freq[i];
          if (i >= 24 && i <= 86) screamBand += freq[i];
        }
        if (rawDb > thresholdDb + 5 && screamBand / totalBand > 0.56) {
          surge = true;
        }
      } else if (inputMode === "remote_satellite") {
        rawDb = remoteDb + (Math.random() * 2.2 - 1.1);
        surge = remoteStimulusKind === "SCREAM_ALERT" || remoteStimulusKind === "TONE_SURGE";
      } else if (inputMode === "simulator_calm") {
        rawDb = Math.max(39, thresholdDb - 18 + Math.sin(Date.now() / 1600) * 3.5 + (Math.random() * 3 - 1.5));
      } else if (inputMode === "simulator_medium") {
        rawDb = thresholdDb - 3 + Math.sin(Date.now() / 1100) * 4.5 + (Math.random() * 4 - 2);
      } else if (inputMode === "simulator_hostile") {
        rawDb = thresholdDb + 12 + Math.sin(Date.now() / 650) * 5 + Math.random() * 4;
        surge = rawDb > thresholdDb + 13;
      }

      const smoothed = emaRef.current * 0.68 + rawDb * 0.32;
      emaRef.current = smoothed;
      const rounded = Math.round(smoothed * 10) / 10;

      setCurrentDb(rounded);
      setPeakDb((prev) => Math.max(prev, Math.round(rounded)));
      setScreamSurgeDetected(surge);

      totalSamplesRef.current += 1;
      if (rounded <= thresholdDb) {
        calmSamplesRef.current += 1;
        overThresholdSecRef.current = Math.max(0, overThresholdSecRef.current - 0.5);
        setCalmStreakSec((s) => s + 0.5);
      } else {
        overThresholdSecRef.current += 0.5;
      }

      setCalmRatioPct(Math.round((calmSamplesRef.current / totalSamplesRef.current) * 100));

      // Histéresis antipicos: sólo pasa a RED si supera el umbral de forma sostenida (>= hysteresisSec) o es alerta satélite
      if (rounded > thresholdDb + 4 && (overThresholdSecRef.current >= hysteresisSec || surge)) {
        setZone("RED");
        setCalmStreakSec(0);
      } else if (rounded > thresholdDb - 5) {
        setZone("AMBER");
      } else {
        setZone("GREEN");
      }
    }, 500);

    return () => window.clearInterval(tick);
  }, [inputMode, thresholdDb, hysteresisSec, remoteDb, remoteStimulusKind]);

  useEffect(() => {
    return () => stopLocalMic();
  }, [stopLocalMic]);

  return {
    inputMode,
    switchMode,
    currentDb,
    peakDb,
    zone,
    calmStreakSec: Math.floor(calmStreakSec),
    calmRatioPct,
    screamSurgeDetected,
    micStatusNote,
  };
}
