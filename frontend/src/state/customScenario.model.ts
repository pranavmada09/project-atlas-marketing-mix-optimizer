import type {
  BudgetSimulationRequestV2,
  BudgetSimulationResponseV2,
} from '@/types/executive';

const STORAGE_KEY = 'atlas:custom-plan:v2';
const SCHEMA_VERSION = 2;

export type CustomPlanSource =
  | 'EVIDENCE_WEIGHTED_PORTFOLIO'
  | 'RECENT_MIX_BASELINE'
  | 'PURE_EFFICIENCY_FRONTIER';

export interface StoredCustomPlan {
  schema_version: 2;
  planning_month: string;
  total_budget: number;
  allocations: Record<string, number>;
  source_allocations: Record<string, number>;
  user_edited: true;
  request: BudgetSimulationRequestV2;
  simulation: BudgetSimulationResponseV2;
  model_identifier: string | null;
  source_plan: CustomPlanSource;
  saved_at: string;
}

export interface SaveCustomPlanInput {
  request: BudgetSimulationRequestV2;
  simulation: BudgetSimulationResponseV2;
  sourcePlan: CustomPlanSource;
  sourceAllocations: Record<string, number>;
}

export interface CustomScenarioContextValue {
  customPlan: StoredCustomPlan | null;
  saveCustomPlan: (input: SaveCustomPlanInput) => void;
  clearCustomPlan: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function allocationsMatch(
  left: Record<string, number>,
  right: Record<string, number>,
  tolerance = 0.01,
): boolean {
  const leftChannels = Object.keys(left).sort();
  const rightChannels = Object.keys(right).sort();
  return (
    leftChannels.length === rightChannels.length &&
    leftChannels.every(
      (channel, index) =>
        channel === rightChannels[index] &&
        Number.isFinite(left[channel]) &&
        Number.isFinite(right[channel]) &&
        Math.abs(left[channel] - right[channel]) <= tolerance,
    )
  );
}

export function hasUserAllocationEdit(
  allocations: Record<string, number>,
  sourceAllocations: Record<string, number>,
): boolean {
  return !allocationsMatch(allocations, sourceAllocations);
}

export function simulationMatchesAllocations(
  simulation: BudgetSimulationResponseV2,
  allocations: Record<string, number>,
): boolean {
  const expectedChannels = Object.keys(allocations).sort();
  const responseChannels = simulation.channels
    .map((channel) => channel.channel)
    .sort();
  if (
    expectedChannels.length !== responseChannels.length ||
    expectedChannels.some(
      (channel, index) => channel !== responseChannels[index],
    )
  ) {
    return false;
  }
  const responseByChannel = new Map(
    simulation.channels.map((channel) => [channel.channel, channel.spend]),
  );
  return expectedChannels.every(
    (channel) =>
      Math.abs(
        (responseByChannel.get(channel) ?? Number.NaN) -
          allocations[channel],
      ) <= 0.01,
  );
}

export function readStoredCustomPlan(): StoredCustomPlan | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.schema_version !== SCHEMA_VERSION ||
      typeof parsed.planning_month !== 'string' ||
      typeof parsed.total_budget !== 'number' ||
      !isRecord(parsed.allocations) ||
      !isRecord(parsed.source_allocations) ||
      parsed.user_edited !== true ||
      !isRecord(parsed.request) ||
      !isRecord(parsed.simulation) ||
      !isRecord(parsed.request.allocations) ||
      !isRecord(parsed.request.constraints) ||
      !isRecord(parsed.request.business_inputs) ||
      !Array.isArray(parsed.simulation.channels) ||
      !parsed.simulation.channels.every(
        (channel) =>
          isRecord(channel) &&
          typeof channel.channel === 'string' &&
          typeof channel.spend === 'number',
      ) ||
      !isRecord(parsed.simulation.model) ||
      typeof parsed.simulation.model.name !== 'string' ||
      typeof parsed.simulation.planning_month !== 'string' ||
      typeof parsed.simulation.total_budget !== 'number' ||
      !(
        parsed.model_identifier === null ||
        typeof parsed.model_identifier === 'string'
      ) ||
      ![
        'EVIDENCE_WEIGHTED_PORTFOLIO',
        'RECENT_MIX_BASELINE',
        'PURE_EFFICIENCY_FRONTIER',
      ].includes(String(parsed.source_plan)) ||
      typeof parsed.saved_at !== 'string'
    ) {
      return null;
    }
    return parsed as unknown as StoredCustomPlan;
  } catch {
    return null;
  }
}

export function writeStoredCustomPlan(plan: StoredCustomPlan | null) {
  try {
    if (plan) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // React state remains authoritative when session storage is unavailable.
  }
}

export function validateCustomPlanContext(
  plan: StoredCustomPlan,
  context: {
    planningMonth: string;
    totalBudget: number;
    channels: string[];
    modelIdentifier?: string;
  },
): { valid: true } | { valid: false; reason: string } {
  if (plan.planning_month !== context.planningMonth) {
    return { valid: false, reason: 'planning_month_mismatch' };
  }
  if (Math.abs(plan.total_budget - context.totalBudget) > 0.01) {
    return { valid: false, reason: 'budget_mismatch' };
  }
  if (
    plan.request.planning_month !== context.planningMonth ||
    Math.abs(plan.request.total_budget - context.totalBudget) > 0.01
  ) {
    return { valid: false, reason: 'request_context_mismatch' };
  }

  const expectedChannels = [...context.channels].sort();
  const storedChannels = Object.keys(plan.allocations).sort();
  if (
    expectedChannels.length !== storedChannels.length ||
    expectedChannels.some(
      (channel, index) => channel !== storedChannels[index],
    )
  ) {
    return { valid: false, reason: 'channel_set_mismatch' };
  }

  const values = Object.values(plan.allocations);
  if (
    values.some((value) => !Number.isFinite(value) || value < 0) ||
    Math.abs(
      values.reduce((total, value) => total + value, 0) -
        context.totalBudget,
    ) > 0.01
  ) {
    return { valid: false, reason: 'allocation_total_mismatch' };
  }

  if (
    !allocationsMatch(
      Object.fromEntries(
        Object.entries(plan.source_allocations).map(([channel, value]) => [
          channel,
          Number(value),
        ]),
      ),
      Object.fromEntries(
        expectedChannels.map((channel) => [
          channel,
          Number(plan.source_allocations[channel]),
        ]),
      ),
    ) ||
    !hasUserAllocationEdit(plan.allocations, plan.source_allocations)
  ) {
    return { valid: false, reason: 'not_a_user_edited_allocation' };
  }

  if (
    Object.keys(plan.request.allocations).length !== storedChannels.length ||
    storedChannels.some(
      (channel) =>
        Math.abs(
          (plan.request.allocations[channel] ?? Number.NaN) -
            plan.allocations[channel],
        ) > 0.01,
    )
  ) {
    return { valid: false, reason: 'request_allocation_mismatch' };
  }

  if (
    Math.abs(plan.simulation.total_budget - context.totalBudget) > 0.01 ||
    plan.simulation.planning_month !== context.planningMonth ||
    !simulationMatchesAllocations(plan.simulation, plan.allocations)
  ) {
    return { valid: false, reason: 'stored_simulation_mismatch' };
  }

  if (
    context.modelIdentifier &&
    plan.model_identifier &&
    context.modelIdentifier !== plan.model_identifier
  ) {
    return { valid: false, reason: 'model_context_mismatch' };
  }

  return { valid: true };
}

export function createStoredCustomPlan({
  request,
  simulation,
  sourcePlan,
  sourceAllocations,
}: SaveCustomPlanInput): StoredCustomPlan | null {
  if (!hasUserAllocationEdit(request.allocations, sourceAllocations)) {
    return null;
  }
  return {
    schema_version: SCHEMA_VERSION,
    planning_month: request.planning_month,
    total_budget: request.total_budget,
    allocations: { ...request.allocations },
    source_allocations: { ...sourceAllocations },
    user_edited: true,
    request: {
      ...request,
      allocations: { ...request.allocations },
      constraints: {
        ...request.constraints,
        minimum: request.constraints.minimum
          ? { ...request.constraints.minimum }
          : undefined,
        maximum: request.constraints.maximum
          ? { ...request.constraints.maximum }
          : undefined,
        locked: request.constraints.locked
          ? { ...request.constraints.locked }
          : undefined,
        excluded: request.constraints.excluded
          ? [...request.constraints.excluded]
          : undefined,
      },
      business_inputs: {
        ...request.business_inputs,
        channel_capacity: request.business_inputs.channel_capacity
          ? { ...request.business_inputs.channel_capacity }
          : undefined,
      },
    },
    simulation,
    model_identifier: simulation.model?.name ?? null,
    source_plan: sourcePlan,
    saved_at: new Date().toISOString(),
  };
}
