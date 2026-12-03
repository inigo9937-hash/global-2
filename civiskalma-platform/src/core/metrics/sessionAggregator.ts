/**
 * src/core/metrics/sessionAggregator.ts
 * Agregador estadístico transversal (Educación + Empresa PRL Anti-Mobbing)
 */

import { IncidentEvent, MonitoringSession } from "../../shared/lib/supabase";

export interface AggregatedMetrics {
  totalSessions: number;
  avgAcousticDb: number;
  maxPeakDb: number;
  avgCalmPct: number;
  totalIncidents: number;
  highSeverityIncidents: number;
  topHotspotWorkspace: string;
  byChannel: Record<string, number>;
}

export function aggregateTenantMetrics(
  sessions: MonitoringSession[],
  incidents: IncidentEvent[]
): AggregatedMetrics {
  const totalSessions = sessions.length;
  const avgAcousticDb =
    totalSessions > 0
      ? Math.round((sessions.reduce((acc, s) => acc + s.avg_acoustic_level, 0) / totalSessions) * 10) / 10
      : 0;
  const maxPeakDb =
    totalSessions > 0 ? Math.max(...sessions.map((s) => s.peak_acoustic_level)) : 0;
  const avgCalmPct =
    totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.calm_percentage, 0) / totalSessions)
      : 100;

  const byChannel: Record<string, number> = {
    acoustic: 0,
    speech_keyword: 0,
    text_chat: 0,
    silent_sos: 0,
  };
  const workspaceCounts: Record<string, number> = {};

  let highSeverityIncidents = 0;
  for (const inc of incidents) {
    byChannel[inc.channel] = (byChannel[inc.channel] || 0) + 1;
    if (inc.severity >= 3) highSeverityIncidents += 1;
    const wName = inc.workspace_name || inc.workspace_id;
    workspaceCounts[wName] = (workspaceCounts[wName] || 0) + 1;
  }

  const topHotspotWorkspace =
    Object.entries(workspaceCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Sin focos activos";

  return {
    totalSessions,
    avgAcousticDb,
    maxPeakDb,
    avgCalmPct,
    totalIncidents: incidents.length,
    highSeverityIncidents,
    topHotspotWorkspace,
    byChannel,
  };
}
