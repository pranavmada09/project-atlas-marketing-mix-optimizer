import { ArrowRight, CircleAlert, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useBudgetStrategiesV2 } from '@/hooks/useExecutiveAnswer';
import { strategyAllocations } from '@/lib/budgetAllocator';
import {
  formatExactCurrency,
  formatExecutiveCurrency,
  formatPercent,
  formatRoas,
} from '@/lib/executiveFormatters';
import {
  allocationsMatch,
  hasUserAllocationEdit,
  validateCustomPlanContext,
  type CustomPlanSource,
} from '@/state/customScenario.model';
import { useCustomScenario } from '@/state/useCustomScenario';
import type {
  BudgetChannelOutcome,
  BudgetStrategies,
  BudgetStrategy,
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

type Movement = { channel: string; delta: number };
type CustomPlanState = 'none' | 'valid' | 'invalid';

interface PortfolioShape {
  activeChannels: number;
  topTwoChannels: string[];
  topTwoShare: number;
  largestChannel: string | undefined;
  largestChannelShare: number;
}

const sectionClass =
  'break-inside-avoid border-b border-[#DCE5E0] px-6 py-9 md:px-12 lg:px-16 print:px-0 print:py-7';

function LoadingPage() {
  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-5 py-10 md:px-10">
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-[1180px] px-5 py-16 md:px-10">
      <div className="border border-[#E3C9BE] bg-[#FFF8F5] p-7">
        <CircleAlert className="h-6 w-6 text-[#9A4F32]" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-semibold text-[#17211E]">
          Unable to assemble the live Executive Brief.
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#69746F]">
          The authoritative strategy data is unavailable.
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

function InvalidCustomPlanPage() {
  return (
    <div className="bg-[#EEF3F0] px-4 py-8 text-[#17211E] sm:px-6 md:py-12">
      <main className="mx-auto max-w-[920px] border border-[#DCE5E0] bg-white px-6 py-10 shadow-[0_8px_30px_rgba(23,33,30,0.04)] md:px-12 md:py-14">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
          Executive Brief
        </p>
        <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] md:text-[42px]">
          Your Plan is not ready for an Executive Brief.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[#52605A]">
          Complete the ₹50L allocation in Budget Lab and wait for a successful
          model evaluation before reviewing its executive outcome.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex min-h-12 items-center gap-2 bg-[#0B6F5D] px-5 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2"
        >
          Complete Your Plan in Budget Lab
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </main>
    </div>
  );
}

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

function sourceStrategy(
  source: CustomPlanSource,
  strategies: BudgetStrategies,
): BudgetStrategy | undefined {
  if (source === 'RECENT_MIX_BASELINE') {
    return strategies.RECENT_MIX_BASELINE;
  }
  if (source === 'PURE_EFFICIENCY_FRONTIER') {
    return strategies.PURE_EFFICIENCY_FRONTIER;
  }
  return strategies.EVIDENCE_WEIGHTED_PORTFOLIO;
}

function hasModeledOutcome(plan: BudgetStrategy) {
  return (
    Number.isFinite(plan.projected_attributed_revenue) &&
    Number.isFinite(plan.projected_roas) &&
    Number.isFinite(plan.total_budget) &&
    plan.channels.length > 0 &&
    plan.channels.every(
      (channel) =>
        Number.isFinite(channel.spend) &&
        Number.isFinite(channel.allocation_percent),
    )
  );
}

function portfolioShape(plan: BudgetStrategy): PortfolioShape {
  const active = plan.channels
    .filter((channel) => channel.spend > 0.01)
    .map((channel) => ({
      channel: channel.channel,
      share: (channel.spend / plan.total_budget) * 100,
    }))
    .sort((left, right) => right.share - left.share);
  return {
    activeChannels: active.length,
    topTwoChannels: active.slice(0, 2).map((channel) => channel.channel),
    topTwoShare: active.slice(0, 2).reduce((total, channel) => total + channel.share, 0),
    largestChannel: active[0]?.channel,
    largestChannelShare: active[0]?.share ?? 0,
  };
}

function signedCurrency(value: number) {
  if (Math.abs(value) <= 0.01) return '₹0';
  return `${value > 0 ? '+' : '−'}${formatExecutiveCurrency(Math.abs(value))}`;
}

function signedRoasDifference(first: number, second: number) {
  const displayedDifference =
    Number(first.toFixed(2)) - Number(second.toFixed(2));
  if (Math.abs(displayedDifference) < 0.005) return '0.00×';
  return `${displayedDifference > 0 ? '+' : '−'}${Math.abs(
    displayedDifference,
  ).toFixed(2)}×`;
}

function differenceWords(delta: number, comparison: string) {
  if (Math.abs(delta) <= 0.01) {
    return `the same attributed revenue as ${comparison}`;
  }
  return `${formatExecutiveCurrency(Math.abs(delta))} ${
    delta > 0 ? 'more' : 'less'
  } attributed revenue than ${comparison}`;
}

function executiveHeadline(delta: number) {
  if (Math.abs(delta) <= 0.01) {
    return 'Your Plan models the same attributed revenue as the ATLAS Recommended Mix.';
  }
  return `Your Plan models ${formatExecutiveCurrency(Math.abs(delta))} ${
    delta > 0 ? 'more' : 'less'
  } attributed revenue than the ATLAS Recommended Mix.`;
}

function decisionQuestion(
  revenueDelta: number,
  activeShape: PortfolioShape,
  atlasShape: PortfolioShape,
) {
  const concentrationDelta = activeShape.topTwoShare - atlasShape.topTwoShare;
  if (revenueDelta > 0.01 && concentrationDelta > 0.1) {
    return 'Is the additional modeled return worth the higher concentration in the leading channels?';
  }
  if (revenueDelta < -0.01 && concentrationDelta < -0.1) {
    return 'Is the lower modeled return acceptable for a broader allocation?';
  }
  if (revenueDelta < -0.01 && concentrationDelta > 0.1) {
    return 'Does the higher concentration fit the business despite the lower modeled return?';
  }
  if (revenueDelta > 0.01 && concentrationDelta < -0.1) {
    return 'Does the additional modeled return and broader allocation fit the business?';
  }
  return 'Does this allocation fit the business?';
}

function tradeoffStatement(
  revenueDelta: number,
  activeShape: PortfolioShape,
  atlasShape: PortfolioShape,
) {
  const returnStatement = `Your Plan models ${differenceWords(
    revenueDelta,
    'the ATLAS Recommended Mix',
  )}.`;
  const concentrationStatement = ` It places ${formatPercent(
    activeShape.topTwoShare,
  )} of the monthly budget in ${activeShape.topTwoChannels.join(
    ' and ',
  )}, compared with ${formatPercent(
    atlasShape.topTwoShare,
  )} under the ATLAS recommendation.`;
  return `${returnStatement}${concentrationStatement}`;
}

function AllocationFingerprint({
  planName,
  channels,
  totalBudget,
}: {
  planName: string;
  channels: BudgetChannelOutcome[];
  totalBudget: number;
}) {
  const activeChannels = channels.filter((channel) => channel.spend > 0.01);
  const textAlternative = `${planName}. ${formatExactCurrency(
    totalBudget,
  )} total across ${activeChannels.length} active channels. ${activeChannels
    .map(
      (channel) =>
        `${channel.channel}: ${formatExactCurrency(
          channel.spend,
        )}, ${formatPercent((channel.spend / totalBudget) * 100)}`,
    )
    .join('. ')}.`;
  return (
    <div>
      <p className="text-sm font-semibold text-[#17211E]">
        {activeChannels.length} active channels ·{' '}
        {formatExecutiveCurrency(totalBudget)} total
      </p>
      <div
        className="mt-4 flex h-10 w-full overflow-hidden rounded-sm bg-[#E7ECE9] print:h-7"
        role="img"
        aria-label={textAlternative}
      >
        {activeChannels.map((channel) => (
          <span
            key={channel.channel}
            className="h-full min-w-px border-r border-white/60 last:border-0"
            style={{
              width: `${(channel.spend / totalBudget) * 100}%`,
              backgroundColor: CHANNEL_COLORS[channel.channel] ?? '#98A2B3',
              printColorAdjust: 'exact',
            }}
            aria-hidden="true"
          />
        ))}
      </div>
      <ul className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {activeChannels.map((channel) => {
          const share = (channel.spend / totalBudget) * 100;
          return (
            <li
              key={channel.channel}
              className="flex items-center justify-between gap-3 text-xs text-[#52605A]"
            >
              <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor:
                      CHANNEL_COLORS[channel.channel] ?? '#98A2B3',
                    printColorAdjust: 'exact',
                  }}
                  aria-hidden="true"
                />
                <span>{channel.channel}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                {formatExecutiveCurrency(channel.spend)} ·{' '}
                {formatPercent(share)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MovementList({
  title,
  movements,
}: {
  title: string;
  movements: Movement[];
}) {
  return (
    <div>
      <p className="border-b border-[#DCE5E0] pb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#69746F]">
        {title}
      </p>
      {movements.length ? (
        <ul>
          {movements.map((movement) => (
            <li
              key={movement.channel}
              className="flex items-center justify-between gap-4 border-b border-[#E6EBE8] py-3.5"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-medium">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      CHANNEL_COLORS[movement.channel] ?? '#98A2B3',
                    printColorAdjust: 'exact',
                  }}
                  aria-hidden="true"
                />
                {movement.channel}
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  movement.delta > 0 ? 'text-[#07584B]' : 'text-[#8B4D35]'
                }`}
              >
                {signedCurrency(movement.delta)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-[#69746F]">
          No channels move in this direction.
        </p>
      )}
    </div>
  );
}

function ShapeSummary({
  label,
  shape,
  emphasized = false,
}: {
  label: string;
  shape: PortfolioShape;
  emphasized?: boolean;
}) {
  return (
    <article
      className={`border-t p-5 ${
        emphasized
          ? 'border-[#72A897] bg-[#F1F8F5]'
          : 'border-[#DCE5E0] bg-white'
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.11em] text-[#69746F]">
        {label}
      </p>
      <p className="mt-3 text-lg font-semibold">
        {shape.activeChannels} active channels
      </p>
      <p className="mt-2 text-sm leading-6 text-[#52605A]">
        Top two: {shape.topTwoChannels.join(' + ')} ·{' '}
        {formatPercent(shape.topTwoShare)}
      </p>
      <p className="text-sm leading-6 text-[#52605A]">
        Largest: {shape.largestChannel ?? 'Unavailable'} ·{' '}
        {formatPercent(shape.largestChannelShare)}
      </p>
    </article>
  );
}

function CapacityCheck({ plan, shape }: { plan: BudgetStrategy; shape: PortfolioShape }) {
  const emailSpend =
    plan.channels.find((channel) => channel.channel === 'Email')?.spend ?? 0;
  const smsSpend =
    plan.channels.find((channel) => channel.channel === 'SMS')?.spend ?? 0;
  const emailSmsShare = ((emailSpend + smsSpend) / plan.total_budget) * 100;
  const emailSmsLead =
    shape.topTwoChannels.includes('Email') &&
    shape.topTwoChannels.includes('SMS');
  const question = emailSmsLead
    ? `Can the available audience, consent base, contact frequency and deliverability support ${formatPercent(
        emailSmsShare,
      )} of the monthly budget in Email and SMS?`
    : `Can the business support ${formatPercent(
        shape.topTwoShare,
      )} of the monthly budget in ${shape.topTwoChannels.join(' and ')}?`;
  return (
    <article className="border-t border-[#DCE5E0] pt-5">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
        Channel capacity
      </p>
      <p className="mt-3 text-sm leading-6 text-[#34423E]">{question}</p>
    </article>
  );
}

export default function ReportsPage() {
  const strategiesQuery = useBudgetStrategiesV2();
  const { customPlan } = useCustomScenario();

  if (strategiesQuery.isLoading) return <LoadingPage />;
  if (strategiesQuery.isError || !strategiesQuery.data) {
    return <ErrorPage retry={() => void strategiesQuery.refetch()} />;
  }

  const strategies = strategiesQuery.data;
  const baseline = strategies.RECENT_MIX_BASELINE as BudgetStrategy | undefined;
  const atlas = strategies.EVIDENCE_WEIGHTED_PORTFOLIO;
  if (!atlas) {
    return <ErrorPage retry={() => void strategiesQuery.refetch()} />;
  }

  const originatingStrategy = customPlan
    ? sourceStrategy(customPlan.source_plan, strategies)
    : undefined;
  const hasVerifiedEdit = Boolean(
    customPlan &&
      originatingStrategy &&
      customPlan.schema_version === 2 &&
      customPlan.user_edited === true &&
      hasUserAllocationEdit(
        customPlan.allocations,
        customPlan.source_allocations,
      ) &&
      allocationsMatch(
        customPlan.source_allocations,
        strategyAllocations(originatingStrategy),
      ),
  );
  const customValidation = customPlan
    ? validateCustomPlanContext(customPlan, {
        planningMonth: atlas.planning_month,
        totalBudget: atlas.total_budget,
        channels: atlas.channels.map((channel) => channel.channel),
        modelIdentifier: atlas.model.name,
      })
    : null;
  const customIsCurrent = Boolean(
    customPlan &&
      hasVerifiedEdit &&
      customValidation?.valid &&
      modelsMatch(customPlan.simulation.model, atlas.model) &&
      hasModeledOutcome(customPlan.simulation),
  );
  const customState: CustomPlanState = customIsCurrent
    ? 'valid'
    : customPlan && hasVerifiedEdit
      ? 'invalid'
      : 'none';

  if (customState === 'invalid') return <InvalidCustomPlanPage />;

  const isCustom = customState === 'valid' && customPlan !== null;
  const activePlan: BudgetStrategy = isCustom ? customPlan.simulation : atlas;
  const activePlanName = isCustom
    ? 'YOUR PLAN'
    : 'ATLAS RECOMMENDED MIX';
  const activeShape = portfolioShape(activePlan);
  const atlasShape = portfolioShape(atlas);
  const revenueDeltaVsBaseline = baseline
    ? activePlan.projected_attributed_revenue -
      baseline.projected_attributed_revenue
    : null;
  const revenueDeltaVsAtlas =
    activePlan.projected_attributed_revenue - atlas.projected_attributed_revenue;

  const baselineByChannel = new Map(
    (baseline?.channels ?? []).map((channel) => [channel.channel, channel.spend]),
  );
  const movements = baseline
    ? activePlan.channels
        .map((channel) => ({
          channel: channel.channel,
          delta: channel.spend - (baselineByChannel.get(channel.channel) ?? 0),
        }))
        .sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta))
    : [];
  const increases = movements
    .filter((movement) => movement.delta > 0.01)
    .slice(0, 3);
  const reductions = movements
    .filter((movement) => movement.delta < -0.01)
    .slice(0, 3);
  const range = activePlan.outcome_range;
  const hasRange = Boolean(
    range &&
      Number.isFinite(range.p10_historical_model_range) &&
      Number.isFinite(range.p90_historical_model_range),
  );
  const concentrationContext = activeShape.topTwoChannels.length
    ? `${formatPercent(activeShape.topTwoShare)} of the ₹50L monthly budget concentrated in ${activeShape.topTwoChannels.join(
        ' and ',
      )}.`
    : 'The leading-channel concentration is unavailable.';

  return (
    <div className="overflow-x-clip bg-[#EEF3F0] px-4 py-6 text-[#17211E] sm:px-6 md:py-9 print:bg-white print:p-0">
      <main className="mx-auto max-w-[1180px] border border-[#DCE5E0] bg-white shadow-[0_8px_30px_rgba(23,33,30,0.04)] print:max-w-none print:border-0 print:shadow-none">
        <header className="break-inside-avoid border-b border-[#DCE5E0] px-6 py-9 md:px-12 lg:px-16 print:px-0 print:py-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
            Executive Brief
          </p>
          <h1 className="mt-4 max-w-5xl text-[36px] font-semibold leading-[1.06] tracking-[-0.04em] md:text-[42px]">
            {isCustom
              ? executiveHeadline(revenueDeltaVsAtlas)
              : 'The ATLAS Recommended Mix is the current ₹50L monthly plan.'}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-[#52605A]">
            {isCustom
              ? `That modeled difference comes with ${concentrationContext}`
              : 'It is the data-backed starting allocation generated from historical channel performance and ATLAS model evidence.'}
          </p>
          {!isCustom && (
            <p className="mt-3 text-sm text-[#69746F]">
              No custom plan is currently active. This brief summarizes the ATLAS recommendation.
            </p>
          )}

          <dl className="mt-7 grid border-y border-[#DCE5E0] py-5 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ['Active plan', activePlanName],
              [
                'Monthly marketing budget',
                formatExecutiveCurrency(activePlan.total_budget),
              ],
              [
                'Modeled monthly attributed revenue',
                formatExecutiveCurrency(activePlan.projected_attributed_revenue),
              ],
              ['Modeled monthly ROAS', formatRoas(activePlan.projected_roas)],
              ...(hasRange
                ? [
                    [
                      'Modeled monthly range',
                      `${formatExecutiveCurrency(
                        range.p10_historical_model_range,
                      )}–${formatExecutiveCurrency(
                        range.p90_historical_model_range,
                      )}`,
                    ],
                  ]
                : []),
            ].map(([label, value], index) => (
              <div
                key={label}
                className={`py-3 sm:px-5 xl:py-0 ${
                  index > 0 ? 'border-t border-[#DCE5E0] sm:border-l sm:border-t-0' : ''
                }`}
              >
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#69746F]">
                  {label}
                </dt>
                <dd
                  className={`mt-2 font-semibold tabular-nums ${
                    label === 'Modeled monthly attributed revenue'
                      ? 'text-[24px] text-[#07584B]'
                      : label === 'Modeled monthly range'
                        ? 'text-base text-[#52605A]'
                        : 'text-xl'
                  }`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs leading-5 text-[#69746F]">
            All outcomes are modeled for the same ₹50L monthly budget.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-sm">
            {revenueDeltaVsBaseline !== null ? (
              <p className="font-semibold tabular-nums text-[#07584B]">
                {signedCurrency(revenueDeltaVsBaseline)} vs Baseline Mix
              </p>
            ) : (
              <p className="text-[#69746F]">Baseline comparison unavailable.</p>
            )}
            {isCustom && (
              <p className="font-semibold tabular-nums text-[#52605A]">
                {signedCurrency(revenueDeltaVsAtlas)} vs ATLAS Recommended Mix
              </p>
            )}
          </div>
          <p className="mt-7 max-w-4xl border-l-2 border-[#0B6F5D] pl-4 text-lg font-semibold leading-7 text-[#17211E]">
            {isCustom
              ? decisionQuestion(revenueDeltaVsAtlas, activeShape, atlasShape)
              : 'Is this data-backed allocation practical given the operating realities ATLAS cannot observe?'}
          </p>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
            Decision path · Historical performance → ATLAS recommendation
            {isCustom ? ' → CMO-adjusted plan' : ''}
          </p>
        </header>

        <section className={sectionClass}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
            01 · Allocation snapshot
          </p>
          <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em]">
            {isCustom
              ? 'Where the ₹50L monthly budget goes.'
              : 'Where the ATLAS recommendation changes the Baseline Mix.'}
          </h2>
          <p className="mt-3 text-sm text-[#69746F]">
            Largest monthly allocation changes versus the Baseline Mix.
          </p>
          {baseline ? (
            <>
              <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-12">
                <MovementList title="Largest increases" movements={increases} />
                <MovementList title="Largest reductions" movements={reductions} />
              </div>
              <p className="mt-4 text-xs text-[#69746F]">
                Changes shown relative to the Baseline Mix.
              </p>
            </>
          ) : (
            <p className="mt-7 border border-[#DCE5E0] p-5 text-sm text-[#69746F]">
              Baseline comparison unavailable.
            </p>
          )}
          <div className="mt-8 border-t border-[#DCE5E0] pt-7">
            <AllocationFingerprint
              planName={activePlanName}
              channels={activePlan.channels}
              totalBudget={activePlan.total_budget}
            />
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] print:hidden"
            >
              Review the full allocation in Budget Lab
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className={sectionClass}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
            02 · Leadership trade-off
          </p>
          {isCustom ? (
            <>
              <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em]">
                What Your Plan gains—and what changes.
              </h2>
              <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
                <div className="break-inside-avoid">
                  <p className="text-xs font-semibold uppercase tracking-[0.11em] text-[#69746F]">
                    Modeled monthly outcome
                  </p>
                  <dl className="mt-4 border-t border-[#DCE5E0]">
                    <div className="flex items-end justify-between gap-5 border-b border-[#DCE5E0] py-4">
                      <dt className="text-sm font-semibold">ATLAS Recommended Mix</dt>
                      <dd className="text-right">
                        <strong className="block text-xl tabular-nums">
                          {formatExecutiveCurrency(atlas.projected_attributed_revenue)}
                        </strong>
                        <span className="text-sm tabular-nums text-[#52605A]">
                          {formatRoas(atlas.projected_roas)} modeled monthly ROAS
                        </span>
                      </dd>
                    </div>
                    <div className="flex items-end justify-between gap-5 border-b border-[#DCE5E0] py-4">
                      <dt className="text-sm font-semibold">Your Plan</dt>
                      <dd className="text-right">
                        <strong className="block text-xl tabular-nums text-[#07584B]">
                          {formatExecutiveCurrency(activePlan.projected_attributed_revenue)}
                        </strong>
                        <span className="text-sm tabular-nums text-[#52605A]">
                          {formatRoas(activePlan.projected_roas)} modeled monthly ROAS
                        </span>
                      </dd>
                    </div>
                    <div className="flex items-end justify-between gap-5 py-4">
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
                        Modeled difference
                      </dt>
                      <dd className="text-right text-sm font-semibold tabular-nums">
                        <span className="block">{signedCurrency(revenueDeltaVsAtlas)} revenue</span>
                        <span className="mt-1 block text-[#52605A]">
                          {signedRoasDifference(
                            activePlan.projected_roas,
                            atlas.projected_roas,
                          )}{' '}
                          ROAS
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-xs text-[#69746F]">
                    Comparisons use unrounded model outputs. Displayed ROAS differences reconcile to the displayed two-decimal values.
                  </p>
                </div>
                <div className="break-inside-avoid">
                  <p className="text-xs font-semibold uppercase tracking-[0.11em] text-[#69746F]">
                    Portfolio shape
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <ShapeSummary
                      label="ATLAS Recommended Mix"
                      shape={atlasShape}
                    />
                    <ShapeSummary label="Your Plan" shape={activeShape} emphasized />
                  </div>
                </div>
              </div>
              <p className="mt-7 max-w-4xl text-base leading-7 text-[#40504A]">
                {tradeoffStatement(revenueDeltaVsAtlas, activeShape, atlasShape)}
              </p>
              <p className="mt-3 text-base font-semibold text-[#17211E]">
                Leadership must decide whether this trade-off fits the business.
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em]">
                Why this is the starting point.
              </h2>
              <p className="mt-5 max-w-4xl text-base leading-7 text-[#52605A]">
                The ATLAS Recommended Mix reallocates the same ₹50L monthly budget using the historical evidence and model rules available to ATLAS.
              </p>
              <dl className="mt-7 grid gap-px overflow-hidden border border-[#DCE5E0] bg-[#DCE5E0] sm:grid-cols-2 lg:grid-cols-4">
                {[
                  [
                    'Difference vs Baseline Mix',
                    revenueDeltaVsBaseline === null
                      ? 'Unavailable'
                      : signedCurrency(revenueDeltaVsBaseline),
                  ],
                  ['Active channels', String(activeShape.activeChannels)],
                  ['Top-two allocation share', formatPercent(activeShape.topTwoShare)],
                  [
                    'Largest channel share',
                    `${activeShape.largestChannel ?? 'Unavailable'} · ${formatPercent(
                      activeShape.largestChannelShare,
                    )}`,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="bg-white p-5">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#69746F]">
                      {label}
                    </dt>
                    <dd className="mt-3 text-lg font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-6 max-w-3xl text-base leading-7 text-[#40504A]">
                Leadership should confirm whether the allocation fits the operating realities the historical data cannot observe.
              </p>
            </>
          )}
        </section>

        <section className={sectionClass}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
            03 · Before taking it forward
          </p>
          <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em]">
            Confirm the assumptions the model cannot see.
          </h2>
          <div className="mt-8 grid gap-7 md:grid-cols-3">
            <CapacityCheck plan={activePlan} shape={activeShape} />
            <article className="border-t border-[#DCE5E0] pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
                Commercial commitments and concentration
              </p>
              <p className="mt-3 text-sm leading-6 text-[#34423E]">
                Are contractual or strategic minimum channel commitments preserved, and is leadership comfortable with the current concentration?
              </p>
            </article>
            <article className="border-t border-[#DCE5E0] pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#69746F]">
                Profit-level return
              </p>
              <p className="mt-3 text-sm leading-6 text-[#34423E]">
                Contribution margin and additional operating costs are required before modeled attributed revenue can be evaluated as profit-level ROI.
              </p>
            </article>
          </div>
          <Link
            to="/intelligence"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] print:hidden"
          >
            Inspect the supporting evidence
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>

        <section className="break-inside-avoid px-6 py-9 md:px-12 lg:px-16 print:px-0 print:py-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
            04 · Leadership decision
          </p>
          <h2 className="mt-3 text-[28px] font-semibold tracking-[-0.025em]">
            Take the plan forward—or revise the mix.
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-7 text-[#52605A]">
            The active plan shows the modeled opportunity. Leadership must decide whether the allocation, concentration and operating assumptions fit the business.
          </p>
          <dl className="mt-7 grid gap-px overflow-hidden border border-[#DCE5E0] bg-[#DCE5E0] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Active plan', activePlanName],
              [
                'Modeled monthly attributed revenue',
                formatExecutiveCurrency(activePlan.projected_attributed_revenue),
              ],
              ['Top-two allocation share', formatPercent(activeShape.topTwoShare)],
              ['Decision status', 'Leadership review required'],
            ].map(([label, value]) => (
              <div key={label} className="bg-[#F8FAF9] p-5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#69746F]">
                  {label}
                </dt>
                <dd className="mt-3 text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 print:hidden">
            <Link
              to="/"
              className="inline-flex min-h-12 items-center gap-2 bg-[#0B6F5D] px-5 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2"
            >
              Review and adjust in Budget Lab
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/intelligence"
              className="text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              Inspect the supporting evidence →
            </Link>
            <Link
              to="/forecast"
              className="text-sm font-semibold text-[#52605A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
            >
              Compare scenarios →
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
