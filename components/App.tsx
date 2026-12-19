import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BookOpen, LineChart, Settings, ShieldAlert } from 'lucide-react';
import {
  AgentRoster,
  DrawdownChart,
  FlowChart,
  HHIGauge,
  LiquidityChart,
  PriceChart,
} from '@/components/Charts';
import { AgentTable, MetricsGrid, ParamsPanel } from '@/components/Panels';
import { RunArchive } from '@/components/RunArchive';
import { AGENT_SPECS, DEFAULT_PARAMS, Simulation } from '@/sim/engine';
import type { Params, PricePoint, FlowPoint, Tick } from '@/sim/types';

const MAX_TICKS = 3000;

type View = 'sim' | 'book' | 'scenarios' | 'risk';

const NAV: { id: View; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'sim', label: 'Market', icon: LineChart },
  { id: 'book', label: 'Agents', icon: BookOpen },
  { id: 'scenarios', label: 'Scenarios', icon: Settings },
  { id: 'risk', label: 'Risk', icon: ShieldAlert },
];

function Disclaimer() {
  return (
    <p className="rounded-lg border border-slate-800/70 bg-slate-900/40 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
      For educational and simulation purposes only. Not financial or investment advice.
    </p>
  );
}

export default function App() {
  const simRef = useRef<Simulation | null>(null);
  if (simRef.current === null) simRef.current = new Simulation(DEFAULT_PARAMS);
  const timerRef = useRef<number | null>(null);

  const [view, setView] = useState<View>('sim');
  const [tick, setTick] = useState<Tick>(simRef.current.lastTick);
  const [priceData, setPriceData] = useState<PricePoint[]>([]);
  const [flowData, setFlowData] = useState<FlowPoint[]>([]);
  const [running, setRunning] = useState(true);
  const [params, setParams] = useState<Params>(DEFAULT_PARAMS);
  const [speed, setSpeed] = useState(300);
  const [agentsVersion, setAgentsVersion] = useState(0);

  const sync = useCallback(() => {
    const sim = simRef.current!;
    setTick({ ...sim.lastTick });
    setPriceData([...sim.priceSeries]);
    setFlowData([...sim.flowSeries]);
    setAgentsVersion((v) => v + 1);
  }, []);

  // Render throttle: the interval may tick faster than the UI can comfortably
  // redraw (4 charts x 240 points + 80 table rows). Repaint at most ~8/s.
  const lastRenderRef = useRef(0);
  const pendingRef = useRef(false);
  const throttledSync = useCallback(() => {
    if (pendingRef.current) return;
    const now = Date.now();
    const elapsed = now - lastRenderRef.current;
    if (elapsed >= 120) {
      lastRenderRef.current = now;
      sync();
    } else {
      pendingRef.current = true;
      window.setTimeout(() => {
        pendingRef.current = false;
        lastRenderRef.current = Date.now();
        sync();
      }, 120 - elapsed);
    }
  }, [sync]);

  // Slider changes apply live: the engine picks them up on the next tick, and
  // while paused we step once (debounced) so the charts react immediately.
  const paramTimer = useRef<number | null>(null);
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.params = { ...params };
    if (paramTimer.current !== null) window.clearTimeout(paramTimer.current);
    paramTimer.current = window.setTimeout(() => {
      const s = simRef.current;
      if (s && s.step < MAX_TICKS) {
        s.tick();
        sync();
      }
    }, 180);
    return () => {
      if (paramTimer.current !== null) {
        window.clearTimeout(paramTimer.current);
        paramTimer.current = null;
      }
    };
  }, [params, sync]);

  const stepSim = useCallback(() => {
    const sim = simRef.current!;
    if (sim.step >= MAX_TICKS) {
      setRunning(false);
      return;
    }
    sim.tick();
    throttledSync();
  }, [throttledSync]);

  useEffect(() => {
    if (!running) return;
    timerRef.current = window.setInterval(stepSim, speed);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running, speed, stepSim]);

  const handleReset = () => {
    setRunning(false);
    simRef.current = new Simulation({ ...params });
    setTick(simRef.current.lastTick);
    setPriceData([]);
    setFlowData([]);
    setAgentsVersion((v) => v + 1);
  };
  const handleShock = () => {
    const sim = simRef.current;
    if (!sim) return;
    // Positive magnitude = downward crash in the engine.
    sim.applyShock(params.shockMagnitude * 3);
    if (!running) stepSim();
  };

  const sim = simRef.current!;
  const summary = sim.summary();

  const savePayload = useMemo(
    () =>
      sim.step > 0
        ? {
            params: sim.params,
            steps: summary.steps,
            final_price: summary.finalPrice,
            peak_drawdown: summary.peakDrawdown,
            total_margin_calls: summary.totalCalls,
            max_cascade_depth: summary.maxCascade,
            hhi_final: summary.hhi,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick, sim, summary],
  );

  const controls = (
    <ParamsPanel
      params={params}
      setParams={setParams}
      running={running}
      onStart={() => setRunning(true)}
      onPause={() => setRunning(false)}
      onReset={handleReset}
      onShock={handleShock}
      speed={speed}
      setSpeed={setSpeed}
    />
  );

  const marketView = (
    <>
      <MetricsGrid tick={tick} totalCalls={summary.totalCalls} maxCascade={summary.maxCascade} />
      <PriceChart data={priceData} />
      <FlowChart data={flowData} specs={AGENT_SPECS} />
    </>
  );

  const bookView = (
    <>
      <AgentTable version={agentsVersion} agents={sim.agents} marginRequirement={params.marginRequirement} />
      <AgentRoster specs={AGENT_SPECS} tick={tick} />
    </>
  );

  const scenariosView = (
    <>
      {controls}
      <RunArchive onSave={() => {}} savePayload={savePayload} />
    </>
  );

  const riskView = (
    <>
      <HHIGauge tick={tick} />
      <DrawdownChart data={priceData} />
      <LiquidityChart data={priceData} />
      <div className="grid gap-3 sm:grid-cols-2">
        {AGENT_SPECS.map((s) => (
          <div key={s.type} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs leading-relaxed text-slate-500">
            <div className="mb-1 flex items-center gap-2 font-medium text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </div>
            {s.description}
          </div>
        ))}
      </div>
    </>
  );

  const viewContent =
    view === 'sim' ? marketView : view === 'book' ? bookView : view === 'scenarios' ? scenariosView : riskView;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-200">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15">
              <Activity className="h-4.5 w-4.5 text-sky-400" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-slate-100">
                Vascoalta
              </h1>
              <p className="truncate text-[11px] text-slate-500">
                Market simulation &amp; systemic risk engine
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs">
            <span
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
                running ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${running ? 'animate-pulse bg-emerald-400' : 'bg-slate-500'}`} />
              {running ? 'Live' : 'Idle'}
            </span>
            <span className="rounded-full bg-slate-800 px-2.5 py-1 font-mono text-slate-400">
              t{sim.step.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile: one view at a time driven by the bottom nav. Desktop: full dashboard. */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 pb-24 pt-4 sm:px-4 lg:px-6 lg:pb-8">
        <div className="space-y-4 lg:hidden">{viewContent}</div>

        <div className="hidden gap-4 lg:grid lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            {controls}
            <HHIGauge tick={tick} />
            <AgentRoster specs={AGENT_SPECS} tick={tick} />
            <RunArchive onSave={() => {}} savePayload={savePayload} />
          </div>
          <div className="space-y-4">
            <MetricsGrid tick={tick} totalCalls={summary.totalCalls} maxCascade={summary.maxCascade} />
            <div className="grid gap-4 xl:grid-cols-2">
              <PriceChart data={priceData} />
              <FlowChart data={flowData} specs={AGENT_SPECS} />
              <DrawdownChart data={priceData} />
              <LiquidityChart data={priceData} />
            </div>
            <AgentTable version={agentsVersion} agents={sim.agents} marginRequirement={params.marginRequirement} />
            <Disclaimer />
          </div>
        </div>

        <div className="mt-4 lg:hidden">
          <Disclaimer />
        </div>
      </main>

      {/* Bottom navigation: thumb-friendly, fixed, mobile only */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setView(id)}
              aria-current={view === id ? 'page' : undefined}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                view === id ? 'text-sky-400' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
              <span
                className={`h-0.5 w-8 rounded-full transition-colors ${view === id ? 'bg-sky-400' : 'bg-transparent'}`}
              />
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
