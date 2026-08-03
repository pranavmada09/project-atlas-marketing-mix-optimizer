// ─────────────────────────────────────────────────────────────────────────────
// PROJECT ATLAS — API Configuration
// All endpoint paths and API-level settings live here.
// The Axios instance is in services/api.ts.
// ─────────────────────────────────────────────────────────────────────────────

/** Base URL for the FastAPI backend. Defaults to its local IPv4 address. */
const configuredApiBaseUrl =
  (import.meta as ImportMeta & { env: Record<string, string> }).env
    .VITE_API_BASE_URL?.trim();

export const API_BASE_URL: string = (
  configuredApiBaseUrl || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

/** API version prefix (update here if the backend adds /v2 later) */
export const API_VERSION = '' as const;

/** Default request timeout in milliseconds */
export const API_TIMEOUT_MS = 30_000;

// ─── Endpoint paths ───────────────────────────────────────────────────────────
// All backend endpoint paths, grouped by domain.
// Import these in services/atlasApi.ts — never hardcode paths in hooks or components.

export const ENDPOINTS = {
  // Dashboard (Executive Dashboard)
  dashboard: {
    summary: '/api/dashboard',
  },

  // KPI & business health
  kpi: {
    summary: '/api/kpi/summary',
    health: '/api/kpi/health',
    businessMetrics: '/api/kpi/business-metrics',
  },

  // Channel performance
  channels: {
    list: '/api/channels',
    detail: (name: string) => `/api/channels/${encodeURIComponent(name)}`,
  },

  // Budget optimizer
  optimizer: {
    recommendations: '/api/optimizer/recommendations',
    simulate: '/api/optimizer/simulate',
  },

  // Forecasting
  forecast: {
    history: '/api/forecast/history',
    projection: '/api/forecast/projection',
  },

  // Scenario simulation
  scenarios: {
    simulate: '/api/scenarios/simulate',
  },

  // Decision intelligence
  decisions: {
    recommendations: '/api/decisions/recommendations',
    evidence: '/api/decisions/evidence',
    risks: '/api/decisions/risks',
    opportunities: '/api/decisions/opportunities',
  },

  // Reporting
  report: {
    export: '/api/report/export',
  },
} as const;
