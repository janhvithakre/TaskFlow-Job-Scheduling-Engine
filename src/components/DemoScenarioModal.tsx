import React, { useEffect } from 'react';
import { Layers, Play, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { DemoScenarioId } from '../types/taskflow';

interface DemoScenarioModalProps {
  open: boolean;
  onClose: () => void;
  onRunScenario: (scenario: DemoScenarioId) => void;
}

const SCENARIOS: Array<{
  id: DemoScenarioId;
  number: string;
  title: string;
  subtitle: string;
  details: string;
  workloadSummary: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'ecommerce-orders',
    number: '01',
    title: 'E-Commerce Order Processing',
    subtitle: 'Priority scheduling & FIFO tie-breaking',
    details:
      'Submits 6 deterministic synthetic jobs simultaneously across LOW, MEDIUM, HIGH, and CRITICAL priorities. CRITICAL checkout checks preempt lower-priority work, while equal HIGH orders preserve strict FIFO sequence order.',
    workloadSummary: '6 jobs · Mixed priorities · Deterministic preemption',
    icon: <Layers className="w-4 h-4 text-blue-600 dark:text-cyan-400" />,
  },
  {
    id: 'payment-recovery',
    number: '02',
    title: 'Payment Service Failure & Recovery',
    subtitle: 'Exponential backoff & retry exhaustion triage',
    details:
      'Injects controlled transient HTTP 503 failures on attempts 1 and 2 of a critical payment settlement job (1000ms -> 2000ms backoff) that recovers automatically on attempt 3, alongside an exhausted webhook job for manual retry triage.',
    workloadSummary: '3 jobs · Controlled 503 faults · Backoff recovery',
    icon: <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    id: 'batch-processing',
    number: '03',
    title: 'Batch Data Processing',
    subtitle: 'Bounded worker thread pool saturation',
    details:
      'Dispatches 10 synthetic ETL and file-validation partitions concurrently to visibly saturate the bounded worker pool, demonstrating controlled concurrency limits, queue draining, and live worker utilisation.',
    workloadSummary: '10 jobs · Bounded pool · Concurrent throughput',
    icon: <RefreshCw className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
  },
];

export const DemoScenarioModal: React.FC<DemoScenarioModalProps> = ({
  open,
  onClose,
  onRunScenario,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Run interactive demonstration scenario"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0B1528] border border-slate-200 dark:border-slate-800/90 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Run Interactive Demonstration Scenario
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Deterministic synthetic workloads — no external services are called.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close scenario launcher"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {SCENARIOS.map((sc) => (
            <div
              key={sc.id}
              className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {sc.icon}
                  <span className="font-mono font-medium">Scenario {sc.number}</span>
                  <span aria-hidden="true">·</span>
                  <span>{sc.subtitle}</span>
                </div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {sc.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {sc.details}
                </p>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-0.5">
                  {sc.workloadSummary}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onRunScenario(sc.id);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run Scenario
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
