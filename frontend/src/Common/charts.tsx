import type { ReactNode } from 'react';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts';
import { axisTick, gridStroke, tooltipItemStyle, tooltipStyle, type LegendItem } from './chart';

export const Legend = ({ items }: { items: LegendItem[] }) => (
  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2">
    {items.map((i) => (
      <li key={i.label} className="flex items-center gap-2">
        <span className="size-2.5" style={{ background: i.color }} />
        {i.label}
        {i.value !== undefined && <span className="font-mono text-ink">{i.value}</span>}
      </li>
    ))}
  </ul>
);

export const Panel = ({ title, note, aside, className = '', children }: {
  title: string;
  note?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <section className={`card flex min-w-0 flex-col ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-6 pt-5">
      <div>
        <h2 className="text-base font-medium text-ink">{title}</h2>
        {note && <p className="mt-0.5 text-[13px] text-ink-3">{note}</p>}
      </div>
      {aside}
    </div>
    <div className="flex-1 p-6 pt-5">{children}</div>
  </section>
);

/** One block per person, filled when done */
export const BlockMeter = ({ done, total }: { done: number; total: number }) => (
  <div role="img" aria-label={`${done} of ${total}`} className="flex h-7 gap-0.5">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={`flex-1 ${i < done ? 'bg-chart-1' : 'bg-chart-0'}`} />
    ))}
  </div>
);

/** One square per task. Above 100 tasks a square stands for several */
export const Waffle = ({ items }: { items: Required<LegendItem>[] }) => {
  const total = items.reduce((sum, i) => sum + i.value, 0);
  const per = Math.max(1, Math.ceil(total / 100));
  const cells = items.flatMap((i) => Array.from({ length: Math.ceil(i.value / per) }, (_, n) => ({ ...i, key: `${i.label}${n}` })));
  const size = cells.length <= 20 ? 'size-10' : cells.length <= 50 ? 'size-6' : 'size-4';
  return (
    <div>
      <div className="flex flex-wrap gap-0.5">
        {cells.map((c) => (
          <span key={c.key} title={`${c.label}: ${c.value}`} className={size} style={{ background: c.color }} />
        ))}
      </div>
      <ul className="mt-5 divide-y divide-line">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-3 py-2 last:pb-0">
            <span className="size-2.5" style={{ background: i.color }} />
            <span className="flex-1 text-ink-2">{i.label}</span>
            <span className="font-mono text-ink tabular-nums">{i.value}</span>
          </li>
        ))}
      </ul>
      {per > 1 && <p className="mt-3 text-xs text-ink-3">1 square is {per} tasks</p>}
    </div>
  );
};

export const PercentRadar = ({ data }: { data: { label: string; percent: number }[] }) => (
  <ResponsiveContainer width="100%" height={300}>
    <RadarChart data={data} outerRadius="62%">
      <PolarGrid stroke={gridStroke} />
      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
      <PolarAngleAxis
        dataKey="label"
        tick={({ x, y, textAnchor, index }) => (
          <text x={x} y={Number(y) - (index === 0 ? 18 : 0)} textAnchor={textAnchor} fontSize={12} fill="var(--ink-2)">
            <tspan x={x}>{data[index].label}</tspan>
            <tspan x={x} dy={15} fill="var(--ink)" fontFamily={axisTick.fontFamily}>
              {data[index].percent}%
            </tspan>
          </text>
        )}
      />
      <Radar dataKey="percent" name="Checked" stroke="var(--chart-1)" strokeWidth={2} fill="var(--chart-1)" fillOpacity={0.18} isAnimationActive={false} />
      <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} formatter={(v) => `${v}%`} />
    </RadarChart>
  </ResponsiveContainer>
);
