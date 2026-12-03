-- ============================================================================
-- CIVISDATA WAREHOUSE® — Esquema Central de Retención, Estadística y Reincidencia
-- Consola Independiente conectada a las 4 Apps del Ecosistema:
--   1. PRISMA-ERGO®  (Ergonomía Participativa) -> EXENTA DE SANCIÓN (0% punitivo)
--   2. SONOKALMA®    (Educación, Jantoki y Deporte Escolar) -> Escala Convivencia / Fair Play
--   3. CIVISWORK®    (PRL Anti-Mobbing y Mostradores) -> Escala Disciplinaria ET / LISOS / Civismo
--   4. BIDELAGUN®    (Puntos Morados y Seguridad Nocturna) -> Escala Admisión / Policial / Penal
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Catálogo de Apps Conectadas y Política de Retención Legal Híbrida (RGPD / LOPDGDD Art. 32)
CREATE TABLE IF NOT EXISTS warehouse_app_policies (
  app_slug TEXT PRIMARY KEY CHECK (app_slug IN ('prisma_ergo', 'sonokalma', 'civiswork', 'bidelagun')),
  app_name TEXT NOT NULL,
  sanction_applicable BOOLEAN NOT NULL,
  competent_authority TEXT NOT NULL,
  operational_retention_days INT NOT NULL,
  legal_basis_retention TEXT NOT NULL,
  historical_stats_retention TEXT NOT NULL DEFAULT 'INDEFINIDA (Agregado Anónimo)',
  -- Garantía por diseño: PRISMA-ERGO jamás puede tener régimen sancionador activo
  CONSTRAINT chk_ergo_never_sanctioned CHECK (app_slug <> 'prisma_ergo' OR sanction_applicable = FALSE)
);

-- 2. Expedientes Seudonimizados y Foco Espacial de Reincidencia (RGPD Art. 4.5 Seudonimización)
-- La identidad real (si aplica) NUNCA reside en esta tabla; sólo en el libro custodiado por el órgano competente.
CREATE TABLE IF NOT EXISTS pseudonymized_dossiers (
  dossier_code TEXT PRIMARY KEY, -- Ej: EXP-EDU-2026-014, EXP-PRL-2026-009, EXP-MOR-2026-004
  app_slug TEXT NOT NULL REFERENCES warehouse_app_policies(app_slug),
  zone_or_unit TEXT NOT NULL,    -- Mesa/Grada, Departamento/Mostrador o Zona Nocturna/Local
  scope_kind TEXT NOT NULL,      -- 'colectivo_zona' | 'expediente_seudonimizado' | 'ergo_mejora_tecnica'
  incident_count INT NOT NULL DEFAULT 1,
  max_severity INT NOT NULL CHECK (max_severity BETWEEN 1 AND 3),
  escalation_step INT NOT NULL CHECK (escalation_step BETWEEN 0 AND 3), -- 0=Exento Ergo, 1=Preventivo, 2=Corrector, 3=Propuesta Sanción
  objective_summary TEXT NOT NULL,
  recommended_proposal TEXT NOT NULL,
  legal_norm_reference TEXT NOT NULL,
  retention_until DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVO'
);

-- 3. Bóveda de Hechos Objetivos (Con fecha de bloqueo/purga automática según sector)
CREATE TABLE IF NOT EXISTS objective_events_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dossier_code TEXT NOT NULL REFERENCES pseudonymized_dossiers(dossier_code) ON DELETE CASCADE,
  app_slug TEXT NOT NULL REFERENCES warehouse_app_policies(app_slug),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metric_type TEXT NOT NULL,     -- 'dB_pico' | 'patron_nlp_ram' | 'sos_coaccion_9999' | 'icpe_ergonomico'
  objective_value TEXT NOT NULL, -- Ej: '85 dB sostenidos (14s)', 'Hash SHA-256 verificado'
  integrity_hash TEXT NOT NULL,
  purge_detail_after DATE NOT NULL,
  detail_purged BOOLEAN NOT NULL DEFAULT FALSE
);

-- 4. Serie Estadística Histórica Agregada (Conservación Indefinida Multi-Anual 100% Anónima)
CREATE TABLE IF NOT EXISTS historical_aggregated_series (
  id SERIAL PRIMARY KEY,
  period_quarter TEXT NOT NULL,  -- '2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'
  app_slug TEXT NOT NULL REFERENCES warehouse_app_policies(app_slug),
  total_monitored_sessions INT NOT NULL DEFAULT 0,
  total_objective_alerts INT NOT NULL DEFAULT 0,
  positive_actions_or_fixes INT NOT NULL DEFAULT 0,
  recurrence_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 0.0
);

ALTER TABLE warehouse_app_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE pseudonymized_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE objective_events_vault ENABLE ROW LEVEL SECURITY;
ALTER TABLE historical_aggregated_series ENABLE ROW LEVEL SECURITY;
