import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import { cn } from '@/lib/utils';

const THEMES = { light: '', dark: '.dark' } as const;

export type ChartConfig = Record<string, {
  label?: React.ReactNode;
  icon?: React.ComponentType;
  color?: string;
  theme?: Record<keyof typeof THEMES, string>;
}>;

const ChartContext = React.createContext<ChartConfig | null>(null);

function useChartConfig() {
  const config = React.useContext(ChartContext);
  if (!config) throw new Error('Chart components must be used within ChartContainer.');
  return config;
}

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => (
  <style dangerouslySetInnerHTML={{ __html: Object.entries(THEMES).map(([theme, selector]) => `${selector} [data-chart=${id}] {${Object.entries(config).map(([key, item]) => `--color-${key}:${item.theme?.[theme as keyof typeof THEMES] ?? item.color ?? 'currentColor'};`).join('')}}`).join('') }} />
);

const ChartContainer = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'> & { config: ChartConfig; children: React.ReactNode }>(({ id, className, children, config, ...props }, ref) => {
  const generated = React.useId().replace(/:/g, '');
  const chartId = `chart-${id ?? generated}`;
  return <ChartContext.Provider value={config}><div ref={ref} data-chart={chartId} className={cn('flex aspect-video justify-center text-xs', className)} {...props}><ChartStyle id={chartId} config={config} /><RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer></div></ChartContext.Provider>;
});
ChartContainer.displayName = 'ChartContainer';

const ChartTooltip = RechartsPrimitive.Tooltip;
type TooltipRow = { name?: string; value?: string | number; dataKey?: string; color?: string; payload?: Record<string, unknown> };
const ChartTooltipContent = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'> & { active?: boolean; payload?: TooltipRow[]; label?: string | number; hideLabel?: boolean; hideIndicator?: boolean; formatter?: (value: string | number, name: string, item: TooltipRow, index: number, payload: Record<string, unknown>) => React.ReactNode }>(({ active, payload, label, hideLabel, formatter, className, ...props }, ref) => {
  const config = useChartConfig();
  if (!active || !payload?.length) return null;
  return <div ref={ref} className={cn('grid min-w-36 gap-1 rounded-lg border border-border bg-background px-3 py-2 text-xs shadow-xl', className)} {...props}>{!hideLabel && label !== undefined && <p className="font-medium">{label}</p>}{payload.map((item, index) => <div key={`${item.dataKey ?? item.name ?? index}`} className="flex justify-between gap-4 text-muted-foreground"><span>{config[item.dataKey ?? item.name ?? '']?.label ?? item.name}</span><span className="font-mono text-foreground">{formatter && item.value !== undefined && item.name ? formatter(item.value, item.name, item, index, item.payload ?? {}) : item.value?.toLocaleString()}</span></div>)}</div>;
});
ChartTooltipContent.displayName = 'ChartTooltipContent';

const ChartLegend = RechartsPrimitive.Legend;
const ChartLegendContent = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'> & { payload?: TooltipRow[]; verticalAlign?: 'top' | 'bottom'; hideIcon?: boolean; nameKey?: string }>(({ payload, className, ...props }, ref) => {
  const config = useChartConfig();
  if (!payload?.length) return null;
  return <div ref={ref} className={cn('flex flex-wrap items-center justify-center gap-4 text-xs', className)} {...props}>{payload.map((item, index) => <span key={`${item.dataKey ?? item.name ?? index}`} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ backgroundColor: item.color }} />{config[item.dataKey ?? item.name ?? '']?.label ?? item.name}</span>)}</div>;
});
ChartLegendContent.displayName = 'ChartLegendContent';

export { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle };
