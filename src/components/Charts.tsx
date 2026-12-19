import { memo } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AgentSpec } from '@/sim/types';
import type { FlowPoint, PricePoint, Tick } from '@/sim/types';
import { fmtUnits, riskLevel } from '@/lib/format';

const AXIS = { stroke: '#475569', fontSize: 10 };
const GRID = '#1e293b';
const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 8,
  fontSize: 12,
};

function ChartFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide text-slate-200">{title}</h3>
        {subtitle && <span className="truncate text-xs text-slate-500">{subtitle}</span>}
      </div>
      <div className="h-48 sm:h-64">{children}</div>
    </div>
  );
}

export const PriceChart = memo(function PriceChart({ data }: { data: PricePoint[] }) {
  const empty = data.length === 0;
  const min = empty ? 0 : Math.min(...data.map((d) => Math.min(d.price, d.fair)));
  const max = empty ? 1 : Math.max(...data.map((d) => Math.max(d.price, d.fair)));
  return (
    <ChartFrame title="Price Discovery" subtitle="market vs. fundamental value">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="step" tick={AXIS} tickLine={false} />
          <YAxis
            tick={AXIS}
            tickLine={false}
            width={52}
            domain={[min * 0.98, max * 1.02]}
            tickFormatter={(v: number) => `${v.toFixed(0)}`}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelFormatter={(s) => `Tick ${s}`}
            formatter={(value, name) => [`${Number(value).toFixed(2)}`, name === 'price' ? 'Market' : 'Fair value']}
          />
          <Line type="monotone" dataKey="price" stroke="#38bdf8" dot={false} strokeWidth={2} isAnimationActive={false} />
          <Line type="monotone" dataKey="fair" stroke="#64748b" dot={false} strokeWidth={1} strokeDasharray="4 4" isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

export const DrawdownChart = memo(function DrawdownChart({ data }: { data: PricePoint[] }) {
  return (
    <ChartFrame title="Drawdown From Peak" subtitle="% below running high">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="dd" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f87171" stopOpacity={0.7} />
              <stop offset="100%" stopColor="#f87171" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="step" tick={AXIS} tickLine={false} />
          <YAxis tick={AXIS} tickLine={false} tickFormatter={(v: number) => `${v.toFixed(0)}%`} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelFormatter={(s) => `Tick ${s}`}
            formatter={(value) => [`${Number(value).toFixed(2)}%`, 'Drawdown']}
          />
          <Area type="monotone" dataKey="drawdown" stroke="#f87171" fill="url(#dd)" strokeWidth={1.5} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

function shortLabel(label: string): string {
  const map: Record<string, string> = {
    'Sovereign Wealth': 'Sovv.',
    'Trend Followers': 'Trend',
    'Market Makers': 'MktMk',
    'Retail Flow': 'Retail',
    'Hedge Funds': 'Hedge',
    'Index / Passive': 'Index',
  };
  return map[label] ?? label;
}

export const FlowChart = memo(function FlowChart({ data, specs, compact }: { data: FlowPoint[]; specs: AgentSpec[]; compact?: boolean }) {
  const legend = (
    <Legend
      wrapperStyle={{ fontSize: 10 }}
      iconSize={8}
      formatter={(value: React.ReactNode) => {
        const spec = specs.find((s) => s.type === value);
        return <span className="text-slate-400">{spec ? (compact ? shortLabel(spec.label) : spec.label) : String(value)}</span>;
      }}
    />
  );
  return (
    <ChartFrame title="Order Flow by Agent Class" subtitle="signed units per tick">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -16 }} stackOffset="sign">
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="step" tick={AXIS} tickLine={false} />
          <YAxis tick={AXIS} tickLine={false} tickFormatter={fmtUnits} width={54} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(s) => `Tick ${s}`} />
          {legend}
          {specs.map((s) => (
            <Bar key={s.type} dataKey={s.type} name={s.label} stackId="flow" fill={s.color} isAnimationActive={false} />
          ))}
          <ReferenceLine y={0} stroke="#475569" />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

export const LiquidityChart = memo(function LiquidityChart({ data }: { data: PricePoint[] }) {
  return (
    <ChartFrame title="Liquidity Depth" subtitle="units resting at best quotes">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.6} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
          <XAxis dataKey="step" tick={AXIS} tickLine={false} />
          <YAxis tick={AXIS} tickLine={false} tickFormatter={fmtUnits} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(s) => `Tick ${s}`} />
          <Area type="monotone" dataKey="liquidityDepth" name="Depth" stroke="#34d399" fill="url(#liq)" strokeWidth={1.5} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

export function AgentRoster({ specs, tick }: { specs: AgentSpec[]; tick: Tick }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="mb-3 text-sm font-semibold tracking-wide text-slate-200">Agent Population</h3>
      <div className="space-y-2.5">
        {specs.map((s) => {
          const flow = tick.flowByType[s.type] ?? 0;
          const maxFlow = Math.max(
            1,
            ...specs.map((x) => Math.abs(tick.flowByType[x.type] ?? 0)),
          );
          const intensity = Math.abs(flow) / maxFlow;
          return (
            <div key={s.type} className="group">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
                <span className={`font-mono ${flow > 0 ? 'text-emerald-400' : flow < 0 ? 'text-red-400' : 'text-slate-500'}`}>
                  {flow > 0 ? '+' : ''}{fmtUnits(flow)}
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded bg-slate-800">
                <div
                  className="h-full rounded transition-all duration-300"
                  style={{
                    width: `${intensity * 100}%`,
                    backgroundColor: flow >= 0 ? s.color : '#f87171',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HHIGauge({ tick }: { tick: Tick }) {
  const level = riskLevel(tick.hhi);
  const pct = Math.min(100, (tick.hhi / 4000) * 100);
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-1 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold tracking-wide text-slate-200">Leverage HHI</h3>
        <span className={`text-xs font-medium ${level.tone}`}>{level.label}</span>
      </div>
      <div className="font-mono text-3xl font-semibold text-slate-100">{tick.hhi.toFixed(0)}</div>
      <div className="mt-3 h-2 overflow-hidden rounded bg-slate-800">
        <div
          className="h-full rounded bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        Herfindahl index of leveraged exposure. Above 2,500, a single agent class' unwind can move the market.
      </p>
    </div>
  );
}
