import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  Cpu,
  History,
  Info,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Moon,
  Play,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { demoEngine } from './engine/demoExecutionEngine';
import {
  BackendConnectionStatus,
  getConnectionStatus,
  probeBackendHealth,
  taskflowApi,
} from './services/taskflowApi';
import {
  CreateJobPayload,
  DashboardMetrics,
  DemoScenarioId,
  Job,
  JobExecution,
  NavPageId,
  RetryPolicy,
  TelemetryPoint,
  WorkerSnapshot,
} from './types/taskflow';
import { TaskFlowLogo } from './components/TaskFlowLogo';
import { DemoScenarioModal } from './components/DemoScenarioModal';
import { JobDetailDrawer } from './components/JobDetailDrawer';
const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })));
const CreateJobPage = lazy(() => import('./pages/CreateJobPage').then((module) => ({ default: module.CreateJobPage })));
const JobQueuePage = lazy(() => import('./pages/JobQueuePage').then((module) => ({ default: module.JobQueuePage })));
const ScheduledJobsPage = lazy(() => import('./pages/ScheduledJobsPage').then((module) => ({ default: module.ScheduledJobsPage })));
const ExecutionHistoryPage = lazy(() => import('./pages/ExecutionHistoryPage').then((module) => ({ default: module.ExecutionHistoryPage })));
const FailedJobsPage = lazy(() => import('./pages/FailedJobsPage').then((module) => ({ default: module.FailedJobsPage })));
const WorkerMonitoringPage = lazy(() => import('./pages/WorkerMonitoringPage').then((module) => ({ default: module.WorkerMonitoringPage })));
const RetryPoliciesPage = lazy(() => import('./pages/RetryPoliciesPage').then((module) => ({ default: module.RetryPoliciesPage })));
const PerformanceAnalyticsPage = lazy(() => import('./pages/PerformanceAnalyticsPage').then((module) => ({ default: module.PerformanceAnalyticsPage })));
const ApiDocumentationPage = lazy(() => import('./pages/ApiDocumentationPage').then((module) => ({ default: module.ApiDocumentationPage })));
const AboutProjectPage = lazy(() => import('./pages/AboutProjectPage').then((module) => ({ default: module.AboutProjectPage })));

interface NavItem {
  id: NavPageId;
  label: string;
  section: 'Operations' | 'Engine & Recovery' | 'Reference';
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', section: 'Operations', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'create-job', label: 'Create Job', section: 'Operations', icon: <PlusCircle className="w-4 h-4" /> },
  { id: 'job-queue', label: 'Job Queue', section: 'Operations', icon: <ListOrdered className="w-4 h-4" /> },
  { id: 'scheduled-jobs', label: 'Scheduled Jobs', section: 'Operations', icon: <CalendarClock className="w-4 h-4" /> },
  { id: 'execution-history', label: 'Execution History', section: 'Operations', icon: <History className="w-4 h-4" /> },
  { id: 'failed-jobs', label: 'Failed Jobs', section: 'Operations', icon: <AlertTriangle className="w-4 h-4" /> },
  { id: 'worker-monitoring', label: 'Worker Monitoring', section: 'Engine & Recovery', icon: <Cpu className="w-4 h-4" /> },
  { id: 'retry-policies', label: 'Retry Policies', section: 'Engine & Recovery', icon: <RefreshCw className="w-4 h-4" /> },
  { id: 'performance-analytics', label: 'Performance Analytics', section: 'Engine & Recovery', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'api-documentation', label: 'API Documentation', section: 'Reference', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'about-project', label: 'About Project', section: 'Reference', icon: <Info className="w-4 h-4" /> },
];

const NAV_SECTIONS: Array<NavItem['section']> = ['Operations', 'Engine & Recovery', 'Reference'];

interface LiveSnapshot {
  metrics: DashboardMetrics;
  jobs: Job[];
  executions: JobExecution[];
  workers: WorkerSnapshot[];
  retryPolicies: RetryPolicy[];
  telemetry: TelemetryPoint[];
}

function readSavedTheme(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem('taskflow-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore restricted storage inside preview iframes
  }
  return false;
}

function writeSavedTheme(dark: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('taskflow-theme', dark ? 'dark' : 'light');
    }
  } catch {
    // Ignore restricted storage inside preview iframes
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [isDark, setIsDark] = useState<boolean>(readSavedTheme);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [connection, setConnection] = useState<BackendConnectionStatus>(getConnectionStatus());
  const [toast, setToast] = useState<string | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveSnapshot | null>(null);
  const [liveDataError, setLiveDataError] = useState<string | null>(null);
  const [selectedLiveExecutions, setSelectedLiveExecutions] = useState<JobExecution[]>([]);

  const [, setVersion] = useState(0);

  // Sync dark mode class, dataset, and native colorScheme to <html> & body safely
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.style.colorScheme = isDark ? 'dark' : 'light';
    writeSavedTheme(isDark);
  }, [isDark]);

  // Automatically close mobile sidebar drawer when resizing to desktop (>= 768px) or pressing Escape
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    const handleViewportChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setMobileMenuOpen(false);
      }
    };
    handleViewportChange(mql);
    mql.addEventListener('change', handleViewportChange);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      mql.removeEventListener('change', handleViewportChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = demoEngine.subscribe(() => {
      setVersion((v) => v + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let disposed = false;
    let refreshing = false;

    const refreshLiveData = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const status = await probeBackendHealth();
        if (disposed) return;
        setConnection(status);
        if (status.mode !== 'LIVE_JAVA_BACKEND') {
          setLiveSnapshot(null);
          setLiveDataError(null);
          return;
        }

        const [metrics, jobPages, executions, workers, retryPolicies] = await Promise.all([
          taskflowApi.getMetrics(),
          Promise.all([0, 1, 2].map((page) => taskflowApi.listJobs({ page, size: 100 }))),
          taskflowApi.listExecutions(),
          taskflowApi.getWorkers(),
          taskflowApi.listRetryPolicies(),
        ]);
        if (disposed) return;
        const jobs = jobPages.flat();

        const timestamp = new Date();
        const telemetryPoint: TelemetryPoint = {
          timestamp: timestamp.toISOString(),
          timeLabel: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          queueDepth: metrics.pendingJobs,
          runningCount: metrics.runningJobs,
          completedTotal: metrics.successfulJobs,
          failedTotal: metrics.failedJobs,
          avgDurationMs: metrics.averageExecutionTimeMs,
          workerUtilisation: metrics.workerUtilisationPercent,
        };
        setLiveSnapshot((previous) => ({
          metrics,
          jobs,
          executions,
          workers,
          retryPolicies,
          telemetry: [...(previous?.telemetry ?? []), telemetryPoint].slice(-30),
        }));
        setLiveDataError(null);
      } catch (error) {
        if (!disposed) {
          setLiveDataError(error instanceof Error ? error.message : 'Unable to refresh live backend data.');
        }
      } finally {
        refreshing = false;
      }
    };

    void refreshLiveData();
    const intervalId = window.setInterval(() => void refreshLiveData(), 5000);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (connection.mode !== 'LIVE_JAVA_BACKEND' || !selectedJobId) {
      setSelectedLiveExecutions([]);
      return;
    }

    let disposed = false;
    setSelectedLiveExecutions([]);
    taskflowApi.getJobExecutions(selectedJobId).then((items) => {
      if (!disposed) setSelectedLiveExecutions(items);
    }).catch((error: unknown) => {
      if (!disposed) {
        setLiveDataError(error instanceof Error ? error.message : 'Unable to load job execution history.');
      }
    });
    return () => {
      disposed = true;
    };
  }, [connection.mode, liveSnapshot, selectedJobId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const metrics = liveSnapshot?.metrics ?? demoEngine.getMetrics();
  const jobs = liveSnapshot?.jobs ?? demoEngine.getQueueOrderedJobs();
  const executions = liveSnapshot?.executions ?? demoEngine.getExecutions();
  const workers = liveSnapshot?.workers ?? demoEngine.getWorkers();
  const maxWorkers = liveSnapshot?.metrics.maxWorkerThreads ?? demoEngine.getMaxWorkers();
  const retryPolicies = liveSnapshot?.retryPolicies ?? demoEngine.getRetryPolicies();
  const telemetry = liveSnapshot?.telemetry ?? demoEngine.getTelemetry();
  const alerts = connection.mode === 'LIVE_JAVA_BACKEND' ? [] : demoEngine.getRecentAlerts();

  const selectedJob = selectedJobId
    ? liveSnapshot
      ? liveSnapshot.jobs.find((job) => job.id === selectedJobId) ?? null
      : demoEngine.getJobById(selectedJobId) ?? null
    : null;
  const selectedJobExecutions = connection.mode === 'LIVE_JAVA_BACKEND'
    ? selectedLiveExecutions
    : selectedJob
      ? demoEngine.getExecutions(selectedJob.id)
      : [];

  const handleRunScenario = async (scenario: DemoScenarioId) => {
    try {
      const created = await taskflowApi.seedDemo(scenario);
      const labels: Record<DemoScenarioId, string> = {
        'ecommerce-orders': `Scenario 1 launched: ${created.length} priority-ordered e-commerce jobs enqueued`,
        'payment-recovery': `Scenario 2 launched: controlled payment failure & exponential backoff recovery active`,
        'batch-processing': `Scenario 3 launched: ${created.length} batch partitions dispatched to bounded worker pool`,
      };
      showToast(labels[scenario]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to launch demo scenario.');
    }
  };

  const handleCreateJob = async (payload: CreateJobPayload): Promise<Job> => {
    const job = await taskflowApi.createJob(payload);
    showToast(`Job "${job.name}" (${job.id}) submitted as ${job.status}.`);
    return job;
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      const job = await taskflowApi.cancelJob(jobId);
      showToast(`Cancelled job "${job.name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel job.');
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      const job = await taskflowApi.retryJob(jobId);
      showToast(`Re-queued "${job.name}" for manual execution.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to retry job.');
    }
  };

  const handleRetryAllFailed = async () => {
    if (connection.mode === 'LIVE_JAVA_BACKEND') {
      const failedJobs = jobs.filter((job) => job.status === 'FAILED' || job.status === 'CANCELLED');
      try {
        await Promise.all(failedJobs.map((job) => taskflowApi.retryJob(job.id)));
        showToast(`Re-queued ${failedJobs.length} failed/cancelled backend job${failedJobs.length === 1 ? '' : 's'}.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to retry failed backend jobs.');
      }
      return;
    }
    const count = demoEngine.retryAllFailed();
    showToast(`Re-queued ${count} failed job${count === 1 ? '' : 's'} into the priority queue.`);
  };

  const handleTriggerScheduledNow = async (jobId: string) => {
    try {
      const job = await taskflowApi.runScheduledJobNow(jobId);
      showToast(`Promoted "${job.name}" to immediate queue.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to trigger job.');
    }
  };

  const handleUpdatePolicy = async (policy: RetryPolicy) => {
    try {
      await taskflowApi.updateRetryPolicy(policy);
      showToast(`Updated retry policy "${policy.name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update retry policy.');
      throw err;
    }
  };

  const handleResetDemo = () => {
    demoEngine.resetDemoData();
    setSelectedJobId(null);
    showToast('Reset demonstration state to clean initial seed.');
  };

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#091224] text-slate-300 border-r border-slate-800/90 select-none">
      {/* Brand Lockup */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <TaskFlowLogo />
        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section}>
            <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-500">
              {section}
            </div>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const isActive = activePage === item.id;
                const badgeCount =
                  item.id === 'failed-jobs' && metrics.failedJobs > 0
                    ? metrics.failedJobs
                    : item.id === 'scheduled-jobs' && metrics.scheduledJobs > 0
                    ? metrics.scheduledJobs
                    : item.id === 'job-queue' && metrics.runningJobs + metrics.pendingJobs > 0
                    ? metrics.runningJobs + metrics.pendingJobs
                    : null;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#152544] text-white'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={isActive ? 'text-cyan-400' : 'text-slate-500'}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount !== null && (
                        <span
                          className={`font-mono tabular-nums text-[11px] ${
                            item.id === 'failed-jobs'
                              ? 'text-red-400'
                              : isActive
                              ? 'text-cyan-300'
                              : 'text-slate-500'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Quiet Mode Summary & Reset Action */}
      <div className="p-4 border-t border-slate-800/80 space-y-2.5 text-[11px]">
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center gap-1.5 truncate">
            <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">
              {connection.mode === 'LIVE_JAVA_BACKEND' ? 'Java API Mode' : 'Frontend Demo'}
            </span>
          </span>
          <span className="font-mono tabular-nums text-slate-300 shrink-0">
            {metrics.activeWorkerThreads}/{metrics.maxWorkerThreads} active
          </span>
        </div>
        {connection.mode !== 'LIVE_JAVA_BACKEND' && (
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Demo Data
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen flex bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100 transition-colors duration-150">
        {/* Permanently Docked Desktop Sidebar (>= 768px) — zero overlay, never blocks main content */}
        <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 shrink-0 sticky top-0 h-screen z-20">
          {renderSidebarContent(false)}
        </aside>

        {/* Collapsible Mobile Sidebar Drawer (strictly < 768px) */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
              {renderSidebarContent(true)}
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 relative z-10">
          {/* Top Bar Contract: Breadcrumb on Left, Concise Actions on Right */}
          <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/95 dark:bg-[#0A1326]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-4 transition-colors duration-150">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                  TaskFlow
                </span>
                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">
                  {activeNavMeta.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-pressed={isDark}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#0F1B33] text-xs font-medium text-slate-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-[#162544] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
                <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                Run Demo
              </button>
            </div>
          </header>

          {/* Active Page Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto min-w-0">
            {connection.mode === 'LIVE_JAVA_BACKEND' && !liveSnapshot && !liveDataError && (
              <div role="status" className="mb-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                Connected to the Java backend. Loading live jobs, metrics, workers, executions, and retry policies…
              </div>
            )}
            {liveDataError && connection.mode === 'LIVE_JAVA_BACKEND' && (
              <div role="alert" className="mb-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                Live backend data could not be refreshed: {liveDataError}
              </div>
            )}
            <Suspense fallback={<div className="text-xs text-slate-500 dark:text-slate-400" role="status">Loading workspace…</div>}>
            {activePage === 'overview' && (
              <OverviewPage
                metrics={metrics}
                jobs={jobs}
                executions={executions}
                workers={workers}
                telemetry={telemetry}
                alerts={alerts}
                connection={connection}
                isDark={isDark}
                onNavigate={setActivePage}
                onRunScenario={handleRunScenario}
                onSelectJob={(job) => setSelectedJobId(job.id)}
                onRetryJob={handleRetryJob}
              />
            )}

            {activePage === 'create-job' && (
              <CreateJobPage
                retryPolicies={retryPolicies}
                onCreateJob={handleCreateJob}
                onNavigateQueue={() => setActivePage('job-queue')}
              />
            )}

            {activePage === 'job-queue' && (
              <JobQueuePage
                jobs={jobs}
                onSelectJob={(job) => setSelectedJobId(job.id)}
                onCancelJob={handleCancelJob}
                onRetryJob={handleRetryJob}
              />
            )}

            {activePage === 'scheduled-jobs' && (
              <ScheduledJobsPage
                jobs={jobs}
                onTriggerNow={handleTriggerScheduledNow}
                onCancelJob={handleCancelJob}
                onSelectJob={(job) => setSelectedJobId(job.id)}
                onQuickSchedule={handleCreateJob}
              />
            )}

            {activePage === 'execution-history' && (
              <ExecutionHistoryPage
                executions={executions}
                jobs={jobs}
                onSelectJob={(job) => setSelectedJobId(job.id)}
              />
            )}

            {activePage === 'failed-jobs' && (
              <FailedJobsPage
                jobs={jobs}
                onRetryJob={handleRetryJob}
                onRetryAllFailed={handleRetryAllFailed}
                onSelectJob={(job) => setSelectedJobId(job.id)}
                onRunFailureDemo={handleRunScenario}
              />
            )}

            {activePage === 'worker-monitoring' && (
              <WorkerMonitoringPage
                workers={workers}
                maxWorkers={maxWorkers}
                jobs={jobs}
                isDark={isDark}
                liveMode={connection.mode === 'LIVE_JAVA_BACKEND'}
                onChangeMaxWorkers={(count) => demoEngine.setMaxWorkers(count)}
                onSimulateRestart={() => demoEngine.simulateRestartRecovery()}
                onRunBatchDemo={handleRunScenario}
                onSelectJob={(job) => setSelectedJobId(job.id)}
              />
            )}

            {activePage === 'retry-policies' && (
              <RetryPoliciesPage
                policies={retryPolicies}
                isDark={isDark}
                onUpdatePolicy={handleUpdatePolicy}
              />
            )}

            {activePage === 'performance-analytics' && (
              <PerformanceAnalyticsPage jobs={jobs} executions={executions} isDark={isDark} />
            )}

            {activePage === 'api-documentation' && (
              <ApiDocumentationPage sampleJob={jobs[0]} />
            )}

            {activePage === 'about-project' && <AboutProjectPage />}
            </Suspense>
          </main>
        </div>

        {/* Interactive Demo Scenario Launcher Modal */}
        <DemoScenarioModal
          open={demoModalOpen}
          onClose={() => setDemoModalOpen(false)}
          onRunScenario={handleRunScenario}
        />

        {/* Job Detail & Execution Attempt Drawer */}
        <JobDetailDrawer
          job={selectedJob}
          executions={selectedJobExecutions}
          onClose={() => setSelectedJobId(null)}
          onCancel={handleCancelJob}
          onRetry={handleRetryJob}
        />

        {/* Subtle Action Feedback Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-lg bg-[#091224] text-slate-100 border border-cyan-500/30 shadow-lg text-xs flex items-center gap-3"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
