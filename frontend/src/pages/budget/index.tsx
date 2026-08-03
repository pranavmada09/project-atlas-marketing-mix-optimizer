import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Lock,
  LockOpen,
  RotateCcw,
} from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useBudgetSimulationV2 } from '@/hooks/useBudgetLab';
import {
  useBudgetStrategiesV2,
  useDecisionAuditV2,
  useDiscoveriesV2,
  useEvidenceWeightedPortfolio,
} from '@/hooks/useExecutiveAnswer';
import {
  formatCompactCount,
  formatExactCurrency,
  formatExecutiveCurrency,
  formatPercent,
  formatRoas,
} from '@/lib/executiveFormatters';
import {
  buildCapacityInputs,
  buildConstraints,
  clampAllocation,
  createPolicies,
  effectiveMaximum,
  effectiveMinimum,
  rebalancePlan,
  roundMoney,
  strategyAllocations,
  sumAllocations,
  validatePolicies,
  type ChannelPolicy,
  type EditablePlan,
  type PolicyMap,
} from '@/lib/budgetAllocator';
import type {
  BudgetChannelOutcome,
  BudgetSimulationRequestV2,
  BudgetStrategies,
  BudgetStrategy,
  ChannelRole,
  Discovery,
  DiscoveryAudit,
  EvidenceWeightedPortfolio,
  JsonValue,
} from '@/types/executive';
import {
  hasUserAllocationEdit,
  simulationMatchesAllocations,
  type CustomPlanSource,
} from '@/state/customScenario.model';
import { useCustomScenario } from '@/state/useCustomScenario';

type StrategyKey =
  | 'EVIDENCE_WEIGHTED_PORTFOLIO'
  | 'RECENT_MIX_BASELINE'
  | 'PURE_EFFICIENCY_FRONTIER'
  | 'CUSTOM';

const STRATEGY_OPTIONS: Array<{
  key: StrategyKey;
  label: string;
  note?: string;
}> = [
  {
    key: 'EVIDENCE_WEIGHTED_PORTFOLIO',
    label: 'ATLAS Portfolio',
    note: 'Evidence-weighted all-channel starting portfolio',
  },
  {
    key: 'RECENT_MIX_BASELINE',
    label: 'Recent Mix',
    note: 'Historical allocation scaled to ₹50L',
  },
  {
    key: 'PURE_EFFICIENCY_FRONTIER',
    label: 'Pure Frontier',
    note: 'Highest modeled attributed return · concentrated benchmark',
  },
];

const CHANNEL_COLORS: Record<string, string> = {
  Affiliate: '#6172F3',
  Email: '#3157D5',
  'Google Display': '#F79009',
  'Google Search': '#2E90FA',
  Influencer: '#7A5AF8',
  'Instagram Reels': '#D444A5',
  'Meta Ads': '#475467',
  'Organic Social': '#17B26A',
  SMS: '#0E9384',
  YouTube: '#E05A4F',
};

const CHANNEL_DISPLAY_ORDER = [
  'Email',
  'SMS',
  'Affiliate',
  'Organic Social',
  'Google Search',
  'Influencer',
  'Instagram Reels',
  'Meta Ads',
  'YouTube',
  'Google Display',
] as const;

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [delay, value]);
  return debounced;
}

function supportLabel(status: string): string {
  const labels: Record<string, string> = {
    within_observed: 'Strong historical support',
    near_observed_edge: 'Observed edge',
    extrapolation_low: 'Lower-spend model applied',
    extrapolation_high: 'Outside observed range',
    not_allocated: 'Not allocated',
  };
  return (
    labels[status] ??
    status
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function supportDescription(status: string): string {
  const descriptions: Record<string, string> = {
    within_observed:
      'The implied daily spend is within the central P10–P90 range of observed daily spend.',
    near_observed_edge:
      'The implied daily spend is within the observed P05–P95 range, near one of its edges.',
    extrapolation_low:
      'The allocation is below P05 historical daily spend, so the server applies lower-spend model economics.',
    extrapolation_high:
      'The allocation is above P95 historical daily spend and sits outside the primary observed range.',
    not_allocated: 'No spend is allocated to this channel in the active plan.',
  };
  return descriptions[status] ?? 'Model basis returned by the scenario service.';
}

function formatExecutiveCustomers(value: number): string {
  if (Math.abs(value) >= 1000) return formatCompactCount(value);
  return Math.round(value).toLocaleString('en-IN');
}

function objectValue(value: JsonValue | undefined): Record<string, JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function arrayValue(value: JsonValue | undefined): Record<string, JsonValue>[] {
  return Array.isArray(value) ? value.map(objectValue) : [];
}

function numericValue(value: JsonValue | undefined): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

function channelAllocationReason({
  channel,
  outcome,
  discoveries,
  auditDiscoveries,
}: {
  channel: string;
  outcome?: BudgetChannelOutcome;
  discoveries: Discovery[];
  auditDiscoveries: Record<string, DiscoveryAudit>;
}): string {
  const f01 = discoveries.find((item) => item.id === 'F01');
  const f02 = discoveries.find((item) => item.id === 'F02');
  const f04 = discoveries.find((item) => item.id === 'F04');
  const f06 = discoveries.find((item) => item.id === 'F06');
  const rankFrequency = objectValue(f06?.evidence.monthly_rank_frequency);
  const channelFrequency = objectValue(rankFrequency[channel]);
  const topOne = numericValue(channelFrequency.top_1);
  const topThree = numericValue(channelFrequency.top_3);
  const periods = topOne || topThree || 36;
  if (channel === 'Email') {
    return `Email ranked first in all ${topOne ?? periods} historical months and models ${outcome ? `${formatRoas(outcome.expected_roas)} return` : 'strong return'} at this allocation.`;
  }
  if (channel === 'SMS') {
    return `SMS remained in the top three across all ${topThree ?? periods} historical months and models ${outcome ? `${formatRoas(outcome.expected_roas)} return` : 'strong return'} at this allocation.`;
  }
  if (channel === 'Affiliate') {
    const revenueShare = numericValue(f01?.evidence.revenue_share_percent);
    const spendShare = numericValue(f01?.evidence.spend_share_percent);
    if (revenueShare !== undefined && spendShare !== undefined && outcome) {
      return `Affiliate produced ${formatPercent(revenueShare)} of historical attributed revenue from ${formatPercent(spendShare)} of spend and models ${formatRoas(outcome.expected_roas)} ROAS at this allocation.`;
    }
  }
  if (channel === 'Google Search') {
    const yearly = arrayValue(auditDiscoveries.F03?.audit_evidence?.yearly_weekday_weekend);
    const latestGap = numericValue(yearly.at(-1)?.weekend_minus_weekday_roas_percent);
    return `Search models ${outcome ? formatRoas(outcome.expected_roas) : 'a backend-calculated'} monthly ROAS at this allocation.${latestGap !== undefined ? ` Historical evidence shows weekend ROAS was approximately ${formatPercent(Math.abs(latestGap))} below weekday ROAS in the latest observed year.` : ' Historical evidence consistently shows lower weekend ROAS than weekday ROAS.'}`;
  }
  if (channel === 'Meta Ads') {
    const threshold = numericValue(f04?.evidence.detected_breakpoint_daily_spend);
    const daily = outcome?.historical_support.implied_daily_spend;
    if (threshold !== undefined && daily !== undefined) {
      const lower = daily < threshold;
      return `At this allocation, Meta’s implied daily spend remains ${lower ? 'below' : 'above'} the validated spend-regime threshold, so the model applies the ${lower ? 'lower' : 'higher'}-spend economics.`;
    }
  }
  if (channel === 'Google Display') {
    const lowestChannel = f02?.evidence.lowest_roas_channel;
    const lowestRoas = numericValue(f02?.evidence.lowest_roas);
    if (lowestChannel === channel && lowestRoas !== undefined) {
      return `Google Display has the lowest observed weighted ROAS among the 10 channels at ${formatRoas(lowestRoas)}, so ATLAS reduces its modeled direct-response allocation.`;
    }
  }
  if (channel === 'YouTube') {
    return 'Measured direct-response efficiency is weaker at this allocation, so ATLAS reduces the modeled direct-response amount.';
  }
  return outcome
    ? `At this allocation, the model estimates ${formatExecutiveCurrency(outcome.expected_revenue)} in monthly attributed revenue at ${formatRoas(outcome.expected_roas)} ROAS.`
    : 'The channel rationale will appear with the next valid backend scenario.';
}

function channelBusinessCheck(channel: string): string {
  const checks: Record<string, string> = {
    Email:
      'Confirm audience size, contact frequency and deliverability before finalizing the amount.',
    SMS:
      'Confirm the reachable audience, consent coverage and send-volume limits before finalizing the amount.',
    Affiliate:
      'The historical share difference does not prove unlimited capacity, incremental lift or profit.',
    'Organic Social':
      'Historical attributed response may not capture every longer-term or assisted effect.',
    'Google Search':
      'Monitor whether current search demand and conversion behaviour remain consistent with the historical pattern.',
    Influencer:
      'The dataset measures attributed response but may not capture the complete longer-term brand or assisted-conversion effect.',
    'Instagram Reels':
      'The dataset may not capture the channel’s complete assisted-conversion or longer-term brand effect.',
    'Meta Ads':
      'The spend-regime threshold is a historical boundary—not a recommended cap or a smooth saturation point.',
    YouTube:
      'The dataset does not establish YouTube’s complete brand or assisted-conversion value.',
    'Google Display':
      'The dataset does not establish the channel’s complete brand or assisted-conversion value.',
  };
  return checks[channel] ?? 'Confirm current commercial and operational limits before finalizing this amount.';
}

function InformationLabel({
  children,
  amber = false,
}: {
  children: ReactNode;
  amber?: boolean;
}) {
  return (
    <span
      className={`inline-flex border px-2 py-1 text-[9px] font-semibold tracking-[0.14em] ${
        amber
          ? 'border-[#FEC84B] bg-[#FFFAEB] text-[#B54708]'
          : 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
      }`}
    >
      {children}
    </span>
  );
}

function LoadingPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 py-12 md:px-10 lg:px-12">
      <Skeleton className="h-4 w-40 bg-black/10" />
      <Skeleton className="mt-5 h-12 max-w-xl bg-black/10" />
      <div className="mt-12 grid gap-10 lg:grid-cols-[1.85fr_1fr]">
        <div className="space-y-3">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-20 bg-black/10" />
          ))}
        </div>
        <Skeleton className="h-[560px] bg-black/10" />
      </div>
    </div>
  );
}

function ErrorPage({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-[1280px] items-center px-5 md:px-10">
      <div className="w-full border-y border-[#d6b9b5] py-12">
        <p className="text-[10px] font-semibold tracking-[0.16em] text-[#904d45]">
          LIVE MODEL CONNECTION
        </p>
        <h1 className="mt-4 text-3xl font-medium tracking-tight">
          Unable to load the live Budget Lab.
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-[#67685f]">
          Allocation controls require the current ATLAS strategy and evidence
          contracts. No static outcomes are shown.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-7 inline-flex items-center gap-2 border border-[#2b5038] px-4 py-2.5 text-xs font-semibold text-[#244a35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#244a35] focus-visible:ring-offset-2"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Retry live model
        </button>
      </div>
    </div>
  );
}

function StrategyControl({
  active,
  onSelect,
}: {
  active: StrategyKey;
  onSelect: (strategy: StrategyKey) => void;
}) {
  return (
    <div
      className="grid overflow-hidden border border-[#DCE5E0] bg-[#F0F5F2] p-1 sm:grid-cols-3"
      aria-label="Allocation strategy"
    >
      {STRATEGY_OPTIONS.map((option) => {
        const selected = option.key === active;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(option.key)}
            className={`min-h-14 px-3 py-2 text-left focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
              selected
                ? 'bg-white text-[#17211E] shadow-[0_1px_2px_rgba(23,33,30,0.06)]'
                : 'text-[#69746F] hover:bg-white/60 hover:text-[#34423E]'
            }`}
          >
            <span className="block text-xs font-semibold">{option.label}</span>
            {option.note && (
              <span
                className={`mt-1 block text-[8px] leading-3 ${
                  selected ? 'text-[#0B6F5D]' : 'text-[#8A9690]'
                }`}
              >
                {option.note}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function EvidenceValue({ value, fieldKey }: { value: JsonValue; fieldKey?: string }) {
  if (value === null) return <span>—</span>;
  if (typeof value === 'boolean') return <span>{value ? 'Yes' : 'No'}</span>;
  if (typeof value === 'number') {
    const key = fieldKey ?? '';
    const formatted =
      key.includes('percent') || key === 'CTR' || key === 'CVR'
        ? formatPercent(value)
        : key.toLowerCase().includes('roas')
          ? formatRoas(value)
          : ['CPC', 'AOV', 'CPA', 'CAC'].includes(key) || key.includes('spend') || key.includes('revenue') || key.includes('breakpoint')
            ? formatExactCurrency(value)
            : value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return <span className="tabular-nums">{formatted}</span>;
  }
  if (typeof value === 'string') return <span>{value}</span>;
  if (Array.isArray(value)) {
    return (
      <div className="space-y-2">
        {value.map((item, index) => (
          <div key={index} className="border-l border-[#DCE5E0] pl-3">
            <EvidenceValue value={item} fieldKey={fieldKey} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <dl className="space-y-2">
      {Object.entries(value).map(([key, nested]) => (
        <div key={key} className="grid grid-cols-[minmax(100px,.8fr)_1.2fr] gap-3">
          <dt className="break-words text-[#667085]">
            {key.replaceAll('_', ' ')}
          </dt>
          <dd className="break-words">
            <EvidenceValue value={nested} fieldKey={key} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ChannelEvidenceDrawer({
  discovery,
  onClose,
}: {
  discovery?: Discovery;
  onClose: () => void;
}) {
  return (
    <Sheet open={Boolean(discovery)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-[#E4E7EC] bg-white p-7 text-[#101828] [&>button]:hidden sm:w-[32vw] sm:min-w-[400px] sm:max-w-[520px]">
        {discovery && (
          <>
            <SheetHeader className="sticky top-0 z-10 border-b border-[#E4E7EC] bg-white pb-6 pr-24 text-left">
              <SheetClose className="absolute right-0 top-0 border border-[#BFD7CC] px-3 py-2 text-xs font-semibold text-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
                Close evidence
              </SheetClose>
              <p className="font-mono text-[10px] tracking-[0.15em] text-[#0B6F5D]">
                {discovery.id} · {discovery.classification.toUpperCase()}
              </p>
              <SheetTitle className="mt-3 text-2xl font-medium leading-tight tracking-tight">
                {discovery.claim}
              </SheetTitle>
              <SheetDescription className="text-xs text-[#667085]">
                {discovery.scope} · {discovery.evidence_strength} evidence
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-7 py-7 text-xs leading-5">
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                  Evidence
                </h3>
                <div className="mt-3 border-y border-[#E4E7EC] py-4">
                  <EvidenceValue value={discovery.evidence} />
                </div>
              </section>
              <section className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                    Method
                  </h3>
                  <p className="mt-2">{discovery.method}</p>
                </div>
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                    What it means
                  </h3>
                  <p className="mt-2">{discovery.business_implication}</p>
                </div>
              </section>
              <section>
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                  Validation
                </h3>
                <div className="mt-3 border-l-2 border-[#83BE9A] pl-4">
                  <EvidenceValue value={discovery.validation} />
                </div>
              </section>
              <section className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                    Limitation
                  </h3>
                  {discovery.limitations.map((item) => (
                    <p key={item} className="mt-2">
                      {item}
                    </p>
                  ))}
                </div>
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                    Would change if
                  </h3>
                  {discovery.would_change_if.map((item) => (
                    <p key={item} className="mt-2">
                      {item}
                    </p>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ContextMetric({
  label,
  value,
  title,
}: {
  label: string;
  value: string;
  title?: string;
}) {
  return (
    <div className="border-t border-[#E4E7EC] pt-3">
      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#667085]">
        {label}
      </p>
      <p className="mt-2 text-sm font-medium tabular-nums" title={title}>
        {value}
      </p>
    </div>
  );
}

function ChannelDetails({
  channel,
  outcome,
  role,
  policy,
  planningModel,
  metaDiscovery,
  searchDiscovery,
  onPolicyChange,
  onExclude,
  onEvidence,
  disabled,
}: {
  channel: string;
  outcome?: BudgetChannelOutcome;
  role?: ChannelRole;
  policy: ChannelPolicy;
  planningModel?: BudgetStrategy['model'];
  metaDiscovery?: Discovery;
  searchDiscovery?: Discovery;
  onPolicyChange: (
    field: 'minimum' | 'maximum' | 'capacity',
    value: number | null,
  ) => void;
  onExclude: () => void;
  onEvidence: () => void;
  disabled: boolean;
}) {
  const metaBreakpoint =
    metaDiscovery?.evidence.detected_breakpoint_daily_spend;
  const searchYears = searchDiscovery?.evidence.yearly;

  return (
    <div className="bg-white py-2">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#667085]">
            Modeled monthly channel outcome
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <ContextMetric
              label="Modeled monthly revenue"
              value={
                outcome
                  ? formatExecutiveCurrency(outcome.expected_revenue)
                  : '—'
              }
              title={
                outcome
                  ? formatExactCurrency(outcome.expected_revenue)
                  : undefined
              }
            />
            <ContextMetric
              label="Modeled new customers"
              value={
                outcome
                  ? formatExecutiveCustomers(outcome.expected_customers)
                  : '—'
              }
            />
            <ContextMetric
              label="Modeled monthly ROAS"
              value={outcome ? formatRoas(outcome.expected_roas) : '—'}
            />
            <ContextMetric
              label="ATLAS reference marginal value"
              value={
                role
                  ? `${role.marginal_economic_value_per_rupee.toFixed(3)} / ₹1`
                  : 'Not returned'
              }
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#667085]">
              Channel limits
            </p>
            <InformationLabel amber>BUSINESS CONSTRAINT</InformationLabel>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                field: 'minimum' as const,
                label: 'Minimum ₹',
                value: policy.minimum || '',
              },
              {
                field: 'maximum' as const,
                label: 'Maximum ₹',
                value: policy.maximum ?? '',
              },
              {
                field: 'capacity' as const,
                label: 'Capacity ₹',
                value: policy.capacity ?? '',
              },
            ].map((input) => (
              <label key={input.field} className="text-[10px] text-[#6d6e65]">
                {input.label}
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={input.value}
                  disabled={disabled || policy.excluded}
                  onChange={(event) =>
                    onPolicyChange(
                      input.field,
                      event.target.value === ''
                        ? null
                        : Number(event.target.value),
                    )
                  }
                  className="mt-1.5 w-full border border-[#C8D4CE] bg-white px-2 py-2 text-right text-xs tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:opacity-50"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={onExclude}
            disabled={disabled}
            className="mt-4 border border-[#C8D4CE] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#34423E] hover:border-[#0B6F5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:opacity-50"
          >
            {policy.excluded ? 'Include channel' : 'Exclude channel'}
          </button>
          <p className="mt-3 text-[10px] leading-4 text-[#667085]">
            Capacity is a supplied business constraint. Historical support is
            not operational capacity.
          </p>
        </div>
      </div>

      {channel === 'Meta Ads' && (
        <div className="mt-6 border-t border-[#E4E7EC] pt-5">
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#0B6F5D]">
            Meta spend regime · backend model
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <ContextMetric
              label="Implied daily spend"
              value={
                outcome
                  ? formatExecutiveCurrency(
                      outcome.historical_support.implied_daily_spend,
                    )
                  : '—'
              }
            />
            <ContextMetric
               label="Validated spend-regime threshold"
              value={
                typeof metaBreakpoint === 'number'
                  ? formatExecutiveCurrency(metaBreakpoint)
                  : '—'
              }
            />
            <ContextMetric
               label="Current spend regime"
               value={
                 outcome && typeof metaBreakpoint === 'number'
                   ? outcome.historical_support.implied_daily_spend < metaBreakpoint
                     ? 'Lower-spend model applied'
                     : 'Higher-spend model applied'
                   : 'Applied server-side'
               }
            />
            <ContextMetric
              label="Modeled economics"
              value={outcome ? formatRoas(outcome.expected_roas) : '—'}
            />
          </div>
          <p className="mt-3 text-[10px] leading-4 text-[#667085]">
            {planningModel?.meta_regime_method} This is a historical regime boundary, not a recommended cap or a smooth saturation point.
          </p>
        </div>
      )}

      {channel === 'Google Search' && (
        <div className="mt-6 border-t border-[#E4E7EC] pt-5">
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#0B6F5D]">
            Search calendar effect · backend model
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <ContextMetric
              label="Weekdays"
              value={
                planningModel
                  ? String(planningModel.planning_calendar.weekday_days)
                  : '—'
              }
            />
            <ContextMetric
              label="Weekend days"
              value={
                planningModel
                  ? String(planningModel.planning_calendar.weekend_days)
                  : '—'
              }
            />
            <ContextMetric
              label="Calendar method"
              value="Weighted effect"
            />
          </div>
          <p className="mt-3 text-[10px] leading-4 text-[#667085]">
            {planningModel?.search_calendar_method}
          </p>
          {Array.isArray(searchYears) && (
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {searchYears.map((item, index) => {
                if (!item || typeof item !== 'object' || Array.isArray(item)) {
                  return null;
                }
                return (
                  <div
                    key={index}
                    className="rounded-md border border-[#E4E7EC] px-3 py-2 text-[10px]"
                  >
                    <p className="font-semibold">{String(item.year)}</p>
                    <p className="mt-1 text-[#667085]">
                      Weekday {String(item.weekday_roas)}× · Weekend{' '}
                      {String(item.weekend_roas)}×
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-5 border-t border-[#E4E7EC] pt-5 md:grid-cols-2">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
            Model basis and capacity
          </p>
          <p className="mt-2 text-xs">
            {outcome
              ? supportLabel(outcome.historical_support.status)
              : 'Awaiting backend outcome'}
          </p>
          <p className="mt-1 text-[10px] text-[#667085]">
            Business capacity: {outcome?.business_capacity_status ?? '—'}
          </p>
          {(outcome?.warnings ?? role?.warnings ?? []).map((warning) => (
            <p key={warning} className="mt-2 text-[10px] text-[#B54708]">
              {warning}
            </p>
          ))}
        </div>
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
            Evidence IDs
          </p>
          <p className="mt-2 text-xs text-[#475467]">
            {(role?.evidence_ids ?? outcome?.applicable_evidence_ids ?? []).join(
              ' · ',
            ) || 'No channel-specific evidence returned'}
          </p>
          <button
            type="button"
            onClick={onEvidence}
            className="mt-3 text-xs font-semibold text-[#0B6F5D] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
          >
            Why this channel?
          </button>
        </div>
      </div>
    </div>
  );
}

function ChannelConfigDrawer({
  channel,
  outcome,
  role,
  policy,
  planningModel,
  metaDiscovery,
  searchDiscovery,
  locked,
  onClose,
  onPolicyChange,
  onExclude,
  onToggleLock,
  onEvidence,
}: {
  channel?: string;
  outcome?: BudgetChannelOutcome;
  role?: ChannelRole;
  policy?: ChannelPolicy;
  planningModel?: BudgetStrategy['model'];
  metaDiscovery?: Discovery;
  searchDiscovery?: Discovery;
  locked: boolean;
  onClose: () => void;
  onPolicyChange: (
    field: 'minimum' | 'maximum' | 'capacity',
    value: number | null,
  ) => void;
  onExclude: () => void;
  onToggleLock: () => void;
  onEvidence: () => void;
}) {
  return (
    <Sheet open={Boolean(channel)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-[94vw] overflow-y-auto border-[#DCE5E0] bg-white p-0 text-[#17211E] sm:max-w-2xl">
        {channel && policy && (
          <>
            <SheetHeader className="border-b border-[#DCE5E0] px-6 py-6 text-left">
              <div className="flex items-center gap-3">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{
                    backgroundColor: CHANNEL_COLORS[channel] ?? '#98A2B3',
                  }}
                />
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
              Set channel limits
                </p>
              </div>
              <SheetTitle className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#17211E]">
                {channel}
              </SheetTitle>
              <SheetDescription className="text-xs text-[#69746F]">
                {outcome
                  ? `${formatExactCurrency(outcome.spend)} · ${supportLabel(outcome.historical_support.status)}`
                  : 'Awaiting backend channel outcome'}
              </SheetDescription>
              <button
                type="button"
                onClick={onToggleLock}
                className={`mt-4 inline-flex w-fit items-center gap-2 border px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                  locked
                    ? 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
                    : 'border-[#C8D4CE] text-[#34423E]'
                }`}
              >
                {locked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <LockOpen className="h-3.5 w-3.5" />
                )}
                {locked ? 'Locked' : 'Lock'}
              </button>
            </SheetHeader>
            <div className="px-6 py-6">
              <ChannelDetails
                channel={channel}
                outcome={outcome}
                role={role}
                policy={policy}
                planningModel={planningModel}
                metaDiscovery={metaDiscovery}
                searchDiscovery={searchDiscovery}
                onPolicyChange={onPolicyChange}
                onExclude={onExclude}
                onEvidence={onEvidence}
                disabled={locked}
              />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PortfolioOverview({
  allocations,
  totalBudget,
  focusedChannel,
  onChannelFocus,
}: {
  allocations: Record<string, number>;
  totalBudget: number;
  focusedChannel?: string;
  onChannelFocus: (channel: string) => void;
}) {
  const funded = Object.entries(allocations).filter(([, value]) => value > 0);

  return (
    <section className="border border-[#DCE5E0] bg-white p-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#69746F]">
            Portfolio overview
          </p>
          <p className="mt-0.5 text-base font-semibold tracking-[-0.02em] text-[#0B6F5D]">
            {formatExecutiveCurrency(sumAllocations(allocations))} allocated
          </p>
        </div>
        <span className="text-xs font-medium text-[#69746F]">
          {funded.length} active channels
        </span>
      </div>
      <div
        className="mt-3 flex h-2.5 overflow-hidden bg-[#EDF3EF]"
        aria-label="Portfolio allocation by channel"
      >
        {funded.map(([channel, value]) => {
          const focused = focusedChannel === channel;
          const quiet = Boolean(focusedChannel) && !focused;
          return <button
            type="button"
            key={channel}
            onFocus={() => onChannelFocus(channel)}
            onClick={() => onChannelFocus(channel)}
            aria-label={`${channel} · ${formatExactCurrency(value)} · ${formatPercent((value / totalBudget) * 100)}`}
            className={`h-full min-w-[2px] transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${
              focused ? 'scale-y-125 opacity-100' : quiet ? 'opacity-40' : 'opacity-100'
            }`}
            style={{
              width: `${(value / totalBudget) * 100}%`,
              backgroundColor: CHANNEL_COLORS[channel] ?? '#98A2B3',
            }}
            title={`${channel}: ${formatExactCurrency(value)} · ${formatPercent((value / totalBudget) * 100)}`}
          />;
        })}
      </div>
      {focusedChannel && allocations[focusedChannel] !== undefined && (
        <p className="mt-2 text-xs font-semibold text-[#07584B]" aria-live="polite">
          {focusedChannel} · {formatExecutiveCurrency(allocations[focusedChannel])} · {formatPercent((allocations[focusedChannel] / totalBudget) * 100)}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
        {funded.map(([channel, value]) => (
          <span
            key={channel}
            className="inline-flex items-center gap-1.5 text-[9px] text-[#69746F]"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: CHANNEL_COLORS[channel] ?? '#98A2B3' }}
            />
            <span>{channel}</span>
            <span className="sr-only">{formatExactCurrency(value)}, {formatPercent((value / totalBudget) * 100)}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

function DecisionBar({
  outcome,
  planLabel,
  validPlan,
  allocated,
  totalBudget,
  isRecalculating,
  autoBalance,
  canUndo,
  canReset,
  businessInputCount,
  latestChange,
  balanceMessage,
  onViewImpact,
  onToggleAutoBalance,
  onUndo,
  onResetAtlas,
  onOpenContext,
}: {
  outcome?: BudgetStrategy;
  planLabel: string;
  validPlan: boolean;
  allocated: number;
  totalBudget: number;
  isRecalculating: boolean;
  autoBalance: boolean;
  canUndo: boolean;
  canReset: boolean;
  businessInputCount: number;
  latestChange?: {
    channel: string;
    delta: number;
    previousRevenue?: number;
  };
  balanceMessage: string;
  onViewImpact: () => void;
  onToggleAutoBalance: () => void;
  onUndo: () => void;
  onResetAtlas: () => void;
  onOpenContext: () => void;
}) {
  const coverage = outcome
    ? [
        {
          label: 'strong historical support',
          count: outcome.channels.filter(
            (channel) =>
              channel.historical_support.status === 'within_observed',
          ).length,
        },
        {
          label: 'edge',
          count: outcome.channels.filter(
            (channel) =>
              channel.historical_support.status === 'near_observed_edge',
          ).length,
        },
        {
          label: 'lower-spend model',
          count: outcome.channels.filter(
            (channel) =>
              channel.historical_support.status === 'extrapolation_low',
          ).length,
        },
        {
          label: 'outside',
          count: outcome.channels.filter(
            (channel) =>
              channel.historical_support.status === 'extrapolation_high',
          ).length,
        },
        {
          label: 'inactive',
          count: outcome.channels.filter(
            (channel) =>
              channel.historical_support.status === 'not_allocated',
          ).length,
        },
      ].filter((item) => item.count > 0)
    : [];

  return (
    <div className="sticky top-16 z-30 border-b border-[#DCE5E0] bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-[1280px] px-5 py-3 md:px-10 lg:px-12">
        {!validPlan || !outcome ? (
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#D58A28]">
                {isRecalculating ? 'Calculating Your Plan' : 'Scenario incomplete'}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#17211E]">
                {isRecalculating
                  ? 'Updating the modeled monthly outcome…'
                  : `${formatExecutiveCurrency(allocated)} of ${formatExecutiveCurrency(totalBudget)} allocated`}
              </p>
            </div>
            <p className="hidden text-xs text-[#69746F] sm:block">
              {isRecalculating
                ? 'Channel outcomes remain unavailable until the server returns this allocation.'
                : 'Complete the monthly budget to resume backend projection.'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-5 md:hidden">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#52605A]">
                  Modeled monthly revenue
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[#0B6F5D]">
                  {formatExecutiveCurrency(
                    outcome.projected_attributed_revenue,
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#52605A]">
                  ROAS
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#17211E]">
                  {formatRoas(outcome.projected_roas)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#52605A]">
                  vs Baseline
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#16825D]">
                  {outcome.revenue_delta_vs_recent_mix >= 0 ? '+' : ''}
                  {formatExecutiveCurrency(
                    outcome.revenue_delta_vs_recent_mix,
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onViewImpact}
                className="shrink-0 border border-[#A9D5BC] px-2 py-2 text-xs font-semibold text-[#0B6F5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
              >
                View impact
              </button>
            </div>
            <p className="mt-2 text-xs text-[#52605A] md:hidden">
              Modeled monthly range{' '}
              <span className="font-semibold tabular-nums text-[#34423E]">
                {formatExecutiveCurrency(outcome.outcome_range.p10_historical_model_range)}–{formatExecutiveCurrency(outcome.outcome_range.p90_historical_model_range)}
              </span>
            </p>
            <div className="hidden items-center gap-6 md:flex">
              <div className="w-24 shrink-0">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#0B6F5D]">
                  {planLabel}
                </p>
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#52605A]">
                  {formatExecutiveCurrency(allocated)} /{' '}
                  {formatExecutiveCurrency(totalBudget)} allocated
                </p>
              </div>
              {[
                {
                  label: 'Modeled monthly attributed revenue',
                  value: formatExecutiveCurrency(
                    outcome.projected_attributed_revenue,
                  ),
                },
                { label: 'Modeled monthly ROAS', value: formatRoas(outcome.projected_roas) },
                {
                  label: 'Modeled monthly new customers',
                  value: formatExecutiveCustomers(
                    outcome.projected_new_customers,
                  ),
                },
                {
                  label: 'Modeled difference vs Baseline Mix',
                  value: `${outcome.revenue_delta_vs_recent_mix >= 0 ? '+' : ''}${formatExecutiveCurrency(outcome.revenue_delta_vs_recent_mix)}`,
                  accent: true,
                },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="min-w-0 flex-1 border-l border-[#DCE5E0] pl-5"
                >
                  <p className="text-xs font-semibold uppercase leading-4 tracking-[0.06em] text-[#52605A]">
                    {metric.label}
                  </p>
                  <p
                    className={`mt-1 text-xl font-semibold tabular-nums transition-colors duration-200 ${
                      metric.accent ? 'text-[#16825D]' : 'text-[#17211E]'
                    }`}
                  >
                    {metric.value}
                  </p>
                </div>
              ))}
              <div className="min-w-[190px] border-l border-[#DCE5E0] pl-5">
                <p className="text-xs font-semibold uppercase leading-4 tracking-[0.06em] text-[#52605A]">
                  Modeled monthly range
                </p>
                <p className="mt-1 text-base font-medium tabular-nums text-[#34423E]">
                  {formatExecutiveCurrency(
                    outcome.outcome_range.p10_historical_model_range,
                  )}{' '}
                  –{' '}
                  {formatExecutiveCurrency(
                    outcome.outcome_range.p90_historical_model_range,
                  )}
                </p>
              </div>
              {isRecalculating && (
                <span className="shrink-0 text-xs font-semibold text-[#0B6F5D]">
                  Recalculating…
                </span>
              )}
            </div>
          </>
        )}
        <div className="mt-2 hidden items-center justify-between gap-4 border-t border-[#E5ECE8] pt-2 md:flex">
          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={autoBalance}
              onClick={onToggleAutoBalance}
              title="When one channel changes, ATLAS redistributes the difference across eligible unlocked channels in proportion to their available room."
              className={`border px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                autoBalance
                  ? 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
                  : 'border-[#C8D4CE] text-[#69746F]'
              }`}
            >
              Auto Balance {autoBalance ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="border border-[#C8D4CE] px-2.5 py-1.5 text-xs font-semibold text-[#34423E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={onResetAtlas}
              disabled={!canReset}
              className="border border-[#C8D4CE] px-2.5 py-1.5 text-xs font-semibold text-[#34423E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset to ATLAS Recommendation
            </button>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#52605A]">
            <button
              type="button"
              onClick={onOpenContext}
              className="hover:text-[#0B6F5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              Model basis:{' '}
              <span className="font-semibold text-[#34423E]">
                {coverage.length
                  ? coverage
                      .map((item) => `${item.count} ${item.label}`)
                      .join(' · ')
                  : 'Scenario incomplete'}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenContext}
              className="hover:text-[#0B6F5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              Business constraints:{' '}
              <span className="font-semibold text-[#34423E]">
                {businessInputCount
                  ? `${businessInputCount} active`
                  : 'No channel limits added'}
              </span>
            </button>
          </div>
        </div>
        {validPlan && outcome && (
          <p className="mt-2 text-xs text-[#69746F]">
            All results are modeled monthly outcomes for the same {formatExecutiveCurrency(totalBudget)} budget.
          </p>
        )}
        <div className="mt-2 flex items-center gap-2 border-t border-[#E5ECE8] pt-2 md:hidden">
          <button
            type="button"
            role="switch"
            aria-checked={autoBalance}
            onClick={onToggleAutoBalance}
            className={`border px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
              autoBalance
                ? 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
                : 'border-[#C8D4CE] text-[#69746F]'
            }`}
          >
            Auto Balance {autoBalance ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="border border-[#C8D4CE] px-2 py-1 text-xs font-semibold text-[#34423E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={onResetAtlas}
            disabled={!canReset}
            className="border border-[#C8D4CE] px-2 py-1 text-xs font-semibold text-[#34423E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-40"
          >
              Reset ATLAS Recommendation
          </button>
          <button
            type="button"
            onClick={onOpenContext}
            className="ml-auto text-xs font-semibold text-[#0B6F5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
          >
            Plan details
          </button>
        </div>
        {latestChange && (
          <div
            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#CDE3D6] bg-[#E8F4ED] px-3 py-2 text-xs text-[#34423E]"
            aria-live="polite"
          >
            <span className="font-semibold text-[#07584B]">
              {latestChange.channel}{' '}
              {latestChange.delta >= 0 ? '+' : ''}
              {formatExecutiveCurrency(latestChange.delta)}
            </span>
            {balanceMessage && <span>· {balanceMessage}</span>}
            {outcome &&
              latestChange.previousRevenue !== undefined &&
              !isRecalculating && (
              <span className="font-semibold text-[#34423E]">
                · Modeled revenue{' '}
                {outcome.projected_attributed_revenue -
                  latestChange.previousRevenue >=
                0
                  ? '+'
                  : ''}
                {formatExecutiveCurrency(
                  outcome.projected_attributed_revenue -
                    latestChange.previousRevenue,
                )}
              </span>
            )}
            {isRecalculating && (
              <span className="font-semibold text-[#0B6F5D]">
                · Recalculating…
              </span>
            )}
            <button
              type="button"
              onClick={onUndo}
              className="ml-auto font-semibold text-[#0B6F5D] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function OutcomePanel({
  outcome,
  activeStrategy,
  allocationComplete,
  planValid,
  validationMessage,
  totalBudget,
  allocated,
  isRecalculating,
  isError,
  onRetry,
}: {
  outcome?: BudgetStrategy;
  activeStrategy: StrategyKey;
  allocationComplete: boolean;
  planValid: boolean;
  validationMessage?: string;
  totalBudget: number;
  allocated: number;
  isRecalculating: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (!planValid) {
    const difference = roundMoney(totalBudget - allocated);
    return (
      <aside className="border-t-2 border-[#D58A28] pt-6 lg:sticky lg:top-24">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#78633d]">
          YOUR PLAN
        </p>
        <h2 className="mt-5 text-3xl font-medium tracking-[-0.03em]">
          {allocationComplete
            ? 'Resolve the channel policy conflict to calculate modeled outcomes.'
            : 'Complete the ₹50L allocation to calculate modeled outcomes.'}
        </h2>
        {allocationComplete ? (
          <p className="mt-6 border-y border-[#DCE5E0] py-4 text-sm text-[#9B661F]">
            {validationMessage}
          </p>
        ) : (
          <div className="mt-8 border-y border-[#DCE5E0] py-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6d6e65]">Allocated</span>
              <span className="font-medium tabular-nums">
                {formatExecutiveCurrency(allocated)}
              </span>
            </div>
            <div className="mt-3 flex justify-between">
              <span className="text-[#6d6e65]">
                {difference >= 0 ? 'Remaining' : 'Over budget'}
              </span>
              <span className="font-medium tabular-nums text-[#78633d]">
                {formatExecutiveCurrency(Math.abs(difference))}
              </span>
            </div>
          </div>
        )}
        <p className="mt-5 text-xs leading-5 text-[#6d6e65]">
          Backend projection requests are paused while the plan total is
          invalid.
        </p>
      </aside>
    );
  }

  if (!outcome) {
    return (
      <aside className="border-t-2 border-[#315d42] pt-6 lg:sticky lg:top-24">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#315d42]">
          YOUR PLAN
        </p>
        <p className="mt-8 text-sm text-[#67685f]">
          Recalculating scenario…
        </p>
      </aside>
    );
  }

  return (
    <aside className="border-t-2 border-[#315d42] pt-6 lg:sticky lg:top-24">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#315d42]">
            YOUR PLAN
          </p>
          <p className="mt-2 text-[10px] uppercase tracking-[0.1em] text-[#77776e]">
            {activeStrategy === 'CUSTOM'
              ? 'Your Plan'
              : activeStrategy === 'RECENT_MIX_BASELINE'
                ? 'Baseline Mix'
                : 'ATLAS Recommended Mix'}
          </p>
        </div>
        <InformationLabel>MODELED</InformationLabel>
      </div>

      {(isRecalculating || isError) && (
        <div
          className={`mt-6 border px-3 py-3 text-xs ${
            isError
              ? 'border-[#c8948d] bg-[#f4e8e5] text-[#7e4039]'
              : 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
          }`}
          aria-live="polite"
        >
          {isError ? (
            <div className="flex items-center justify-between gap-3">
              <span>
                Scenario request failed. Displayed values are the last valid
                backend result.
              </span>
              <button
                type="button"
                onClick={onRetry}
                className="shrink-0 font-semibold underline"
              >
                Retry
              </button>
            </div>
          ) : (
            'Recalculating scenario… Previous valid results remain visible.'
          )}
        </div>
      )}

      <p
        className="mt-8 text-5xl font-medium tracking-[-0.045em] tabular-nums text-[#244a35]"
        title={formatExactCurrency(outcome.projected_attributed_revenue)}
      >
        {formatExecutiveCurrency(outcome.projected_attributed_revenue)}
      </p>
      <p className="mt-2 text-xs text-[#6b6c63]">
        modeled monthly attributed revenue
      </p>
      <p className="mt-4 text-xs text-[#5f6158]">
        Modeled monthly range{' '}
        <span className="font-medium tabular-nums text-[#30312c]">
          {formatExecutiveCurrency(
            outcome.outcome_range.p10_historical_model_range,
          )}{' '}
          –{' '}
          {formatExecutiveCurrency(
            outcome.outcome_range.p90_historical_model_range,
          )}
        </span>
      </p>

      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5">
        <ContextMetric label="ROAS" value={formatRoas(outcome.projected_roas)} />
        <ContextMetric
          label="New customers"
          value={formatExecutiveCustomers(outcome.projected_new_customers)}
        />
        <ContextMetric
          label="CPA"
          value={formatExecutiveCurrency(outcome.projected_cpa)}
          title={formatExactCurrency(outcome.projected_cpa)}
        />
        <ContextMetric
          label="CAC"
          value={formatExecutiveCurrency(outcome.projected_cac)}
          title={formatExactCurrency(outcome.projected_cac)}
        />
      </div>

      <div className="mt-8 border-y border-[#DCE5E0] py-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-[#6d6e65]">
            Modeled difference vs Baseline Mix
          </span>
          <span
            className="text-sm font-medium tabular-nums text-[#315d42]"
            title={formatExactCurrency(outcome.revenue_delta_vs_recent_mix)}
          >
            {outcome.revenue_delta_vs_recent_mix >= 0 ? '+' : ''}
            {formatExecutiveCurrency(outcome.revenue_delta_vs_recent_mix)}
          </span>
        </div>
      </div>

      <div className="mt-7">
        <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
          Model basis
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
          <span className="border border-[#DCE5E0] px-2 py-2">
            {outcome.model_support.within_observed} strong historical support
          </span>
          <span className="border border-[#DCE5E0] px-2 py-2">
            {outcome.model_support.near_observed_edge} observed edge
          </span>
          <span className="border border-[#DCE5E0] px-2 py-2">
            {outcome.model_support.extrapolations} lower/outside model range
          </span>
          <span className="border border-[#DCE5E0] px-2 py-2">
            {outcome.model_support.not_allocated} not allocated
          </span>
        </div>
        <p className="mt-3 text-[10px] leading-4 text-[#77776e]">
          Historical support describes the model basis, not business capacity.
        </p>
      </div>
    </aside>
  );
}

function PlanContextDetails({
  outcome,
  activeStrategy,
  allocations,
  atlasAllocations,
  totalBudget,
  autoBalance,
  locks,
  policies,
  latestChange,
  balanceMessage,
  isRecalculating,
  isError,
  onRetry,
}: {
  outcome?: BudgetStrategy;
  activeStrategy: StrategyKey;
  allocations: Record<string, number>;
  atlasAllocations: Record<string, number>;
  totalBudget: number;
  autoBalance: boolean;
  locks: Set<string>;
  policies: PolicyMap;
  latestChange?: {
    channel: string;
    delta: number;
    previousRevenue?: number;
  };
  balanceMessage: string;
  isRecalculating: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const strategyLabel =
    activeStrategy === 'CUSTOM'
      ? 'Your Plan'
      : activeStrategy === 'RECENT_MIX_BASELINE'
        ? 'Baseline Mix'
        : 'ATLAS Recommended Mix';
  const activeChannels = Object.values(allocations).filter(
    (value) => value > 0.01,
  ).length;
  const activeInputs = Object.entries(policies).flatMap(
    ([channel, policy]) => {
      const rows: string[] = [];
      if (policy.minimum > 0) {
        rows.push(`${channel} min ${formatExecutiveCurrency(policy.minimum)}`);
      }
      if (policy.maximum !== null) {
        rows.push(`${channel} max ${formatExecutiveCurrency(policy.maximum)}`);
      }
      if (policy.capacity !== null) {
        rows.push(
          `${channel} capacity ${formatExecutiveCurrency(policy.capacity)}`,
        );
      }
      if (policy.excluded) rows.push(`${channel} excluded`);
      return rows;
    },
  );
  locks.forEach((channel) =>
    activeInputs.push(
      `${channel} locked at ${formatExecutiveCurrency(allocations[channel] ?? 0)}`,
    ),
  );
  const atlasMovement = Object.keys(allocations)
    .map((channel) => ({
      channel,
      delta: roundMoney(
        (allocations[channel] ?? 0) - (atlasAllocations[channel] ?? 0),
      ),
    }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];

  return (
    <div className="space-y-3">
      <section className="border border-[#DCE5E0] bg-white p-4">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
            Plan status
          </p>
          {isRecalculating && (
            <span className="text-[9px] font-semibold text-[#0B6F5D]">
              Recalculating…
            </span>
          )}
        </div>
        <dl className="mt-4 space-y-3 text-xs">
          {[
            ['Strategy', strategyLabel],
            [
              'Allocated',
              `${formatExecutiveCurrency(sumAllocations(allocations))} / ${formatExecutiveCurrency(totalBudget)}`,
            ],
            ['Channels active', String(activeChannels)],
            ['Auto Balance', autoBalance ? 'On' : 'Off'],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between border-t border-[#E5ECE8] pt-3"
            >
              <dt className="text-[#69746F]">{label}</dt>
              <dd className="font-semibold text-[#17211E]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border border-[#DCE5E0] bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
          What changed
        </p>
        {latestChange ? (
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-[#17211E]">
                {latestChange.channel}
              </span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  latestChange.delta >= 0
                    ? 'text-[#16825D]'
                    : 'text-[#B54708]'
                }`}
              >
                {latestChange.delta >= 0 ? '+' : ''}
                {formatExecutiveCurrency(latestChange.delta)}
              </span>
            </div>
            {balanceMessage && (
              <p className="mt-3 text-xs leading-5 text-[#69746F]">
                {balanceMessage}
              </p>
            )}
            {outcome && (
              <div className="mt-4 border-t border-[#E5ECE8] pt-3">
                {latestChange.previousRevenue !== undefined &&
                !isRecalculating ? (
                  <>
                    <p className="text-[9px] uppercase tracking-[0.1em] text-[#69746F]">
                      Modeled revenue change
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-[#17211E]">
                      {outcome.projected_attributed_revenue -
                        latestChange.previousRevenue >=
                      0
                        ? '+'
                        : ''}
                      {formatExecutiveCurrency(
                        outcome.projected_attributed_revenue -
                          latestChange.previousRevenue,
                      )}
                    </p>
                    <p className="mt-1 text-[9px] text-[#69746F]">
                      Difference between the latest two backend scenarios.
                    </p>
                  </>
                ) : (
                  <p className="text-[9px] text-[#69746F]">
                    Awaiting the latest backend scenario.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-4 text-xs leading-5 text-[#69746F]">
            Change a channel to see its allocation movement and backend
            scenario delta here.
          </p>
        )}
      </section>

      <section className="border border-[#DCE5E0] bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
          Plan comparison
        </p>
        <div className="mt-4 space-y-3 text-xs">
          <div className="border-t border-[#E5ECE8] pt-3">
            <p className="text-[#69746F]">Largest allocation movement vs ATLAS</p>
            <p className="mt-1 font-semibold text-[#17211E]">
              {atlasMovement && Math.abs(atlasMovement.delta) > 0.01
                ? `${atlasMovement.channel} ${atlasMovement.delta >= 0 ? '+' : ''}${formatExecutiveCurrency(atlasMovement.delta)}`
                : 'At ATLAS starting allocation'}
            </p>
          </div>
          <div className="border-t border-[#E5ECE8] pt-3">
            <p className="text-[#69746F]">Modeled revenue vs Baseline Mix</p>
            <p className="mt-1 font-semibold tabular-nums text-[#17211E]">
              {outcome
                ? `${outcome.revenue_delta_vs_recent_mix >= 0 ? '+' : ''}${formatExecutiveCurrency(outcome.revenue_delta_vs_recent_mix)}`
                : 'Scenario incomplete'}
            </p>
          </div>
        </div>
      </section>

      <section className="border border-[#DCE5E0] bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
          Model basis
        </p>
        {outcome ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-[10px]">
            <span className="bg-[#E8F4ED] px-2 py-2 text-[#0B6F5D]">
              {outcome.model_support.within_observed} strong historical support
            </span>
            <span className="bg-[#FFFAEB] px-2 py-2 text-[#B26A16]">
              {outcome.model_support.near_observed_edge} observed edge
            </span>
            <span className="bg-[#F0F5F2] px-2 py-2 text-[#52605A]">
              {outcome.model_support.extrapolations} lower/outside
            </span>
            <span className="bg-[#F0F5F2] px-2 py-2 text-[#52605A]">
              {outcome.model_support.not_allocated} inactive
            </span>
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#69746F]">Scenario incomplete.</p>
        )}
        <p className="mt-3 text-[9px] leading-4 text-[#69746F]">
          Historical support describes the model basis, not operational
          capacity.
        </p>
      </section>

      <section className="border border-[#DCE5E0] bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
          Active business constraints
        </p>
        {activeInputs.length ? (
          <ul className="mt-4 space-y-2 text-xs text-[#52605A]">
            {activeInputs.map((item) => (
              <li key={item} className="border-t border-[#E5ECE8] pt-2">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-xs text-[#69746F]">No channel limits added.</p>
        )}
      </section>

      {isError && (
        <section className="rounded-xl border border-[#FDA29B] bg-[#FEF3F2] p-4 text-xs text-[#B42318]">
          The latest scenario failed. Prior valid backend values remain marked
          as stale.
          <button
            type="button"
            onClick={onRetry}
            className="ml-2 font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            Retry
          </button>
        </section>
      )}
    </div>
  );
}

function BudgetLabWorkspace({
  strategies,
  portfolio,
  discoveries,
  auditDiscoveries,
}: {
  strategies: BudgetStrategies;
  portfolio: EvidenceWeightedPortfolio;
  discoveries: Discovery[];
  auditDiscoveries: Record<string, DiscoveryAudit>;
}) {
  const { customPlan, saveCustomPlan, clearCustomPlan } = useCustomScenario();
  const atlas = strategies.EVIDENCE_WEIGHTED_PORTFOLIO;
  const recentMix = strategies.RECENT_MIX_BASELINE;
  const pure = strategies.PURE_EFFICIENCY_FRONTIER;
  const totalBudget = atlas.total_budget;
  const channelNames = useMemo(
    () => atlas.channels.map((channel) => channel.channel),
    [atlas.channels],
  );
  const initialAtlasAllocations = useMemo(
    () => strategyAllocations(atlas),
    [atlas],
  );
  const [activeStrategy, setActiveStrategy] = useState<StrategyKey>(
    'EVIDENCE_WEIGHTED_PORTFOLIO',
  );
  const [sourcePlan, setSourcePlan] = useState<CustomPlanSource>(
    'EVIDENCE_WEIGHTED_PORTFOLIO',
  );
  const [allocations, setAllocations] = useState<Record<string, number>>(
    initialAtlasAllocations,
  );
  const [customAllocations, setCustomAllocations] = useState<
    Record<string, number>
  >(initialAtlasAllocations);
  const [policies, setPolicies] = useState<PolicyMap>(() =>
    createPolicies(channelNames),
  );
  const [locks, setLocks] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [autoBalance, setAutoBalance] = useState(true);
  const [balanceMessage, setBalanceMessage] = useState('');
  const [selectedEvidence, setSelectedEvidence] = useState<Discovery>();
  const [configuredChannel, setConfiguredChannel] = useState<string>();
  const [selectedChannel, setSelectedChannel] = useState<string>();
  const [hoveredChannel, setHoveredChannel] = useState<string>();
  const [mobileExpandedChannel, setMobileExpandedChannel] = useState<string>(
    channelNames[0] ?? '',
  );
  const [planImpactOpen, setPlanImpactOpen] = useState(false);
  const [planContextOpen, setPlanContextOpen] = useState(false);
  const [undoPlan, setUndoPlan] = useState<EditablePlan>();
  const [latestChange, setLatestChange] = useState<{
    channel: string;
    delta: number;
    previousRevenue?: number;
  }>();

  const editablePlan = useMemo<EditablePlan>(
    () => ({
      allocations,
      policies,
      locks: [...locks].sort(),
    }),
    [allocations, locks, policies],
  );
  const debouncedPlan = useDebouncedValue(editablePlan, 300);
  const allocationTotal = sumAllocations(allocations);
  const validTotal = Math.abs(allocationTotal - totalBudget) <= 0.01;
  const policyErrors = validatePolicies(allocations, policies);
  const debouncedTotal = sumAllocations(debouncedPlan.allocations);
  const debouncedPolicyErrors = validatePolicies(
    debouncedPlan.allocations,
    debouncedPlan.policies,
  );
  const debouncedValid =
    Math.abs(debouncedTotal - totalBudget) <= 0.01 &&
    debouncedPolicyErrors.length === 0;
  const sourcePlanAllocations = useMemo(() => {
    if (sourcePlan === 'RECENT_MIX_BASELINE') {
      return strategyAllocations(recentMix);
    }
    if (sourcePlan === 'PURE_EFFICIENCY_FRONTIER') {
      return strategyAllocations(pure);
    }
    return strategyAllocations(atlas);
  }, [atlas, pure, recentMix, sourcePlan]);
  const debouncedHasUserEdit = hasUserAllocationEdit(
    debouncedPlan.allocations,
    sourcePlanAllocations,
  );

  const simulationRequest = useMemo<BudgetSimulationRequestV2 | null>(() => {
    if (
      activeStrategy !== 'CUSTOM' ||
      !debouncedValid ||
      !debouncedHasUserEdit
    ) {
      return null;
    }
    return {
      allocations: debouncedPlan.allocations,
      scenario_name: 'CMO custom allocation',
      total_budget: atlas.total_budget,
      planning_month: atlas.planning_month,
      objective: 'custom',
      constraints: buildConstraints(debouncedPlan),
      business_inputs: buildCapacityInputs(debouncedPlan),
    };
  }, [
    activeStrategy,
    atlas,
    debouncedHasUserEdit,
    debouncedPlan,
    debouncedValid,
  ]);

  const simulationQuery = useBudgetSimulationV2(simulationRequest);

  useEffect(() => {
    if (
      activeStrategy !== 'CUSTOM' ||
      !simulationRequest ||
      !simulationQuery.data ||
      !simulationQuery.isSuccess ||
      simulationQuery.isFetching ||
      simulationQuery.isPlaceholderData ||
      !simulationMatchesAllocations(
        simulationQuery.data,
        simulationRequest.allocations,
      )
    ) {
      return;
    }
    saveCustomPlan({
      request: simulationRequest,
      simulation: simulationQuery.data,
      sourcePlan,
      sourceAllocations: sourcePlanAllocations,
    });
  }, [
    activeStrategy,
    saveCustomPlan,
    simulationQuery.data,
    simulationQuery.isFetching,
    simulationQuery.isPlaceholderData,
    simulationQuery.isSuccess,
    simulationRequest,
    sourcePlan,
    sourcePlanAllocations,
  ]);

  useEffect(() => {
    if (activeStrategy !== 'CUSTOM' || !customPlan) return;
    const currentIsValidEvaluatedPlan =
      validTotal &&
      hasUserAllocationEdit(allocations, sourcePlanAllocations) &&
      simulationMatchesAllocations(customPlan.simulation, allocations);
    if (!currentIsValidEvaluatedPlan) clearCustomPlan();
  }, [
    activeStrategy,
    allocations,
    clearCustomPlan,
    customPlan,
    sourcePlanAllocations,
    validTotal,
  ]);

  const roleByChannel = useMemo(
    () =>
      new Map(
        portfolio.channel_roles.map((role) => [role.channel, role]),
      ),
    [portfolio],
  );

  const isWaitingForDebounce =
    activeStrategy === 'CUSTOM' &&
    validTotal &&
    policyErrors.length === 0 &&
    debouncedPlan !== editablePlan;
  const isRecalculating =
    activeStrategy === 'CUSTOM' &&
    validTotal &&
    (isWaitingForDebounce || simulationQuery.isFetching);

  let activeOutcome: BudgetStrategy | undefined;
  if (activeStrategy === 'EVIDENCE_WEIGHTED_PORTFOLIO') activeOutcome = atlas;
  if (activeStrategy === 'RECENT_MIX_BASELINE') activeOutcome = recentMix;
  if (activeStrategy === 'PURE_EFFICIENCY_FRONTIER') activeOutcome = pure;
  if (activeStrategy === 'CUSTOM') {
    activeOutcome =
      simulationQuery.data &&
      !simulationQuery.isPlaceholderData &&
      simulationRequest &&
      simulationMatchesAllocations(
        simulationQuery.data,
        simulationRequest.allocations,
      )
        ? simulationQuery.data
        : undefined;
  }

  const activeChannelOutcomes = new Map(
    activeOutcome?.channels.map((channel) => [channel.channel, channel]) ?? [],
  );

  function chooseStrategy(strategy: StrategyKey) {
    clearCustomPlan();
    setActiveStrategy(strategy);
    setLocks(new Set());
    setPolicies(createPolicies(channelNames));
    setBalanceMessage('');
    setLatestChange(undefined);
    setUndoPlan(undefined);

    if (strategy === 'EVIDENCE_WEIGHTED_PORTFOLIO') {
      setSourcePlan('EVIDENCE_WEIGHTED_PORTFOLIO');
      const next = strategyAllocations(atlas);
      setAllocations(next);
    } else if (strategy === 'RECENT_MIX_BASELINE') {
      setSourcePlan('RECENT_MIX_BASELINE');
      const next = strategyAllocations(recentMix);
      setAllocations(next);
    } else if (strategy === 'PURE_EFFICIENCY_FRONTIER') {
      setSourcePlan('PURE_EFFICIENCY_FRONTIER');
      const next = strategyAllocations(pure);
      setAllocations(next);
    } else {
      setAllocations(
        Object.keys(customAllocations).length
          ? customAllocations
          : strategyAllocations(atlas),
      );
    }
  }

  function commitAllocation(next: Record<string, number>) {
    clearCustomPlan();
    setUndoPlan(editablePlan);
    setAllocations(next);
    setCustomAllocations(next);
    setActiveStrategy('CUSTOM');
  }

  function changeAllocation(
    channel: string,
    requested: number,
    nextPolicies = policies,
  ) {
    if (locks.has(channel)) return;
    const result = rebalancePlan({
      allocations,
      channel,
      requested,
      policies: nextPolicies,
      locks,
      totalBudget,
      autoBalance,
    });
    const actualDelta = roundMoney(
      (result.allocations[channel] ?? 0) - (allocations[channel] ?? 0),
    );
    commitAllocation(result.allocations);
    if (Math.abs(actualDelta) > 0.01) {
      setLatestChange({
        channel,
        delta: actualDelta,
        previousRevenue: activeOutcome?.projected_attributed_revenue,
      });
    }
    setBalanceMessage(
      autoBalance && result.redistributed > 0
        ? `${formatExecutiveCurrency(result.redistributed)} redistributed across ${result.affectedChannels} unlocked channel${result.affectedChannels === 1 ? '' : 's'}.`
        : autoBalance
          ? 'No eligible unlocked capacity was available for redistribution.'
          : 'Manual balance is active; the plan total was not adjusted.',
    );
  }

  function changePolicy(
    channel: string,
    field: 'minimum' | 'maximum' | 'capacity',
    value: number | null,
  ) {
    const normalized =
      value === null || !Number.isFinite(value)
        ? field === 'minimum'
          ? 0
          : null
        : Math.max(0, roundMoney(value));
    const nextPolicies = {
      ...policies,
      [channel]: { ...policies[channel], [field]: normalized },
    };
    const current = allocations[channel] ?? 0;
    const forced = clampAllocation(
      current,
      nextPolicies[channel],
      totalBudget,
    );
    if (Math.abs(forced - current) > 0.01) {
      changeAllocation(channel, forced, nextPolicies);
      setPolicies(nextPolicies);
    } else {
      setUndoPlan(editablePlan);
      setPolicies(nextPolicies);
      setActiveStrategy('CUSTOM');
    }
  }

  function toggleExcluded(channel: string) {
    if (locks.has(channel)) return;
    const nextPolicies = {
      ...policies,
      [channel]: {
        ...policies[channel],
        excluded: !policies[channel].excluded,
      },
    };
    if (nextPolicies[channel].excluded) {
      changeAllocation(channel, 0, nextPolicies);
      setPolicies(nextPolicies);
    } else {
      setUndoPlan(editablePlan);
      setPolicies(nextPolicies);
      setActiveStrategy('CUSTOM');
    }
  }

  function toggleLock(channel: string) {
    setUndoPlan(editablePlan);
    const next = new Set(locks);
    if (next.has(channel)) next.delete(channel);
    else next.add(channel);
    setLocks(next);
    setActiveStrategy('CUSTOM');
    setBalanceMessage(
      locks.has(channel)
        ? `${channel} unlocked.`
        : `${channel} locked at ${formatExecutiveCurrency(allocations[channel] ?? 0)}.`,
    );
  }

  function undoLastChange() {
    if (!undoPlan) return;
    const current = editablePlan;
    setAllocations(undoPlan.allocations);
    setCustomAllocations(undoPlan.allocations);
    setPolicies(undoPlan.policies);
    setLocks(new Set(undoPlan.locks));
    setUndoPlan(current);
    setActiveStrategy('CUSTOM');
    setLatestChange(undefined);
    setBalanceMessage('The previous allocation was restored.');
  }

  function customizePlan() {
    if (activeStrategy === 'CUSTOM') return;
    clearCustomPlan();
    setSourcePlan(activeStrategy as CustomPlanSource);
    setCustomAllocations({ ...allocations });
    setActiveStrategy('CUSTOM');
    setBalanceMessage('Your Plan is ready to edit.');
  }

  function evidenceForChannel(channel: string): Discovery | undefined {
    const preferred =
      channel === 'Meta Ads'
        ? 'F04'
        : channel === 'Google Search'
          ? 'F03'
          : roleByChannel.get(channel)?.evidence_ids.find((id) =>
              discoveries.some((item) => item.id === id),
            );
    return discoveries.find((item) => item.id === preferred);
  }

  const atlasAllocations = strategyAllocations(atlas);
  const allocationMovements = channelNames
    .map((channel) => ({
      channel,
      delta: roundMoney(
        (allocations[channel] ?? 0) - (atlasAllocations[channel] ?? 0),
      ),
    }))
    .filter((item) => Math.abs(item.delta) > 0.01)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  if (channelNames.length === 0) return (
    <div className="bg-[#F6F8F7]">
      <section className="border-b border-[#DCE5E0]">
        <div className="mx-auto max-w-[1280px] px-5 py-12 md:px-10 md:py-16 lg:px-12">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr] lg:items-end">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#315d42]">
                BUDGET LAB · INTERACTIVE
              </p>
              <h1 className="mt-5 max-w-xl text-4xl font-medium leading-[1.05] tracking-[-0.045em] sm:text-5xl">
                What happens if I change the ₹50L allocation?
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-6 text-[#62635b]">
                Move capital, lock commitments and supply operating
                constraints. Business outcomes are recalculated only by the
                frozen ATLAS V2 backend.
              </p>
            </div>
            <div>
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77776e]">
                {formatExecutiveCurrency(totalBudget)} monthly budget
              </p>
              <StrategyControl
                active={activeStrategy}
                onSelect={chooseStrategy}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] px-5 py-10 md:px-10 md:py-14 lg:px-12">
        <div className="grid gap-14 lg:grid-cols-[1.85fr_1fr]">
          <div className="min-w-0">
            <div className="flex flex-col gap-5 border-y border-[#DCE5E0] py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
                  Allocation control
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoBalance}
                    onClick={() => setAutoBalance((current) => !current)}
                    className={`relative h-6 w-11 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315d42] focus-visible:ring-offset-2 ${
                      autoBalance ? 'bg-[#0B6F5D]' : 'bg-[#8A9690]'
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${
                        autoBalance ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                    <span className="sr-only">Toggle Auto Balance</span>
                  </button>
                  <span className="text-xs font-semibold">
                    Auto Balance {autoBalance ? 'On' : 'Off'}
                  </span>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
                  Allocated
                </p>
                <p
                  className={`mt-1 text-xl font-medium tabular-nums ${
                    validTotal ? 'text-[#315d42]' : 'text-[#8b603a]'
                  }`}
                >
                  {formatExecutiveCurrency(allocationTotal)}
                </p>
                {!autoBalance && (
                  <p className="mt-1 text-[10px] text-[#77776e]">
                    {validTotal
                      ? 'Allocation complete'
                      : allocationTotal < totalBudget
                        ? `${formatExecutiveCurrency(totalBudget - allocationTotal)} remaining`
                        : `${formatExecutiveCurrency(allocationTotal - totalBudget)} over budget`}
                  </p>
                )}
              </div>
            </div>

            {balanceMessage && (
              <p
                className="border-b border-[#DCE5E0] py-3 text-xs text-[#52605A]"
                aria-live="polite"
              >
                {balanceMessage}
              </p>
            )}
            {policyErrors.length > 0 && (
              <div className="border-b border-[#DCE5E0] py-3 text-xs text-[#C54B4B]">
                {policyErrors.map((error) => (
                  <p key={error}>{error}</p>
                ))}
              </div>
            )}

            <div className="mt-8">
              <div className="hidden grid-cols-[1.2fr_1fr_90px_104px_42px] gap-4 border-b border-[#DCE5E0] pb-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#69746F] md:grid">
                <span>Channel</span>
                <span>Allocation</span>
                <span className="text-right">Share</span>
                <span className="text-right">Support</span>
                <span />
              </div>
              {channelNames.map((channel) => {
                const value = allocations[channel] ?? 0;
                const policy = policies[channel];
                const locked = locks.has(channel);
                const isExpanded = expanded.has(channel);
                const outcome = activeChannelOutcomes.get(channel);
                const max = effectiveMaximum(policy, totalBudget);
                return (
                  <article
                    key={channel}
                    className={`border-b border-[#DCE5E0] ${
                      policy.excluded ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="grid gap-4 py-5 md:grid-cols-[1.2fr_1fr_90px_104px_42px] md:items-center">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{channel}</p>
                          <p className="mt-1 text-[10px] text-[#77776e]">
                            {policy.excluded
                              ? 'Excluded by CMO input'
                              : formatExactCurrency(value)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleLock(channel)}
                          aria-label={`${locked ? 'Unlock' : 'Lock'} ${channel}`}
                          aria-pressed={locked}
                          className={`p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315d42] md:hidden ${
                            locked ? 'text-[#315d42]' : 'text-[#77776e]'
                          }`}
                        >
                          {locked ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <LockOpen className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <div className="space-y-2">
                        <label className="sr-only" htmlFor={`spend-${channel}`}>
                          Rupee allocation for {channel}
                        </label>
                        <input
                          id={`spend-${channel}`}
                          type="number"
                          min={effectiveMinimum(policy)}
                          max={max}
                          step={1000}
                          value={value}
                          disabled={locked || policy.excluded}
                          onChange={(event) =>
                            changeAllocation(channel, Number(event.target.value))
                          }
                          className="w-full border border-[#C8D4CE] bg-[#F6F8F7] px-3 py-2 text-right text-xs tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:opacity-50"
                        />
                        <label
                          className="sr-only"
                          htmlFor={`slider-${channel}`}
                        >
                          Allocation slider for {channel}
                        </label>
                        <input
                          id={`slider-${channel}`}
                          type="range"
                          min={effectiveMinimum(policy)}
                          max={max}
                          step={1000}
                          value={value}
                          disabled={locked || policy.excluded}
                          onChange={(event) =>
                            changeAllocation(channel, Number(event.target.value))
                          }
                          className="h-1.5 w-full cursor-pointer accent-[#315d42] disabled:cursor-not-allowed"
                        />
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium tabular-nums">
                          {formatPercent((value / totalBudget) * 100)}
                        </p>
                        <p className="mt-1 text-[9px] uppercase tracking-[0.1em] text-[#85847a] md:hidden">
                          allocation share
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-[9px] font-semibold tracking-[0.09em] ${
                            outcome?.historical_support.status ===
                            'within_observed'
                              ? 'text-[#315d42]'
                              : 'text-[#77776e]'
                          }`}
                        >
                          {outcome
                            ? supportLabel(outcome.historical_support.status)
                            : 'UPDATING'}
                        </span>
                      </div>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => toggleLock(channel)}
                          aria-label={`${locked ? 'Unlock' : 'Lock'} ${channel}`}
                          aria-pressed={locked}
                          className={`hidden p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315d42] md:block ${
                            locked ? 'text-[#315d42]' : 'text-[#77776e]'
                          }`}
                        >
                          {locked ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <LockOpen className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded((current) => {
                              const next = new Set(current);
                              if (next.has(channel)) next.delete(channel);
                              else next.add(channel);
                              return next;
                            })
                          }
                          aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${channel} details`}
                          aria-expanded={isExpanded}
                          className="p-2 text-[#77776e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315d42]"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    {isExpanded && (
                      <ChannelDetails
                        channel={channel}
                        outcome={outcome}
                        role={roleByChannel.get(channel)}
                        policy={policy}
                        planningModel={activeOutcome?.model}
                        metaDiscovery={discoveries.find(
                          (item) => item.id === 'F04',
                        )}
                        searchDiscovery={discoveries.find(
                          (item) => item.id === 'F03',
                        )}
                        onPolicyChange={(field, nextValue) =>
                          changePolicy(channel, field, nextValue)
                        }
                        onExclude={() => toggleExcluded(channel)}
                        onEvidence={() =>
                          setSelectedEvidence(evidenceForChannel(channel))
                        }
                        disabled={locked}
                      />
                    )}
                  </article>
                );
              })}
            </div>

            <div className="mt-8">
              <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-[#74746a]">
                Strategy reset actions
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  {
                    label: 'Use ATLAS Portfolio',
                    action: () =>
                      chooseStrategy('EVIDENCE_WEIGHTED_PORTFOLIO'),
                  },
                  {
                    label: 'Use Recent Mix',
                    action: () => chooseStrategy('RECENT_MIX_BASELINE'),
                  },
                  {
                    label: 'Use Pure Efficiency',
                    action: () =>
                      chooseStrategy('PURE_EFFICIENCY_FRONTIER'),
                  },
                ].map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.action}
                    className="border border-[#C8D4CE] px-3 py-2 text-[10px] font-semibold hover:border-[#83BE9A] hover:text-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>

            <section className="mt-12 border-t-2 border-[#83BE9A] pt-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#315d42]">
                WHAT CHANGED
              </p>
              {activeStrategy !== 'CUSTOM' || allocationMovements.length === 0 ? (
                <p className="mt-4 text-sm leading-6 text-[#62635b]">
                  No custom allocation movement is active. Select or edit a
                  channel to compare the plan with the ATLAS Portfolio.
                </p>
              ) : (
                <div className="mt-4 space-y-3 text-sm leading-6 text-[#62635b]">
                  <p>
                    {allocationMovements[0].channel} moved{' '}
                    <strong className="font-semibold text-[#30312c]">
                      {allocationMovements[0].delta >= 0 ? '+' : ''}
                      {formatExecutiveCurrency(allocationMovements[0].delta)}
                    </strong>{' '}
                    versus the ATLAS Portfolio.
                  </p>
                  {activeOutcome && (
                    <p>
                      The backend models this complete plan at{' '}
                      <strong className="font-semibold text-[#30312c]">
                        {formatExecutiveCurrency(
                          activeOutcome.revenue_delta_vs_recent_mix,
                        )}
                      </strong>{' '}
                      revenue difference versus Recent Mix.
                    </p>
                  )}
                  {locks.size > 0 && (
                    <p>
                      {locks.size} locked channel{locks.size === 1 ? '' : 's'}{' '}
                      remained unchanged during redistribution.
                    </p>
                  )}
                  {balanceMessage && <p>{balanceMessage}</p>}
                </div>
              )}
            </section>

            <Link
              to="/analysis"
              className="mt-10 inline-flex items-center gap-2 text-xs font-semibold text-[#28523a] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315d42]"
            >
              Explore the evidence in Discovery Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <OutcomePanel
            outcome={
              validTotal && policyErrors.length === 0
                ? activeOutcome
                : undefined
            }
            activeStrategy={activeStrategy}
            allocationComplete={validTotal}
            planValid={validTotal && policyErrors.length === 0}
            validationMessage={policyErrors[0]}
            totalBudget={totalBudget}
            allocated={allocationTotal}
            isRecalculating={isRecalculating}
            isError={simulationQuery.isError}
            onRetry={() => void simulationQuery.refetch()}
          />
        </div>
      </div>

      {simulationQuery.isError && (
        <div className="sr-only" role="alert">
          <AlertCircle />
          Custom scenario calculation failed.
        </div>
      )}

      <ChannelEvidenceDrawer
        discovery={selectedEvidence}
        onClose={() => setSelectedEvidence(undefined)}
      />
    </div>
  );

  const recentAllocations = strategyAllocations(recentMix);
  const orderedChannels = [
    ...CHANNEL_DISPLAY_ORDER.filter((channel) =>
      channelNames.includes(channel),
    ),
    ...channelNames.filter(
      (channel) =>
        !CHANNEL_DISPLAY_ORDER.includes(
          channel as (typeof CHANNEL_DISPLAY_ORDER)[number],
        ),
    ),
  ];
  const activeBusinessInputCount =
    locks.size +
    Object.values(policies).reduce(
      (count, policy) =>
        count +
        (policy.minimum > 0 ? 1 : 0) +
        (policy.maximum !== null ? 1 : 0) +
        (policy.capacity !== null ? 1 : 0) +
        (policy.excluded ? 1 : 0),
      0,
    );
  const planValid = validTotal && policyErrors.length === 0;
  const displayedOutcome = planValid && !isRecalculating ? activeOutcome : undefined;
  const activePlanLabel =
    activeStrategy === 'CUSTOM'
      ? 'Your Plan'
      : activeStrategy === 'RECENT_MIX_BASELINE'
        ? 'Baseline Mix'
        : 'ATLAS Recommended Mix';
  const activePlanDescription =
    activeStrategy === 'CUSTOM'
      ? sourcePlan === 'RECENT_MIX_BASELINE'
        ? 'Adjusted from the Baseline Mix.'
        : 'Adjusted from the ATLAS recommendation.'
      : activeStrategy === 'RECENT_MIX_BASELINE'
        ? 'The same ₹50L monthly budget allocated using Q4 2025 channel spend shares.'
        : 'Data-backed starting allocation for the ₹50L monthly budget.';
  const focusedChannel = hoveredChannel ?? selectedChannel;
  const allChannelsLocked = locks.size === channelNames.length;
  const canCompareCurrentPlan =
    activeStrategy !== 'CUSTOM' ||
    Boolean(
      customPlan &&
        planValid &&
        simulationMatchesAllocations(customPlan.simulation, allocations),
    );

  return (
    <div
      className="bg-[#F6F8F7] text-[#17211E]"
      onClickCapture={(event) => {
        if (!(event.target as HTMLElement).closest('[data-channel-card]')) {
          setSelectedChannel(undefined);
        }
      }}
    >
      <section className="border-b border-[#DCE5E0] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-5 py-5 md:flex-row md:items-end md:justify-between md:px-10 lg:px-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">
              Budget Lab
            </p>
            <h1 className="mt-1 text-[30px] font-semibold tracking-[-0.035em] sm:text-[34px]">
              Build the {formatExecutiveCurrency(totalBudget)} monthly plan.
            </h1>
            <p className="mt-2 text-sm text-[#52605A]">
              Change any channel allocation. ATLAS keeps the total budget fixed and updates the modeled monthly outcome.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#52605A]">
            <span className="rounded-full bg-[#EDF3EF] px-3 py-1.5">
              {formatExecutiveCurrency(totalBudget)} monthly budget
            </span>
            <span
              className={`rounded-full px-3 py-1.5 ${
                autoBalance
                  ? 'bg-[#E8F4ED] text-[#0B6F5D]'
                  : 'bg-[#FFFAEB] text-[#B54708]'
              }`}
            >
              Auto Balance {autoBalance ? 'on' : 'off'}
            </span>
          </div>
        </div>
      </section>

      <DecisionBar
        outcome={displayedOutcome}
        planLabel={activePlanLabel}
        validPlan={planValid}
        allocated={allocationTotal}
        totalBudget={totalBudget}
        isRecalculating={isRecalculating}
        autoBalance={autoBalance}
        canUndo={Boolean(undoPlan)}
        canReset={activeStrategy !== 'EVIDENCE_WEIGHTED_PORTFOLIO'}
        businessInputCount={activeBusinessInputCount}
        latestChange={latestChange}
        balanceMessage={balanceMessage}
        onViewImpact={() => setPlanImpactOpen(true)}
        onToggleAutoBalance={() =>
          setAutoBalance((current) => !current)
        }
        onUndo={undoLastChange}
        onResetAtlas={() =>
          chooseStrategy('EVIDENCE_WEIGHTED_PORTFOLIO')
        }
        onOpenContext={() => setPlanContextOpen(true)}
      />

      <main className="mx-auto max-w-[1280px] px-5 py-5 md:px-10 lg:px-12">
        <div>
          <section className="min-w-0 border border-[#DCE5E0] bg-white shadow-[0_1px_2px_rgba(23,33,30,0.04)]">
            <div className="border-b border-[#DCE5E0] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">
                    Active plan
                  </p>
                  <p className="mt-1 text-base font-semibold text-[#17211E]">
                    {activePlanLabel}
                  </p>
                  <p className="mt-1 text-xs text-[#52605A]">{activePlanDescription}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeStrategy !== 'CUSTOM' && (
                    <button
                      type="button"
                      onClick={customizePlan}
                      className="bg-[#0B6F5D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2"
                    >
                      Customize this plan →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      chooseStrategy('RECENT_MIX_BASELINE')
                    }
                    title="Uses Q4 2025 channel spend shares, scaled to the same ₹50L monthly budget."
                    className="border border-[#C8D4CE] px-3 py-2 text-xs font-semibold text-[#34423E] hover:border-[#83BE9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                  >
                    Load Baseline Mix
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      chooseStrategy('EVIDENCE_WEIGHTED_PORTFOLIO')
                    }
                    disabled={activeStrategy === 'EVIDENCE_WEIGHTED_PORTFOLIO'}
                    className="bg-[#E8F4ED] px-3 py-2 text-xs font-semibold text-[#07584B] hover:bg-[#D6EBDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Reset to ATLAS Recommendation
                  </button>
                  {canCompareCurrentPlan ? (
                    <Link
                      to="/forecast"
                      className="text-xs font-semibold text-[#0B6F5D] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                    >
                      Compare plans →
                    </Link>
                  ) : (
                    <span className="text-xs text-[#69746F]">Compare after recalculation</span>
                  )}
                </div>
              </div>

              <div className="hidden">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoBalance}
                    onClick={() => setAutoBalance((current) => !current)}
                    className={`relative h-6 w-11 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2 ${
                      autoBalance ? 'bg-[#0B6F5D]' : 'bg-[#8A9690]'
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${
                        autoBalance ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                    <span className="sr-only">Toggle Auto Balance</span>
                  </button>
                  <div>
                    <p className="text-xs font-semibold">
                      Auto Balance · {autoBalance ? 'On' : 'Off'}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-4 text-[#69746F]">
                      Keeps total spend at ₹50L across eligible unlocked
                      channels.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={undoLastChange}
                  disabled={!undoPlan}
                  className="inline-flex items-center gap-2 self-start border border-[#C8D4CE] bg-white px-3 py-2 text-[10px] font-semibold text-[#34423E] hover:border-[#83BE9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-45 sm:self-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Undo last change
                </button>
              </div>

              {(!autoBalance || policyErrors.length > 0) && (
                <div
                  className={`mt-3 rounded-lg border px-3 py-2 text-[10px] leading-4 ${
                    !planValid
                      ? 'border-[#FEDF89] bg-[#FFFAEB] text-[#B54708]'
                      : 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
                  }`}
                  aria-live="polite"
                >
                  {policyErrors.map((error) => (
                    <p key={error}>{error}</p>
                  ))}
                  {!autoBalance && (
                    <p className="font-semibold">
                      {validTotal
                        ? `${formatExecutiveCurrency(allocationTotal)} allocated · allocation complete`
                        : allocationTotal < totalBudget
                          ? `${formatExecutiveCurrency(totalBudget - allocationTotal)} still unallocated.`
                          : `Plan exceeds the monthly budget by ${formatExecutiveCurrency(allocationTotal - totalBudget)}.`}
                    </p>
                  )}
                </div>
              )}
              {simulationQuery.isError && activeStrategy === 'CUSTOM' && (
                <div className="mt-3 flex items-center justify-between gap-3 border border-[#E6B8B2] bg-[#FBF1EF] px-3 py-2 text-xs text-[#8A433B]" role="alert">
                  <span>The modeled monthly outcome could not be updated for Your Plan.</span>
                  <button type="button" onClick={() => void simulationQuery.refetch()} className="font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8A433B]">Retry</button>
                </div>
              )}
              <p className="mt-3 text-xs leading-5 text-[#69746F]">
                Auto Balance redistributes a change across eligible unlocked channels in proportion to their available room. Locked channels stay fixed.
              </p>
              <p className="mt-1 text-xs leading-5 text-[#69746F]">
                Baseline Mix uses Q4 2025 channel spend shares, scaled to the same {formatExecutiveCurrency(totalBudget)} monthly budget.
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <PortfolioOverview
                allocations={allocations}
                totalBudget={totalBudget}
                focusedChannel={focusedChannel}
                onChannelFocus={setSelectedChannel}
              />

              {allChannelsLocked && (
                <p className="mt-3 border border-[#E3D5BC] bg-[#FCF8F0] px-3 py-2 text-xs text-[#7A521D]" role="status">
                  All channels are locked. Unlock at least one channel to rebalance the plan.
                </p>
              )}

              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {orderedChannels.map((channel) => {
                  const value = allocations[channel] ?? 0;
                  const policy = policies[channel];
                  const locked = locks.has(channel);
                  const outcome = activeChannelOutcomes.get(channel);
                  const channelEvidence = evidenceForChannel(channel);
                  const max = effectiveMaximum(policy, totalBudget);
                  const recentValue = recentAllocations[channel] ?? 0;
                  const atlasValue = atlasAllocations[channel] ?? 0;
                  const recentMarker = Math.min(
                    100,
                    Math.max(0, (recentValue / Math.max(max, 1)) * 100),
                  );
                  const atlasMarker = Math.min(
                    100,
                    Math.max(0, (atlasValue / Math.max(max, 1)) * 100),
                  );
                  const recentDelta = roundMoney(value - recentValue);
                  const channelColor =
                    CHANNEL_COLORS[channel] ?? '#667085';
                  const spotlighted = focusedChannel === channel;
                  const deEmphasized = Boolean(focusedChannel) && !spotlighted;
                  const mobileExpanded = mobileExpandedChannel === channel;
                  const sourceReferenceValue =
                    sourcePlan === 'RECENT_MIX_BASELINE' ? recentValue : atlasValue;
                  const showCurrentReference =
                    activeStrategy === 'CUSTOM' &&
                    Math.abs(value - sourceReferenceValue) > 0.01;

                  return (
                    <article
                      key={channel}
                      data-channel-card
                      tabIndex={0}
                      onMouseEnter={() => setHoveredChannel(channel)}
                      onMouseLeave={() => setHoveredChannel(undefined)}
                      onFocusCapture={() => setSelectedChannel(channel)}
                      onClick={() => setSelectedChannel(channel)}
                      className={`border p-4 transition-[background,border-color,box-shadow,opacity] duration-200 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                        policy.excluded
                          ? 'border-[#DCE5E0] bg-[#F6F8F7] opacity-65'
                          : spotlighted
                            ? 'border-[#83BE9A] bg-gradient-to-br from-[#F7FBF8] to-[#E8F4ED] shadow-[0_8px_24px_rgba(11,111,93,0.09)]'
                            : deEmphasized
                              ? 'border-[#E2E9E5] bg-white opacity-80'
                              : 'border-[#DCE5E0] bg-white hover:border-[#83BE9A]'
                      }`}
                    >
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: channelColor }}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-lg font-semibold leading-6">
                                  {channel}
                                </h2>
                                <span
                                  tabIndex={0}
                                  className="rounded-full bg-[#F0F5F2] px-2 py-1 text-xs font-semibold text-[#52605A]"
                                  title={outcome ? supportDescription(outcome.historical_support.status) : undefined}
                                >
                                  {outcome
                                    ? supportLabel(
                                        outcome.historical_support.status,
                                      )
                                    : 'Updating'}
                                </span>
                              </div>
                              {policy.excluded && <p className="mt-1 text-sm text-[#52605A]">Excluded by business constraint</p>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <label
                              className="relative flex h-11 w-[144px] items-center border border-[#C8D4CE] bg-white text-xl focus-within:border-[#83BE9A] focus-within:ring-2 focus-visible:ring-[#D6EBDD]"
                              title={formatExactCurrency(value)}
                            >
                              <span className="pl-2 text-[#69746F]">₹</span>
                              <span className="sr-only">
                                Allocation in lakh for {channel}
                              </span>
                              <input
                                type="number"
                                min={effectiveMinimum(policy) / 100000}
                                max={max / 100000}
                                step={0.01}
                                value={Number((value / 100000).toFixed(2))}
                                disabled={locked || policy.excluded}
                                onChange={(event) =>
                                  changeAllocation(
                                    channel,
                                    Number(event.target.value) * 100000,
                                  )
                                }
                                className="min-w-0 flex-1 bg-transparent px-1 text-right text-[22px] font-semibold tabular-nums outline-none disabled:opacity-50"
                              />
                              <span className="pr-2 text-[#69746F]">L</span>
                            </label>
                            <span className="w-14 text-right text-sm font-semibold tabular-nums text-[#52605A]">
                              {formatPercent((value / totalBudget) * 100)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleLock(channel)}
                              aria-label={`${locked ? 'Unlock' : 'Lock'} ${channel}`}
                              aria-pressed={locked}
                              title="Keep this channel amount fixed while Auto Balance adjusts the other channels."
                              className={`inline-flex h-11 items-center gap-1.5 border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                                locked
                                  ? 'border-[#A9D5BC] bg-[#E8F4ED] text-[#07584B]'
                                  : 'border-[#C8D4CE] text-[#52605A]'
                              }`}
                            >
                              {locked ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <LockOpen className="h-3.5 w-3.5" />
                              )}
                              {locked ? 'Locked' : 'Lock'}
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedChannel(channel);
                            setMobileExpandedChannel(mobileExpanded ? '' : channel);
                          }}
                          aria-expanded={mobileExpanded}
                          className="flex w-full items-center justify-between border-t border-[#E5ECE8] pt-3 text-xs font-semibold text-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] sm:hidden"
                        >
                          {mobileExpanded ? 'Hide channel details' : `Show details · ${outcome ? formatRoas(outcome.expected_roas) : 'Updating'}`}
                          {mobileExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>

                        <div className={`${mobileExpanded ? 'contents' : 'hidden'} sm:contents`}>

                        <div className="grid grid-cols-3 border-y border-[#E5ECE8] bg-[#FAFCFB]">
                          {[
                            {
                              label: 'Modeled monthly revenue',
                              value: outcome
                                ? formatExecutiveCurrency(
                                    outcome.expected_revenue,
                                  )
                                : '—',
                              title: outcome
                                ? formatExactCurrency(outcome.expected_revenue)
                                : undefined,
                            },
                            {
                              label: 'Modeled monthly ROAS',
                              value: outcome
                                ? formatRoas(outcome.expected_roas)
                                : '—',
                            },
                            {
                              label: 'Modeled new customers',
                              value: outcome
                                ? formatExecutiveCustomers(
                                    outcome.expected_customers,
                                  )
                                : '—',
                            },
                          ].map((metric, index) => (
                            <div
                              key={metric.label}
                              className={`min-w-0 px-3 py-3 ${
                                index > 0 ? 'border-l border-[#E5ECE8]' : ''
                              }`}
                            >
                              <p className="text-xs font-semibold uppercase leading-4 tracking-[0.06em] text-[#52605A]">
                                {metric.label}
                              </p>
                              <p
                                className={`mt-1.5 font-semibold tabular-nums ${
                                  index === 0
                                    ? 'text-[22px] text-[#0B6F5D]'
                                    : 'text-xl text-[#17211E]'
                                }`}
                                title={metric.title}
                              >
                                {metric.value}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.09em] text-[#0B6F5D]">
                            Why this amount?
                          </p>
                          <p className="mt-2 max-w-3xl text-[15px] leading-6 text-[#34423E]">
                            {channelAllocationReason({
                              channel,
                              outcome,
                              discoveries,
                              auditDiscoveries,
                            })}
                          </p>
                        </div>

                        <div className="border-l-2 border-[#BFD7CC] pl-3">
                          <p className="text-xs font-bold uppercase tracking-[0.09em] text-[#52605A]">Business check</p>
                          <p className="mt-2 text-sm leading-6 text-[#52605A]">{channelBusinessCheck(channel)}</p>
                          {channel === 'Meta Ads' && outcome && typeof discoveries.find((item) => item.id === 'F04')?.evidence.detected_breakpoint_daily_spend === 'number' && (
                            <p className="mt-2 text-xs tabular-nums text-[#69746F]">
                              Implied daily spend {formatExecutiveCurrency(outcome.historical_support.implied_daily_spend)}/day · Validated spend-regime threshold ~{formatExecutiveCurrency(discoveries.find((item) => item.id === 'F04')!.evidence.detected_breakpoint_daily_spend as number)}/day
                            </p>
                          )}
                          {channel === 'Google Search' && activeOutcome?.model.candidate_effects.search_weekend && (
                            <p className="mt-2 text-xs text-[#69746F]">The projection uses the weekday/weekend composition of the selected planning month; no daily spending schedule is assumed.</p>
                          )}
                        </div>

                        {(policy.minimum > 0 || policy.maximum !== null || policy.capacity !== null) && (
                          <div className="flex flex-wrap gap-2 text-xs text-[#52605A]">
                            {policy.minimum > 0 && <span>Minimum {formatExecutiveCurrency(policy.minimum)}</span>}
                            {policy.maximum !== null && <span>Maximum {formatExecutiveCurrency(policy.maximum)}</span>}
                            {policy.capacity !== null && <span>Capacity {formatExecutiveCurrency(policy.capacity)}</span>}
                          </div>
                        )}

                        <div className="relative pt-3">
                          <div
                            className="pointer-events-none absolute top-1 h-3 w-px bg-[#98A2B3]"
                            style={{ left: `${recentMarker}%` }}
                            title={`Baseline Mix ${formatExactCurrency(recentValue)}`}
                          />
                          <div
                            className="pointer-events-none absolute top-0 h-4 w-0.5 bg-[#0B6F5D]"
                            style={{ left: `${atlasMarker}%` }}
                            title={`ATLAS Recommended ${formatExactCurrency(atlasValue)}`}
                          />
                          <label
                            className="sr-only"
                            htmlFor={`slider-${channel}`}
                          >
                            Allocation slider for {channel}
                          </label>
                          <input
                            id={`slider-${channel}`}
                            type="range"
                            min={effectiveMinimum(policy)}
                            max={max}
                            step={1000}
                            value={value}
                            disabled={locked || policy.excluded}
                            onChange={(event) =>
                              changeAllocation(
                                channel,
                                Number(event.target.value),
                              )
                            }
                            className="h-2 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                            style={{ accentColor: channelColor }}
                          />
                          <div className="mt-2 flex justify-between text-xs text-[#52605A]">
                            <span>
                              Baseline Mix {formatExecutiveCurrency(recentValue)}
                            </span>
                            <span className="text-[#0B6F5D]">
                              ATLAS Recommended {formatExecutiveCurrency(atlasValue)}
                            </span>
                          </div>
                          {showCurrentReference && (
                            <p className="mt-1 text-xs font-semibold text-[#34423E]">Current Plan {formatExecutiveCurrency(value)}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5ECE8] pt-3">
                          <p className="text-sm tabular-nums text-[#52605A]">
                            {recentDelta >= 0 ? '+' : ''}
                            {formatExecutiveCurrency(recentDelta)} vs Baseline Mix
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setConfiguredChannel(channel)}
                              className="border border-[#C8D4CE] px-3 py-2 text-xs font-semibold text-[#34423E] hover:border-[#83BE9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                            >
                              Set channel limits
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedEvidence(channelEvidence)}
                              disabled={!channelEvidence}
                              className="bg-[#E8F4ED] px-3 py-2 text-xs font-semibold text-[#07584B] hover:bg-[#D6EBDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {channelEvidence ? 'View evidence' : 'Evidence unavailable'}
                            </button>
                          </div>
                        </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE5E0] pt-4">
                <p className="text-xs text-[#52605A]">
                  Review the historical evidence behind each recommendation in Discovery Studio.
                </p>
                <Link
                  to="/analysis"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B6F5D] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                >
                  Open Discovery Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </section>

        </div>
      </main>

      <Sheet
        open={planImpactOpen}
        onOpenChange={(open) => setPlanImpactOpen(open)}
      >
        <SheetContent
          side="bottom"
          className="max-h-[88vh] overflow-y-auto border-[#DCE5E0] bg-white px-6 pb-8 text-[#17211E]"
        >
          <SheetHeader className="text-left">
            <SheetTitle>Plan impact</SheetTitle>
            <SheetDescription>
              Live modeled intelligence for the current allocation.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">
            <OutcomePanel
              outcome={displayedOutcome}
              activeStrategy={activeStrategy}
              allocationComplete={validTotal}
              planValid={planValid}
              validationMessage={policyErrors[0]}
              totalBudget={totalBudget}
              allocated={allocationTotal}
              isRecalculating={isRecalculating}
              isError={simulationQuery.isError}
              onRetry={() => void simulationQuery.refetch()}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={planContextOpen}
        onOpenChange={(open) => setPlanContextOpen(open)}
      >
        <SheetContent className="w-[92vw] overflow-y-auto border-[#DCE5E0] bg-[#F6F8F7] p-0 text-[#17211E] sm:max-w-lg">
          <SheetHeader className="border-b border-[#DCE5E0] bg-white px-6 py-6 text-left">
            <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
              Portfolio context
            </p>
            <SheetTitle className="text-2xl">Plan details</SheetTitle>
            <SheetDescription>
              Model basis, plan comparisons and supplied business constraints.
            </SheetDescription>
          </SheetHeader>
          <div className="p-4">
            <PlanContextDetails
              outcome={displayedOutcome}
              activeStrategy={activeStrategy}
              allocations={allocations}
              atlasAllocations={atlasAllocations}
              totalBudget={totalBudget}
              autoBalance={autoBalance}
              locks={locks}
              policies={policies}
              latestChange={latestChange}
              balanceMessage={balanceMessage}
              isRecalculating={isRecalculating}
              isError={simulationQuery.isError}
              onRetry={() => void simulationQuery.refetch()}
            />
          </div>
        </SheetContent>
      </Sheet>

      <ChannelConfigDrawer
        channel={configuredChannel}
        outcome={
          configuredChannel
            ? activeChannelOutcomes.get(configuredChannel)
            : undefined
        }
        role={
          configuredChannel
            ? roleByChannel.get(configuredChannel)
            : undefined
        }
        policy={configuredChannel ? policies[configuredChannel] : undefined}
        planningModel={activeOutcome?.model}
        metaDiscovery={discoveries.find((item) => item.id === 'F04')}
        searchDiscovery={discoveries.find((item) => item.id === 'F03')}
        locked={configuredChannel ? locks.has(configuredChannel) : false}
        onClose={() => setConfiguredChannel(undefined)}
        onPolicyChange={(field, value) => {
          if (configuredChannel) {
            changePolicy(configuredChannel, field, value);
          }
        }}
        onExclude={() => {
          if (configuredChannel) toggleExcluded(configuredChannel);
        }}
        onToggleLock={() => {
          if (configuredChannel) toggleLock(configuredChannel);
        }}
        onEvidence={() => {
          if (!configuredChannel) return;
          const evidence = evidenceForChannel(configuredChannel);
          setConfiguredChannel(undefined);
          setSelectedEvidence(evidence);
        }}
      />

      {simulationQuery.isError && (
        <div className="sr-only" role="alert">
          <AlertCircle />
          Custom scenario calculation failed.
        </div>
      )}

      <ChannelEvidenceDrawer
        discovery={selectedEvidence}
        onClose={() => setSelectedEvidence(undefined)}
      />
    </div>
  );
}

export default function BudgetPage() {
  const strategiesQuery = useBudgetStrategiesV2();
  const portfolioQuery = useEvidenceWeightedPortfolio();
  const discoveriesQuery = useDiscoveriesV2();
  const auditQuery = useDecisionAuditV2();

  if (
    strategiesQuery.isLoading ||
    portfolioQuery.isLoading ||
    discoveriesQuery.isLoading ||
    auditQuery.isLoading
  ) {
    return <LoadingPage />;
  }

  if (
    strategiesQuery.isError ||
    portfolioQuery.isError ||
    discoveriesQuery.isError ||
    auditQuery.isError ||
    !strategiesQuery.data ||
    !portfolioQuery.data ||
    !discoveriesQuery.data ||
    !auditQuery.data
  ) {
    return (
      <ErrorPage
        onRetry={() => {
          void strategiesQuery.refetch();
          void portfolioQuery.refetch();
          void discoveriesQuery.refetch();
          void auditQuery.refetch();
        }}
      />
    );
  }

  return (
    <BudgetLabWorkspace
      strategies={strategiesQuery.data}
      portfolio={portfolioQuery.data}
      discoveries={discoveriesQuery.data}
      auditDiscoveries={auditQuery.data.full_discovery_evidence}
    />
  );
}
