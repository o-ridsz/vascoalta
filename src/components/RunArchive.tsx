import { useEffect, useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import type { SavedRun } from '@/sim/types';
import { deleteRun, listRuns, saveRun } from '@/lib/supabase';
import { fmtPct } from '@/lib/format';

export function RunArchive({
  onSave,
  savePayload,
}: {
  onSave: () => void;
  savePayload: Omit<SavedRun, 'id' | 'created_at' | 'name'> | null;
}) {
  const [runs, setRuns] = useState<SavedRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const refresh = async () => {
    try {
      setRuns(await listRuns());
      setError(null);
    } catch {
      setError('Could not load the run archive.');
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSave = async () => {
    if (!savePayload) return;
    try {
      await saveRun({ ...savePayload, name: `Run ${new Date().toLocaleString()}` });
      await refresh();
    } catch {
      setError('Could not save this run.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRun(id);
      setRuns((r) => r.filter((x) => x.id !== id));
    } catch {
      setError('Could not delete this run.');
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-200">
          <Archive className="h-4 w-4 text-slate-400" />
          Run Archive
        </h3>
        <button
          onClick={handleSave}
          disabled={!savePayload}
          className="rounded-lg bg-sky-500/20 px-3 py-1 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/30 disabled:opacity-40"
        >
          Save current run
        </button>
      </div>

      {error && <p className="mb-2 text-xs text-red-400">{error}</p>}

      {!loaded ? (
        <p className="text-xs text-slate-500">Loading archive…</p>
      ) : runs.length === 0 ? (
        <p className="text-xs text-slate-500">
          No archived runs yet. Simulate, then archive the outcome for comparison.
        </p>
      ) : (
        <div className="max-h-64 space-y-1.5 overflow-y-auto">
          {runs.map((r) => (
            <div
              key={r.id}
              className="group flex items-center justify-between rounded-lg border border-slate-800/70 px-3 py-2 text-xs transition-colors hover:border-slate-700"
            >
              <div className="min-w-0">
                <div className="truncate text-slate-300">{r.name}</div>
                <div className="font-mono text-[11px] text-slate-500">
                  ${r.final_price.toFixed(2)} · dd {fmtPct(-r.peak_drawdown)} · {r.total_margin_calls} calls · cascade {r.max_cascade_depth} · HHI {r.hhi_final.toFixed(0)}
                </div>
              </div>
              <button
                onClick={() => void handleDelete(r.id)}
                className="ml-2 shrink-0 text-slate-600 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                aria-label="Delete run"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
