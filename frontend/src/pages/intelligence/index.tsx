import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  Circle,
  CircleAlert,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAggregatesV2,
  useDataQualityV2,
  useDiscoveriesV2,
  useEvidenceWeightedPortfolio,
} from '@/hooks/useExecutiveAnswer';
import {
  useTrustEvidenceV2,
  useTrustModelValidation,
} from '@/hooks/useTrustAtlas';
import { formatExecutiveCurrency } from '@/lib/executiveFormatters';
import { selectAtlasPlanPrimaryEvidence } from '@/lib/atlasPlanEvidence';
import type { Discovery } from '@/types/executive';
import type {
  TrustEvidenceV2,
  TrustModelValidation,
} from '@/types/trust';

const sectionClass = 'border-t border-[#DCE5E0] py-11 md:py-14';

type EvidenceFilter =
  | 'all'
  | 'derived'
  | 'modeled'
  | 'high'
  | 'moderate'
  | 'limited';

interface EvidenceRecord extends TrustEvidenceV2 {
  title: string;
  plainClaim: string;
  decisionArea: string;
  statistics?: unknown;
  detailedValidation?: unknown;
  assumptions: string[];
  wouldChangeIf: string[];
}

const EVIDENCE_TITLES: Record<string, string> = {
  F01: 'Allocation contribution',
  F02: 'Cross-channel economics',
  F03: 'Search timing',
  F04: 'Meta spend regime',
  F05: 'Portfolio seasonality',
  F06: 'Performance over time',
  F07: 'Structural topline',
  M01: 'Model validation',
  I01: 'Profit input requirement',
};

const EVIDENCE_AREAS: Record<string, string> = {
  F01: 'Allocation',
  F02: 'Allocation',
  F03: 'Timing',
  F04: 'Spend regime',
  F05: 'Seasonality',
  F06: 'Allocation',
  F07: 'Portfolio context',
  M01: 'Validation',
  I01: 'Profit context',
};

function classificationLabel(value: string) {
  if (value === 'cmo_input') return 'Input requirement';
  return value.replaceAll('_', ' ');
}

function strengthLabel(value: string) {
  if (value === 'low') return 'Limited evidence';
  if (value === 'business_input_required') return 'Input required';
  return `${value} evidence`;
}

function plainClaim(item: TrustEvidenceV2, discovery?: Discovery) {
  if (item.id === 'F02') {
    return 'Channel returns differ materially across the portfolio.';
  }
  if (item.id === 'F06') {
    const monthly = discovery?.evidence.monthly_rank_frequency;
    if (monthly && typeof monthly === 'object' && !Array.isArray(monthly)) {
      const email = monthly.Email;
      const display = monthly['Google Display'];
      if (
        email &&
        typeof email === 'object' &&
        !Array.isArray(email) &&
        display &&
        typeof display === 'object' &&
        !Array.isArray(display) &&
        email.top_1 === 36 &&
        display.bottom_1 === 36
      ) {
        return 'Email ranked first across all 36 observed months, while Google Display remained bottom-ranked.';
      }
    }
    return 'Strong and weak channel rankings persisted across the observed period.';
  }
  if (item.id === 'M01') {
    return 'The model was tested on later periods against a simpler channel-efficiency baseline.';
  }
  if (item.id === 'I01') {
    return 'Contribution margin is required before profit-level marketing ROI can be modeled.';
  }
  return item.claim;
}

function modelStatistics(validation?: TrustModelValidation) {
  if (!validation) return undefined;
  return {
    validation_status: validation.validation_status,
    average_mape_improvement_percentage_points:
      validation.average_mape_improvement_percentage_points,
    temporal_folds: validation.folds.map((fold) => ({
      trained_through: fold.train_through_year,
      tested_on: fold.validation_year,
      outcomes: fold.outcomes,
    })),
  };
}

function mergeEvidence(
  evidence: TrustEvidenceV2[],
  discoveries: Discovery[],
  validation?: TrustModelValidation,
): EvidenceRecord[] {
  const discoveriesById = new Map(discoveries.map((item) => [item.id, item]));
  return evidence.map((item) => {
    const discovery = discoveriesById.get(item.id);
    return {
      ...item,
      title: EVIDENCE_TITLES[item.id] ?? item.scope,
      plainClaim: plainClaim(item, discovery),
      decisionArea: EVIDENCE_AREAS[item.id] ?? 'Portfolio context',
      statistics:
        item.id === 'M01'
          ? modelStatistics(validation) ?? item.validation
          : discovery?.evidence,
      detailedValidation:
        item.id === 'M01'
          ? modelStatistics(validation) ?? item.validation
          : discovery?.validation ?? item.validation,
      assumptions: discovery?.assumptions ?? [],
      wouldChangeIf:
        discovery?.would_change_if ??
        (item.id === 'M01'
          ? [
              'Later-period testing no longer improves on the simple channel-efficiency baseline.',
            ]
          : item.id === 'I01'
            ? ['A contribution margin is supplied by the business.']
            : []),
      limitations: discovery?.limitations ?? item.limitations,
    };
  });
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function humanizeKey(value: string) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatEvidenceNumber(value: number, label = '') {
  const normalized = label.toLowerCase();
  if (
    normalized.includes('percent') ||
    normalized.includes('share') ||
    normalized.includes('mape') ||
    normalized === 'ctr' ||
    normalized === 'cvr'
  ) {
    return `${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`;
  }
  if (normalized.includes('roas') || normalized.includes('ratio')) {
    return `${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}×`;
  }
  if (
    ['spend', 'revenue', 'cpc', 'cpa', 'cac', 'aov', 'cost'].some((term) =>
      normalized.includes(term),
    )
  ) {
    return formatExecutiveCurrency(value);
  }
  return value.toLocaleString('en-IN', {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  });
}

function EvidenceValue({ value, label = '' }: { value: unknown; label?: string }) {
  if (value === null || value === undefined) {
    return <span className="text-[#69746F]">Not recorded</span>;
  }
  if (typeof value === 'number') return <>{formatEvidenceNumber(value, label)}</>;
  if (typeof value === 'boolean') return <>{value ? 'Yes' : 'No'}</>;
  if (typeof value === 'string') return <>{humanizeKey(value)}</>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-[#69746F]">None recorded</span>;
    return (
      <div className="space-y-3">
        {value.map((item, index) => (
          <div key={index} className="border border-[#E2E8E4] bg-[#FAFBFA] p-3">
            <EvidenceValue value={item} />
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === 'object') {
    return (
      <dl className="grid gap-3 sm:grid-cols-2">
        {Object.entries(value as Record<string, unknown>).map(([key, item]) => (
          <div key={key} className="min-w-0 border-b border-[#E7ECE9] pb-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
              {humanizeKey(key)}
            </dt>
            <dd className="mt-1 break-words text-sm font-medium leading-6 text-[#17211E]">
              <EvidenceValue value={item} label={key} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return <>{String(value)}</>;
}

function LoadingPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-10 xl:px-14">
      <div className="max-w-4xl space-y-4">
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <Skeleton className="mt-9 h-28 w-full" />
      <Skeleton className="mt-12 h-[460px] w-full" />
    </div>
  );
}

function UnavailablePanel({
  title,
  retry,
}: {
  title: string;
  retry?: () => void;
}) {
  return (
    <div className="border border-[#E3C9BE] bg-[#FFF8F5] p-5" role="status">
      <CircleAlert className="h-5 w-5 text-[#9A4F32]" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-[#17211E]">{title}</p>
      {retry && (
        <button
          type="button"
          onClick={retry}
          className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#8D452D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A4F32]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
        </button>
      )}
    </div>
  );
}

function DrawerSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-[#E2E8E4] py-5 last:border-0">
      <h3 className="text-xs font-bold uppercase tracking-[0.11em] text-[#69746F]">
        {label}
      </h3>
      <div className="mt-3 text-sm leading-6 text-[#34423E]">{children}</div>
    </section>
  );
}

function EvidenceDrawer({
  record,
  onClose,
}: {
  record?: EvidenceRecord;
  onClose: () => void;
}) {
  return (
    <Sheet open={Boolean(record)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-[#DCE5E0] bg-white p-0 text-[#17211E] [&>button]:hidden sm:w-[46vw] sm:max-w-[660px]">
        {record && (
          <>
            <SheetHeader className="sticky top-0 z-10 border-b border-[#DCE5E0] bg-white px-6 py-6 pr-28 text-left sm:px-7">
              <SheetClose className="absolute right-6 top-6 border border-[#BFD7CC] px-3 py-2 text-xs font-semibold text-[#07584B] hover:bg-[#E8F4ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
                Close
              </SheetClose>
              <p className="font-mono text-xs font-bold text-[#0B6F5D]">{record.id}</p>
              <SheetTitle className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.03em]">
                {record.title}
              </SheetTitle>
              <SheetDescription className="mt-2 text-sm leading-6 text-[#52605A]">
                {record.plainClaim}
              </SheetDescription>
            </SheetHeader>
            <div className="px-6 pb-8 sm:px-7">
              <DrawerSection label="Claim">{record.claim}</DrawerSection>
              <div className="grid grid-cols-2 gap-5 border-b border-[#E2E8E4] py-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">Classification</p>
                  <p className="mt-2 text-sm font-semibold capitalize">{classificationLabel(record.classification)}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#69746F]">Evidence strength</p>
                  <p className="mt-2 text-sm font-semibold capitalize">{strengthLabel(record.evidence_strength)}</p>
                </div>
              </div>
              <DrawerSection label="Decision support category">{record.decisionArea}</DrawerSection>
              <DrawerSection label="Method">{record.method}</DrawerSection>
              <DrawerSection label="Sample / period">{record.scope}</DrawerSection>
              {record.statistics !== undefined && (
                <DrawerSection label="Key statistics"><EvidenceValue value={record.statistics} /></DrawerSection>
              )}
              {record.detailedValidation !== undefined && (
                <DrawerSection label="Validation"><EvidenceValue value={record.detailedValidation} /></DrawerSection>
              )}
              {record.assumptions.length > 0 && (
                <DrawerSection label="Assumptions">
                  <ul className="space-y-2">{record.assumptions.map((item) => <li key={item}>• {item}</li>)}</ul>
                </DrawerSection>
              )}
              <DrawerSection label="Limitations">
                <ul className="space-y-2">{record.limitations.map((item) => <li key={item}>• {item}</li>)}</ul>
              </DrawerSection>
              <DrawerSection label="What would change the conclusion">
                {record.wouldChangeIf.length > 0 ? (
                  <ul className="space-y-2">{record.wouldChangeIf.map((item) => <li key={item}>• {item}</li>)}</ul>
                ) : (
                  <p>No explicit change condition is recorded.</p>
                )}
              </DrawerSection>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AuditContext({
  start,
  end,
  rows,
  observedMonths,
  channels,
  evidenceCount,
  validation,
}: {
  start?: string;
  end?: string;
  rows?: number;
  observedMonths?: number;
  channels?: number;
  evidenceCount?: number;
  validation?: TrustModelValidation;
}) {
  const items = [
    start && end
      ? { label: 'Data coverage', value: `${formatDate(start)}–${formatDate(end)}` }
      : undefined,
    rows !== undefined
      ? { label: 'Records', value: `${rows.toLocaleString('en-IN')} channel-day records` }
      : undefined,
    observedMonths !== undefined
      ? { label: 'Observed period', value: `${observedMonths} months` }
      : undefined,
    channels !== undefined ? { label: 'Channels', value: String(channels) } : undefined,
    evidenceCount !== undefined
      ? { label: 'Evidence library', value: `${evidenceCount} records` }
      : undefined,
    validation?.folds.length
      ? { label: 'Validation', value: `${validation.folds.length} later-period holdouts` }
      : undefined,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  return (
    <section className="border-y border-[#DCE5E0] py-5" aria-labelledby="audit-context-title">
      <p id="audit-context-title" className="text-xs font-bold uppercase tracking-[0.13em] text-[#52605A]">Audit context</p>
      <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {items.map((item) => (
          <div key={item.label} className="border-l border-[#CAD6D0] pl-3">
            <dt className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#69746F]">{item.label}</dt>
            <dd className="mt-1 text-sm font-semibold leading-5 text-[#17211E]">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function EvidenceNode({
  record,
  active,
  onActivate,
  onInspect,
}: {
  record: EvidenceRecord;
  active: boolean;
  onActivate: () => void;
  onInspect: () => void;
}) {
  return (
    <article
      className={`flex h-full flex-col border bg-white p-5 transition-[border-color,opacity] duration-200 motion-reduce:transition-none ${
        active ? 'border-[#0B6F5D]' : 'border-[#DCE5E0] opacity-75'
      }`}
      onMouseEnter={onActivate}
      onFocus={onActivate}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-xs font-bold text-[#0B6F5D]">{record.id}</p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#69746F]">
          {classificationLabel(record.classification)} · {strengthLabel(record.evidence_strength)}
        </p>
      </div>
      <h3 className="mt-4 text-lg font-semibold leading-6 text-[#17211E]">{record.title}</h3>
      <p className="mt-3 flex-1 text-sm leading-6 text-[#52605A]">{record.plainClaim}</p>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.09em] text-[#0B6F5D]">Supports {record.decisionArea}</p>
      <button
        type="button"
        onClick={onInspect}
        className="mt-4 inline-flex items-center gap-1 self-start text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]"
      >
        Inspect evidence <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </article>
  );
}

function EvidenceChain({
  primary,
  observedMonths,
  channelCount,
  budget,
  activeId,
  onActivate,
  onInspect,
}: {
  primary: EvidenceRecord[];
  observedMonths?: number;
  channelCount?: number;
  budget?: number;
  activeId?: string;
  onActivate: (id: string) => void;
  onInspect: (record: EvidenceRecord) => void;
}) {
  const complete = primary.length === 3;
  return (
    <section className={sectionClass} aria-labelledby="evidence-chain-title">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">How the recommendation was built</p>
      <h2 id="evidence-chain-title" className="mt-3 max-w-4xl text-3xl font-semibold leading-tight tracking-[-0.025em] text-[#17211E] md:text-[38px]">
        Evidence supports the recommendation and makes the reasoning traceable.
      </h2>
      <p className="mt-4 max-w-3xl text-[15px] leading-6 text-[#52605A]">
        These are the primary evidence records currently linked to the ATLAS Recommended Mix.
      </p>

      <p className="sr-only">
        Data Foundation supports F02, F06 and M01. These records support the ATLAS Recommended Mix within the model’s stated limits.
      </p>
      <div className="mt-9">
        <article className="mx-auto max-w-3xl border border-[#B9CBC4] bg-white p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#52605A]">Data foundation</p>
          <p className="mt-2 text-lg font-semibold text-[#17211E]">
            {observedMonths && channelCount
              ? `${observedMonths} observed months of daily channel-level marketing records across ${channelCount} channels.`
              : 'Verified daily channel-level marketing records.'}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#69746F]">Spend · Attributed revenue · Impressions · Clicks · Conversions · New customers</p>
          <Link to="/analysis" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
            Review discoveries <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </article>
        <div className="mx-auto flex h-10 w-fit flex-col items-center justify-center text-[#7E9A8F]" aria-hidden="true"><ArrowDown className="h-5 w-5" /></div>

        {complete ? (
          <div className="grid gap-4 lg:grid-cols-3">
            {primary.map((record) => (
              <EvidenceNode
                key={record.id}
                record={record}
                active={!activeId || activeId === record.id}
                onActivate={() => onActivate(record.id)}
                onInspect={() => onInspect(record)}
              />
            ))}
          </div>
        ) : (
          <p className="border border-dashed border-[#B9CBC4] p-5 text-center text-sm text-[#69746F]">Primary evidence mapping unavailable.</p>
        )}

        <div className="relative mx-auto flex h-14 items-center justify-center" aria-hidden="true">
          <div className="absolute inset-y-0 w-px bg-[#83AE9E]" />
          <span className="relative bg-[#F6F8F7] px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B6F5D]">Supports</span>
        </div>
        <article className="mx-auto max-w-3xl border border-[#82B7A5] bg-[#EAF5EF] p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.13em] text-[#0B6F5D]">ATLAS Recommended Mix</p>
          <p className="mt-3 text-lg font-semibold leading-7 text-[#17211E]">The recommendation combines the available historical evidence within the model’s defined limits.</p>
          <p className="mt-2 text-sm text-[#52605A]">{budget ? `${formatExecutiveCurrency(budget)} monthly budget` : 'Monthly budget'} · {channelCount ?? '—'} channels</p>
          <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2">
            <Link to="/" className="text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Open in Budget Lab →</Link>
            <Link to="/forecast" className="text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Compare in Scenario Lab →</Link>
          </div>
        </article>
      </div>
    </section>
  );
}

function TrustChecks({
  validationMethod,
  coverageReady,
}: {
  validationMethod?: string;
  coverageReady: boolean;
}) {
  const checks = [
    {
      title: 'Data coverage',
      body: coverageReady
        ? 'The analysis uses the verified historical period and all available channels rather than one selected campaign or isolated month.'
        : 'Verified data-coverage detail is currently unavailable.',
    },
    {
      title: 'Consistency over time',
      body: 'ATLAS checks whether important patterns persist across time instead of relying on one unusually strong period.',
    },
    {
      title: 'Out-of-time testing',
      body: validationMethod
        ? 'Model performance is checked on later data that was not used in fitting.'
        : 'Later-period validation detail is currently unavailable.',
    },
    {
      title: 'Claim classification',
      body: 'Every evidence record is labelled as observed, derived or modeled, with visible evidence strength, limitations and conditions that could change the conclusion.',
    },
  ];
  return (
    <section className={sectionClass}>
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Trust checks</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">Four checks behind the recommendation.</h2>
      <div className="mt-9 grid gap-px overflow-hidden border border-[#DCE5E0] bg-[#DCE5E0] md:grid-cols-2 xl:grid-cols-4">
        {checks.map((check, index) => (
          <article key={check.title} className="bg-white p-5 md:p-6">
            <p className="font-mono text-xs text-[#0B6F5D]">{String(index + 1).padStart(2, '0')}</p>
            <h3 className="mt-3 text-base font-semibold text-[#17211E]">{check.title}</h3>
            <p className="mt-3 text-sm leading-6 text-[#52605A]">{check.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function recordMatchesFilter(record: EvidenceRecord, filter: EvidenceFilter) {
  if (filter === 'all') return true;
  if (filter === 'derived' || filter === 'modeled') return record.classification === filter;
  if (filter === 'limited') return record.evidence_strength === 'low';
  return record.evidence_strength === filter;
}

function EvidenceLibrary({
  records,
  loading,
  error,
  retry,
  open,
  onOpenChange,
  onInspect,
}: {
  records: EvidenceRecord[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInspect: (record: EvidenceRecord) => void;
}) {
  const [filter, setFilter] = useState<EvidenceFilter>('all');
  const filterOptions: Array<{ key: EvidenceFilter; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'derived', label: 'Derived' },
    { key: 'modeled', label: 'Modeled' },
    { key: 'high', label: 'High' },
    { key: 'moderate', label: 'Moderate' },
    { key: 'limited', label: 'Limited' },
  ];
  const availableFilters = filterOptions.filter(
    (option) => option.key === 'all' || records.some((record) => recordMatchesFilter(record, option.key)),
  );
  const filtered = records.filter((record) => recordMatchesFilter(record, filter));

  return (
    <section id="evidence-library" className={`${sectionClass} scroll-mt-28`}>
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Inspect the audit trail</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">Review the complete evidence record.</h2>
          <p className="mt-4 max-w-3xl text-[15px] leading-6 text-[#52605A]">The evidence library contains the findings, methods, periods, statistics and limitations used across ATLAS.</p>
        </div>
        {!loading && !error && <p className="font-mono text-sm text-[#52605A]">{records.length} evidence records</p>}
      </div>

      {loading ? (
        <Skeleton className="mt-8 h-20 w-full" />
      ) : error ? (
        <div className="mt-8"><UnavailablePanel title="Evidence library is currently unavailable." retry={retry} /></div>
      ) : (
        <div className="mt-8 border border-[#DCE5E0] bg-white">
          <button
            type="button"
            onClick={() => onOpenChange(!open)}
            aria-expanded={open}
            className="flex min-h-16 w-full items-center justify-between gap-4 px-5 text-left text-sm font-semibold text-[#17211E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B6F5D] md:px-6"
          >
            <span>{open ? 'Hide evidence library' : `Inspect all ${records.length} evidence records`}</span>
            <ChevronDown className={`h-5 w-5 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {open && (
            <div className="border-t border-[#DCE5E0] px-5 pb-5 md:px-6 md:pb-6">
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-5" role="group" aria-label="Filter evidence records">
                {availableFilters.map((option) => {
                  const count = records.filter((record) => recordMatchesFilter(record, option.key)).length;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setFilter(option.key)}
                      aria-pressed={filter === option.key}
                      className={`shrink-0 border px-3 py-2 text-xs font-semibold uppercase tracking-[0.07em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] ${
                        filter === option.key ? 'border-[#0B6F5D] bg-[#EAF5EF] text-[#07584B]' : 'border-[#CAD6D0] text-[#52605A]'
                      }`}
                    >
                      {option.label} · {count}
                    </button>
                  );
                })}
              </div>
              <p className="sr-only" aria-live="polite">{filtered.length} evidence records shown.</p>
              <div className="border-t border-[#DCE5E0]">
                {filtered.map((record) => (
                  <article key={record.id} className="grid gap-3 border-b border-[#E2E8E4] py-5 md:grid-cols-[5rem_1fr_12rem] md:items-start">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#0B6F5D]">{record.id}</p>
                      <p className="mt-1 text-[11px] font-semibold capitalize text-[#69746F]">{classificationLabel(record.classification)}</p>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h3 className="text-base font-semibold text-[#17211E]">{record.title}</h3>
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0B6F5D]">{record.decisionArea}</span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-[#52605A]">{record.plainClaim}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold capitalize text-[#69746F]">{strengthLabel(record.evidence_strength)}</p>
                      <button type="button" onClick={() => onInspect(record)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">
                        Inspect evidence <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ModelBoundaries() {
  const boundaries = [
    ['Cause and effect', 'Historical association does not prove that additional spend will cause the same result.'],
    ['Profit-level evaluation', 'Attributed revenue is not profit. Contribution margin, media costs and other relevant operating costs are required to evaluate profit-level ROI.'],
    ['Capacity', 'Strong historical performance does not prove that a channel can absorb unlimited additional spend.'],
    ['Unobserved business reality', 'The dataset does not include every commercial commitment, internal policy, audience limit or strategic priority.'],
  ];
  return (
    <section className={sectionClass}>
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Model boundaries</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#17211E] md:text-[38px]">What the evidence cannot prove.</h2>
      <div className="mt-9 grid gap-px overflow-hidden border border-[#DCE5E0] bg-[#DCE5E0] sm:grid-cols-2">
        {boundaries.map(([title, body]) => (
          <article key={title} className="bg-white p-5 md:p-6">
            <h3 className="text-sm font-bold uppercase tracking-[0.09em] text-[#52605A]">{title}</h3>
            <p className="mt-3 text-sm leading-6 text-[#34423E]">{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function BusinessChecks() {
  const checks = [
    {
      title: 'Email capacity',
      question: 'Can the available audience, sending frequency and deliverability support the recommended Email allocation?',
      context: 'Historical performance does not establish unlimited reachable audience or sending capacity.',
    },
    {
      title: 'SMS capacity',
      question: 'Is there enough consented and reachable audience to support the recommended SMS volume?',
      context: 'The dataset does not contain the complete consent base, reachable audience or operational send limits.',
    },
    {
      title: 'Minimum channel commitments',
      question: 'Are there contractual, strategic or operational minimum spends that the allocation must preserve?',
      context: 'These commitments are not present in the historical performance data.',
    },
    {
      title: 'Channel concentration limits',
      question: 'Is leadership comfortable placing this share of the ₹50L monthly budget in the largest channels?',
      context: 'The model evaluates measured performance, but leadership owns the final concentration policy.',
    },
  ];
  return (
    <section className={sectionClass}>
      <div className="border border-[#D9BE84] bg-[#FFF9ED] p-6 md:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#80601A]">Business checks before approval</p>
        <h2 className="mt-3 max-w-4xl text-3xl font-semibold leading-tight tracking-[-0.025em] text-[#17211E] md:text-[38px]">The model cannot see every operating limit.</h2>
        <p className="mt-4 max-w-3xl text-[15px] leading-6 text-[#6F5B37]">Before acting on the ATLAS recommendation, leadership should confirm the business realities that are not available in the historical dataset.</p>
        <div className="mt-7 grid gap-px overflow-hidden border border-[#E4D4AF] bg-[#E4D4AF] md:grid-cols-2">
          {checks.map((check, index) => (
            <article key={check.title} className="grid gap-3 bg-[#FFFDF7] p-5 md:grid-cols-[2.5rem_1fr]">
              <p className="font-mono text-xs text-[#80601A]">{String(index + 1).padStart(2, '0')}</p>
              <div>
                <h3 className="text-sm font-semibold text-[#17211E]">{check.title}</h3>
                <p className="mt-2 text-sm font-medium leading-6 text-[#34423E]">{check.question}</p>
                <p className="mt-2 text-sm leading-6 text-[#6F5B37]">{check.context}</p>
              </div>
            </article>
          ))}
        </div>
        <Link to="/" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Review and adjust the allocation in Budget Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
      </div>
    </section>
  );
}

function DecisionOwnership({
  evidenceReady,
  validationReady,
  onInspectEvidence,
}: {
  evidenceReady: boolean;
  validationReady: boolean;
  onInspectEvidence: () => void;
}) {
  const checklist = [
    {
      title: 'Evidence traceable',
      status: evidenceReady ? 'Documented' : 'Unavailable',
      body: 'Primary findings are linked to the recommendation.',
      documented: evidenceReady,
    },
    {
      title: 'Model tested over time',
      status: validationReady ? 'Documented' : 'Unavailable',
      body: 'Later-period validation is available for inspection.',
      documented: validationReady,
    },
    {
      title: 'Limitations visible',
      status: 'Documented',
      body: 'Causality, profit, capacity and missing business context are clearly stated.',
      documented: true,
    },
    {
      title: 'Business checks identified',
      status: 'Leadership review required',
      body: 'The operating questions leadership should confirm are listed, but they have not been completed or approved inside ATLAS.',
      documented: false,
      reviewRequired: true,
    },
  ];
  return (
    <section className={`${sectionClass} pb-12 md:pb-14`}>
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Decision ownership</p>
          <h2 className="mt-3 max-w-4xl text-3xl font-semibold leading-tight tracking-[-0.025em] text-[#17211E] md:text-[38px]">ATLAS makes the reasoning visible.<br />Leadership owns the decision.</h2>
          <p className="mt-5 max-w-3xl text-base leading-7 text-[#52605A]">The recommendation is traceable, the model checks are documented, the limitations are explicit, and the final operating judgment remains with leadership.</p>
        </div>
        <ol className="border-t border-[#DCE5E0]">
          {checklist.map((item) => (
            <li key={item.title} className="grid grid-cols-[auto_1fr] gap-x-3 border-b border-[#DCE5E0] py-4 text-[#17211E]">
              {item.reviewRequired ? (
                <CircleAlert className="mt-0.5 h-5 w-5 text-[#69746F]" aria-label="Leadership review required" />
              ) : item.documented ? (
                <Check className="mt-0.5 h-5 w-5 text-[#0B6F5D]" aria-label="Documented" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 text-[#69746F]" aria-label="Unavailable" />
              )}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-sm font-semibold">{item.title}</span>
                  <span className={`text-[11px] font-bold uppercase tracking-[0.08em] ${item.reviewRequired ? 'text-[#69746F]' : item.documented ? 'text-[#07584B]' : 'text-[#69746F]'}`}>{item.status}</span>
                </div>
                <p className="mt-1 text-sm font-normal leading-5 text-[#52605A]">{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="button" onClick={onInspectEvidence} className="inline-flex min-h-11 items-center gap-2 bg-[#0B6F5D] px-4 text-sm font-semibold text-white hover:bg-[#07584B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D] focus-visible:ring-offset-2">Inspect all evidence <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
        <Link to="/" className="text-sm font-semibold text-[#07584B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Review and adjust the allocation in Budget Lab →</Link>
        <Link to="/forecast" className="text-sm font-semibold text-[#34423E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Compare alternatives in Scenario Lab →</Link>
        <Link to="/reports" className="text-sm font-semibold text-[#34423E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6F5D]">Open Executive Brief →</Link>
      </div>
    </section>
  );
}

export default function IntelligencePage() {
  const evidenceQuery = useTrustEvidenceV2();
  const discoveriesQuery = useDiscoveriesV2();
  const validationQuery = useTrustModelValidation();
  const dataQualityQuery = useDataQualityV2();
  const aggregatesQuery = useAggregatesV2();
  const portfolioQuery = useEvidenceWeightedPortfolio();
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceRecord>();
  const [activeEvidenceId, setActiveEvidenceId] = useState<string>('F02');
  const [libraryOpen, setLibraryOpen] = useState(false);

  const allLoading = [
    evidenceQuery,
    discoveriesQuery,
    validationQuery,
    dataQualityQuery,
    aggregatesQuery,
    portfolioQuery,
  ].every((query) => query.isLoading);
  const records = useMemo(
    () =>
      mergeEvidence(
        evidenceQuery.data ?? [],
        discoveriesQuery.data ?? [],
        validationQuery.data,
      ),
    [discoveriesQuery.data, evidenceQuery.data, validationQuery.data],
  );
  const portfolio = portfolioQuery.data;
  const dataQuality = dataQualityQuery.data;
  const primaryRaw = portfolio
    ? selectAtlasPlanPrimaryEvidence(
        evidenceQuery.data ?? [],
        portfolio.applicable_evidence_ids,
      )
    : [];
  const primary = primaryRaw
    .map((item) => records.find((record) => record.id === item.id))
    .filter((record): record is EvidenceRecord => Boolean(record));
  const observedMonths = useMemo(
    () =>
      new Set(
        (aggregatesQuery.data?.monthly ?? [])
          .map((row) => row.period)
          .filter((period): period is string => Boolean(period)),
      ).size || undefined,
    [aggregatesQuery.data?.monthly],
  );

  function inspectAllEvidence() {
    setLibraryOpen(true);
    window.requestAnimationFrame(() => {
      document.getElementById('evidence-library')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (allLoading) return <LoadingPage />;

  return (
    <div className="bg-[#F6F8F7]">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 xl:px-14">
        <header className="py-10 md:py-12" aria-labelledby="page-title">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B6F5D]">Why Trust ATLAS?</p>
          <h1 id="page-title" className="mt-4 max-w-5xl text-[40px] font-semibold leading-[1.04] tracking-[-0.038em] text-[#17211E] md:text-[48px]">Trace the recommendation from data to decision.</h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-[#52605A]">Inspect the data coverage, evidence records, model checks, limitations and business checks behind the ATLAS recommendation.</p>
          <div className="mt-7 border-l-2 border-[#0B6F5D] bg-[#EAF5EF] px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-[#0B6F5D]">Recommendation under review</p>
            <p className="mt-2 text-base font-semibold text-[#17211E]">ATLAS Recommended Mix · {portfolio ? formatExecutiveCurrency(portfolio.total_budget) : 'Monthly budget'} · {portfolio?.channels.length ?? '—'} channels</p>
            <p className="mt-1 text-sm leading-6 text-[#52605A]">The data-backed starting allocation generated from historical channel performance and ATLAS model evidence.</p>
          </div>
        </header>

        <AuditContext
          start={dataQuality?.date_range.start}
          end={dataQuality?.date_range.end}
          rows={dataQuality?.rows}
          observedMonths={observedMonths}
          channels={dataQuality?.channels.length}
          evidenceCount={evidenceQuery.data?.length}
          validation={validationQuery.data}
        />

        <EvidenceChain
          primary={primary}
          observedMonths={observedMonths}
          channelCount={dataQuality?.channels.length ?? portfolio?.channels.length}
          budget={portfolio?.total_budget}
          activeId={activeEvidenceId}
          onActivate={setActiveEvidenceId}
          onInspect={setSelectedEvidence}
        />

        <TrustChecks
          validationMethod={validationQuery.data?.method}
          coverageReady={Boolean(dataQuality && dataQuality.status === 'pass')}
        />

        <EvidenceLibrary
          records={records}
          loading={evidenceQuery.isLoading || discoveriesQuery.isLoading || validationQuery.isLoading}
          error={evidenceQuery.isError}
          retry={() => {
            void evidenceQuery.refetch();
            void discoveriesQuery.refetch();
            void validationQuery.refetch();
          }}
          open={libraryOpen}
          onOpenChange={setLibraryOpen}
          onInspect={setSelectedEvidence}
        />

        <ModelBoundaries />
        <BusinessChecks />
        <DecisionOwnership
          evidenceReady={primary.length === 3 && records.length > 0}
          validationReady={Boolean(validationQuery.data?.model_validated)}
          onInspectEvidence={inspectAllEvidence}
        />
      </div>
      <EvidenceDrawer record={selectedEvidence} onClose={() => setSelectedEvidence(undefined)} />
    </div>
  );
}
