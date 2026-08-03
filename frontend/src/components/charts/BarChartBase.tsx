import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  type TooltipProps,
} from 'recharts';
import { CHART_COLORS } from '@/lib/constants';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';

interface BarChartBaseProps {
  data: Record<string, unknown>[];
  xKey: string;
  valueKey: string;
  height?: number;
  yTickFormatter?: (value: number) => string;
  tooltipFormatter?: TooltipProps<ValueType, NameType>['formatter'];
  /** Optional per-bar colour function */
  barColor?: (entry: Record<string, unknown>, index: number) => string;
  barRadius?: number;
}

/**
 * Reusable horizontal/vertical bar chart wrapper.
 * Callers are responsible for supplying backend-sourced data only.
 */
export function BarChartBase({
  data,
  xKey,
  valueKey,
  height = 280,
  yTickFormatter = (v) => String(v),
  tooltipFormatter,
  barColor,
  barRadius = 4,
}: BarChartBaseProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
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
          cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
        />

        <Bar
          dataKey={valueKey}
          radius={[barRadius, barRadius, 0, 0]}
          maxBarSize={48}
        >
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={
                barColor
                  ? barColor(entry, index)
                  : CHART_COLORS.primary
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
