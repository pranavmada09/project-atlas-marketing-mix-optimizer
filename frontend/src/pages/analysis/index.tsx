import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ErrorState } from '@/components/shared/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAggregatesV2,
  useDataQualityV2,
  useDecisionAuditV2,
  useDiscoveriesV2,
  useEvidenceWeightedPortfolio,
} from '@/hooks/useExecutiveAnswer';
import type {
  AggregateMetricRow,
  Discovery,
  DiscoveryAudit,
  EvidenceWeightedPortfolio,
  JsonValue,
} from '@/types/executive';

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const compactMoney = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const CHANNEL_COLORS: Record<string, string> = {
  Affiliate: '#2F7666',
  Email: '#07584B',
  'Google Display': '#9D6D43',
  'Google Search': '#397B70',
  Influencer: '#728E7F',
  'Instagram Reels': '#8A7E68',
  'Meta Ads': '#4C756B',
  'Organic Social': '#5D8F73',
  SMS: '#83BE9A',
  YouTube: '#84928C',
};

function asRecord(value: JsonValue | undefined): Record<string, JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

function asRecords(value: JsonValue | undefined): Record<string, JsonValue>[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function numberValue(value: JsonValue | undefined): number {
  return typeof value === 'number' ? value : 0;
}

function stringValue(value: JsonValue | undefined): string {
  return typeof value === 'string' ? value : '';
}

function percent(value: number, digits = 1) {
  return `${value.toFixed(digits)}%`;
}

function multiple(value: number, digits = 2) {
  return `${value.toFixed(digits)}×`;
}

function formatLakhs(value: number, digits = 2) {
  return `₹${(value / 100_000).toFixed(digits)}L`;
}

function sentenceCase(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function evidenceStrength(value: string) {
  return value.toLowerCase() === 'low' ? 'Limited' : sentenceCase(value);
}

function formatReadableDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

type MetricName = 'CTR' | 'CPC' | 'AOV' | 'CVR' | 'CPA' | 'CAC' | 'ROAS';

function formatMetricValue(metric: MetricName, value: number) {
  if (metric === 'CTR' || metric === 'CVR') return percent(value, 2);
  if (metric === 'ROAS') return multiple(value);
  if (metric === 'CPC') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }
  return money.format(value);
}

function formatEvidenceNumber(fieldKey: string | undefined, value: number) {
  const key = fieldKey ?? '';
  if (key === 'detected_breakpoint_daily_spend') return `${formatLakhs(value)}/day`;
  if (key === 'sample_days_per_channel') return `${value.toLocaleString('en-IN')} channel-days`;
  if (key.includes('share_minus_spend_share_pp') || key.includes('difference_percentage_points')) {
    return `${value.toFixed(1)} percentage points`;
  }
  if (key === 'CTR' || key === 'CVR' || key.endsWith('_percent') || key.includes('_share_percent')) {
    return percent(value, key === 'CTR' || key === 'CVR' ? 2 : 1);
  }
  if (key === 'ROAS' || key.toLowerCase().includes('roas')) return multiple(value);
  if (['CPC', 'AOV', 'CPA', 'CAC'].includes(key)) return formatMetricValue(key as MetricName, value);
  if (key.includes('spend') || key === 'revenue') return money.format(value);
  if (key.includes('index')) return value.toFixed(2);
  if (Number.isInteger(value) || ['year', 'month', 'days', 'periods'].includes(key)) {
    return value.toLocaleString('en-IN');
  }
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function EvidenceValue({
  value,
  fieldKey,
}: {
  value: JsonValue;
  fieldKey?: string;
}) {
  if (value === null) return <span>Not supplied</span>;
  if (typeof value === 'boolean') return <span>{value ? 'Yes' : 'No'}</span>;
  if (typeof value === 'number') {
    return <span className="tabular-nums">{formatEvidenceNumber(fieldKey, value)}</span>;
  }
  if (typeof value === 'string') return <span>{value}</span>;
  if (Array.isArray(value)) {
    return (
      <ul className="space-y-2">
        {value.map((item, index) => (
          <li key={index} className="border-l border-[#DCE5E0] pl-3">
            <EvidenceValue value={item} fieldKey={fieldKey} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <dl className="space-y-2">
      {Object.entries(value).map(([key, item]) => (
        <div
          key={key}
          className="grid gap-1 border-b border-[#EEF2F0] pb-2 sm:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)]"
        >
          <dt className="break-words text-[#69746F]">{sentenceCase(key)}</dt>
          <dd className="break-words text-[#17211E]">
            <EvidenceValue value={item} fieldKey={key} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function EvidenceDrawer({
  discovery,
  onClose,
}: {
  discovery?: DiscoveryAudit;
  onClose: () => void;
}) {
  const isSeasonalityFinding = discovery?.id === 'F05';
  const f02Metrics = discovery?.id === 'F02'
    ? asRecords(discovery.evidence.metrics)
    : [];
  const f02FeaturedChannels = discovery?.id === 'F02'
    ? [
        stringValue(discovery.evidence.lowest_roas_channel),
        stringValue(discovery.evidence.best_roas_channel),
      ]
    : [];
  const f02FeaturedMetrics = f02Metrics.filter((row) =>
    f02FeaturedChannels.includes(stringValue(row.channel)),
  );
  return (
    <Sheet open={Boolean(discovery)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-[#DCE5E0] bg-white p-0 text-[#17211E] [&>button]:hidden sm:w-[32vw] sm:min-w-[400px] sm:max-w-[520px]">
        {discovery && (
          <>
            <SheetHeader className="sticky top-0 z-10 border-b border-[#DCE5E0] bg-white px-6 py-6 pr-28 text-left sm:px-7">
              <SheetClose className="absolute right-6 top-6 border border-[#BFD7CC] px-3 py-2 text-xs font-semibold text-[#07584B] hover:bg-[#E8F4ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
                Close evidence
              </SheetClose>
              <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#0B6F5D]">
                {discovery.id} · {discovery.classification.toUpperCase()}
              </p>
              <SheetTitle className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.035em] text-[#17211E]">
                {discovery.claim}
              </SheetTitle>
              <SheetDescription className="text-sm leading-6 text-[#52605A]">
                {discovery.scope} · {evidenceStrength(discovery.evidence_strength)} evidence
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-8 px-7 py-7 text-sm leading-6">
              <DrawerSection label="Claim">
                <p>{discovery.claim}</p>
              </DrawerSection>
              <div className="grid gap-5 sm:grid-cols-2">
                <DrawerSection label="Classification">
                  <p>{sentenceCase(discovery.classification)}</p>
                </DrawerSection>
                <DrawerSection label="Evidence strength">
                  <p>{evidenceStrength(discovery.evidence_strength)}</p>
                </DrawerSection>
              </div>
              <DrawerSection label="Method">
                <p>{discovery.method}</p>
              </DrawerSection>
              <DrawerSection label="Sample / period">
                <p>{discovery.scope}</p>
                {Object.keys(discovery.validation).length > 0 && (
                  <div className="mt-3 border-l-2 border-[#83BE9A] pl-4">
                    <EvidenceValue value={discovery.validation} />
                  </div>
                )}
              </DrawerSection>
              {isSeasonalityFinding && <SeasonalityEvidenceClarification discovery={discovery} />}
              {f02FeaturedMetrics.length > 0 && (
                <DrawerSection label="Featured channel comparison">
                  <p className="mb-3 text-[#52605A]">
                    The lowest and highest weighted-ROAS channels named in the claim.
                  </p>
                  <div className="border-y border-[#DCE5E0] py-4">
                    <EvidenceValue value={f02FeaturedMetrics} />
                  </div>
                </DrawerSection>
              )}
              <DrawerSection label="Key statistics">
                <div className="border-y border-[#DCE5E0] py-4">
                  <EvidenceValue value={discovery.evidence} />
                </div>
              </DrawerSection>
              {discovery.audit_evidence &&
                Object.keys(discovery.audit_evidence).length > 0 && (
                  <DrawerSection label="Validation detail">
                    <EvidenceValue value={discovery.audit_evidence} />
                  </DrawerSection>
                )}
              <div className="grid gap-6 sm:grid-cols-2">
                <DrawerSection label="Limitations">
                  <ListOrUnavailable items={discovery.limitations} />
                </DrawerSection>
                <DrawerSection label="What would change the conclusion">
                  <ListOrUnavailable items={discovery.would_change_if} />
                </DrawerSection>
              </div>
              <DrawerSection label="Evidence ID">
                <p className="font-mono font-semibold text-[#0B6F5D]">
                  {discovery.id}
                </p>
              </DrawerSection>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function SeasonalityEvidenceClarification({ discovery }: { discovery: DiscoveryAudit }) {
  const monthlyIndices = asRecords(discovery.evidence.monthly_indices);
  const annualCycles = numberValue(monthlyIndices[0]?.years_present);
  const yearMonthObservations = monthlyIndices.length * annualCycles;
  const sharedEffectPassed = discovery.validation.shared_effect_adequate === true;

  return (
    <DrawerSection label="Seasonal replication context">
      <div className="border border-[#E3D5BC] bg-[#FCF8F0] p-4 text-sm leading-6">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[#7A521D]">Reason</dt>
            <dd className="mt-1 text-[#17211E]">{yearMonthObservations} year-month observations</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[#7A521D]">Consistency</dt>
            <dd className="mt-1 text-[#17211E]">{sharedEffectPassed ? 'Passed' : 'Not passed'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[#7A521D]">Shared seasonal effect</dt>
            <dd className="mt-1 text-[#17211E]">{sharedEffectPassed ? 'Validated' : 'Not validated'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.1em] text-[#7A521D]">Limitation</dt>
            <dd className="mt-1 text-[#17211E]">Only {annualCycles} complete annual cycles are available.</dd>
          </div>
        </dl>
        <p className="mt-4 border-t border-[#E3D5BC] pt-4 text-[#52605A]">
          The recurring seasonal pattern is useful for planning direction, but the exact monthly seasonal multipliers have limited independent replication.
        </p>
      </div>
    </DrawerSection>
  );
}

function DrawerSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#69746F]">
        {label}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ListOrUnavailable({ items }: { items: string[] }) {
  if (!items.length) return <p className="text-[#69746F]">Not supplied by the evidence record.</p>;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="border-l border-[#DCE5E0] pl-3">
          {item}
        </li>
      ))}
    </ul>
  );
}

function ChapterMeta({
  discovery,
  showId = true,
}: {
  discovery: Discovery;
  showId?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-semibold uppercase tracking-[0.12em]">
      <span className="text-[#0B6F5D]">{discovery.classification}</span>
      <span className="h-1 w-1 rounded-full bg-[#A7B2AD]" />
      <span className={discovery.id === 'F05' ? 'text-[#8A5B20]' : 'text-[#69746F]'}>
        {evidenceStrength(discovery.evidence_strength)} evidence
      </span>
      {showId && <span className="font-mono text-[#69746F]">{discovery.id}</span>}
    </div>
  );
}

function Chapter({
  discovery,
  index,
  category,
  headline,
  statistic,
  happened,
  matters,
  atlas,
  atlasLabel,
  visual,
  note,
  onEvidence,
}: {
  discovery: DiscoveryAudit;
  index: string;
  category: string;
  headline: ReactNode;
  statistic: ReactNode;
  happened: ReactNode;
  matters: ReactNode;
  atlas: ReactNode;
  atlasLabel: 'How ATLAS uses this' | 'Decision implication';
  visual: ReactNode;
  note?: ReactNode;
  onEvidence: () => void;
}) {
  return (
    <section
      id={discovery.id}
      className="scroll-mt-28 border-t border-[#DCE5E0] py-20 lg:py-24"
      aria-labelledby={`${discovery.id}-title`}
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(280px,0.38fr)_minmax(0,0.62fr)] lg:gap-14">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-md bg-[#0B6F5D] px-3 py-2 text-xs font-bold tracking-[0.12em] text-white">
              DISCOVERY {index}
            </span>
            <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#3F4C47]">
              {category}
            </span>
          </div>
          <div className="mt-4">
            <ChapterMeta discovery={discovery} />
            {discovery.id === 'F05' && (
              <p className="mt-3 max-w-md border-l-2 border-[#B7791F] pl-3 text-sm leading-6 text-[#52605A]">
                Seasonal direction is consistent across 2023–2025, but only three annual cycles are available. ATLAS uses the signal for planning while remaining cautious about the precision of individual monthly multipliers.
              </p>
            )}
          </div>
          <div className="mt-7 text-[44px] font-semibold leading-none tracking-[-0.055em] text-[#0B6F5D] md:text-[50px]">
            {statistic}
          </div>
          <h2
            id={`${discovery.id}-title`}
            className="mt-5 max-w-md text-[28px] font-semibold leading-[1.08] tracking-[-0.04em] text-[#17211E] md:text-[30px]"
          >
            {headline}
          </h2>
          <div className="mt-8 space-y-6">
            <NarrativeBlock label="What happened">{happened}</NarrativeBlock>
            <NarrativeBlock label="Why it matters">{matters}</NarrativeBlock>
            <NarrativeBlock label={atlasLabel}>{atlas}</NarrativeBlock>
          </div>
          {note && <div className="mt-6 text-sm leading-6 text-[#69746F]">{note}</div>}
          <button
            type="button"
            onClick={onEvidence}
            className="mt-8 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#BFD7CC] bg-[#E8F4ED] px-4 py-2 text-sm font-semibold text-[#07584B] transition-colors hover:border-[#0B6F5D] hover:bg-[#0B6F5D] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-4"
          >
            View evidence <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="min-w-0">{visual}</div>
      </div>
    </section>
  );
}

function NarrativeBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#69746F]">
        {label}
      </h3>
      <div className="mt-2 max-w-lg text-[15px] leading-7 text-[#3F4C47]">{children}</div>
    </div>
  );
}

function VisualizationSurface({
  eyebrow,
  title,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="border border-[#DCE5E0] bg-white p-5 sm:p-7 lg:p-9">
      <div className="border-b border-[#E7ECE9] pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">
          {eyebrow}
        </p>
        <h3 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-[#17211E]">
          {title}
        </h3>
      </div>
      <div className="mt-7">{children}</div>
      {footer && (
        <div className="mt-7 border-t border-[#E7ECE9] pt-5 text-sm leading-6 text-[#69746F]">
          {footer}
        </div>
      )}
    </div>
  );
}

function CapitalChart({
  rows,
  discovery,
}: {
  rows: AggregateMetricRow[];
  discovery: Discovery;
}) {
  const maxSpend = Math.max(...rows.map((row) => row.spend));
  const maxRevenue = Math.max(...rows.map((row) => row.revenue));
  const evidence = discovery.evidence;
  const featured = stringValue(evidence.channel);

  return (
    <VisualizationSurface
      eyebrow="Spend vs contribution · observed"
      title="3-year observed portfolio economics"
      footer="Bar lengths are scaled independently within each column for readability. Use the direct labels—not cross-column bar length—to compare spend and attributed revenue."
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-stretch">
        <ShareSignal
          label="Spend share"
          value={percent(numberValue(evidence.spend_share_percent))}
          tone="neutral"
        />
        <span className="hidden items-center text-2xl text-[#83BE9A] sm:flex" aria-hidden="true">→</span>
        <ShareSignal
          label="Attributed-revenue share"
          value={percent(numberValue(evidence.revenue_share_percent))}
          tone="primary"
        />
        <span className="hidden items-center text-2xl text-[#83BE9A] sm:flex" aria-hidden="true">·</span>
        <ShareSignal
          label="New-customer share"
          value={percent(numberValue(evidence.customer_share_percent))}
          tone="mint"
        />
      </div>
      <div className="mt-5 border-l-2 border-[#0B6F5D] bg-[#F0F7F3] px-4 py-3">
        <p className="text-sm font-semibold text-[#17211E]">
          {numberValue(evidence.revenue_share_minus_spend_share_pp).toFixed(1)} percentage-point revenue share advantage
        </p>
        <p className="mt-1 text-sm text-[#52605A]">Observed allocation and attributed contribution are not proportional.</p>
      </div>
      <div className="mt-8 border-t border-[#E7ECE9] pt-6">
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.12em] text-[#69746F]">
          All 10 channels · observed 2023–2025
        </p>
      <div className="mb-6 grid grid-cols-[minmax(92px,0.8fr)_1fr_1fr] gap-3 text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">
        <span>Channel</span>
        <span>3-year observed spend</span>
        <span>3-year attributed revenue</span>
      </div>
      <div className="space-y-4">
        {rows.map((row) => {
          const channel = row.channel ?? 'Unknown';
          const highlighted = channel === featured || channel === 'Google Display';
          return (
            <div
              key={channel}
              className={`grid grid-cols-[minmax(92px,0.8fr)_1fr_1fr] items-center gap-3 ${
                highlighted ? 'text-[#17211E]' : 'text-[#52605A]'
              }`}
            >
              <span className="truncate text-sm font-semibold" title={channel}>
                {channel}
              </span>
              <MetricBar
                width={(row.spend / maxSpend) * 100}
                value={compactMoney.format(row.spend)}
                color={highlighted ? '#8BA99F' : '#DCE5E0'}
              />
              <MetricBar
                width={(row.revenue / maxRevenue) * 100}
                value={compactMoney.format(row.revenue)}
                color={highlighted ? CHANNEL_COLORS[channel] : '#B8C9C2'}
              />
            </div>
          );
        })}
      </div>
      </div>
    </VisualizationSurface>
  );
}

function ShareSignal({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'neutral' | 'primary' | 'mint';
}) {
  const toneClass =
    tone === 'primary'
      ? 'border-[#0B6F5D] bg-[#0B6F5D] text-white'
      : tone === 'mint'
        ? 'border-[#BFD7CC] bg-[#E8F4ED] text-[#07584B]'
        : 'border-[#DCE5E0] bg-[#F6F8F7] text-[#17211E]';
  return (
    <div className={`rounded-lg border p-4 ${toneClass}`}>
      <p className="text-xs font-bold uppercase tracking-[0.1em] opacity-75">{label}</p>
      <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{value}</p>
    </div>
  );
}

function MetricBar({
  width,
  value,
  color,
}: {
  width: number;
  value: string;
  color: string;
}) {
  return (
    <div className="min-w-0">
      <div className="h-2 bg-[#F0F4F2]">
        <div className="h-full" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
      <span className="mt-1.5 block truncate text-xs font-medium tabular-nums">{value}</span>
    </div>
  );
}

function ConversionChart({ discovery }: { discovery: Discovery }) {
  const metrics = asRecords(discovery.evidence.metrics);
  const metricGroups = [
    { label: 'Traffic economics', metrics: ['CTR', 'CPC'], surface: 'bg-[#F7F9F8]' },
    { label: 'Conversion & acquisition', metrics: ['CVR', 'CPA', 'CAC'], surface: 'bg-[#F0F7F3]' },
    { label: 'Value & return', metrics: ['AOV', 'ROAS'], surface: 'bg-[#E8F4ED]' },
  ] as const;

  return (
    <VisualizationSurface
      eyebrow="Weighted cross-channel economics"
      title="Cross-channel economics separate after the click"
      footer="Each dot is one channel. Position is scaled to the backend-observed minimum and maximum for that metric; hover or focus for the exact weighted value."
    >
      <div className="space-y-4">
        {metricGroups.map((group) => (
          <section key={group.label} className={`rounded-lg border border-[#E2E9E5] p-5 ${group.surface}`}>
            <p className="mb-5 text-[13px] font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">
              {group.label}
            </p>
            <div className="space-y-6">
              {group.metrics.map((metric) => (
                <MetricStrip key={metric} metric={metric as MetricName} metrics={metrics} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-5 border-t border-[#E7ECE9] pt-5 text-sm text-[#52605A]">
        <LegendDot color={CHANNEL_COLORS.Email} label="Email" />
        <LegendDot color={CHANNEL_COLORS['Google Display']} label="Google Display" />
        <LegendDot color="#9CB1A8" label="Other channels" />
      </div>
    </VisualizationSurface>
  );
}

function MetricStrip({
  metric,
  metrics,
}: {
  metric: MetricName;
  metrics: Record<string, JsonValue>[];
}) {
  const values = metrics.map((row) => numberValue(row[metric]));
  const min = Math.min(...values);
  const max = Math.max(...values);
  return (
    <div className="grid grid-cols-[58px_minmax(0,1fr)] items-center gap-4">
      <span className="text-[15px] font-semibold text-[#17211E]">{metric}</span>
      <div className="relative h-10">
        <div className="absolute left-0 right-0 top-4 h-px bg-[#B9C8C1]" />
        {metrics.map((row) => {
          const channel = stringValue(row.channel);
          const value = numberValue(row[metric]);
          const left = max === min ? 50 : ((value - min) / (max - min)) * 100;
          const emphasis = channel === 'Email' || channel === 'Google Display';
          return (
            <button
              type="button"
              key={`${metric}-${channel}`}
              aria-label={`${channel} ${metric}: ${formatMetricValue(metric, value)}`}
              title={`${channel}: ${formatMetricValue(metric, value)}`}
              className={`absolute top-2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white shadow-sm focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                emphasis ? 'z-[1]' : ''
              }`}
              style={{
                left: `${left}%`,
                backgroundColor: emphasis ? CHANNEL_COLORS[channel] : '#9CB1A8',
              }}
            />
          );
        })}
        <span className="absolute bottom-0 left-0 text-[13px] font-medium tabular-nums text-[#52605A]">
          {formatMetricValue(metric, min)}
        </span>
        <span className="absolute bottom-0 right-0 text-[13px] font-medium tabular-nums text-[#52605A]">
          {formatMetricValue(metric, max)}
        </span>
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function SearchChart({ yearly }: { yearly: Record<string, JsonValue>[] }) {
  const observedYears = yearly.map((row) => numberValue(row.year));
  const yearRange = `${Math.min(...observedYears)}–${Math.max(...observedYears)}`;
  const maxRoas = Math.max(
    ...yearly.flatMap((row) => [
      numberValue(row.weekday_roas),
      numberValue(row.weekend_roas),
    ]),
  );
  return (
    <VisualizationSurface
      eyebrow="Google Search · observed timing pattern"
      title={`Google Search · weekday vs weekend weighted economics · ${yearRange}`}
      footer="Weighted daily components; daily ratios are not averaged. Weekend = Saturday and Sunday. Observational segment—not a causal treatment."
    >
      <div className="flex h-72 items-end justify-around gap-5 border-b border-[#C8D4CF] px-2">
        {yearly.map((row) => {
          const year = numberValue(row.year);
          const weekday = numberValue(row.weekday_roas);
          const weekend = numberValue(row.weekend_roas);
          return (
            <div key={year} className="flex h-full flex-1 flex-col justify-end">
              <div className="flex flex-1 items-end justify-center gap-2">
                <Bar value={weekday} max={maxRoas} color="#0B6F5D" label="Weekday" />
                <Bar value={weekend} max={maxRoas} color="#B8CFC4" label="Weekend" />
              </div>
              <p className="py-3 text-center text-sm font-semibold tabular-nums text-[#17211E]">{year}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <MechanismSignal label="CTR" detail="Broadly stable" tone="neutral" />
        <MechanismSignal label="CVR" detail="Lower on weekends" tone="primary" />
        <MechanismSignal label="CPA" detail="Higher on weekends" tone="warning" />
      </div>
      <div className="mt-6 flex gap-6 border-t border-[#E7ECE9] pt-5 text-[15px] font-semibold text-[#3F4C47]">
        <LegendDot color="#0B6F5D" label="Weekday economics" />
        <LegendDot color="#B8CFC4" label="Weekend economics" />
      </div>
    </VisualizationSurface>
  );
}

function MechanismSignal({
  label,
  detail,
  tone,
}: {
  label: string;
  detail: string;
  tone: 'neutral' | 'primary' | 'warning';
}) {
  const toneClass =
    tone === 'primary'
      ? 'border-[#BFD7CC] bg-[#F0F7F3] text-[#07584B]'
      : tone === 'warning'
        ? 'border-[#E3D5BC] bg-[#FCF8F0] text-[#7A521D]'
        : 'border-[#DCE5E0] bg-[#F7F9F8] text-[#3F4C47]';
  return (
    <div className={`border px-4 py-3 ${toneClass}`}>
      <p className="text-[13px] font-bold uppercase tracking-[0.11em]">{label}</p>
      <p className="mt-1 text-[15px] font-semibold">{detail}</p>
    </div>
  );
}

function Bar({
  value,
  max,
  color,
  label,
}: {
  value: number;
  max: number;
  color: string;
  label: string;
}) {
  return (
    <div
      tabIndex={0}
      role="img"
      aria-label={`${label}: ${multiple(value)}`}
      className="relative w-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
      style={{ height: `${(value / max) * 82}%`, backgroundColor: color }}
      title={`${label}: ${multiple(value)}`}
    >
      <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold tabular-nums text-[#17211E]">
        {multiple(value)}
      </span>
    </div>
  );
}

function MetaChart({
  yearly,
  breakpoint,
  atlasDailySpend,
}: {
  yearly: Record<string, JsonValue>[];
  breakpoint: number;
  atlasDailySpend?: number;
}) {
  return (
    <VisualizationSurface
      eyebrow="Meta Ads · spend-conditional economics"
      title="Validated low-spend and high-spend regimes"
      footer="This is a historically validated regime boundary—not a recommended cap and not a smooth saturation curve."
    >
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="rounded-lg border border-[#BFD7CC] bg-[#F0F7F3] p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#0B6F5D]">Low-spend regime</p>
          {atlasDailySpend !== undefined && (
            <div className="mt-4 border-l-2 border-[#0B6F5D] pl-3">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#52605A]">ATLAS recommended implied daily spend</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-[#17211E]">{money.format(atlasDailySpend)}/day</p>
              <p className="mt-1 text-sm font-semibold text-[#0B6F5D]">
                {atlasDailySpend < breakpoint ? 'Below validated threshold' : 'Above validated threshold'}
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-row items-center justify-center text-center sm:w-24 sm:flex-col">
          <span className="h-5 w-px bg-[#B7791F]" />
          <span className="rounded-md border border-[#D9B980] bg-[#FFF8E8] px-2 py-2 text-xs font-bold leading-5 text-[#7A521D]">
            ~{formatLakhs(breakpoint)}/day
            <span className="block font-semibold">validated breakpoint</span>
          </span>
          <span className="h-5 w-px bg-[#B7791F]" />
        </div>
        <div className="rounded-lg border border-[#E3D5BC] bg-[#FCF8F0] p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#8A5B20]">High-spend regime</p>
          <p className="mt-4 text-sm leading-6 text-[#52605A]">Observed economics above the validated threshold.</p>
        </div>
      </div>
      <div className="mt-5 space-y-5">
        {yearly.map((row) => {
          const below = asRecord(row.below);
          const above = asRecord(row.above);
          return (
            <div key={numberValue(row.year)} className="grid grid-cols-1 gap-3 border-t border-[#E7ECE9] pt-5 sm:grid-cols-[1fr_auto_1fr]">
              <RegimeMetrics values={below} />
              <div className="flex w-10 items-center justify-center text-xs font-semibold text-[#69746F]">
                {numberValue(row.year)}
              </div>
              <RegimeMetrics values={above} />
            </div>
          );
        })}
      </div>
      <p className="mt-7 border-l-2 border-[#83BE9A] pl-4 text-sm leading-6 text-[#52605A]">
        Backend scenario support and regime selection are applied at the proposed daily spend level.
      </p>
    </VisualizationSurface>
  );
}

function RegimeMetrics({ values }: { values: Record<string, JsonValue> }) {
  return (
    <dl className="space-y-2 text-sm">
      {(['ROAS', 'CVR', 'CPA', 'CAC'] as const).map((metric) => (
        <div key={metric} className="flex items-baseline justify-between gap-3">
          <dt className="text-[#69746F]">{metric}</dt>
          <dd className="font-semibold tabular-nums text-[#17211E]">
            {metric === 'ROAS'
              ? multiple(numberValue(values[metric]))
              : metric === 'CVR'
                ? percent(numberValue(values[metric]), 2)
                : money.format(numberValue(values[metric]))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SeasonalityChart({
  economics,
  repeatability,
}: {
  economics: Record<string, JsonValue>[];
  repeatability: Record<string, JsonValue>[];
}) {
  const width = 720;
  const height = 260;
  const padding = 26;
  const values = economics.map((row) => numberValue(row.ROAS));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const byMonth = Object.fromEntries(
    economics.map((row) => [numberValue(row.month), numberValue(row.ROAS)]),
  ) as Record<number, number>;
  const observedYears = Array.from(
    new Set(
      repeatability.flatMap((row) =>
        asRecords(row.yearly_roas).map((entry) => numberValue(entry.year)),
      ),
    ),
  ).sort((a, b) => a - b);
  const yearRange = `${observedYears[0]}–${observedYears.at(-1)}`;
  const points = economics
    .map((row, index) => {
      const x = padding + (index / (economics.length - 1)) * (width - padding * 2);
      const y = padding + ((max - numberValue(row.ROAS)) / (max - min)) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <VisualizationSurface
      eyebrow="Portfolio seasonality · observed"
      title={`Monthly portfolio weighted ROAS · ${yearRange}`}
      footer="The line shows actual component-weighted portfolio ROAS. The evidence drawer separately reports normalized seasonal indices. Three years limit seasonal certainty."
    >
      <div className="mb-7 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#D9B980] bg-[#FFF8E8] p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.11em] text-[#7A521D]">June / July trough</p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums text-[#17211E]">
            {multiple(byMonth[6])} · {multiple(byMonth[7])}
          </p>
        </div>
        <div className="rounded-lg border border-[#BFD7CC] bg-[#E8F4ED] p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.11em] text-[#07584B]">November / December peak</p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums text-[#17211E]">
            {multiple(byMonth[11])} · {multiple(byMonth[12])}
          </p>
        </div>
      </div>
      <div>
        <svg
          viewBox={`0 0 ${width} ${height + 44}`}
          className="block w-full"
          role="img"
          aria-label="Monthly portfolio ROAS from January to December"
        >
          {[0, 1, 2, 3].map((step) => {
            const y = padding + (step / 3) * (height - padding * 2);
            return <line key={step} x1={padding} x2={width - padding} y1={y} y2={y} stroke="#E7ECE9" />;
          })}
          <polyline points={points} fill="none" stroke="#0B6F5D" strokeWidth="3" />
          {economics.map((row, index) => {
            const x = padding + (index / (economics.length - 1)) * (width - padding * 2);
            const y = padding + ((max - numberValue(row.ROAS)) / (max - min)) * (height - padding * 2);
            const month = numberValue(row.month);
            const emphasis = month === 6 || month === 7 || month === 11 || month === 12;
            return (
              <g key={month}>
                <circle
                  cx={x}
                  cy={y}
                  r={emphasis ? 6 : 4}
                  fill={emphasis ? '#0B6F5D' : '#83BE9A'}
                  tabIndex={0}
                  role="img"
                  aria-label={`${MONTHS[month - 1]} portfolio ROAS: ${multiple(numberValue(row.ROAS))}`}
                  className="focus:outline-none"
                >
                  <title>{`${MONTHS[month - 1]}: ${multiple(numberValue(row.ROAS))}`}</title>
                </circle>
                <text x={x} y={height + 18} textAnchor="middle" fill="#69746F" fontSize="13">
                  {MONTHS[month - 1]}
                </text>
                {emphasis && (
                  <text x={x} y={y - 13} textAnchor="middle" fill="#17211E" fontSize="13" fontWeight="600">
                    {multiple(numberValue(row.ROAS))}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-8">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#69746F]">Three-year repeatability</p>
        <div className="mt-4">
          <div>
            <div className="grid grid-cols-[42px_repeat(12,minmax(0,1fr))] gap-1 text-center text-xs text-[#52605A]">
              <span />
              {MONTHS.map((month, index) => (
                <span
                  key={month}
                  className={[5, 6, 10, 11].includes(index) ? 'font-bold text-[#0B6F5D]' : undefined}
                >
                  {month}
                </span>
              ))}
              {observedYears.map((year) => (
                <SeasonRow key={year} year={year} repeatability={repeatability} min={min} max={max} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-7 border-l-2 border-[#B7791F] pl-4">
        <p className="text-sm font-semibold text-[#17211E]">Q4 is not a neutral baseline for every planning month.</p>
        <p className="mt-1 text-sm leading-6 text-[#52605A]">November and December sit in the observed peak environment. With only three annual cycles, the seasonal direction is useful while exact monthly precision remains limited.</p>
      </div>
    </VisualizationSurface>
  );
}

function SeasonRow({
  year,
  repeatability,
  min,
  max,
}: {
  year: number;
  repeatability: Record<string, JsonValue>[];
  min: number;
  max: number;
}) {
  return (
    <>
      <span className="flex items-center justify-start font-semibold text-[#17211E]">{year}</span>
      {repeatability.map((row) => {
        const yearly = asRecords(row.yearly_roas);
        const item = yearly.find((entry) => numberValue(entry.year) === year);
        const roas = numberValue(item?.ROAS);
        const intensity = max === min ? 0.5 : (roas - min) / (max - min);
        const month = numberValue(row.month);
        const emphasis = [6, 7, 11, 12].includes(month);
        return (
          <span
            key={`${year}-${numberValue(row.month)}`}
            tabIndex={0}
            role="img"
            aria-label={`${MONTHS[month - 1]} ${year} portfolio ROAS: ${multiple(roas)}`}
            className={`flex h-8 items-center justify-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
              emphasis ? 'ring-1 ring-inset ring-[#0B6F5D]' : ''
            }`}
            style={{
              backgroundColor: `rgba(11, 111, 93, ${0.12 + intensity * 0.72})`,
            }}
            title={`${MONTHS[numberValue(row.month) - 1]} ${year}: ${multiple(roas)}`}
          />
        );
      })}
    </>
  );
}

function PersistenceChart({ discovery }: { discovery: Discovery }) {
  const frequencies = asRecord(discovery.evidence.monthly_rank_frequency);
  const periods = numberValue(asRecord(discovery.validation.periods).monthly);
  const rows = Object.entries(frequencies)
    .map(([channel, value]) => ({ channel, values: asRecord(value) }))
    .sort(
      (a, b) =>
        numberValue(b.values.top_3) - numberValue(a.values.top_3) ||
        numberValue(a.values.bottom_1) - numberValue(b.values.bottom_1),
    );
  const featured = [
    { channel: 'Email', metric: 'top_1', label: '#1 months', tone: 'bg-[#07584B] text-white border-[#07584B]' },
    { channel: 'Affiliate', metric: 'top_3', label: 'top-three months', tone: 'bg-[#E8F4ED] text-[#07584B] border-[#BFD7CC]' },
    { channel: 'SMS', metric: 'top_3', label: 'top-three months', tone: 'bg-[#E8F4ED] text-[#07584B] border-[#BFD7CC]' },
    { channel: 'Google Display', metric: 'bottom_1', label: 'bottom-ranked months', tone: 'bg-[#FCF8F0] text-[#7A521D] border-[#E3D5BC]' },
  ];

  return (
    <VisualizationSurface
      eyebrow="Rank persistence · observed"
      title={`Monthly weighted-ROAS rank persistence · ${periods} months`}
      footer="The API exposes monthly rank frequencies rather than a month-by-month rank matrix. This view reports those frequencies directly and does not infer missing monthly positions."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {featured.map((item) => {
          const values = asRecord(frequencies[item.channel]);
          return (
            <div key={item.channel} className={`rounded-lg border p-4 ${item.tone}`}>
              <p className="text-sm font-semibold">{item.channel}</p>
              <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
                {numberValue(values[item.metric])}/{periods}
              </p>
              <p className="mt-2 text-[13px] font-medium opacity-80">{item.label}</p>
            </div>
          );
        })}
      </div>
      <p className="mb-4 mt-8 text-xs font-bold uppercase tracking-[0.12em] text-[#69746F]">
        Full-channel frequency comparison
      </p>
      <div className="grid grid-cols-[minmax(110px,1fr)_1.6fr_1.6fr_1.6fr] gap-3 border-b border-[#DCE5E0] pb-3 text-xs font-bold uppercase tracking-[0.08em] text-[#69746F]">
        <span>Channel</span>
        <span>#1 months</span>
        <span>Top-three</span>
        <span>Bottom months</span>
      </div>
      <div className="divide-y divide-[#EEF2F0]">
        {rows.map((row) => (
          <div key={row.channel} className="grid grid-cols-[minmax(110px,1fr)_1.6fr_1.6fr_1.6fr] items-center gap-3 py-3">
            <span className="truncate text-sm font-semibold text-[#17211E]">{row.channel}</span>
            <FrequencyCell value={numberValue(row.values.top_1)} periods={periods} color="#07584B" />
            <FrequencyCell value={numberValue(row.values.top_3)} periods={periods} color="#83BE9A" />
            <FrequencyCell value={numberValue(row.values.bottom_1)} periods={periods} color="#9D6D43" />
          </div>
        ))}
      </div>
    </VisualizationSurface>
  );
}

function FrequencyCell({ value, periods, color }: { value: number; periods: number; color: string }) {
  return (
    <div>
      <div className="h-2 bg-[#EEF2F0]">
        <div className="h-full" style={{ width: `${(value / periods) * 100}%`, backgroundColor: color }} />
      </div>
      <p className="mt-1.5 text-xs font-semibold tabular-nums text-[#52605A]">{value}/{periods}</p>
    </div>
  );
}

function Epilogue({
  discovery,
  annual,
  portfolio,
}: {
  discovery: DiscoveryAudit;
  annual: Record<string, JsonValue>[];
  portfolio: EvidenceWeightedPortfolio;
}) {
  const maxDaily = Math.max(...annual.map((row) => numberValue(row.revenue_per_day)));
  const evidenceIds = new Set(portfolio.applicable_evidence_ids);
  const allocationEvidence = ['F01', 'F02', 'F06'].filter((id) => evidenceIds.has(id));
  const timingEvidence = ['F03', 'F05'].filter((id) => evidenceIds.has(id));
  const regimeEvidence = evidenceIds.has('F04') ? ['F04'] : [];
  return (
    <section className="border-t border-[#DCE5E0] pb-16 pt-20 lg:pb-20 lg:pt-24" aria-labelledby="epilogue-title">
      <div className="grid gap-10 lg:grid-cols-[minmax(280px,0.38fr)_minmax(0,0.62fr)] lg:gap-14">
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">
            Portfolio conclusion · F07
          </p>
          <ChapterMeta discovery={discovery} showId={false} />
          <h2 id="epilogue-title" className="mt-7 text-[32px] font-semibold leading-[1.08] tracking-[-0.045em] md:text-[38px]">
            This isn&apos;t a growth story.<br />
            <span className="text-[#0B6F5D]">It&apos;s a productivity story.</span>
          </h2>
          <p className="mt-6 text-[16px] leading-7 text-[#52605A]">
            Average daily attributed revenue remained broadly stable across the {annual.length} observed years. The opportunity is to improve how the fixed ₹50L monthly budget is used, while keeping structural trend and recurring seasonality analytically separate.
          </p>
        </div>
        <VisualizationSurface eyebrow="Portfolio context" title="Average daily attributed revenue by year">
          <div className="space-y-5">
            {annual.map((row) => (
              <div key={numberValue(row.year)} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-4">
                <span className="text-sm font-semibold tabular-nums">{numberValue(row.year)}</span>
                <div className="h-4 bg-[#EEF2F0]">
                  <div className="h-full bg-[#0B6F5D]" style={{ width: `${(numberValue(row.revenue_per_day) / maxDaily) * 100}%` }} />
                </div>
                <span className="text-sm font-semibold tabular-nums">{compactMoney.format(numberValue(row.revenue_per_day))}</span>
              </div>
            ))}
          </div>
        </VisualizationSurface>
      </div>
      <div className="mt-10 border border-[#DCE5E0] bg-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">What these discoveries changed</p>
        <p className="mt-3 max-w-4xl text-[16px] leading-7 text-[#3F4C47]">
          The portfolio opportunity is to make the fixed ₹50L monthly budget more productive.
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <ChangeBlock number="01" title="Allocation review" evidence={allocationEvidence}>
            Cross-channel economics and rank persistence support the channel roles and the review. The server produces the allocation from V2 marginal economics within its model-support bounds.
          </ChangeBlock>
          <ChangeBlock number="02" title="Timing" evidence={timingEvidence}>
            Search projections use the planning month&apos;s actual weekday and weekend count, while portfolio projections retain month-specific seasonal evidence.
          </ChangeBlock>
          <ChangeBlock number="03" title="Spend regime" evidence={regimeEvidence}>
            Meta projections select the validated low- or high-spend economics from the proposed implied daily spend.
          </ChangeBlock>
        </div>
        <Link
          to="/budget"
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#0B6F5D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-4"
        >
          See these findings shape the ₹50L plan
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function ChangeBlock({
  number,
  title,
  evidence,
  children,
}: {
  number: string;
  title: string;
  evidence: string[];
  children: ReactNode;
}) {
  return (
    <div>
      <p className="font-mono text-xs text-[#8A9690]">{number}</p>
      <h3 className="mt-2 text-lg font-semibold text-[#17211E]">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[#52605A]">{children}</p>
      {evidence.length > 0 && (
        <p className="mt-3 font-mono text-xs font-semibold tracking-[0.08em] text-[#0B6F5D]">
          {evidence.join(' · ')}
        </p>
      )}
    </div>
  );
}

type DiscoveryMapItem = {
  id: string;
  number: string;
  label: string;
  value: string;
};

function DiscoveryMap({ items }: { items: DiscoveryMapItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id);

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-18% 0px -62% 0px', threshold: [0, 0.05] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [items]);

  return (
    <section className="border border-[#BFD7CC] bg-[#E8F4ED] p-5" aria-label="Discovery map">
      <p className="text-[13px] font-bold uppercase tracking-[0.13em] text-[#07584B]">
        Discovery map
      </p>
      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden border border-[#C9DED3] bg-[#C9DED3]">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={active ? 'location' : undefined}
              onClick={(event) => {
                event.preventDefault();
                setActiveId(item.id);
                document.getElementById(item.id)?.scrollIntoView({
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  block: 'start',
                });
                window.history.replaceState(null, '', `#${item.id}`);
              }}
              className={`group min-w-0 px-3 py-3 transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-inset ${
                active ? 'bg-white' : 'bg-[#F5FAF7] hover:bg-white'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#07584B]">
                {item.number} {item.label}
              </p>
              <p className="mt-1 text-[14px] font-semibold leading-5 tabular-nums text-[#0B6F5D]">
                {item.value}
              </p>
            </a>
          );
        })}
      </div>
    </section>
  );
}

function DiscoveryLoading() {
  return (
    <div className="mx-auto max-w-[1500px] space-y-12 px-5 py-12 sm:px-8 lg:px-12">
      <Skeleton className="h-8 w-64 bg-[#E2EAE6]" />
      <Skeleton className="h-24 max-w-3xl bg-[#E2EAE6]" />
      {[1, 2, 3].map((item) => (
        <div key={item} className="grid gap-10 lg:grid-cols-[0.38fr_0.62fr]">
          <Skeleton className="h-[420px] bg-[#E2EAE6]" />
          <Skeleton className="h-[520px] bg-[#E2EAE6]" />
        </div>
      ))}
    </div>
  );
}

export default function AnalysisPage() {
  const discoveriesQuery = useDiscoveriesV2();
  const auditQuery = useDecisionAuditV2();
  const aggregatesQuery = useAggregatesV2();
  const qualityQuery = useDataQualityV2();
  const portfolioQuery = useEvidenceWeightedPortfolio();
  const [selectedEvidence, setSelectedEvidence] = useState<DiscoveryAudit>();

  const loading =
    discoveriesQuery.isLoading ||
    auditQuery.isLoading ||
    aggregatesQuery.isLoading ||
    qualityQuery.isLoading ||
    portfolioQuery.isLoading;
  if (loading) return <DiscoveryLoading />;

  const failed =
    discoveriesQuery.isError ||
    auditQuery.isError ||
    aggregatesQuery.isError ||
    qualityQuery.isError ||
    portfolioQuery.isError;
  if (
    failed ||
    !discoveriesQuery.data ||
    !auditQuery.data ||
    !aggregatesQuery.data ||
    !qualityQuery.data ||
    !portfolioQuery.data
  ) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
        <ErrorState
          title="Discovery evidence is unavailable"
          message="ATLAS could not assemble the live evidence story. Existing analytics have not been replaced with fallback values."
          onRetry={() => {
            void discoveriesQuery.refetch();
            void auditQuery.refetch();
            void aggregatesQuery.refetch();
            void qualityQuery.refetch();
            void portfolioQuery.refetch();
          }}
        />
      </div>
    );
  }

  const auditDiscoveries = auditQuery.data.full_discovery_evidence;
  const byId = Object.fromEntries(
    discoveriesQuery.data.map((discovery) => [
      discovery.id,
      { ...discovery, audit_evidence: auditDiscoveries[discovery.id]?.audit_evidence },
    ]),
  ) as Record<string, DiscoveryAudit>;
  const f01 = byId.F01;
  const f02 = byId.F02;
  const f03 = byId.F03;
  const f04 = byId.F04;
  const f05 = byId.F05;
  const f06 = byId.F06;
  const f07 = byId.F07;

  if (!f01 || !f02 || !f03 || !f04 || !f05 || !f06 || !f07) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
        <ErrorState
          title="The discovery set is incomplete"
          message="The backend did not return every required F01–F07 evidence record."
          onRetry={() => void discoveriesQuery.refetch()}
        />
      </div>
    );
  }

  const quality = qualityQuery.data;
  const f02Metrics = asRecords(f02.evidence.metrics);
  const f03Yearly = asRecords(f03.audit_evidence?.yearly_weekday_weekend ?? f03.evidence.yearly);
  const f04Yearly = asRecords(f04.audit_evidence?.yearly_regime_economics ?? f04.evidence.yearly_economics);
  const f05Economics = asRecords(f05.audit_evidence?.month_economics);
  const f05Repeatability = asRecords(f05.audit_evidence?.year_repeatability);
  const f07Annual = asRecords(f07.audit_evidence?.annual_comparable ?? f07.evidence.annual_revenue);
  const metaOutcome = portfolioQuery.data.channels.find((channel) => channel.channel === 'Meta Ads');
  const bestRoas = numberValue(f02.evidence.best_roas);
  const lowestRoas = numberValue(f02.evidence.lowest_roas);
  const latestSearch = f03Yearly.at(-1) ?? {};
  const monthlyFrequency = asRecord(f06.evidence.monthly_rank_frequency);
  const emailFrequency = asRecord(monthlyFrequency.Email);
  const periods = numberValue(asRecord(f06.validation.periods).monthly);
  const historicalMonths = aggregatesQuery.data.monthly.length;
  const seasonRoasValues = f05Economics.map((row) => numberValue(row.ROAS));
  const peakSeasonRoas = Math.max(...seasonRoasValues);
  const troughSeasonRoas = Math.min(...seasonRoasValues);
  const searchWeekendGap = Math.abs(numberValue(latestSearch.weekend_minus_weekday_roas_percent));
  const searchGaps = f03Yearly.map((row) =>
    Math.abs(numberValue(row.weekend_minus_weekday_roas_percent)),
  );
  const searchGapMin = Math.min(...searchGaps);
  const searchGapMax = Math.max(...searchGaps);
  const searchYears = f03Yearly.map((row) => numberValue(row.year));
  const searchYearRange = `${Math.min(...searchYears)}–${Math.max(...searchYears)}`;
  const seasonalCycleCount = Array.from(
    new Set(
      f05Repeatability.flatMap((row) =>
        asRecords(row.yearly_roas).map((entry) => numberValue(entry.year)),
      ),
    ),
  ).length;
  const discoveryMap = [
    {
      id: 'F01',
      number: '01',
      label: 'Spend vs contribution',
      value: `${stringValue(f01.evidence.channel)} +${numberValue(f01.evidence.revenue_share_minus_spend_share_pp).toFixed(1)} percentage points vs spend share`,
    },
    {
      id: 'F02',
      number: '02',
      label: 'Conversion economics',
      value: `Weighted ROAS ${multiple(lowestRoas)}–${multiple(bestRoas)}`,
    },
    {
      id: 'F03',
      number: '03',
      label: 'Search timing',
      value: `≈${searchWeekendGap.toFixed(0)}% lower weekend ROAS`,
    },
    {
      id: 'F04',
      number: '04',
      label: 'Meta spend regime',
      value: `~${formatLakhs(numberValue(f04.evidence.detected_breakpoint_daily_spend))}/day validated threshold`,
    },
    {
      id: 'F05',
      number: '05',
      label: 'Seasonality',
      value: `${multiple(troughSeasonRoas)}–${multiple(peakSeasonRoas)} monthly range`,
    },
    {
      id: 'F06',
      number: '06',
      label: 'Rank persistence',
      value: `Email #1 in ${numberValue(emailFrequency.top_1)}/${periods} months`,
    },
  ];

  return (
    <div className="overflow-x-hidden">
      <header className="border-b border-[#DCE5E0] bg-[#F6F8F7]">
        <div className="mx-auto max-w-[1500px] px-5 py-9 sm:px-8 lg:px-12 lg:py-10">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.6fr)_minmax(380px,0.4fr)] lg:gap-12">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#0B6F5D]">
                Discovery Studio · {historicalMonths} months · {quality.rows.toLocaleString('en-IN')} channel-day records
              </p>
              <h1 className="mt-4 max-w-3xl text-[38px] font-semibold leading-[1.02] tracking-[-0.05em] text-[#17211E] sm:text-[44px] lg:text-[50px]">
                The next rupee doesn&apos;t behave like the last one.
              </h1>
              <p className="mt-5 max-w-3xl text-[16px] leading-7 text-[#52605A]">
                Across {historicalMonths} months and {quality.channels.length} channels, ATLAS found that where, when and how much you spend can materially change the economics of the same marketing rupee.
              </p>
              <p className="mt-3 text-[15px] font-semibold text-[#3F4C47]">
                Six discoveries changed how ATLAS builds the ₹50L monthly allocation.
              </p>
              <div className="mt-5 flex flex-wrap gap-x-2 gap-y-1 text-[14px] text-[#52605A]">
                <span>{quality.channels.length} channels</span>
                <span aria-hidden="true">·</span>
                <span>{formatReadableDate(quality.date_range.start)} — {formatReadableDate(quality.date_range.end)}</span>
                <span aria-hidden="true">·</span>
                <span>{discoveryMap.length} discoveries</span>
              </div>
            </div>

            <DiscoveryMap items={discoveryMap} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <Chapter
          discovery={f01}
          index="01"
          category="Spend vs contribution"
          headline="Spend share and attributed contribution do not move together."
          statistic={`+${numberValue(f01.evidence.revenue_share_minus_spend_share_pp).toFixed(1)} percentage points`}
          happened={<>{stringValue(f01.evidence.channel)} produced {percent(numberValue(f01.evidence.revenue_share_percent))} of attributed revenue from {percent(numberValue(f01.evidence.spend_share_percent))} of spend, while accounting for {percent(numberValue(f01.evidence.customer_share_percent))} of customers.</>}
          matters="The observed share difference shows that capital allocation and attributed contribution are not proportional. It does not prove incremental lift, profit or unlimited channel capacity."
          atlas="Treat the share difference as prioritization evidence—not as proof of incremental lift or unlimited scale."
          atlasLabel="Decision implication"
          visual={<CapitalChart rows={aggregatesQuery.data.channel} discovery={f01} />}
          onEvidence={() => setSelectedEvidence(f01)}
        />

        <Chapter
          discovery={f02}
          index="02"
          category="Conversion economics"
          headline={<>Click economics are similar.<br />Conversion outcomes are not.</>}
          statistic={`${multiple(bestRoas)} / ${multiple(lowestRoas)}`}
          happened={<>Weighted ROAS ranges from {stringValue(f02.evidence.lowest_roas_channel)} at {multiple(lowestRoas)} to {stringValue(f02.evidence.best_roas_channel)} at {multiple(bestRoas)} across {f02Metrics.length} channels.</>}
          matters="CTR and CPC occupy a relatively narrow observed range, while conversion rate, acquisition cost and ROAS differ much more across channels."
          atlas="Diagnose the weak component—traffic cost, conversion rate, acquisition cost, order value or return—before scaling or reducing a channel."
          atlasLabel="Decision implication"
          visual={<ConversionChart discovery={f02} />}
          onEvidence={() => setSelectedEvidence(f02)}
        />

        <Chapter
          discovery={f03}
          index="03"
          category="Search timing"
          headline="Traffic remains similar. Conversion efficiency falls on weekends."
          statistic={<>≈{searchWeekendGap.toFixed(0)}% <span className="block text-[20px] font-semibold tracking-[-0.02em] text-[#3F4C47]">weaker weekend ROAS</span></>}
          happened={<>Across {searchYearRange}, weekend Search ROAS remained approximately {searchGapMin.toFixed(0)}–{searchGapMax.toFixed(0)}% below weekday ROAS. CTR stayed comparatively stable, while CVR fell and CPA increased on weekends.</>}
          matters="A consistent timing pattern can improve monthly projections, but the weekday/weekend comparison remains observational—not causal."
          atlas="ATLAS uses the actual weekday/weekend composition of the selected planning month when projecting Google Search performance."
          atlasLabel="How ATLAS uses this"
          note={<p className="border-l-2 border-[#83BE9A] pl-4">ATLAS does not invent a daily spend schedule.</p>}
          visual={<SearchChart yearly={f03Yearly} />}
          onEvidence={() => setSelectedEvidence(f03)}
        />

        <Chapter
          discovery={f04}
          index="04"
          category="Meta spend regime"
          headline="Higher Meta spend changes the conversion economics."
          statistic={`~${formatLakhs(numberValue(f04.evidence.detected_breakpoint_daily_spend))}/day`}
          happened="Historical Meta performance separates into a lower-spend and higher-spend regime around the validated threshold. The evidence does not estimate a smooth saturation curve."
          matters="A single historical average hides materially different conversion and acquisition economics at different daily spend levels."
          atlas="The scenario engine compares proposed implied daily Meta spend with the validated threshold and applies the corresponding spend regime."
          atlasLabel="How ATLAS uses this"
          visual={<MetaChart yearly={f04Yearly} breakpoint={numberValue(f04.evidence.detected_breakpoint_daily_spend)} atlasDailySpend={metaOutcome?.historical_support.implied_daily_spend} />}
          onEvidence={() => setSelectedEvidence(f04)}
        />

        <Chapter
          discovery={f05}
          index="05"
          category="Portfolio seasonality"
          headline="Same monthly budget. A different seasonal environment."
          statistic={`${multiple(troughSeasonRoas)} / ${multiple(peakSeasonRoas)}`}
          happened={<>Monthly portfolio weighted ROAS reaches its lower observed environment around June and July and its higher observed environment around November and December. Each month includes observations from {seasonalCycleCount} years.</>}
          matters="Q4 is not a neutral baseline for every planning month. Carrying peak-period economics into another month can overstate the expected return."
          atlas="ATLAS uses month-specific seasonal evidence instead of carrying peak Q4 performance forward unchanged."
          atlasLabel="How ATLAS uses this"
          visual={<SeasonalityChart economics={f05Economics} repeatability={f05Repeatability} />}
          onEvidence={() => setSelectedEvidence(f05)}
        />

        <Chapter
          discovery={f06}
          index="06"
          category="Rank persistence"
          headline="The winners aren’t temporary."
          statistic={`${numberValue(emailFrequency.top_1)}/${periods}`}
          happened={<>Email ranked first in all {periods} observed months. Affiliate and SMS remained in the top three throughout the same period, while Google Display was bottom-ranked in all {periods} months.</>}
          matters="Persistent rank is stronger monitoring evidence than a single-period leaderboard, but rank alone discards magnitude and does not establish channel capacity."
          atlas="Use rank persistence as supporting evidence, not as a standalone reason to increase budget."
          atlasLabel="Decision implication"
          visual={<PersistenceChart discovery={f06} />}
          onEvidence={() => setSelectedEvidence(f06)}
        />

        <Epilogue discovery={f07} annual={f07Annual} portfolio={portfolioQuery.data} />
      </main>

      <EvidenceDrawer discovery={selectedEvidence} onClose={() => setSelectedEvidence(undefined)} />
    </div>
  );
}
