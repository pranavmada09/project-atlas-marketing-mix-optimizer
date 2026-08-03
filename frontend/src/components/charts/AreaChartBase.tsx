import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  type TooltipProps,
} from 'recharts';
import { CHART_COLORS } from '@/lib/constants';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';

interface DataSeries {
  key: string;
  label: string;
  color?: string;
  /** Gradient fill ID — must be unique per chart instance on the page */
  gradientId?: string;
}

interface AreaChartBaseProps {
  data: Record<string, unknown>[];
  xKey: string;
  series: DataSeries[];
  height?: number;
  yTickFormatter?: (value: number) => string;
  tooltipFormatter?: TooltipProps<ValueType, NameType>['formatter'];
  xTickFormatter?: (value: string) => string;
}

const DEFAULT_COLORS = [
  CHART_COLORS.primary,
  CHART_COLORS.muted,
  CHART_COLORS.secondary,
];

/**
 * Reusable area chart wrapper built on Recharts.
 * Callers provide data and series config; this component owns the rendering contract.
 * All data must originate from FastAPI — no transformations happen here.
 */
export function AreaChartBase({
  data,
  xKey,
  series,
  height = 280,
  yTickFormatter = (v) => String(v),
  tooltipFormatter,
  xTickFormatter,
}: AreaChartBaseProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => {
            const gradId = s.gradientId ?? `grad-${s.key}-${i}`;
            const color = s.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length];
            return (
              <linearGradient key={gradId} id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            );
          })}
        </defs>

        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="hsl(var(--border))"
        />

        <XAxis
          dataKey={xKey}
          tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          tickMargin={10}
          axisLine={false}
          tickLine={false}
          tickFormatter={xTickFormatter}
        />

        <YAxis
          tickFormatter={yTickFormatter}
          tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
          axisLine={false}
          tickLine={false}
          width={56}
        />

        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            borderColor: 'hsl(var(--border))',
            borderRadius: '8px',
            fontSize: '12px',
          }}
          itemStyle={{ color: 'hsl(var(--foreground))' }}
          labelStyle={{
            color: 'hsl(var(--muted-foreground))',
            marginBottom: '4px',
            fontWeight: 600,
          }}
          formatter={tooltipFormatter}
        />

        {series.map((s, i) => {
          const gradId = s.gradientId ?? `grad-${s.key}-${i}`;
          const color = s.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length];
          return (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={color}
              strokeWidth={1.5}
              fill={`url(#${gradId})`}
              fillOpacity={1}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}
