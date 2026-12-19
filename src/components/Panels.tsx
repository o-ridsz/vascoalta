import { useState } from 'react';
import { AlertTriangle, Gauge, Scale, Waves, Zap } from 'lucide-react';
import type { Agent, Params, Tick } from '@/sim/types';
import { fmtPct, fmtUnits } from '@/lib/format';

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'text-slate-100',
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition-colors hover:border-slate-700">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className={`mt-1.5 font-mono text-xl font-semibold sm:text-2xl ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function MetricsGrid({ tick, totalCalls, maxCascade }: { tick: Tick; totalCalls: number; maxCascade: number }) {
  const ddTone = tick.drawdown > 10 ? 'text-red-400' : tick.drawdown > 5 ? 'text-amber-400' : 'text-slate-100';
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <MetricCard
        icon={Gauge}
        label="Last Price"
        value={`$${tick.price.toFixed(2)}`}
        sub={`fair $${tick.fairValue.toFixed(2)}`}
        tone={tick.price >= tick.fairValue ? 'text-emerald-400' : 'text-red-400'}
      />
      <MetricCard
        icon={Waves}
        label="Drawdown"
        value={fmtPct(-tick.drawdown)}
        sub="from running peak"
        tone={ddTone}
      />
      <MetricCard
        icon={Scale}
        label="Spread"
        value={`${tick.spread.toFixed(2)}%`}
        sub={`depth ${fmtUnits(tick.liquidityDepth)}`}
      />
      <MetricCard
        icon={AlertTriangle}
        label="Margin Calls"
        value={totalCalls.toLocaleString()}
        sub={maxCascade > 0 ? `cascade depth ${maxCascade}` : 'no cascade yet'}
        tone={totalCalls > 0 ? 'text-amber-400' : 'text-slate-100'}
      />
      <MetricCard
        icon={Zap}
        label="Tick Volume"
        value={fmtUnits(tick.volume)}
        sub={`net flow ${fmtUnits(tick.netFlow)}`}
      />
    </div>
  );
}

export function AgentTable({
  agents,
  marginRequirement,
  version,
}: {
  agents: Agent[];
  marginRequirement: number;
  version: number;
}) {
  const [filter, setFilter] = useState<string>('all');
  const types = ['all', ...Array.from(new Set(agents.map((a) => a.type)))];
  const shown = filter === 'all' ? agents : agents.filter((a) => a.type === filter);
  void version; // changing prop forces row re-render without remounting this component

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-wide text-slate-200">Agent Ledger</h3>
        <div className="flex flex-wrap gap-1">
          {types.map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                filter === t
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {t === 'all' ? 'All' : t.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>
      <div className="min-w-0 overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="sticky top-0 bg-slate-900 text-slate-500">
            <tr>
              <th className="py-1.5 pr-3 font-medium">ID</th>
              <th className="py-1.5 pr-3 font-medium">Class</th>
              <th className="py-1.5 pr-3 text-right font-medium">Equity</th>
              <th className="py-1.5 pr-3 text-right font-medium">Position</th>
              <th className="py-1.5 pr-3 text-right font-medium">Lev</th>
              <th className="py-1.5 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => {
              const status = a.marginCalled
                ? <span className="text-red-400">liquidated</span>
                : a.position === 0
                  ? <span className="text-slate-500">flat</span>
                  : <span className="text-emerald-400">active</span>;
              return (
                <tr key={a.id} className="border-t border-slate-800/60 hover:bg-slate-800/30">
                  <td className="py-1.5 pr-3 font-mono text-slate-400">#{a.id}</td>
                  <td className="py-1.5 pr-3 text-slate-300">{a.type.replace('_', ' ')}</td>
                  <td className="py-1.5 pr-3 text-right font-mono text-slate-300">{fmtUnits(a.capital)}</td>
                  <td className={`py-1.5 pr-3 text-right font-mono ${a.position > 0 ? 'text-emerald-400' : a.position < 0 ? 'text-red-400' : 'text-slate-500'}`}>
                    {a.position === 0 ? '—' : fmtUnits(Math.abs(a.position)) + (a.position > 0 ? ' L' : ' S')}
                  </td>
                  <td className="py-1.5 pr-3 text-right font-mono text-slate-400">{a.leverage.toFixed(1)}x</td>
                  <td className="py-1.5 text-right">{status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Maintenance margin {(marginRequirement * 100).toFixed(0)}%. Agents falling below it face automated margin calls.
      </p>
    </div>
  );
}

export function ParamsPanel({
  params,
  setParams,
  running,
  onStart,
  onPause,
  onReset,
  onShock,
  speed,
  setSpeed,
}: {
  params: Params;
  setParams: (p: Params) => void;
  running: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onShock: () => void;
  speed: number;
  setSpeed: (n: number) => void;
}) {
  const sliders: { key: keyof Params; label: string; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
    { key: 'volatility', label: 'Volatility', min: 0.05, max: 1, step: 0.05, fmt: (v) => v.toFixed(2) },
    { key: 'trendStrength', label: 'Macro Drift', min: -1, max: 1, step: 0.1, fmt: (v) => v.toFixed(1) },
    { key: 'liquidity', label: 'Liquidity', min: 0.1, max: 1, step: 0.05, fmt: (v) => v.toFixed(2) },
    { key: 'shockMagnitude', label: 'Shock Size', min: 0.5, max: 15, step: 0.5, fmt: (v) => `${v.toFixed(1)}%` },
    { key: 'shockProbability', label: 'Shock Freq', min: 0, max: 0.1, step: 0.005, fmt: (v) => `${(v * 100).toFixed(1)}%` },
    { key: 'marginRequirement', label: 'Margin Req', min: 0.03, max: 0.5, step: 0.01, fmt: (v) => `${(v * 100).toFixed(0)}%` },
    { key: 'contagion', label: 'Contagion', min: 0, max: 1, step: 0.05, fmt: (v) => v.toFixed(2) },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="mb-3 text-sm font-semibold tracking-wide text-slate-200">Scenario Controls</h3>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          onClick={running ? onPause : onStart}
          className={`min-h-[44px] rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
            running
              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
              : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
          }`}
        >
          {running ? 'Pause' : 'Run'}
        </button>
        <button
          onClick={onShock}
          className="min-h-[44px] rounded-lg bg-red-500/20 px-3 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/30"
        >
          Inject Shock
        </button>
        <button
          onClick={onReset}
          className="min-h-[44px] rounded-lg border border-slate-700 px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-slate-800"
        >
          Reset
        </button>
        <div className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-700 px-3 py-2">
          <span className="text-xs text-slate-400">Speed</span>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="bg-transparent text-xs text-slate-200 outline-none"
          >
            <option className="bg-slate-900" value={600}>0.5x</option>
            <option className="bg-slate-900" value={300}>1x</option>
            <option className="bg-slate-900" value={120}>2.5x</option>
            <option className="bg-slate-900" value={40}>Fast</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {sliders.map((s) => (
          <div key={s.key}>
            <div className="flex items-center justify-between text-xs">
              <label className="text-slate-400">{s.label}</label>
              <span className="font-mono text-slate-300">{s.fmt(params[s.key])}</span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={params[s.key]}
              onChange={(e) => setParams({ ...params, [s.key]: Number(e.target.value) })}
              className="mt-2 h-6 w-full accent-sky-500"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
