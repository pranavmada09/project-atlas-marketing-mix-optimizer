import type {
  BudgetBusinessInputs,
  BudgetConstraints,
  BudgetStrategy,
} from '@/types/executive';

export const BUDGET_LAB_INPUT_DEFINITIONS = [
  { id: 'channel_capacity', title: 'Channel capacities' },
  { id: 'minimum', title: 'Minimum commitments' },
  { id: 'maximum', title: 'Concentration limits' },
  { id: 'excluded', title: 'Channel exclusions' },
  { id: 'locked', title: 'Locked allocations' },
] as const;

export type BudgetLabInputId =
  (typeof BUDGET_LAB_INPUT_DEFINITIONS)[number]['id'];

export function getBudgetLabInputStatus(
  constraints: BudgetConstraints,
  businessInputs: BudgetBusinessInputs,
) {
  return BUDGET_LAB_INPUT_DEFINITIONS.map((definition) => {
    let added = false;
    if (definition.id === 'channel_capacity') {
      added = Boolean(
        businessInputs.channel_capacity &&
          Object.keys(businessInputs.channel_capacity).length,
      );
    } else if (definition.id === 'minimum') {
      added = Boolean(
        constraints.minimum && Object.keys(constraints.minimum).length,
      );
    } else if (definition.id === 'maximum') {
      added = Boolean(
        constraints.maximum && Object.keys(constraints.maximum).length,
      );
    } else if (definition.id === 'excluded') {
      added = Boolean(constraints.excluded?.length);
    } else if (definition.id === 'locked') {
      added = Boolean(
        constraints.locked && Object.keys(constraints.locked).length,
      );
    }
    return { ...definition, added };
  });
}

export interface ChannelPolicy {
  minimum: number;
  maximum: number | null;
  capacity: number | null;
  excluded: boolean;
}

export type PolicyMap = Record<string, ChannelPolicy>;

export interface EditablePlan {
  allocations: Record<string, number>;
  policies: PolicyMap;
  locks: string[];
}

export interface BalanceResult {
  allocations: Record<string, number>;
  redistributed: number;
  affectedChannels: number;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function sumAllocations(
  allocations: Record<string, number>,
): number {
  return roundMoney(
    Object.values(allocations).reduce((total, value) => total + value, 0),
  );
}

export function strategyAllocations(
  strategy: BudgetStrategy,
): Record<string, number> {
  return Object.fromEntries(
    strategy.channels.map((channel) => [channel.channel, channel.spend]),
  );
}

export function createPolicies(channels: string[]): PolicyMap {
  return Object.fromEntries(
    channels.map((channel) => [
      channel,
      { minimum: 0, maximum: null, capacity: null, excluded: false },
    ]),
  );
}

export function effectiveMinimum(policy: ChannelPolicy): number {
  return policy.excluded ? 0 : Math.max(0, policy.minimum);
}

export function effectiveMaximum(
  policy: ChannelPolicy,
  totalBudget: number,
): number {
  if (policy.excluded) return 0;
  return Math.min(
    totalBudget,
    policy.maximum ?? totalBudget,
    policy.capacity ?? totalBudget,
  );
}

export function clampAllocation(
  value: number,
  policy: ChannelPolicy,
  totalBudget: number,
): number {
  return roundMoney(
    Math.min(
      effectiveMaximum(policy, totalBudget),
      Math.max(effectiveMinimum(policy), Number.isFinite(value) ? value : 0),
    ),
  );
}

export function rebalancePlan({
  allocations,
  channel,
  requested,
  policies,
  locks,
  totalBudget,
  autoBalance,
}: {
  allocations: Record<string, number>;
  channel: string;
  requested: number;
  policies: PolicyMap;
  locks: Set<string>;
  totalBudget: number;
  autoBalance: boolean;
}): BalanceResult {
  const current = allocations[channel] ?? 0;
  const desired = clampAllocation(
    requested,
    policies[channel],
    totalBudget,
  );

  if (!autoBalance) {
    return {
      allocations: { ...allocations, [channel]: desired },
      redistributed: 0,
      affectedChannels: 0,
    };
  }

  const desiredChange = roundMoney(desired - current);
  if (Math.abs(desiredChange) < 0.01) {
    return { allocations, redistributed: 0, affectedChannels: 0 };
  }

  const needsReduction = desiredChange > 0;
  const eligible = Object.keys(allocations)
    .filter(
      (name) =>
        name !== channel &&
        !locks.has(name) &&
        !policies[name].excluded,
    )
    .map((name) => {
      const value = allocations[name] ?? 0;
      const room = needsReduction
        ? value - effectiveMinimum(policies[name])
        : effectiveMaximum(policies[name], totalBudget) - value;
      return { name, room: Math.max(0, roundMoney(room)) };
    })
    .filter((item) => item.room > 0.009);

  const totalRoom = roundMoney(
    eligible.reduce((total, item) => total + item.room, 0),
  );
  if (totalRoom <= 0) {
    return { allocations, redistributed: 0, affectedChannels: 0 };
  }

  const amount = Math.min(Math.abs(desiredChange), totalRoom);
  const signedAmount = needsReduction ? amount : -amount;
  const next = {
    ...allocations,
    [channel]: roundMoney(current + signedAmount),
  };
  let remaining = roundMoney(amount);

  eligible.forEach((item, index) => {
    const movement =
      index === eligible.length - 1
        ? remaining
        : Math.min(
            item.room,
            roundMoney((amount * item.room) / totalRoom),
          );
    next[item.name] = roundMoney(
      (next[item.name] ?? 0) + (needsReduction ? -movement : movement),
    );
    remaining = roundMoney(remaining - movement);
  });

  const totalCorrection = roundMoney(
    sumAllocations(allocations) - sumAllocations(next),
  );
  if (Math.abs(totalCorrection) >= 0.01) {
    next[channel] = roundMoney(next[channel] + totalCorrection);
  }

  return {
    allocations: next,
    redistributed: roundMoney(amount),
    affectedChannels: eligible.length,
  };
}

export function buildConstraints(plan: EditablePlan): BudgetConstraints {
  const minimum = Object.fromEntries(
    Object.entries(plan.policies)
      .filter(([, policy]) => policy.minimum > 0 && !policy.excluded)
      .map(([channel, policy]) => [channel, policy.minimum]),
  );
  const maximum = Object.fromEntries(
    Object.entries(plan.policies)
      .filter(([, policy]) => policy.maximum !== null && !policy.excluded)
      .map(([channel, policy]) => [channel, policy.maximum as number]),
  );
  const locked = Object.fromEntries(
    plan.locks.map((channel) => [channel, plan.allocations[channel]]),
  );
  const excluded = Object.entries(plan.policies)
    .filter(([, policy]) => policy.excluded)
    .map(([channel]) => channel);

  return {
    ...(Object.keys(minimum).length ? { minimum } : {}),
    ...(Object.keys(maximum).length ? { maximum } : {}),
    ...(Object.keys(locked).length ? { locked } : {}),
    ...(excluded.length ? { excluded } : {}),
  };
}

export function buildCapacityInputs(plan: EditablePlan) {
  const capacities = Object.fromEntries(
    Object.entries(plan.policies)
      .filter(([, policy]) => policy.capacity !== null && !policy.excluded)
      .map(([channel, policy]) => [channel, policy.capacity as number]),
  );
  return Object.keys(capacities).length
    ? { channel_capacity: capacities }
    : {};
}

export function validatePolicies(
  allocations: Record<string, number>,
  policies: PolicyMap,
): string[] {
  return Object.entries(policies).flatMap(([channel, policy]) => {
    const errors: string[] = [];
    const allocation = allocations[channel] ?? 0;
    const maximum = policy.maximum ?? Number.POSITIVE_INFINITY;
    const capacity = policy.capacity ?? Number.POSITIVE_INFINITY;

    if (policy.minimum > maximum) {
      errors.push(`${channel}: minimum exceeds maximum.`);
    }
    if (policy.minimum > capacity) {
      errors.push(`${channel}: minimum exceeds supplied capacity.`);
    }
    if (allocation < effectiveMinimum(policy) - 0.01) {
      errors.push(`${channel}: allocation is below its minimum.`);
    }
    if (
      allocation >
      effectiveMaximum(policy, Number.MAX_SAFE_INTEGER) + 0.01
    ) {
      errors.push(`${channel}: allocation exceeds its maximum or capacity.`);
    }
    if (policy.excluded && allocation > 0.01) {
      errors.push(`${channel}: excluded channels must have zero allocation.`);
    }
    return errors;
  });
}
