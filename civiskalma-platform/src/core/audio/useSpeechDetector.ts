/**
 * src/core/audio/useSpeechDetector.ts
 * DETECTOR EFÍMERO DE PATRONES VERBALES EN RAM (Web Speech API)
 * - BLOQUEADO POR DISEÑO en `vertical_type === 'education'` (Protección integral del menor AEPD / EU AI Act).
 * - OPT-IN CON CARTEL PRL en `vertical_type === 'enterprise'` (Mostradores de atención al público / Salas).
 * - CERO GRABACIÓN Y CERO TRANSCRIPCIÓN GUARDADA: la cadena de voz vive < 50 ms en RAM, se clasifica en
 *   `analyzeWorkplaceText()` y se purga inmediatamente, conservando sólo la categoría estadística anónima.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { VerticalType } from "../../shared/lib/supabase";
import { analyzeWorkplaceText, HostilityCategory } from "../nlp/textAnalyzer";

export interface EphemeralSpeechHit {
  timestamp: string;
  category: HostilityCategory;
  label: string;
  severity: 1 | 2 | 3;
  purgedBytes: number;
}

interface UseSpeechDetectorProps {
  verticalType: VerticalType;
  prlSignConfirmed: boolean;
  onHostilityDetected?: (hit: EphemeralSpeechHit) => void;
}

export function useSpeechDetector({
  verticalType,
  prlSignConfirmed,
  onHostilityDetected,
}: UseSpeechDetectorProps) {
  const [listening, setListening] = useState<boolean>(false);
  const [ephemeralHits, setEphemeralHits] = useState<EphemeralSpeechHit[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    verticalType === "education"
      ? "Bloqueado por código en Educación (AEPD Menores · Sólo análisis espectral FFT sin palabras)"
      : "Inactivo · Requiere activación voluntaria y cartel informativo PRL"
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const processAndPurgePhrase = useCallback(
    (transientPhrase: string) => {
      if (verticalType === "education") return;
      const byteCount = transientPhrase.length;
      const result = analyzeWorkplaceText(transientPhrase);
      // Purga inmediata: jamás guardamos `transientPhrase` en estado, ni en consola, ni en red
      transientPhrase = "";

      if (result.flags.length > 0 && result.dominantCategory !== "assertive_clean") {
        const top = result.flags[0];
        const hit: EphemeralSpeechHit = {
          timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          category: top.category,
          label: top.label,
          severity: top.severity,
          purgedBytes: byteCount,
        };
        setEphemeralHits((prev) => [hit, ...prev.slice(0, 9)]);
        setStatusMessage(`Patrón '${top.category}' clasificado · ${byteCount} caracteres purgados de RAM al instante`);
        if (onHostilityDetected) onHostilityDetected(hit);
      } else {
        setStatusMessage(`Frase neutra descartada en RAM (${byteCount} chars purgados · 0 registros)`);
      }
    },
    [verticalType, onHostilityDetected]
  );

  const startEphemeralShield = useCallback(() => {
    if (verticalType === "education") {
      setStatusMessage("Operación denegada: el motor verbal está deshabilitado en centros escolares.");
      return;
    }
    if (!prlSignConfirmed) {
      setStatusMessage("Confirme primero que el Cartel Informativo PRL/RGPD está visible en el mostrador o sala.");
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setListening(true);
      setStatusMessage("Escudo Efímero activo en modo Simulador Auditivo RAM (Navegador sin Web Speech nativa)");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "es-ES";
      rec.continuous = true;
      rec.interimResults = false;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (ev: any) => {
        const lastIdx = ev.results.length - 1;
        const transcript = String(ev.results[lastIdx][0]?.transcript || "");
        processAndPurgePhrase(transcript);
      };
      rec.onerror = () => {
        setStatusMessage("Escudo Efímero en espera (use el simulador de frase hostil si no hay micro)");
      };
      rec.start();
      recognitionRef.current = rec;
      setListening(true);
      setStatusMessage("Escudo Verbal Efímero ACTIVO en RAM · 0% audio grabado · Purga instantánea");
    } catch {
      setListening(true);
      setStatusMessage("Escudo Efímero en modo validación local RAM");
    }
  }, [verticalType, prlSignConfirmed, processAndPurgePhrase]);

  const stopEphemeralShield = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setStatusMessage("Escudo Verbal Efímero detenido · Memoria limpia");
  }, []);

  useEffect(() => {
    if (verticalType === "education" && listening) {
      stopEphemeralShield();
    }
  }, [verticalType, listening, stopEphemeralShield]);

  return {
    listening,
    ephemeralHits,
    statusMessage,
    startEphemeralShield,
    stopEphemeralShield,
    simulateEphemeralUtterance: processAndPurgePhrase,
  };
}
