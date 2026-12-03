/**
 * src/core/nlp/textAnalyzer.ts
 * MOTOR LOCAL NLP DE HOSTILIDAD Y PREVENCIÓN DE MOBBING (100% RAM / Cero envío de texto literal)
 * Clasificación alineada con NTP 854 / NTP 476 del INSST y Convenio 190 de la OIT.
 */

export type HostilityCategory =
  | "mobbing_humiliation"
  | "coercion_threat"
  | "passive_aggressive"
  | "direct_insult"
  | "shouting_caps";

export interface DetectedHostilityFlag {
  category: HostilityCategory;
  label: string;
  ntpReference: string;
  severity: 1 | 2 | 3;
  matchedPatternHint: string;
}

export interface TextAnalysisResult {
  riskScore: number; // 0 a 100
  severity: 0 | 1 | 2 | 3;
  flags: DetectedHostilityFlag[];
  dominantCategory: HostilityCategory | "assertive_clean";
  summaryLabel: string;
}

interface PatternRule {
  category: HostilityCategory;
  label: string;
  ntpReference: string;
  severity: 1 | 2 | 3;
  regex: RegExp;
  hint: string;
}

const ANTI_MOBBING_RULES: PatternRule[] = [
  {
    category: "direct_insult",
    label: "Descalificación personal / Insulto directo",
    ntpReference: "Convenio 190 OIT · Violencia verbal",
    severity: 3,
    regex: /\b(inútil|inutil|incompetente|estúpido|estupido|idiota|imbécil|imbecil|inepto|inepta|vago|vaga|basura|patético|patetico|ridículo|ridiculo|payaso)\b/i,
    hint: "Ataque directo a la dignidad personal o profesional",
  },
  {
    category: "mobbing_humiliation",
    label: "Humillación jerárquica / Ataque a la valía profesional (Mobbing)",
    ntpReference: "INSST NTP 854 · Desprestigio laboral",
    severity: 3,
    regex: /(no sirves para|no tienes nivel|hasta un niño|cualquiera lo haría mejor|siempre lo haces todo mal|vergüenza de trabajo|sobras en este equipo|no pintas nada|eres un lastre)/i,
    hint: "Menoscabo sistemático de la reputación o capacidad técnica",
  },
  {
    category: "coercion_threat",
    label: "Coacción / Amenaza velada o abuso de poder",
    ntpReference: "Criterio Técnico ITSS 104/2021 · Intimidación",
    severity: 3,
    regex: /(atente a las consecuencias|ya sabes dónde está la puerta|te vas a enterar|en la calle hay cien|más te vale que esté hoy|no quiero excusas o verás|te voy a abrir expediente|te haré la vida imposible)/i,
    hint: "Uso intimidatorio de represalias o inestabilidad laboral",
  },
  {
    category: "passive_aggressive",
    label: "Agresividad pasiva / Desgaste gota a gota / Culpabilización",
    ntpReference: "INSST NTP 476 · Hostigamiento sutil",
    severity: 2,
    regex: /(como nunca te enteras|otra vez hay que explicártelo|a ver si por una vez piensas|qué sorpresa que llegues tarde|gracias por estropearlo|cuando te dignes a trabajar|es de primero de primaria)/i,
    hint: "Sarcasmo despreciativo que erosiona la seguridad psicológica",
  },
];

export function analyzeWorkplaceText(rawText: string): TextAnalysisResult {
  const clean = rawText.trim();
  if (!clean) {
    return {
      riskScore: 0,
      severity: 0,
      flags: [],
      dominantCategory: "assertive_clean",
      summaryLabel: "Comunicación neutra / respetuosa",
    };
  }

  const flags: DetectedHostilityFlag[] = [];

  for (const rule of ANTI_MOBBING_RULES) {
    if (rule.regex.test(clean)) {
      flags.push({
        category: rule.category,
        label: rule.label,
        ntpReference: rule.ntpReference,
        severity: rule.severity,
        matchedPatternHint: rule.hint,
      });
    }
  }

  // Detección de grito tipográfico (MAYÚSCULAS SOSTENIDAS o exceso de signos '!!!')
  const letters = clean.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, "");
  const upperLetters = letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, "");
  const hasCapsShout = letters.length >= 14 && upperLetters.length / letters.length > 0.62;
  const hasAggressivePunct = /!{2,}|\?!+/.test(clean);

  if (hasCapsShout || hasAggressivePunct) {
    flags.push({
      category: "shouting_caps",
      label: "Tono imperativo / Grito tipográfico (MAYÚSCULAS / !!!)",
      ntpReference: "Comunicación No Violenta PRL",
      severity: 2,
      matchedPatternHint: "Incrementa la percepción de urgencia hostil y ansiedad",
    });
  }

  if (flags.length === 0) {
    return {
      riskScore: 8,
      severity: 0,
      flags: [],
      dominantCategory: "assertive_clean",
      summaryLabel: "Comunicación profesional saludable (Riesgo nulo)",
    };
  }

  const maxSev = flags.reduce<1 | 2 | 3>((acc, f) => (f.severity > acc ? f.severity : acc), 1);
  const rawScore = Math.min(100, flags.reduce((acc, f) => acc + f.severity * 28, 12));
  const dominant = flags.sort((a, b) => b.severity - a.severity)[0].category;

  const summaryLabel =
    maxSev === 3
      ? "Riesgo Alto de Hostigamiento / Violencia Verbal (Actuar antes de enviar)"
      : "Tensión Pasivo-Agresiva o Imperativa Detectada";

  return {
    riskScore: rawScore,
    severity: maxSev,
    flags,
    dominantCategory: dominant,
    summaryLabel,
  };
}
