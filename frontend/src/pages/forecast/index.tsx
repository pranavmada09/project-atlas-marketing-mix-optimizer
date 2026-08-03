import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useBudgetStrategiesV2,
  useDecisionSummaryV2,
} from '@/hooks/useExecutiveAnswer';
import {
  formatCompactCount,
  formatExecutiveCurrency,
  formatRoas,
} from '@/lib/executiveFormatters';
import {
  allocationsMatch,
  hasUserAllocationEdit,
  validateCustomPlanContext,
  type CustomPlanSource,
} from '@/state/customScenario.model';
import { useCustomScenario } from '@/state/useCustomScenario';
import { strategyAllocations } from '@/lib/budgetAllocator';
import type {
  BudgetStrategy,
  DecisionSummary,
  EvidenceWeightedPortfolio,
  PlanningModel,
} from '@/types/executive';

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

type PlanKey = 'baseline' | 'atlas' | 'custom';
type CustomState = 'none' | 'invalid';

interface PlanView {
  key: PlanKey;
  title: string;
  role: string;
  definition: string;
  strategy?: BudgetStrategy;
  customState?: CustomState;
  origin?: string;
}

const PLAN_TREATMENTS: Record<
  PlanKey,
  { border: string; surface: string; accent: string; marker: string }
> = {
  baseline: {
    border: 'border-[#D4DCD8]',
    surface: 'bg-white',
    accent: 'text-[#52605A]',
    marker: 'bg-[#7D8983]',
  },
  atlas: {
    border: 'border-[#79B29A]',
    surface: 'bg-[#EAF5EF]',
    accent: 'text-[#07584B]',
    marker: 'bg-[#0B6F5D]',
  },
  custom: {
    border: 'border-[#40988B]',
    surface: 'bg-[#F5FBF9]',
    accent: 'text-[#176A60]',
    marker: 'bg-[#247D72]',
  },
};

function modelsMatch(left: PlanningModel, right: PlanningModel) {
  return (
    left.name === right.name &&
    left.candidate_effects.search_weekend ===
      right.candidate_effects.search_weekend &&
    left.candidate_effects.meta_spend_regime ===
      right.candidate_effects.meta_spend_regime &&
    left.planning_calendar.calendar_days ===
      right.planning_calendar.calendar_days &&
    left.planning_calendar.weekday_days ===
      right.planning_calendar.weekday_days &&
    left.planning_calendar.weekend_days ===
      right.planning_calendar.weekend_days &&
    left.search_calendar_method === right.search_calendar_method &&
    left.meta_regime_method === right.meta_regime_method
  );
}

function activeChannelCount(strategy: BudgetStrategy) {
  return strategy.channels.filter((channel) => channel.spend > 0).length;
}

function signedCurrency(value: number) {
  if (Math.abs(value) < 0.005) return '₹0';
  return `${value > 0 ? '+' : '−'}${formatExecutiveCurrency(Math.abs(value))}`;
}

function signedNumber(value: number, formatter: (value: number) => string) {
  if (Math.abs(value) < 0.0005) return formatter(0);
  return `${value > 0 ? '+' : '−'}${formatter(Math.abs(value))}`;
}

function originLabel(source: CustomPlanSource) {
  if (source === 'RECENT_MIX_BASELINE') return 'Started from Baseline Mix';
  if (source === 'PURE_EFFICIENCY_FRONTIER') {
    return 'Started from Efficiency Ceiling';
  }
  return 'Started from ATLAS Recommended Mix';
}

function planViews(
  baseline: BudgetStrategy,
  atlas: EvidenceWeightedPortfolio,
  custom?: BudgetStrategy,
  customState: CustomState = 'none',
  customOrigin?: string,
): PlanView[] {
  return [
    {
      key: 'baseline',
      title: 'Baseline Mix',
      role: 'REFERENCE MIX',
      definition:
        'The same ₹50L allocated using observed channel spend shares from the final quarter of the historical dataset.',
      strategy: baseline,
    },
    {
      key: 'atlas',
      title: 'ATLAS Recommended Mix',
      role: 'RECOMMENDED BY ATLAS',
      definition:
        'The data-backed starting allocation generated from historical channel performance and ATLAS model evidence.',
      strategy: atlas,
    },
    {
      key: 'custom',
      title: 'Your Plan',
      role: 'CUSTOM PLAN',
      definition:
        'The latest valid custom ₹50L allocation from Budget Lab, evaluated using the same ATLAS model.',
      strategy: custom,
      customState: custom ? undefined : customState,
      origin: custom ? customOrigin : undefined,
    },
  ];
}

function PlanSummaryCard({
  view,
  selected,
  baselineRevenue,
  atlasRevenue,
  onSelect,
}: {
  view: PlanView;
  selected: boolean;
  baselineRevenue: number;
  atlasRevenue: number;
  onSelect: () => void;
}) {
  const treatment = PLAN_TREATMENTS[view.key];

  if (!view.strategy) {
    const invalid = view.customState === 'invalid';
    return (
      <article
        className={`flex min-h-[390px] flex-col border ${treatment.border} ${treatment.surface} p-6 md:p-7`}
        aria-live="polite"
      >
        <p className={`text-xs font-bold uppercase tracking-[0.12em] ${treatment.accent}`}>
          {view.role}
        </p>
        <h2 className="mt-2 text-lg font-semibold text-[#17211E]">
          {invalid ? 'Your Plan is not ready to compare' : view.title}
        </h2>
        <div className="mt-7 flex flex-1 flex-col justify-between border-t border-black/10 pt-7">
          <div>
            <p className="text-2xl font-semibold leading-8 tracking-[-0.025em] text-[#17211E]">
              {invalid ? 'Complete the ₹50L allocation.' : 'No custom plan yet.'}
            </p>
            <p className="mt-4 text-[15px] leading-6 text-[#52605A]">
              {invalid
                ? 'The current allocation does not total ₹50L, does not match the current model context, or has not been successfully evaluated.'
                : 'Build a ₹50L allocation in Budget Lab to compare it here.'}
            </p>
          </div>
          <Link
            to="/"
            className="mt-8 inline-flex items-center gap-2 self-start text-sm font-semibold text-[#176A60] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176A60]"
          >
            {invalid ? 'Complete Your Plan' : 'Build Your Plan'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </article>
    );
  }

  const comparison =
    view.key === 'atlas'
      ? view.strategy.projected_attributed_revenue - baselineRevenue
      : view.key === 'custom'
        ? view.strategy.projected_attributed_revenue - atlasRevenue
        : null;

  return (
    <article
      className={`relative flex min-h-[390px] flex-col border ${treatment.border} ${treatment.surface} p-6 transition-[box-shadow,border-color] duration-200 md:p-7 ${
        selected ? 'shadow-[inset_0_0_0_2px_rgba(11,111,93,0.24)]' : ''
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B6F5D]"
      >
        <span className="sr-only">Focus {view.title} across comparisons</span>
      </button>
      <div className="pointer-events-none relative z-20">
        <p className={`text-xs font-bold uppercase tracking-[0.12em] ${treatment.accent}`}>
          {view.role}
        </p>
        <h2 className="mt-2 text-lg font-semibold text-[#17211E]">
          {view.title}
        </h2>
        {view.origin && (
          <p className="mt-1 text-xs font-medium text-[#52605A]">{view.origin}</p>
        )}
      </div>

      <div className="pointer-events-none relative z-20 mt-6 border-t border-black/10 pt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
          Modeled monthly attributed revenue
        </p>
        <p className="mt-2 text-[34px] font-semibold leading-none tracking-[-0.035em] text-[#17211E] tabular-nums">
          {formatExecutiveCurrency(view.strategy.projected_attributed_revenue)}
        </p>
        {comparison !== null && (
          <p className={`mt-3 text-sm font-semibold ${treatment.accent}`}>
            {signedCurrency(comparison)} modeled monthly attributed revenue vs{' '}
            {view.key === 'atlas' ? 'Baseline Mix' : 'ATLAS Recommended Mix'}
          </p>
        )}
      </div>

      <dl className="pointer-events-none relative z-20 mt-6 grid grid-cols-2 gap-x-5 gap-y-5">
        <Metric label="Modeled monthly ROAS" value={formatRoas(view.strategy.projected_roas)} />
        <Metric
          label="Modeled monthly new customers"
          value={formatCompactCount(Math.round(view.strategy.projected_new_customers))}
        />
        <Metric
          wide
          label="Modeled monthly range"
          value={`${formatExecutiveCurrency(
            view.strategy.outcome_range.p10_historical_model_range,
          )} — ${formatExecutiveCurrency(
            view.strategy.outcome_range.p90_historical_model_range,
          )}`}
          compact
        />
        <Metric label="Modeled CPA" value={formatExecutiveCurrency(view.strategy.projected_cpa)} compact />
        <Metric label="Modeled CAC" value={formatExecutiveCurrency(view.strategy.projected_cac)} compact />
      </dl>
      <p className="pointer-events-none relative z-20 mt-6 border-t border-black/10 pt-4 text-[15px] leading-6 text-[#52605A]">
        {view.definition}
      </p>
    </article>
  );
}

function Metric({
  label,
  value,
  wide = false,
  compact = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <dt className="text-xs uppercase tracking-[0.08em] text-[#69746F]">{label}</dt>
      <dd
        className={`mt-1 font-semibold text-[#17211E] tabular-nums ${
          compact ? 'text-base' : 'text-xl'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function ComparisonRail({
  views,
  selected,
  onSelect,
}: {
  views: PlanView[];
  selected: PlanKey;
  onSelect: (plan: PlanKey) => void;
}) {
  return (
    <nav
      className="sticky top-16 z-20 -mx-5 hidden border-y border-[#CAD6D0] bg-[#F6F8F7]/95 px-5 py-2.5 backdrop-blur-md md:-mx-10 md:block md:px-10 xl:-mx-14 xl:px-14"
      aria-label="Focus a plan across Scenario Lab"
    >
      <div className="mx-auto grid max-w-[1328px] grid-cols-3 gap-2">
        {views.map((view) => {
          const treatment = PLAN_TREATMENTS[view.key];
          if (!view.strategy) {
            return (
              <Link
                key={view.key}
                to="/"
                className="min-w-0 border border-dashed border-[#AFC2BA] px-2 py-2 text-center text-xs font-semibold text-[#69746F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] sm:px-4"
              >
                <span className="block truncate uppercase">Your Plan</span>
                <span className="mt-0.5 block font-normal uppercase">Not created</span>
              </Link>
            );
          }
          return (
            <button
              key={view.key}
              type="button"
              onClick={() => onSelect(view.key)}
              aria-pressed={selected === view.key}
              className={`min-w-0 border px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] sm:px-4 ${
                selected === view.key
                  ? `${treatment.border} ${treatment.surface}`
                  : 'border-transparent hover:bg-white'
              }`}
            >
              <span className={`block truncate text-[11px] font-bold uppercase tracking-[0.08em] ${treatment.accent}`}>
                {view.title}
              </span>
              <span className="mt-0.5 block truncate text-sm font-semibold text-[#17211E] tabular-nums">
                {formatExecutiveCurrency(view.strategy.projected_attributed_revenue)}
                <span className="hidden sm:inline"> · {formatRoas(view.strategy.projected_roas)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function MobilePlanSelector({
  views,
  selected,
  onSelect,
}: {
  views: PlanView[];
  selected: PlanKey;
  onSelect: (plan: PlanKey) => void;
}) {
  return (
    <nav
      className="mb-4 grid grid-cols-3 gap-1 border border-[#CAD6D0] bg-white p-1 md:hidden"
      aria-label="Select the plan shown in detail"
    >
      {views.map((view) =>
        view.strategy ? (
          <button
            key={view.key}
            type="button"
            onClick={() => onSelect(view.key)}
            aria-pressed={selected === view.key}
            className={`min-h-11 px-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
              selected === view.key
                ? `${PLAN_TREATMENTS[view.key].surface} ${PLAN_TREATMENTS[view.key].accent}`
                : 'text-[#52605A]'
            }`}
          >
            {view.title}
          </button>
        ) : (
          <Link
            key={view.key}
            to="/"
            className="flex min-h-11 items-center justify-center px-2 text-center text-xs font-semibold text-[#69746F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
          >
            <span>
              <span className="block">Your Plan</span>
              <span className="block text-[10px] font-normal uppercase">Not created</span>
            </span>
          </Link>
        ),
      )}
    </nav>
  );
}

function AllocationBar({
  view,
  focusedChannel,
  onFocusChannel,
}: {
  view: PlanView;
  focusedChannel?: string;
  onFocusChannel: (channel?: string) => void;
}) {
  if (!view.strategy) return null;
  const total = view.strategy.channels.reduce(
    (sum, channel) => sum + channel.spend,
    0,
  );

  return (
    <div>
      <div
        className="flex h-9 w-full overflow-hidden rounded-sm bg-[#E7ECE9]"
        aria-label={`${view.title} allocation fingerprint`}
      >
        {view.strategy.channels
          .filter((channel) => channel.spend > 0)
          .map((channel) => {
            const active = !focusedChannel || focusedChannel === channel.channel;
            return (
              <button
                key={channel.channel}
                type="button"
                onMouseEnter={() => onFocusChannel(channel.channel)}
                onMouseLeave={() => onFocusChannel(undefined)}
                onFocus={() => onFocusChannel(channel.channel)}
                onBlur={() => onFocusChannel(undefined)}
                onClick={() =>
                  onFocusChannel(
                    focusedChannel === channel.channel ? undefined : channel.channel,
                  )
                }
                className={`relative h-full min-w-px border-r border-white/50 transition-opacity duration-200 last:border-0 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white motion-reduce:transition-none ${
                  active ? 'opacity-100' : 'opacity-25'
                }`}
                style={{
                  width: `${(channel.spend / total) * 100}%`,
                  backgroundColor: CHANNEL_COLORS[channel.channel] ?? '#98A2B3',
                }}
                aria-label={`${channel.channel}: ${formatExecutiveCurrency(channel.spend)}, ${channel.allocation_percent.toFixed(1)} percent in ${view.title}`}
              />
            );
          })}
      </div>
      <ul className="sr-only">
        {view.strategy.channels.map((channel) => (
          <li key={channel.channel}>
            {channel.channel}: {formatExecutiveCurrency(channel.spend)},{' '}
            {channel.allocation_percent.toFixed(1)} percent
          </li>
        ))}
      </ul>
    </div>
  );
}

function AllocationFingerprints({
  views,
  selected,
  focusedChannel,
  onFocusChannel,
}: {
  views: PlanView[];
  selected: PlanKey;
  focusedChannel?: string;
  onFocusChannel: (channel?: string) => void;
}) {
  const channels = views[0].strategy?.channels.map((channel) => channel.channel) ?? [];
  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">
        Allocation fingerprints
      </p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">
        One budget. Three portfolio shapes.
      </h2>

      <div className="mt-10 space-y-7">
        {views.map((view) => {
          const treatment = PLAN_TREATMENTS[view.key];
          return (
            <article
              key={view.key}
              className={`border-l-2 pl-4 transition-opacity duration-200 motion-reduce:transition-none ${
                selected === view.key ? treatment.border : 'border-transparent'
              } ${selected === view.key ? 'opacity-100' : 'opacity-80'}`}
            >
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className={`text-xs font-bold uppercase tracking-[0.1em] ${treatment.accent}`}>
                    {view.role}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#17211E]">{view.title}</h3>
                </div>
                {view.strategy && (
                  <p className="text-sm text-[#52605A]">
                    ₹50L total · {activeChannelCount(view.strategy)} active channels
                  </p>
                )}
              </div>
              {view.strategy ? (
                <AllocationBar
                  view={view}
                  focusedChannel={focusedChannel}
                  onFocusChannel={onFocusChannel}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-[#AFC2BA] bg-[#F7FBF9] px-4 py-4 text-sm text-[#52605A]">
                  <span>Build Your Plan in Budget Lab to add its allocation fingerprint.</span>
                  <Link
                    to="/"
                    className="font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
                  >
                    Build Your Plan →
                  </Link>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <ChannelFocusDetail views={views} channel={focusedChannel} />

      <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 border-t border-[#E2E8E4] pt-5" aria-label="Shared channel legend">
        {channels.map((channel) => (
          <button
            key={channel}
            type="button"
            onMouseEnter={() => onFocusChannel(channel)}
            onMouseLeave={() => onFocusChannel(undefined)}
            onFocus={() => onFocusChannel(channel)}
            onBlur={() => onFocusChannel(undefined)}
            onClick={() => onFocusChannel(focusedChannel === channel ? undefined : channel)}
            className="flex items-center gap-2 text-xs font-medium text-[#52605A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHANNEL_COLORS[channel] ?? '#98A2B3' }} />
            {channel}
          </button>
        ))}
      </div>
    </section>
  );
}

function ChannelFocusDetail({ views, channel }: { views: PlanView[]; channel?: string }) {
  if (!channel) {
    return (
      <p className="mt-6 text-sm text-[#69746F]">
        Hover, focus or tap a channel to compare its allocation across every available plan.
      </p>
    );
  }
  return (
    <div className="mt-6 border border-[#C8D8D1] bg-white px-4 py-4" aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-[0.11em] text-[#0B6F5D]">{channel}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {views.map((view) => {
          const outcome = view.strategy?.channels.find((item) => item.channel === channel);
          return (
            <div key={view.key}>
              <p className="text-xs text-[#69746F]">{view.title}</p>
              <p className="mt-1 text-sm font-semibold text-[#17211E] tabular-nums">
                {outcome
                  ? `${formatExecutiveCurrency(outcome.spend)} · ${outcome.allocation_percent.toFixed(1)}%`
                  : 'Build Your Plan to compare'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MovementChart({ atlas, custom }: { atlas: BudgetStrategy; custom?: BudgetStrategy }) {
  if (!custom) {
    return (
      <section className="border-t border-[#DCE5E0] py-12 md:py-14">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Monthly allocation difference</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">
          How Your Plan differs from the ATLAS Recommended Mix
        </h2>
        <div className="mt-8 border border-dashed border-[#AFC2BA] bg-[#F7FBF9] p-6 text-[15px] leading-6 text-[#52605A]">
          <p className="font-semibold text-[#17211E]">
            Build Your Plan to compare it with the ATLAS recommendation.
          </p>
          <p className="mt-2">
            Adjust the ₹50L allocation in Budget Lab, then return here to see every channel change and its modeled effect.
          </p>
          <Link to="/" className="mt-4 inline-flex font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
            Build Your Plan →
          </Link>
        </div>
      </section>
    );
  }

  const atlasByChannel = new Map(atlas.channels.map((item) => [item.channel, item.spend]));
  const movements = custom.channels
    .map((item) => ({ channel: item.channel, delta: item.spend - (atlasByChannel.get(item.channel) ?? 0) }))
    .sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta));
  const maximum = Math.max(...movements.map((item) => Math.abs(item.delta)), 1);
  const reconciliation = movements.reduce((sum, item) => sum + item.delta, 0);

  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Monthly allocation difference</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">
        How Your Plan differs from the ATLAS Recommended Mix
      </h2>
      <p className="mt-4 max-w-3xl text-[15px] leading-6 text-[#52605A]">
        Each value shows Your Plan allocation minus the ATLAS recommended allocation. All movements reconcile to the same ₹50L monthly budget.
      </p>
      <div className="mt-9 border border-[#DCE5E0] bg-white p-5 md:p-7" data-net-movement={reconciliation.toFixed(2)}>
        <div className="mb-5 grid grid-cols-[7rem_1fr_5.5rem] items-center gap-3 text-[11px] font-bold uppercase tracking-[0.09em] text-[#69746F] sm:grid-cols-[10rem_1fr_7rem]">
          <span>Channel</span>
          <span className="grid grid-cols-2"><span className="text-right pr-4">Reduced in Your Plan</span><span className="pl-4">Added in Your Plan</span></span>
          <span className="text-right">Change</span>
        </div>
        <div className="space-y-3">
          {movements.map((movement) => {
            const width = (Math.abs(movement.delta) / maximum) * 50;
            return (
              <div
                key={movement.channel}
                className="grid grid-cols-[7rem_1fr_5.5rem] items-center gap-3 sm:grid-cols-[10rem_1fr_7rem]"
                aria-label={`${movement.channel}: ${signedCurrency(movement.delta)} from ATLAS Recommended Mix to Your Plan`}
              >
                <span className="truncate text-sm font-medium text-[#34423E]">{movement.channel}</span>
                <div className="relative h-5 bg-[#F2F5F3]">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-[#8A9690]" aria-hidden="true" />
                  {Math.abs(movement.delta) >= 0.005 ? (
                    <span
                      className={`absolute top-1 h-3 motion-safe:transition-[width] motion-safe:duration-200 ${movement.delta > 0 ? 'bg-[#247D72]' : 'bg-[#A56A4F]'}`}
                      style={{
                        left: movement.delta > 0 ? '50%' : `${50 - width}%`,
                        width: `${width}%`,
                      }}
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="absolute left-1/2 top-1 h-3 w-px bg-[#AAB5B0]" aria-hidden="true" />
                  )}
                </div>
                <span className="text-right text-sm font-semibold text-[#17211E] tabular-nums">{signedCurrency(movement.delta)}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-6 border-t border-[#E2E8E4] pt-4 text-sm font-semibold text-[#52605A]">
          The total monthly budget remains ₹50L.
        </p>
      </div>
    </section>
  );
}

interface ComparisonRow {
  key: string;
  label: string;
  format: (strategy: BudgetStrategy) => string;
  delta?: (custom: BudgetStrategy, atlas: BudgetStrategy) => string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  { key: 'budget', label: 'Monthly budget', format: (plan) => formatExecutiveCurrency(plan.total_budget) },
  {
    key: 'revenue',
    label: 'Modeled monthly attributed revenue',
    format: (plan) => formatExecutiveCurrency(plan.projected_attributed_revenue),
    delta: (custom, atlas) => `${signedCurrency(custom.projected_attributed_revenue - atlas.projected_attributed_revenue)} vs ATLAS`,
  },
  {
    key: 'roas',
    label: 'Modeled monthly ROAS',
    format: (plan) => formatRoas(plan.projected_roas),
    delta: (custom, atlas) => `${signedNumber(custom.projected_roas - atlas.projected_roas, (value) => `${value.toFixed(2)}×`)} vs ATLAS`,
  },
  {
    key: 'customers',
    label: 'Modeled monthly new customers',
    format: (plan) => Math.round(plan.projected_new_customers).toLocaleString('en-IN'),
    delta: (custom, atlas) => `${signedNumber(Math.round(custom.projected_new_customers - atlas.projected_new_customers), (value) => Math.round(value).toLocaleString('en-IN'))} vs ATLAS`,
  },
  {
    key: 'cpa',
    label: 'Modeled CPA',
    format: (plan) => formatExecutiveCurrency(plan.projected_cpa),
    delta: (custom, atlas) => `${formatExecutiveCurrency(Math.abs(custom.projected_cpa - atlas.projected_cpa))} ${custom.projected_cpa <= atlas.projected_cpa ? 'lower' : 'higher'} vs ATLAS`,
  },
  {
    key: 'cac',
    label: 'Modeled CAC',
    format: (plan) => formatExecutiveCurrency(plan.projected_cac),
    delta: (custom, atlas) => `${formatExecutiveCurrency(Math.abs(custom.projected_cac - atlas.projected_cac))} ${custom.projected_cac <= atlas.projected_cac ? 'lower' : 'higher'} vs ATLAS`,
  },
  { key: 'active', label: 'Active channels', format: (plan) => String(activeChannelCount(plan)) },
  {
    key: 'range',
    label: 'Modeled monthly range',
    format: (plan) => `${formatExecutiveCurrency(plan.outcome_range.p10_historical_model_range)} — ${formatExecutiveCurrency(plan.outcome_range.p90_historical_model_range)}`,
  },
];

function OutcomeComparison({ views, selected, atlas }: { views: PlanView[]; selected: PlanKey; atlas: BudgetStrategy }) {
  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Modeled monthly outcome comparison</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">What changes when the budget does not?</h2>

      <div className="mt-9 hidden overflow-hidden border border-[#DCE5E0] bg-white md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#DCE5E0]">
              <th className="w-[25%] px-5 py-5 text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">Measure</th>
              {views.map((view) => (
                <th
                  key={view.key}
                  scope="col"
                  aria-current={selected === view.key ? 'true' : undefined}
                  className={`px-5 py-5 text-sm font-semibold ${selected === view.key ? PLAN_TREATMENTS[view.key].surface : ''}`}
                >
                  {view.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.key} className="border-b border-[#E6EBE8] last:border-0">
                <th scope="row" className="px-5 py-4 text-sm font-medium text-[#52605A]">{row.label}</th>
                {views.map((view) => (
                  <td key={view.key} className={`px-5 py-4 align-top text-[15px] font-semibold text-[#17211E] tabular-nums ${selected === view.key ? PLAN_TREATMENTS[view.key].surface : ''}`}>
                    {view.strategy ? row.format(view.strategy) : '—'}
                    {view.key === 'custom' && view.strategy && row.delta && (
                      <span className="mt-1 block text-xs font-medium text-[#69746F]">{row.delta(view.strategy, atlas)}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 space-y-3 md:hidden">
        {COMPARISON_ROWS.map((row) => (
          <article key={row.key} className="border border-[#DCE5E0] bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-[#69746F]">{row.label}</h3>
            <dl className="mt-3 space-y-2">
              {views.map((view) => (
                <div key={view.key} className={`flex items-start justify-between gap-3 px-2 py-2 ${selected === view.key ? PLAN_TREATMENTS[view.key].surface : ''}`}>
                  <dt className="text-sm text-[#52605A]">{view.title}</dt>
                  <dd className="text-right text-sm font-semibold text-[#17211E] tabular-nums">
                    {view.strategy ? row.format(view.strategy) : '—'}
                    {view.key === 'custom' && view.strategy && row.delta && (
                      <span className="block text-xs font-medium text-[#69746F]">{row.delta(view.strategy, atlas)}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

function portfolioShape(strategy: BudgetStrategy) {
  const positive = strategy.channels.filter((channel) => channel.spend > 0).sort((a, b) => b.spend - a.spend);
  const largest = positive[0];
  const topTwoSpend = positive.slice(0, 2).reduce((sum, channel) => sum + channel.spend, 0);
  return {
    active: positive.length,
    largest,
    topTwoShare: (topTwoSpend / strategy.total_budget) * 100,
    aboveTen: positive.filter((channel) => channel.spend / strategy.total_budget > 0.1).length,
  };
}

function TradeOffSection({ atlas, custom, selected }: { atlas: BudgetStrategy; custom?: BudgetStrategy; selected: PlanKey }) {
  if (!custom) {
    return (
      <section className="border-t border-[#DCE5E0] py-12 md:py-14">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Portfolio trade-off</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">What Your Plan gains — and what changes</h2>
        <div className="mt-8 border border-dashed border-[#AFC2BA] bg-[#F7FBF9] p-6 text-[15px] leading-6 text-[#52605A]">
          Build Your Plan in Budget Lab to compare its modeled outcome and portfolio shape with the ATLAS Recommended Mix.{' '}
          <Link to="/" className="font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Build Your Plan →</Link>
        </div>
      </section>
    );
  }

  const atlasShape = portfolioShape(atlas);
  const customShape = portfolioShape(custom);
  const revenueDelta = custom.projected_attributed_revenue - atlas.projected_attributed_revenue;
  const customerDelta = custom.projected_new_customers - atlas.projected_new_customers;
  const conclusion =
    customShape.active > atlasShape.active
      ? `Your Plan spreads the budget across ${customShape.active} channels, compared with ${atlasShape.active} under the ATLAS recommendation, while modeling ${formatExecutiveCurrency(Math.abs(revenueDelta))} ${revenueDelta >= 0 ? 'more' : 'less'} attributed revenue.`
      : `Your Plan models ${formatExecutiveCurrency(Math.abs(revenueDelta))} ${revenueDelta >= 0 ? 'more' : 'less'} attributed revenue than the ATLAS Recommended Mix. It places ${customShape.topTwoShare.toFixed(1)}% of the budget in its two largest channels, compared with ${atlasShape.topTwoShare.toFixed(1)}% under the ATLAS recommendation.`;

  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Portfolio trade-off</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">What Your Plan gains — and what changes</h2>
      <div className="mt-9 grid gap-px overflow-hidden border border-[#DCE5E0] bg-[#DCE5E0] lg:grid-cols-2">
        {[
          { key: 'atlas' as const, title: 'ATLAS Recommended Mix', plan: atlas, shape: atlasShape },
          { key: 'custom' as const, title: 'Your Plan', plan: custom, shape: customShape },
        ].map((item) => (
          <article key={item.key} className={`p-6 md:p-7 ${selected === item.key ? PLAN_TREATMENTS[item.key].surface : 'bg-white'}`}>
            <p className={`text-xs font-bold uppercase tracking-[0.11em] ${PLAN_TREATMENTS[item.key].accent}`}>{item.title}</p>
            <div className="mt-5 grid grid-cols-2 gap-5">
              <Metric label="Modeled monthly revenue" value={formatExecutiveCurrency(item.plan.projected_attributed_revenue)} />
              <Metric label="Modeled monthly ROAS" value={formatRoas(item.plan.projected_roas)} />
              <Metric label="New customers" value={Math.round(item.plan.projected_new_customers).toLocaleString('en-IN')} compact />
              <Metric label="Modeled CPA / CAC" value={`${formatExecutiveCurrency(item.plan.projected_cpa)} / ${formatExecutiveCurrency(item.plan.projected_cac)}`} compact />
            </div>
            <div className="mt-6 border-t border-black/10 pt-5">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">Portfolio shape</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4 text-sm">
                <ShapeMetric label="Active channels" value={String(item.shape.active)} />
                <ShapeMetric label="Largest allocation" value={`${item.shape.largest.channel} · ${formatExecutiveCurrency(item.shape.largest.spend)} · ${item.shape.largest.allocation_percent.toFixed(1)}%`} />
                <ShapeMetric label="Top-two share" value={`${item.shape.topTwoShare.toFixed(1)}%`} />
                <ShapeMetric label="Channels above 10%" value={String(item.shape.aboveTen)} />
              </dl>
              <AllocationBar view={{ key: item.key, title: item.title, role: '', definition: '', strategy: item.plan }} onFocusChannel={() => undefined} />
            </div>
          </article>
        ))}
      </div>
      <div className="mt-6 border-l-2 border-[#0B6F5D] bg-[#F0F7F3] px-5 py-4 text-[15px] leading-6 text-[#34423E]">
        <p>{conclusion}</p>
        <p className="mt-2 font-semibold text-[#17211E]">Leadership must decide whether this trade-off fits the business.</p>
        <p className="mt-2 text-sm text-[#52605A]">Modeled customer difference: {signedNumber(Math.round(customerDelta), (value) => Math.round(value).toLocaleString('en-IN'))} vs ATLAS.</p>
      </div>
    </section>
  );
}

function ShapeMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[#69746F]">{label}</dt>
      <dd className="mt-1 font-semibold text-[#17211E] tabular-nums">{value}</dd>
    </div>
  );
}

function EfficiencyReference({ pure, summary }: { pure: BudgetStrategy; summary?: DecisionSummary }) {
  const missingInputs = summary?.pure_efficiency_frontier.missing_business_inputs ?? [];
  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <div className="border border-[#D9BE84] bg-[#FFF9ED] p-6 md:p-8">
        <div className="grid gap-7 lg:grid-cols-[1fr_1.15fr] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#80601A]">Efficiency-only reference</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#17211E]">Efficiency Ceiling</h2>
            <p className="mt-4 max-w-xl text-[15px] leading-6 text-[#6F5B37]">
              This reference concentrates the ₹50L monthly budget into the channels with the highest modeled marginal return.
            </p>
            <p className="mt-3 text-[15px] font-semibold leading-6 text-[#17211E]">The highest modeled return is not automatically the best plan for the business.</p>
          </div>
          <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Metric label="Modeled monthly revenue" value={formatExecutiveCurrency(pure.projected_attributed_revenue)} compact />
            <Metric label="Modeled monthly ROAS" value={formatRoas(pure.projected_roas)} compact />
            <Metric label="New customers" value={formatCompactCount(Math.round(pure.projected_new_customers))} compact />
            <Metric label="Active channels" value={String(activeChannelCount(pure))} compact />
          </dl>
        </div>
        <details className="group mt-7 border-t border-[#E4D4AF] pt-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-[#80601A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6817]">
            See what this reference excludes
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <div className="mt-5">
            <p className="text-sm leading-6 text-[#6F5B37]">The backend identifies these material business inputs as unresolved:</p>
            {missingInputs.length > 0 ? (
              <ul className="mt-3 grid gap-2 text-sm leading-6 text-[#6F5B37] md:grid-cols-2">
                {missingInputs.map((input) => <li key={input}>• {input}</li>)}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[#6F5B37]">No exclusion detail was returned.</p>
            )}
            <p className="mt-4 text-sm font-medium text-[#6F5B37]">Historical spend support is not evidence of business capacity.</p>
          </div>
        </details>
      </div>
    </section>
  );
}

function RangeComparison({ views, selected }: { views: PlanView[]; selected: PlanKey }) {
  const available = views.filter((view): view is PlanView & { strategy: BudgetStrategy } => Boolean(view.strategy));
  const maximum = Math.max(...available.flatMap((view) => [view.strategy.projected_attributed_revenue, view.strategy.outcome_range.p90_historical_model_range]), 1);
  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Modeled range comparison</p>
      <h2 className="mt-3 max-w-4xl text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">
        Point estimates show the modeled result. Ranges show historical model variation.
      </h2>
      <div className="mt-9 space-y-8 border border-[#DCE5E0] bg-white p-5 md:p-8">
        {views.map((view) => {
          if (!view.strategy) {
            return (
              <div key={view.key} className="border border-dashed border-[#AFC2BA] bg-[#F7FBF9] px-4 py-4 text-sm text-[#52605A]">
                Build Your Plan to compare its modeled range.
              </div>
            );
          }
          const low = view.strategy.outcome_range.p10_historical_model_range;
          const high = view.strategy.outcome_range.p90_historical_model_range;
          const point = view.strategy.projected_attributed_revenue;
          const lowPosition = (low / maximum) * 100;
          const highPosition = (high / maximum) * 100;
          const pointPosition = (point / maximum) * 100;
          return (
            <div key={view.key} className={`p-3 transition-colors ${selected === view.key ? PLAN_TREATMENTS[view.key].surface : ''}`}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#17211E]">{view.title}</h3>
                <p className="text-sm font-semibold text-[#17211E] tabular-nums">{formatExecutiveCurrency(point)} modeled point</p>
              </div>
              <div className="relative h-6" role="img" aria-label={`${view.title}: modeled monthly range ${formatExecutiveCurrency(low)} to ${formatExecutiveCurrency(high)}, point estimate ${formatExecutiveCurrency(point)}`}>
                <div className="absolute inset-x-0 top-2.5 h-1 bg-[#EDF1EF]" />
                <div className="absolute top-2 h-2 rounded-full bg-[#B8CBC2]" style={{ left: `${lowPosition}%`, width: `${highPosition - lowPosition}%` }} />
                <div className={`absolute top-0 h-6 w-0.5 ${PLAN_TREATMENTS[view.key].marker}`} style={{ left: `${pointPosition}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-xs text-[#69746F] tabular-nums" style={{ marginLeft: `${lowPosition}%`, width: `${highPosition - lowPosition}%` }}>
                <span>{formatExecutiveCurrency(low)}</span>
                <span>{formatExecutiveCurrency(high)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-5 max-w-3xl text-sm leading-6 text-[#69746F]">
        These ranges show how similar model predictions varied against historical outcomes. They are not probabilities, guarantees or confidence intervals.{' '}
        <Link to="/intelligence" className="font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Review range methodology →</Link>
      </p>
    </section>
  );
}

function DecisionTakeaway() {
  return (
    <section className="border-t border-[#DCE5E0] py-12 md:py-14">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Decision takeaway</p>
          <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.025em] text-[#17211E] md:text-[38px]">The model recommends.<br />The CMO decides.</h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#52605A]">
            ATLAS provides the data-backed starting allocation for the ₹50L monthly budget. Budget Lab lets the CMO adjust the mix for real business requirements, and Scenario Lab shows how those choices change the modeled outcome.
          </p>
        </div>
        <ol className="border-t border-[#DCE5E0]">
          <TakeawayStep number="01" title="Understand the baseline" body="See how the verified baseline allocation performs when scaled to the same ₹50L monthly budget." />
          <TakeawayStep number="02" title="Start from the ATLAS recommendation" body="Use the data-backed allocation as the starting point." />
          <TakeawayStep number="03" title="Build and compare Your Plan" body="Adjust the allocation in Budget Lab, then return here to compare the modeled result and portfolio trade-off." />
        </ol>
      </div>
      <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
          Build or adjust Your Plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link to="/intelligence" className="inline-flex items-center gap-2 text-sm font-semibold text-[#34423E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
          Review model evidence <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function TakeawayStep({ number, title, body }: { number: string; title: string; body: string }) {
  return (
    <li className="grid grid-cols-[2.5rem_1fr] gap-3 border-b border-[#DCE5E0] py-5">
      <span className="font-mono text-xs text-[#0B6F5D]">{number}</span>
      <div><h3 className="text-base font-semibold text-[#17211E]">{title}</h3><p className="mt-2 text-sm leading-6 text-[#52605A]">{body}</p></div>
    </li>
  );
}

function LoadingPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 md:py-14 xl:px-14">
      <div className="max-w-3xl space-y-4"><Skeleton className="h-3 w-72" /><Skeleton className="h-12 w-full" /><Skeleton className="h-5 w-4/5" /></div>
      <div className="mt-12 grid gap-5 lg:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-[390px] w-full" />)}</div>
    </div>
  );
}

function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-10 xl:px-14">
      <div className="border border-[#E3C9BE] bg-[#FFF8F5] p-7">
        <CircleAlert className="h-6 w-6 text-[#9A4F32]" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-semibold text-[#17211E]">Unable to load live strategy comparison.</h1>
        <p className="mt-2 text-sm text-[#69746F]">Scenario Lab could not retrieve the authoritative backend strategies.</p>
        <button type="button" onClick={retry} className="mt-6 inline-flex min-h-11 items-center gap-2 bg-[#0B6F5D] px-4 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
        </button>
      </div>
    </div>
  );
}

export default function ForecastPage() {
  const strategiesQuery = useBudgetStrategiesV2();
  const summaryQuery = useDecisionSummaryV2();
  const { customPlan } = useCustomScenario();
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>('atlas');
  const [focusedChannel, setFocusedChannel] = useState<string>();

  const strategies = strategiesQuery.data;
  const atlas = strategies?.EVIDENCE_WEIGHTED_PORTFOLIO;
  const customValidation =
    customPlan && atlas
      ? validateCustomPlanContext(customPlan, {
          planningMonth: atlas.planning_month,
          totalBudget: atlas.total_budget,
          channels: atlas.channels.map((channel) => channel.channel),
          modelIdentifier: atlas.model.name,
        })
      : null;
  const customSourceStrategy =
    customPlan?.source_plan === 'RECENT_MIX_BASELINE'
      ? strategies?.RECENT_MIX_BASELINE
      : customPlan?.source_plan === 'PURE_EFFICIENCY_FRONTIER'
        ? strategies?.PURE_EFFICIENCY_FRONTIER
        : strategies?.EVIDENCE_WEIGHTED_PORTFOLIO;
  const customHasVerifiedUserEdit = Boolean(
    customPlan &&
      customPlan.schema_version === 2 &&
      customPlan.user_edited === true &&
      customSourceStrategy &&
      hasUserAllocationEdit(
        customPlan.allocations,
        customPlan.source_allocations,
      ) &&
      allocationsMatch(
        customPlan.source_allocations,
        strategyAllocations(customSourceStrategy),
      ),
  );
  const customIsCurrent = Boolean(
    customPlan &&
      atlas &&
      customHasVerifiedUserEdit &&
      customValidation?.valid &&
      modelsMatch(customPlan.simulation.model, atlas.model),
  );

  const views = useMemo(() => {
    if (!strategies) return [];
    return planViews(
      strategies.RECENT_MIX_BASELINE,
      strategies.EVIDENCE_WEIGHTED_PORTFOLIO,
      customIsCurrent ? customPlan?.simulation : undefined,
      customPlan && customHasVerifiedUserEdit ? 'invalid' : 'none',
      customIsCurrent && customPlan ? originLabel(customPlan.source_plan) : undefined,
    );
  }, [customHasVerifiedUserEdit, customIsCurrent, customPlan, strategies]);

  if (strategiesQuery.isLoading) return <LoadingPage />;
  if (strategiesQuery.isError || !strategies || !atlas) {
    return <ErrorPage retry={() => { void strategiesQuery.refetch(); void summaryQuery.refetch(); }} />;
  }

  const baseline = strategies.RECENT_MIX_BASELINE;
  const pure = strategies.PURE_EFFICIENCY_FRONTIER;
  const custom = customIsCurrent ? customPlan?.simulation : undefined;

  return (
    <div className="bg-[#F6F8F7]">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 xl:px-14">
        <header className="py-10 md:py-13">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">
            Scenario Lab · ₹50L monthly budget · {atlas.channels.length} channels
          </p>
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <h1 className="max-w-4xl text-[40px] font-semibold leading-[1.05] tracking-[-0.038em] text-[#17211E] md:text-[46px]">
              Same ₹50L monthly budget.<br />Three different allocation choices.
            </h1>
            <p className="max-w-xl text-base leading-7 text-[#52605A] lg:justify-self-end">
              {custom
                ? 'Compare the Baseline Mix, the ATLAS Recommended Mix and Your Plan using the same monthly budget and model.'
                : 'Compare the Baseline Mix and ATLAS Recommended Mix, then build Your Plan in Budget Lab.'}
            </p>
          </div>
        </header>

        <section className="pb-10" aria-label="Three-plan overview">
          <MobilePlanSelector views={views} selected={selectedPlan} onSelect={setSelectedPlan} />
          <div className="grid gap-5 lg:grid-cols-3">
            {views.map((view) => (
              <div key={view.key} className={selectedPlan === view.key ? 'block' : 'hidden md:block'}>
                <PlanSummaryCard
                  view={view}
                  selected={selectedPlan === view.key}
                  baselineRevenue={baseline.projected_attributed_revenue}
                  atlasRevenue={atlas.projected_attributed_revenue}
                  onSelect={() => setSelectedPlan(view.key)}
                />
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-start gap-3 border-y border-[#DCE5E0] py-4 text-sm text-[#52605A]">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0B6F5D]" aria-hidden="true" />
          <p>All compared plans use the same ₹50L monthly budget and the same ATLAS model settings.</p>
        </div>

        <ComparisonRail views={views} selected={selectedPlan} onSelect={setSelectedPlan} />
        <AllocationFingerprints views={views} selected={selectedPlan} focusedChannel={focusedChannel} onFocusChannel={setFocusedChannel} />
        <MovementChart atlas={atlas} custom={custom} />
        <OutcomeComparison views={views} selected={selectedPlan} atlas={atlas} />
        <TradeOffSection atlas={atlas} custom={custom} selected={selectedPlan} />
        <EfficiencyReference pure={pure} summary={summaryQuery.data} />
        <RangeComparison views={views} selected={selectedPlan} />
        <DecisionTakeaway />
      </div>
    </div>
  );
}
