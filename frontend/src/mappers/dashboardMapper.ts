import type { LiveDashboard } from '@/types/live';

export function mapDashboardData(data: LiveDashboard) {
  return {
    summary: {
      healthScore: data.health.Overall,
      status: data.health.Status,
      recommendation: data.recommendations[0],
    },

    health: data.health,

    kpis: data.kpis,

    forecast: data.forecast,

    history: data.history,

    budget: data.budget,

    channels: data.channels,

    risks: data.risks,

    opportunities: data.opportunities,

    recommendations: data.recommendations,
  };
}
