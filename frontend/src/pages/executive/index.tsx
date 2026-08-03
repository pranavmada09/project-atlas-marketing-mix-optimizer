import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowRight, CircleAlert, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAggregatesV2,
  useBudgetStrategiesV2,
  useDataQualityV2,
  useDiscoveriesV2,
  useEvidenceWeightedPortfolio,
} from '@/hooks/useExecutiveAnswer';
import { useTrustEvidenceV2 } from '@/hooks/useTrustAtlas';
import { selectAtlasPlanPrimaryEvidence } from '@/lib/atlasPlanEvidence';
import {
  formatExactCurrency,
  formatExecutiveCurrency,
  formatPercent,
  formatRoas,
} from '@/lib/executiveFormatters';
import { validateCustomPlanContext } from '@/state/customScenario.model';
import { useCustomScenario } from '@/state/useCustomScenario';
import type {
  AggregateMetricRow,
  BudgetChannelOutcome,
  BudgetStrategy,
  EvidenceWeightedPortfolio,
} from '@/types/executive';
import type { TrustEvidenceV2 } from '@/types/trust';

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

type Plan = BudgetStrategy | EvidenceWeightedPortfolio;
type Movement = {
  channel: string;
  recentSpend: number;
  atlasSpend: number;
  delta: number;
};

function formatLakhs(value: number, signed = false) {
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return `${sign}₹${(Math.abs(value) / 100_000).toFixed(2)}L`;
}

function historyDuration(months: number | undefined) {
  if (!months || months < 1) return null;
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return `${months} months`;
}

function inclusiveMonthCount(start: string | undefined, end: string | undefined) {
  if (!start || !end) return undefined;
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  if (Number.isNaN(startDate.valueOf()) || Number.isNaN(endDate.valueOf())) {
    return undefined;
  }
  return (
    (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
    endDate.getUTCMonth() -
    startDate.getUTCMonth() +
    1
  );
}

function formatHistoricalPeriod(value: string | undefined) {
  if (!value) return '';
  const date = new Date(`${value}-01T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function plansAreComparable(first: Plan, second: Plan) {
  return (
    first.planning_month === second.planning_month &&
    Math.abs(first.total_budget - second.total_budget) <= 0.01 &&
    first.model.name === second.model.name &&
    first.model.search_calendar_method === second.model.search_calendar_method &&
    first.model.meta_regime_method === second.model.meta_regime_method
  );
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return reduced;
}

function useInViewOnce<T extends HTMLElement>(reducedMotion: boolean) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(reducedMotion);

  useEffect(() => {
    if (visible) {
      return;
    }
    if (reducedMotion) {
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) {
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reducedMotion, visible]);

  return { ref, visible };
}

function useAnimatedNumber(
  from: number,
  to: number,
  active: boolean,
  reducedMotion: boolean,
) {
  const [value, setValue] = useState(active || reducedMotion ? to : from);

  useEffect(() => {
    if (reducedMotion) {
      const frame = window.requestAnimationFrame(() => setValue(to));
      return () => window.cancelAnimationFrame(frame);
    }
    if (!active) {
      const frame = window.requestAnimationFrame(() => setValue(from));
      return () => window.cancelAnimationFrame(frame);
    }
    let frame = 0;
    let startedAt: number | null = null;
    const duration = 900;
    const tick = (time: number) => {
      startedAt ??= time;
      const progress = Math.min(1, (time - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(from + (to - from) * eased);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [active, from, reducedMotion, to]);

  return value;
}

function LoadingPage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-5 px-5 py-10 md:px-10">
      <Skeleton className="h-[560px] w-full" />
      <Skeleton className="h-80 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-[1180px] px-5 py-16 md:px-10">
      <div className="border border-[#E3C9BE] bg-[#FFF8F5] p-7">
        <CircleAlert className="h-6 w-6 text-[#9A4F32]" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-semibold text-[#17211E]">
          Unable to load the live Executive Answer.
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#69746F]">
          ATLAS will not replace unavailable decision data with demo values.
        </p>
        <button
          type="button"
          onClick={retry}
          className="mt-6 inline-flex min-h-11 items-center gap-2 bg-[#0B6F5D] px-4 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    </div>
  );
}

function AllocationStrip({
  channels,
  totalBudget,
  label,
  compact = false,
}: {
  channels: BudgetChannelOutcome[];
  totalBudget: number;
  label: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex w-full overflow-hidden rounded-sm bg-[#E2E9E5] ${
        compact ? 'h-3' : 'h-9'
      }`}
      role="img"
      aria-label={label}
    >
      {channels
        .filter((channel) => channel.spend > 0)
        .map((channel) => (
          <span
            key={channel.channel}
            className="h-full min-w-px border-r border-white/50 last:border-0"
            style={{
              width: `${(channel.spend / totalBudget) * 100}%`,
              backgroundColor:
                CHANNEL_COLORS[channel.channel] ?? '#98A2B3',
            }}
            title={`${channel.channel} · ${formatExactCurrency(channel.spend)} · ${formatPercent(channel.allocation_percent)}`}
          />
        ))}
    </div>
  );
}

function DecisionTransformation({
  recent,
  atlas,
  movements,
  evidenceCount,
  historicalDuration,
  reducedMotion,
}: {
  recent: BudgetStrategy;
  atlas: EvidenceWeightedPortfolio;
  movements: Movement[];
  evidenceCount: number;
  historicalDuration: string | null;
  reducedMotion: boolean;
}) {
  const [phase, setPhase] = useState(reducedMotion ? 3 : 0);

  useEffect(() => {
    if (reducedMotion) {
      const frame = window.requestAnimationFrame(() => setPhase(3));
      return () => window.cancelAnimationFrame(frame);
    }
    const analyzeTimer = window.setTimeout(() => setPhase(1), 320);
    const allocationTimer = window.setTimeout(() => setPhase(2), 820);
    const decisionTimer = window.setTimeout(() => setPhase(3), 1420);
    return () => {
      window.clearTimeout(analyzeTimer);
      window.clearTimeout(allocationTimer);
      window.clearTimeout(decisionTimer);
    };
  }, [reducedMotion]);

  const animatedDifference = useAnimatedNumber(
    0,
    Math.abs(atlas.revenue_delta_vs_recent_mix),
    phase === 3,
    reducedMotion,
  );
  const heroMovements = [
    ...movements.filter((movement) => movement.delta > 0.01).slice(0, 2),
    ...movements.filter((movement) => movement.delta < -0.01).slice(0, 2),
  ];
  const increases = heroMovements.filter((movement) => movement.delta > 0);
  const reductions = heroMovements.filter((movement) => movement.delta < 0);
  const baselineActiveChannels = recent.channels.filter(
    (channel) => channel.spend > 0.01,
  ).length;
  const atlasActiveChannels = atlas.channels.filter(
    (channel) => channel.spend > 0.01,
  ).length;
  const baselineTopChannels = [...recent.channels]
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 3)
    .map((channel) => `${channel.channel} ${formatPercent(channel.allocation_percent)}`)
    .join(', ');
  const atlasTopChannels = [...atlas.channels]
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 3)
    .map((channel) => `${channel.channel} ${formatPercent(channel.allocation_percent)}`)
    .join(', ');
  const status =
    phase === 0
      ? 'Baseline Mix loaded'
      : phase === 1
        ? 'Analyzing historical performance'
        : 'Recommended allocation generated';
  const atlasDefinition = historicalDuration
    ? `The same ${formatExecutiveCurrency(atlas.total_budget)} monthly budget reallocated using ${historicalDuration} of channel performance and ATLAS model evidence.`
    : `The same ${formatExecutiveCurrency(atlas.total_budget)} monthly budget reallocated using historical channel performance and ATLAS model evidence.`;

  return (
    <div className="relative overflow-hidden border border-[#C9D8D1] bg-white p-5 shadow-[0_18px_50px_rgba(23,33,30,0.08)] sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1 bg-[#0B6F5D]" />
      <div className="flex items-start justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#69746F]">
            Live decision
          </p>
          <h2 className="mt-2 max-w-md text-xl font-semibold leading-tight tracking-[-0.025em] text-[#17211E] sm:text-2xl">
            Same {formatExecutiveCurrency(atlas.total_budget)} monthly budget.
            Two different allocations.
          </h2>
        </div>
        <p
          className="max-w-[140px] text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-[#07584B]"
          aria-live="polite"
        >
          {status}
        </p>
      </div>

      <div className="mt-7 border-t border-[#DCE5E0] pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#52605A]">
              Baseline Mix
            </p>
            <p className="mt-2 max-w-lg text-sm leading-5 text-[#69746F]">
              The same {formatExecutiveCurrency(recent.total_budget)} monthly
              budget allocated using channel spend shares from the latest
              observed quarter.
            </p>
          </div>
          <span className="shrink-0 border border-[#D3DDD8] bg-[#F7F9F8] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#69746F]">
            Baseline
          </span>
        </div>
        <div className="mt-4">
          <AllocationStrip
            channels={recent.channels}
            totalBudget={recent.total_budget}
            label={`Baseline Mix allocation. ${formatExactCurrency(recent.total_budget)} across ${baselineActiveChannels} active channels. Largest shares: ${baselineTopChannels}.`}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <strong className="text-2xl font-semibold tabular-nums text-[#17211E]">
            {formatExecutiveCurrency(recent.projected_attributed_revenue)}
          </strong>
          <span className="text-base font-semibold tabular-nums text-[#52605A]">
            {formatRoas(recent.projected_roas)}
          </span>
        </div>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
          Modeled monthly attributed revenue · Modeled monthly ROAS
        </p>
      </div>

      <div
        className={`my-5 flex items-center gap-3 transition-all duration-500 motion-reduce:transition-none ${
          phase >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
        }`}
        aria-hidden={phase < 1}
      >
        <span className="h-px flex-1 bg-[#BFD0C8]" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#07584B]">
          ATLAS reallocates the same budget ↓
        </span>
        <span className="h-px flex-1 bg-[#BFD0C8]" />
      </div>

      <div
        className={`transition-all duration-500 motion-reduce:transition-none ${
          phase >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-45'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#07584B]">
              ATLAS Recommended Mix
            </p>
            <p className="mt-2 max-w-lg text-sm leading-5 text-[#52605A]">
              {atlasDefinition}
            </p>
          </div>
          <span className="shrink-0 border border-[#9FC4B5] bg-[#EAF5F0] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#07584B]">
            Recommended
          </span>
        </div>
        <div className="mt-4">
          <AllocationStrip
            channels={atlas.channels}
            totalBudget={atlas.total_budget}
            label={`ATLAS Recommended Mix allocation. ${formatExactCurrency(atlas.total_budget)} across ${atlasActiveChannels} active channels. Largest shares: ${atlasTopChannels}.`}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <strong className="text-2xl font-semibold tabular-nums text-[#17211E]">
            {formatExecutiveCurrency(atlas.projected_attributed_revenue)}
          </strong>
          <span className="text-base font-semibold tabular-nums text-[#07584B]">
            {formatRoas(atlas.projected_roas)}
          </span>
        </div>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
          Modeled monthly attributed revenue · Modeled monthly ROAS
        </p>
      </div>

      <div
        className={`mt-6 border-y border-[#C8D8D0] bg-[#F2F8F5] px-4 py-4 transition-all duration-500 motion-reduce:transition-none ${
          phase >= 3 ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <p className="text-[30px] font-semibold tabular-nums tracking-[-0.035em] text-[#07584B]">
          {atlas.revenue_delta_vs_recent_mix >= 0 ? '+' : '−'}
          {formatExecutiveCurrency(animatedDifference)}
        </p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#52605A]">
          Modeled monthly attributed-revenue difference vs the Baseline Mix
        </p>
      </div>

      <div
        className={`mt-5 transition-opacity duration-500 motion-reduce:transition-none ${
          phase >= 3 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
          Monthly allocation changes from the Baseline Mix to the ATLAS
          Recommended Mix
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#07584B]">
              Largest increases
            </p>
            <div className="mt-2 space-y-1.5">
              {increases.map((movement) => (
                <p key={movement.channel} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#52605A]">{movement.channel}</span>
                  <strong className="tabular-nums text-[#07584B]">
                    {formatLakhs(movement.delta, true)}
                  </strong>
                </p>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8B4D35]">
              Largest reductions
            </p>
            <div className="mt-2 space-y-1.5">
              {reductions.map((movement) => (
                <p key={movement.channel} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#52605A]">{movement.channel}</span>
                  <strong className="tabular-nums text-[#8B4D35]">
                    {formatLakhs(movement.delta, true)}
                  </strong>
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`mt-5 border-t border-[#DCE5E0] pt-4 transition-opacity duration-500 motion-reduce:transition-none ${
          phase >= 3 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#07584B]">
          {evidenceCount > 0
            ? `${evidenceCount} evidence records linked`
            : 'Evidence currently unavailable'}
        </p>
        {evidenceCount === 3 && (
          <p className="mt-2 text-xs leading-5 text-[#69746F]">
            The recommendation is connected to historical channel performance,
            performance over time and model validation.
          </p>
        )}
        <p className="mt-4 text-xs leading-5 text-[#69746F]">
          All outcomes shown are modeled monthly attributed revenue for the same{' '}
          {formatExecutiveCurrency(atlas.total_budget)} monthly budget.
        </p>
      </div>
    </div>
  );
}

function MiniTrend({ rows }: { rows: AggregateMetricRow[] }) {
  const historicalRows = rows.slice(-12);
  const values = historicalRows.map((row) => row.ROAS);
  if (values.length < 2) {
    return <p className="text-xs text-[#69746F]">Historical trend unavailable</p>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 160;
      const y = 48 - ((value - min) / range) * 38;
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <div>
      <svg
        viewBox="0 0 160 56"
        className="h-14 w-full overflow-visible"
        role="img"
        aria-label={`Portfolio weighted ROAS across the last 12 historical months, ${formatHistoricalPeriod(
          historicalRows[0]?.period,
        )} to ${formatHistoricalPeriod(historicalRows.at(-1)?.period)}`}
      >
        <path d="M0 48H160" stroke="#DCE5E0" strokeWidth="1" />
        <polyline
          points={points}
          fill="none"
          stroke="#0B6F5D"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
        Portfolio weighted ROAS · Last 12 historical months
      </p>
      <p className="mt-1 text-[10px] text-[#7A8580]">
        {formatHistoricalPeriod(historicalRows[0]?.period)} –{' '}
        {formatHistoricalPeriod(historicalRows.at(-1)?.period)} · Derived
      </p>
    </div>
  );
}

function AnalyzePreview({
  duration,
  channelCount,
  rows,
  loading,
  error,
}: {
  duration: string | null;
  channelCount: number;
  rows: AggregateMetricRow[] | undefined;
  loading: boolean;
  error: boolean;
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="border-l-2 border-[#0B6F5D] pl-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
            Historical coverage
          </p>
          <p className="mt-1 text-lg font-semibold text-[#17211E]">
            {duration ?? 'History available'}
          </p>
        </div>
        <div className="border-l-2 border-[#8EB7A7] pl-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
            Portfolio
          </p>
          <p className="mt-1 text-lg font-semibold text-[#17211E]">
            {channelCount} channels
          </p>
        </div>
      </div>
      <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
        Source fields
      </p>
      <p className="mt-2 text-xs leading-5 text-[#52605A]">
        Spend · Revenue · Impressions · Clicks · Conversions · New customers
      </p>
      <div className="mt-5 border-t border-[#DCE5E0] pt-4">
        {rows ? (
          <MiniTrend rows={rows} />
        ) : loading ? (
          <div aria-label="Loading portfolio weighted ROAS trend">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="mt-2 h-3 w-2/3" />
          </div>
        ) : (
          <p className="text-xs text-[#69746F]">
            {error
              ? 'Historical trend is temporarily unavailable.'
              : 'Historical trend is unavailable.'}
          </p>
        )}
      </div>
    </div>
  );
}

interface JourneyStage {
  number: string;
  title: string;
  body: string;
  detail: string;
  route: string;
  action: string;
  preview: ReactNode;
}

function IntelligenceJourney({
  stages,
  reducedMotion,
}: {
  stages: JourneyStage[];
  reducedMotion: boolean;
}) {
  const [activeStage, setActiveStage] = useState(stages[0]?.number ?? '01');
  const { ref, visible } = useInViewOnce<HTMLDivElement>(reducedMotion);
  const active =
    stages.find((stage) => stage.number === activeStage) ?? stages[0];

  return (
    <div
      ref={ref}
      className="relative mt-10 overflow-hidden border border-[#DCE5E0] bg-[#F8FAF9]"
    >
      <div className="relative border-b border-[#DCE5E0] p-4 sm:p-5">
        <div
          className={`absolute left-[8.333%] right-[8.333%] top-10 hidden h-px origin-left bg-[#7EAA9A] transition-transform duration-1000 motion-reduce:transition-none lg:block ${
            visible ? 'scale-x-100' : 'scale-x-0'
          }`}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-6 left-9 top-6 w-px bg-[#B8CBC2] lg:hidden"
          aria-hidden="true"
        />
        <ol className="relative grid gap-2 lg:grid-cols-6 lg:gap-0">
          {stages.map((stage, index) => {
            const selected = activeStage === stage.number;
            return (
              <li
                key={stage.number}
                className={`transition-[opacity,transform] duration-300 motion-reduce:transition-none ${
                  selected ? 'opacity-100' : 'opacity-80'
                } ${visible ? 'translate-y-0' : 'translate-y-2'}`}
                style={{
                  transitionDelay: reducedMotion ? '0ms' : `${index * 70}ms`,
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveStage(stage.number)}
                  onMouseEnter={() => setActiveStage(stage.number)}
                  onFocus={() => setActiveStage(stage.number)}
                  aria-pressed={selected}
                  className="group relative z-10 flex w-full items-start gap-4 rounded-sm p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] lg:flex-col lg:items-center lg:px-2 lg:text-center"
                >
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors motion-reduce:transition-none ${
                      selected
                        ? 'border-[#0B6F5D] bg-[#0B6F5D] text-white'
                        : 'border-[#8EB7A7] bg-white text-[#07584B]'
                    }`}
                  >
                    {stage.number}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-[0.06em]">
                      {stage.title}
                    </span>
                    <span className="mt-1 block text-xs font-medium leading-5 text-[#52605A]">
                      {stage.body}
                    </span>
                    <span className="mt-1.5 block text-[11px] leading-[1.45] text-[#69746F]">
                      {stage.detail}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {active && (
        <div className="grid gap-7 bg-white p-6 md:grid-cols-[.85fr_1.15fr] md:items-center md:p-8">
          <div>
            <p className="font-mono text-xs font-semibold text-[#07584B]">
              {active.number} · {active.title.toUpperCase()}
            </p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.025em]">
              {active.body}
            </h3>
            <p className="mt-3 max-w-md text-sm leading-6 text-[#52605A]">
              {active.detail}
            </p>
            <Link
              to={active.route}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              {active.action}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="border-t border-[#DCE5E0] pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            {active.preview}
          </div>
        </div>
      )}
    </div>
  );
}

function MovementFlow({
  movement,
  maxSpend,
}: {
  movement: Movement;
  maxSpend: number;
}) {
  const recentPosition = (movement.recentSpend / maxSpend) * 100;
  const atlasPosition = (movement.atlasSpend / maxSpend) * 100;
  const start = Math.min(recentPosition, atlasPosition);
  const width = Math.max(1.5, Math.abs(atlasPosition - recentPosition));
  const color = CHANNEL_COLORS[movement.channel] ?? '#0B6F5D';
  return (
    <li className="border-t border-[#DCE5E0] py-5">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[15px] font-semibold">{movement.channel}</h3>
        <p
          className={`font-semibold tabular-nums ${
            movement.delta > 0 ? 'text-[#07584B]' : 'text-[#8B4D35]'
          }`}
        >
          {formatLakhs(movement.delta, true)}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-[82px_1fr_82px] items-center gap-3">
        <p className="text-xs tabular-nums text-[#69746F]">
          {formatLakhs(movement.recentSpend)}
        </p>
        <div className="relative h-7" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 h-px bg-[#CFD9D4]" />
          <div
            className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full opacity-70"
            style={{ left: `${start}%`, width: `${width}%`, backgroundColor: color }}
          />
          <span
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#7D8983] shadow-sm"
            style={{ left: `${recentPosition}%` }}
          />
          <span
            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
            style={{ left: `${atlasPosition}%`, backgroundColor: color }}
          />
        </div>
        <p className="text-right text-xs font-semibold tabular-nums">
          {formatLakhs(movement.atlasSpend)}
        </p>
      </div>
    </li>
  );
}

function evidenceTitle(item: TrustEvidenceV2) {
  if (item.id === 'F02') return 'Cross-channel performance';
  if (item.id === 'F06') return 'Performance over time';
  if (item.id === 'M01') return 'Model validation';
  return item.claim;
}

function evidenceExplanation(item: TrustEvidenceV2) {
  if (item.id === 'F02') {
    return 'Historical weighted ROAS differs across channels.';
  }
  if (item.id === 'F06') {
    return 'ATLAS compares channel rankings across monthly and annual performance views.';
  }
  if (item.id === 'M01') {
    return 'The model was tested on later periods against a simple channel-efficiency baseline.';
  }
  return item.claim;
}

function EvidenceNetwork({
  evidence,
  atlas,
}: {
  evidence: TrustEvidenceV2[];
  atlas: EvidenceWeightedPortfolio;
}) {
  const [activeId, setActiveId] = useState(evidence[0]?.id ?? '');
  const active = evidence.find((item) => item.id === activeId) ?? evidence[0];

  return (
    <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-[1.15fr_.35fr_1fr]">
      <div className="space-y-3">
        {evidence.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveId(item.id)}
            onMouseEnter={() => setActiveId(item.id)}
            onFocus={() => setActiveId(item.id)}
            aria-pressed={active?.id === item.id}
            className={`block w-full border p-4 text-left transition-[border-color,background-color,transform] duration-200 motion-reduce:transition-none hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
              active?.id === item.id
                ? 'border-[#6CA28F] bg-white'
                : 'border-[#C8D7D0] bg-[#F7FAF8]'
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <p className="font-mono text-xs font-semibold text-[#07584B]">
                {item.id}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[#69746F]">
                {item.classification} · {item.evidence_strength} evidence
              </p>
            </div>
            <p className="mt-2 text-sm font-semibold">{evidenceTitle(item)}</p>
            <p
              className={`mt-2 text-sm leading-6 text-[#52605A] ${
                active?.id === item.id ? 'block' : 'hidden lg:block lg:line-clamp-2'
              }`}
            >
              {evidenceExplanation(item)}
            </p>
          </button>
        ))}
      </div>
      <div className="relative hidden items-center justify-center lg:flex" aria-hidden="true">
        <div className="h-full w-px bg-[#9AB9AC]" />
        <div className="absolute left-0 right-1/2 top-1/2 h-px bg-[#9AB9AC]" />
        <div className="absolute left-1/2 right-0 top-1/2 h-px bg-[#9AB9AC]" />
        <span className="absolute flex h-8 w-8 items-center justify-center rounded-full border border-[#7FAA9A] bg-[#E8F4EE] text-[#07584B]">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-col justify-between border border-[#7FAA9A] bg-white p-6 shadow-[0_14px_35px_rgba(11,111,93,0.08)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#07584B]">
            ATLAS Plan
          </p>
          <p className="mt-4 text-[30px] font-semibold tabular-nums">
            {formatExecutiveCurrency(atlas.projected_attributed_revenue)}
          </p>
          <p className="mt-1 text-sm text-[#52605A]">
            Modeled monthly attributed revenue
          </p>
          <p className="mt-2 text-sm text-[#52605A]">
            {formatRoas(atlas.projected_roas)} modeled monthly ROAS
          </p>
          <p className="mt-3 text-sm font-semibold text-[#07584B]">
            {evidence.length} linked evidence records
          </p>
        </div>
        {active && (
          <div className="mt-8 border-t border-[#DCE5E0] pt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#69746F]">
              Evidence in focus
            </p>
            <p className="mt-2 text-sm font-semibold">
              {active.id} · {evidenceTitle(active)}
            </p>
            <p className="mt-2 text-sm leading-6 text-[#52605A]">
              {evidenceExplanation(active)}
            </p>
          </div>
        )}
        <p className="mt-6 border-t border-[#DCE5E0] pt-5 text-sm leading-6 text-[#52605A]">
          Together, these records show how channel differences, performance
          over time and model validation shaped the recommended plan.
        </p>
        <Link
          to="/intelligence"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
        >
          Open full evidence
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function StrategyBars({ plans }: { plans: Array<{ label: string; plan: Plan }> }) {
  const maxRevenue = Math.max(...plans.map(({ plan }) => plan.projected_attributed_revenue), 1);
  return (
    <div className="space-y-3">
      {plans.map(({ label, plan }) => (
        <div key={label} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 text-xs">
          <span className="font-semibold text-[#52605A]">{label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-[#E2E9E5]">
            <span
              className="block h-full rounded-full bg-[#0B6F5D] transition-transform duration-500 motion-reduce:transition-none"
              style={{ width: `${(plan.projected_attributed_revenue / maxRevenue) * 100}%` }}
            />
          </span>
          <strong className="tabular-nums">
            {formatExecutiveCurrency(plan.projected_attributed_revenue)}
          </strong>
        </div>
      ))}
    </div>
  );
}

export default function ExecutivePage() {
  const portfolioQuery = useEvidenceWeightedPortfolio();
  const strategiesQuery = useBudgetStrategiesV2();
  const dataQualityQuery = useDataQualityV2();
  const discoveriesQuery = useDiscoveriesV2();
  const aggregatesQuery = useAggregatesV2();
  const evidenceQuery = useTrustEvidenceV2();
  const { customPlan } = useCustomScenario();
  const reducedMotion = usePrefersReducedMotion();

  if (portfolioQuery.isLoading || strategiesQuery.isLoading) {
    return <LoadingPage />;
  }
  if (
    portfolioQuery.isError ||
    strategiesQuery.isError ||
    !portfolioQuery.data ||
    !strategiesQuery.data
  ) {
    return (
      <ErrorPage
        retry={() => {
          void portfolioQuery.refetch();
          void strategiesQuery.refetch();
        }}
      />
    );
  }

  const atlas = portfolioQuery.data;
  const strategies = strategiesQuery.data;
  const recent = strategies.RECENT_MIX_BASELINE;
  const customPlanValid =
    customPlan !== null &&
    validateCustomPlanContext(customPlan, {
      planningMonth: atlas.planning_month,
      totalBudget: atlas.total_budget,
      channels: atlas.channels.map((channel) => channel.channel),
      modelIdentifier: atlas.model.name,
    }).valid;
  const yourPlan =
    customPlanValid && plansAreComparable(customPlan.simulation, atlas)
      ? customPlan.simulation
      : null;

  const recentByChannel = new Map(
    recent.channels.map((channel) => [channel.channel, channel.spend]),
  );
  const movements: Movement[] = atlas.channels
    .map((channel) => ({
      channel: channel.channel,
      recentSpend: recentByChannel.get(channel.channel) ?? 0,
      atlasSpend: channel.spend,
      delta: channel.spend - (recentByChannel.get(channel.channel) ?? 0),
    }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const selectedMovements = [
    ...movements.filter((movement) => movement.delta > 0.01).slice(0, 3),
    ...movements.filter((movement) => movement.delta < -0.01).slice(0, 3),
  ];
  const maxMovementSpend = Math.max(
    ...selectedMovements.flatMap((movement) => [movement.recentSpend, movement.atlasSpend]),
    1,
  );
  const activeChannels = atlas.channels.filter(
    (channel) => channel.spend > 0.01,
  ).length;
  const comparableUplift =
    plansAreComparable(atlas, recent) &&
    Number.isFinite(atlas.revenue_delta_vs_recent_mix) &&
    Math.abs(atlas.revenue_delta_vs_recent_mix) > 0.01;
  const hasOutcomeRange =
    Number.isFinite(atlas.outcome_range.p10_historical_model_range) &&
    Number.isFinite(atlas.outcome_range.p90_historical_model_range);

  const proofPoints = selectAtlasPlanPrimaryEvidence(
    evidenceQuery.data ?? [],
    atlas.applicable_evidence_ids,
  );
  const discoveries = discoveriesQuery.data ?? [];
  const discoveryPreview = proofPoints.some((item) => item.id === 'F06')
    ? discoveries.find((item) => item.id === 'F06')
    : undefined;

  const scenarioPlans: Array<{ label: string; plan: Plan }> = [
    { label: 'Recent', plan: recent },
    { label: 'ATLAS', plan: atlas },
    ...(yourPlan ? [{ label: 'Your Plan', plan: yourPlan }] : []),
  ];
  const briefPlan = yourPlan ?? atlas;
  const briefPlanLabel = yourPlan ? 'Your Plan' : 'ATLAS Plan';
  const historicalMonths =
    aggregatesQuery.data?.monthly.length ??
    inclusiveMonthCount(
      dataQualityQuery.data?.date_range.start,
      dataQualityQuery.data?.date_range.end,
    );
  const durationLabel = historyDuration(historicalMonths);
  const datasetChannelCount =
    dataQualityQuery.data?.channels.length ?? atlas.channels.length;
  const productDefinition = durationLabel
    ? `ATLAS analyzes ${durationLabel} of daily marketing performance across ${datasetChannelCount} channels, recommends how to allocate the ${formatExecutiveCurrency(atlas.total_budget)} monthly budget, and lets the CMO test alternative allocations and see modeled returns.`
    : `ATLAS analyzes daily historical marketing performance across ${datasetChannelCount} channels, recommends how to allocate the ${formatExecutiveCurrency(atlas.total_budget)} monthly budget, and lets the CMO test alternative allocations and see modeled returns.`;

  const stages: JourneyStage[] = [
      {
        number: '01',
        title: 'Analyze',
        body: 'Understand the historical performance.',
        detail:
          'ATLAS reviews channel-level spend, revenue, impressions, clicks, conversions and customer data across the historical period.',
        route: '/analysis',
        action: 'Open performance',
        preview: (
          <AnalyzePreview
            duration={durationLabel}
            channelCount={datasetChannelCount}
            rows={aggregatesQuery.data?.monthly}
            loading={aggregatesQuery.isLoading}
            error={aggregatesQuery.isError}
          />
        ),
      },
      {
        number: '02',
        title: 'Discover',
        body: 'Find the patterns that affect the decision.',
        detail:
          'ATLAS identifies differences in channel efficiency, performance over time, timing and spend-response behaviour.',
        route: '/analysis',
        action: 'Explore findings',
        preview: discoveryPreview ? (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#07584B]">
              {discoveryPreview.classification} ·{' '}
              {discoveryPreview.evidence_strength} evidence
            </p>
            <p className="mt-2 text-sm font-semibold text-[#17211E]">
              F06 · Performance over time
            </p>
            <p className="mt-2 text-sm leading-6 text-[#52605A]">
              ATLAS compares channel rankings across monthly and annual
              performance views.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[#69746F]">Discovery unavailable</p>
        ),
      },
      {
        number: '03',
        title: 'Optimize',
        body: `Build a plan for the same ${formatExecutiveCurrency(atlas.total_budget)} budget.`,
        detail:
          'ATLAS redistributes the fixed budget across the full channel portfolio.',
        route: '/',
        action: 'Open Budget Lab',
        preview: (
          <div>
            <AllocationStrip
              channels={atlas.channels}
              totalBudget={atlas.total_budget}
              label="ATLAS allocation preview"
              compact
            />
            <p className="mt-3 text-xs font-semibold tabular-nums text-[#52605A]">
              {formatExecutiveCurrency(atlas.total_budget)} · {activeChannels} channels
            </p>
          </div>
        ),
      },
      {
        number: '04',
        title: 'Simulate',
        body: 'Compare how different plans change the modeled result.',
        detail:
          'Compare Recent Mix, the ATLAS Plan and a valid user-created plan when one exists.',
        route: '/forecast',
        action: 'Compare scenarios',
        preview: (
          <div>
            <StrategyBars plans={scenarioPlans} />
            {!yourPlan && (
              <Link
                to="/"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
              >
                Build Your Plan
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        ),
      },
      {
        number: '05',
        title: 'Explain',
        body: 'See the evidence behind the recommendation.',
        detail:
          'ATLAS connects the plan to the specific findings and model checks that shaped it.',
        route: '/intelligence',
        action: 'Inspect evidence',
        preview: (
          <div className="flex flex-wrap items-center gap-2">
            {proofPoints.length ? (
              <>
                {proofPoints.map((item) => (
                  <span
                    key={item.id}
                    className="border border-[#AFC7BC] bg-white px-3 py-2 font-mono text-xs font-semibold text-[#07584B]"
                  >
                    {item.id}
                  </span>
                ))}
                <ArrowRight
                  className="h-3.5 w-3.5 text-[#7F958B]"
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold">ATLAS Plan</span>
              </>
            ) : (
              <span className="text-xs text-[#69746F]">
                Evidence unavailable
              </span>
            )}
          </div>
        ),
      },
      {
        number: '06',
        title: 'Brief',
        body: 'Turn the analysis into a leadership decision.',
        detail:
          'ATLAS converts the active plan, expected outcome, comparison and trade-off into a concise executive summary.',
        route: '/reports',
        action: 'Open Executive Brief',
        preview: (
          <div className="border-l-2 border-[#0B6F5D] pl-3">
            <p className="text-xs font-semibold">{briefPlanLabel}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatExecutiveCurrency(briefPlan.projected_attributed_revenue)}
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-[#69746F]">
              Modeled monthly attributed revenue
            </p>
            <p className="mt-3 text-xs font-medium tabular-nums text-[#07584B]">
              {briefPlan.revenue_delta_vs_recent_mix >= 0 ? '+' : '−'}
              {formatExecutiveCurrency(
                Math.abs(briefPlan.revenue_delta_vs_recent_mix),
              )}{' '}
              vs Recent Mix
            </p>
          </div>
        ),
      },
  ];

  return (
    <main className="overflow-x-clip bg-[#F3F6F4] text-[#17211E]">
      <section className="relative border-b border-[#D5DFDA] bg-[#F6F8F7]">
        <div className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(to_bottom,transparent,rgba(222,235,229,0.45))]" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1280px] gap-12 px-5 py-14 md:px-10 md:py-20 lg:grid-cols-12 lg:items-start lg:px-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#07584B]">
              Project ATLAS · Marketing mix optimizer
            </p>
            <p className="mt-4 text-lg font-semibold leading-7 text-[#17211E]">
              Data-backed decision intelligence for a{' '}
              {formatExecutiveCurrency(atlas.total_budget)} monthly marketing
              budget.
            </p>
            <p className="mt-3 max-w-xl text-base leading-7 text-[#52605A]">
              {productDefinition}
            </p>
            <h1 className="mt-8 max-w-3xl text-[44px] font-semibold leading-[0.98] tracking-[-0.055em] text-[#15201C] sm:text-[54px] lg:text-[60px]">
              Same {formatExecutiveCurrency(atlas.total_budget)} every month.
              <span className="mt-2 block text-[#07584B]">
                {comparableUplift
                  ? `${atlas.revenue_delta_vs_recent_mix > 0 ? '+' : '−'}${formatExecutiveCurrency(
                      Math.abs(atlas.revenue_delta_vs_recent_mix),
                    )} modeled attributed revenue vs the Baseline Mix.`
                  : 'A different allocation.'}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#52605A]">
              The budget does not increase. ATLAS changes how it is distributed
              across the {datasetChannelCount} channels.
            </p>

            <dl className="mt-8 grid max-w-xl grid-cols-[1.25fr_.75fr] gap-x-8 gap-y-5 border-y border-[#CAD7D1] py-5">
              <div className="flex flex-col">
                <dt className="order-2 mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
                  Modeled monthly attributed revenue
                </dt>
                <dd className="order-1 text-[30px] font-semibold tracking-[-0.035em] tabular-nums">
                  {formatExecutiveCurrency(atlas.projected_attributed_revenue)}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="order-2 mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
                  Modeled monthly ROAS
                </dt>
                <dd className="order-1 text-[26px] font-semibold tracking-[-0.025em] tabular-nums">
                  {formatRoas(atlas.projected_roas)}
                </dd>
              </div>
              {hasOutcomeRange && (
                <div className="col-span-2 border-t border-[#D8E1DC] pt-4">
                  <strong className="text-lg font-semibold tabular-nums text-[#17211E]">
                    {formatExecutiveCurrency(
                      atlas.outcome_range.p10_historical_model_range,
                    )}{' '}
                    –{' '}
                    {formatExecutiveCurrency(
                      atlas.outcome_range.p90_historical_model_range,
                    )}
                  </strong>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
                    Modeled monthly range
                  </p>
                  <p className="mt-1 text-xs text-[#69746F]">
                    Based on historical model performance.
                  </p>
                </div>
              )}
            </dl>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#intelligence-system"
                className="inline-flex min-h-10 items-center gap-2 bg-[#0B6F5D] px-4 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2"
              >
                Explore how ATLAS built the decision
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center gap-2 border border-[#AFC1B9] bg-white px-4 text-sm font-semibold hover:border-[#0B6F5D] hover:text-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
              >
                Challenge the plan in Budget Lab
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <DecisionTransformation
              recent={recent}
              atlas={atlas}
              movements={movements}
              evidenceCount={proofPoints.length}
              historicalDuration={durationLabel}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>
      </section>

      <section id="intelligence-system" className="border-b border-[#D5DFDA] bg-white scroll-mt-20">
        <div className="mx-auto max-w-[1280px] px-5 py-14 md:px-10 md:py-18 lg:px-12">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#07584B]">
            How ATLAS builds the decision
          </p>
          <div className="mt-3 grid gap-5 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
            <h2 className="max-w-3xl text-[34px] font-semibold leading-[1.05] tracking-[-0.04em] md:text-[42px]">
              From historical data to one leadership decision.
            </h2>
            <p className="max-w-xl text-base leading-7 text-[#52605A] lg:justify-self-end">
              ATLAS carries the same decision through analysis, discovery,
              optimization, testing, evidence and executive action.
            </p>
          </div>
          <IntelligenceJourney stages={stages} reducedMotion={reducedMotion} />
        </div>
      </section>

      <section className="border-b border-[#D5DFDA] bg-[#F1F5F2]">
        <div className="mx-auto max-w-[1280px] px-5 py-14 md:px-10 md:py-18 lg:px-12">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#07584B]">
            Where the money moves
          </p>
          <div className="mt-3 grid gap-5 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
            <h2 className="max-w-4xl text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] md:text-[42px]">
              ATLAS reallocates the same{' '}
              {formatExecutiveCurrency(atlas.total_budget)}.
            </h2>
            <p className="text-base leading-7 text-[#52605A] lg:justify-self-end">
              The total stays fixed. The channel mix changes.
            </p>
          </div>

          <div className="mt-10 border border-[#D3DDD8] bg-white px-5 sm:px-7">
            <div className="grid grid-cols-[82px_1fr_82px] items-center gap-3 border-b border-[#DCE5E0] py-4 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#69746F]">
              <span>Recent Mix allocation</span>
              <span className="text-center">Change</span>
              <span className="text-right">ATLAS Plan allocation</span>
            </div>
            <ul>
              {selectedMovements.map((movement) => (
                <MovementFlow key={movement.channel} movement={movement} maxSpend={maxMovementSpend} />
              ))}
            </ul>
          </div>

          <div className="mt-8 border-t border-[#C9D5CF] pt-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#69746F]">Full ATLAS allocation</p>
                <p className="mt-1 text-sm text-[#52605A]">All {activeChannels} active channels · {formatExecutiveCurrency(atlas.total_budget)}</p>
              </div>
              <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
                View all channel details <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-5">
              <AllocationStrip channels={atlas.channels} totalBudget={atlas.total_budget} label="Full ATLAS allocation fingerprint" />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {atlas.channels.map((channel) => (
                <span key={channel.channel} className="inline-flex items-center gap-2 text-xs text-[#52605A]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CHANNEL_COLORS[channel.channel] ?? '#98A2B3' }} aria-hidden="true" />
                  {channel.channel} {formatPercent(channel.allocation_percent)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#C9D8D1] bg-[#EAF4EF]">
        <div className="mx-auto max-w-[1180px] px-5 py-14 md:px-10 md:py-18">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#07584B]">
            Why ATLAS recommends it
          </p>
          <h2 className="mt-3 text-[34px] font-semibold tracking-[-0.04em] md:text-[42px]">
            Every recommendation is linked to evidence.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#52605A]">
            ATLAS connects the plan to the evidence that shaped it.
          </p>
          {evidenceQuery.isLoading ? (
            <div className="mt-10 grid gap-5 md:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
          ) : evidenceQuery.isError ? (
            <div className="mt-8 border border-[#E3C9BE] bg-[#FFF8F5] p-5">
              <p className="text-sm font-semibold">Linked evidence is temporarily unavailable.</p>
              <button type="button" onClick={() => void evidenceQuery.refetch()} className="mt-3 text-sm font-semibold text-[#8D452D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A4F32]">Retry</button>
            </div>
          ) : proofPoints.length ? (
            <EvidenceNetwork evidence={proofPoints} atlas={atlas} />
          ) : (
            <p className="mt-8 text-sm text-[#69746F]">No directly linked evidence records were returned.</p>
          )}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-[1180px] px-5 py-12 md:px-10">
          <div className="grid gap-6 border-l-2 border-[#0B6F5D] pl-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <h2 className="text-[30px] font-semibold tracking-[-0.035em]">Start with the answer.</h2>
              <p className="mt-2 text-lg text-[#52605A]">Go as deep as the decision requires.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/analysis" className="inline-flex min-h-12 items-center gap-2 bg-[#0B6F5D] px-5 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2">Explore Discovery <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              <Link to="/" className="inline-flex min-h-12 items-center gap-2 border border-[#AFC1B9] px-5 text-sm font-semibold hover:border-[#0B6F5D] hover:text-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Challenge in Budget Lab <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
