import { useEffect, useState, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Play, Square, Pause, RotateCcw, Clock,
  History, ChevronDown, ChevronUp, Coffee,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { timeLogsApi } from '../../api/timeLogs';
import { tasksApi } from '../../api/tasks';
import { QUERY_KEYS } from '../../lib/queryClient';
import { useTimerStore } from '../../stores/timerStore';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { formatSeconds, formatDateTime, getApiMessage, extractApiErrors } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';
import type { TimerEligibleTask } from '../../types/task';

// ── Zod schema ────────────────────────────────────────────────────────────────
const workCommitSchema = z.object({
  work_description: z.string().min(20, 'Minimum 20 characters').max(2000),
  progress_percentage: z.number().int().min(0).max(100),
  blockers: z.string().max(2000).optional().default(''),
  next_work_plan: z.string().min(10, 'Minimum 10 characters').max(1000),
});
type WorkCommitForm = z.infer<typeof workCommitSchema>;

const HEARTBEAT_INTERVAL = 30_000;   // 30 s
const IDLE_THRESHOLD    = 3 * 60;    // 3 min — auto-pause on no activity
const IDLE_WARN_AT      = 2 * 60;    // warn at 2 min

// ── Status badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;
  const map: Record<string, { label: string; cls: string; dot: string }> = {
    running: { label: 'Running',  cls: 'text-green-600',  dot: 'bg-green-500 animate-pulse' },
    paused:  { label: 'Paused',   cls: 'text-yellow-600', dot: 'bg-yellow-400' },
    stopped: { label: 'Stopped',  cls: 'text-gray-400',   dot: 'bg-gray-300' },
  };
  const s = map[status] ?? map.stopped;
  return (
    <div className="flex items-center justify-center gap-2">
      <span className={`w-2 h-2 rounded-full ${s.dot}`} />
      <span className={`text-xs font-semibold uppercase tracking-wide ${s.cls}`}>{s.label}</span>
    </div>
  );
}

// ── Task session history panel ────────────────────────────────────────────────
function TaskHistory({ taskId }: { taskId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: QUERY_KEYS.taskTimerHistory(taskId),
    queryFn: async () => {
      const res = await timeLogsApi.getTaskSessions(taskId);
      return res.data.data;
    },
    enabled: !!taskId,
  });

  if (isLoading) return <Spinner size="sm" />;
  if (!data) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-600">All Sessions</span>
        <span className="text-xs font-semibold text-primary-600">
          Total net: {data.total_net_hours.toFixed(2)}h
        </span>
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {data.sessions.map((s, i) => (
          <div key={s.id} className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-gray-50 text-xs">
            <span className="text-gray-500">Session {i + 1}</span>
            <span className="text-gray-400">{formatDateTime(s.start_time)}</span>
            <span className="font-medium text-gray-700">
              {s.net_seconds != null ? formatSeconds(s.net_seconds) : '—'}
            </span>
            {s.total_paused_seconds != null && s.total_paused_seconds > 0 && (
              <span className="text-yellow-500 flex items-center gap-1">
                <Coffee size={10} /> {formatSeconds(s.total_paused_seconds)} paused
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function TimerPage() {
  const qc = useQueryClient();
  const {
    activeTimeLog, elapsedSeconds, isRunning, isPaused, status,
    setActiveTimeLog, setElapsedSeconds, setStatus, reset, touchHeartbeat,
  } = useTimerStore();

  const [selectedTask, setSelectedTask] = useState('');
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pauseNote, setPauseNote] = useState('');
  const [idleWarning, setIdleWarning] = useState(false);
  const [idleCountdown, setIdleCountdown] = useState(IDLE_THRESHOLD);
  const idleRef = useRef(0);

  // ── Fetch active timer on mount ──────────────────────────────────────────
  const { isLoading: loadingActive } = useQuery({
    queryKey: QUERY_KEYS.activeTimer,
    queryFn: async () => {
      const res = await timeLogsApi.getActive();
      const tl = res.data.data;
      if (tl && tl.is_active) {
        setActiveTimeLog(tl);
        const net = tl.net_seconds ?? Math.floor(
          (Date.now() - new Date(tl.start_time).getTime()) / 1000
          - (tl.total_paused_seconds ?? 0)
        );
        setElapsedSeconds(Math.max(0, net));
        if (!tl.status) setStatus('running');
      }
      return tl;
    },
  });

  // ── Fetch timer-eligible tasks ────────────────────────────────────────────
  const { data: eligibleData, refetch: refetchEligible } = useQuery({
    queryKey: [...QUERY_KEYS.myTasks, 'timer-eligible'],
    queryFn: () => tasksApi.timerEligible(),
  });

  const timerEligibleTasks: TimerEligibleTask[] = eligibleData ?? [];
  const canStartTasks = timerEligibleTasks.filter((t) => t.can_start_timer && !t.has_active_timer);
  const hasActiveTimerTasks = timerEligibleTasks.filter((t) => t.has_active_timer);

  // ── Bootstrap active state from timerEligible if getActive() missed it ───
  // If eligible tasks show a running timer but the store has no activeTimeLog,
  // synthesise the active state so the UI shows Pause/Stop immediately.
  useEffect(() => {
    if (activeTimeLog) return; // already set by getActive()
    const running = hasActiveTimerTasks.find((t) => !t.active_timer?.is_paused);
    const paused  = hasActiveTimerTasks.find((t) => t.active_timer?.is_paused);
    const active  = running ?? paused;
    if (!active?.active_timer) return;

    // Create a minimal TimeLog from the eligible task data
    const synthetic = {
      id: active.active_timer.time_log_id,
      task_id: active.id,
      task_title: active.title,
      employee_id: '',
      start_time: new Date(Date.now() - active.active_timer.elapsed_seconds * 1000).toISOString(),
      is_active: true,
      status: active.active_timer.is_paused ? 'paused' as const : 'running' as const,
    };
    setActiveTimeLog(synthetic);
    setElapsedSeconds(active.active_timer.elapsed_seconds);
    setStatus(synthetic.status);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligibleData]);

  // ── Derive timer state early (needed by effects below) ───────────────────
  const _isActive = isRunning || isPaused || (!!activeTimeLog && activeTimeLog.is_active);
  const _timerIsPaused = isPaused || activeTimeLog?.status === 'paused';
  const _timerIsRunning = _isActive && !_timerIsPaused;

  // ── Local tick (fallback — WebSocket is primary) ─────────────────────────
  useEffect(() => {
    if (!_timerIsRunning) return;
    const interval = setInterval(() => {
      useTimerStore.getState().incrementElapsed();
      idleRef.current += 1;

      // Warn at 2 min
      if (idleRef.current >= IDLE_WARN_AT && !idleWarning) {
        setIdleWarning(true);
      }
      if (idleRef.current >= IDLE_WARN_AT) {
        setIdleCountdown(Math.max(0, IDLE_THRESHOLD - idleRef.current));
      }

      // Auto-pause at 3 min
      if (idleRef.current >= IDLE_THRESHOLD) {
        clearInterval(interval);
        timeLogsApi.pause('idle', 'Auto-paused due to inactivity').then((res) => {
          const tl = res.data.data;
          if (tl) setActiveTimeLog(tl);
          setStatus('paused');
          setIdleWarning(false);
          idleRef.current = 0;
          toast('Timer auto-paused — no activity for 3 minutes', { icon: '⏸' });
        }).catch(() => {
          // If pause API fails, just update local state
          setStatus('paused');
          setIdleWarning(false);
          idleRef.current = 0;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_timerIsRunning]);

  // ── Heartbeat every 30 s ─────────────────────────────────────────────────
  useEffect(() => {
    if (!_timerIsRunning) return;
    const send = async () => {
      try {
        await timeLogsApi.heartbeat();
        touchHeartbeat();
      } catch {
        // silent — backend Celery will catch stale heartbeats
      }
    };
    send();
    const hb = setInterval(send, HEARTBEAT_INTERVAL);
    return () => clearInterval(hb);
  }, [_timerIsRunning, touchHeartbeat]);

  // ── Reset idle counter on any user interaction ───────────────────────────
  const resetIdle = useCallback(() => {
    idleRef.current = 0;
    setIdleCountdown(IDLE_THRESHOLD);
    if (idleWarning) setIdleWarning(false);
  }, [idleWarning]);

  useEffect(() => {
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((e) => window.addEventListener(e, resetIdle, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, resetIdle));
  }, [resetIdle]);

  // ── Mutations ────────────────────────────────────────────────────────────
  const startTimer = useMutation({
    mutationFn: () => timeLogsApi.start(selectedTask),
    onSuccess: (res) => {
      const tl = res.data.data!;
      setActiveTimeLog(tl);
      setElapsedSeconds(0);
      idleRef.current = 0;
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeTimer });
      refetchEligible();
      toast.success('Timer started');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const status = err.response?.status;
      const msg = getApiMessage(err);
      if (status === 409) toast.error(`Active timer already running: ${msg}`);
      else if (status === 403) toast.error('This task is not assigned to you');
      else toast.error(msg);
    },
  });

  const pauseTimer = useMutation({
    mutationFn: () => timeLogsApi.pause('manual', pauseNote || undefined),
    onSuccess: (res) => {
      const tl = res.data.data!;
      setActiveTimeLog(tl);
      setStatus('paused');
      setPauseNote('');
      idleRef.current = 0;
      setIdleWarning(false);
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeTimer });
      toast('Timer paused', { icon: '⏸' });
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) =>
      toast.error(getApiMessage(err)),
  });

  const resumeTimer = useMutation({
    mutationFn: timeLogsApi.resume,
    onSuccess: (res) => {
      const tl = res.data.data!;
      setActiveTimeLog(tl);
      setStatus('running');
      idleRef.current = 0;
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeTimer });
      toast.success('Timer resumed');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) =>
      toast.error(getApiMessage(err)),
  });

  // ── Work commit form ─────────────────────────────────────────────────────
  const {
    register, handleSubmit, control, reset: resetForm, setError, watch,
    formState: { errors, isSubmitting },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<WorkCommitForm>({
    resolver: zodResolver(workCommitSchema) as any,
    defaultValues: { progress_percentage: 0, blockers: '' },
  });

  const stopTimer = useMutation({
    mutationFn: (data: WorkCommitForm) =>
      timeLogsApi.stop({
        work_commit: {
          work_description: data.work_description,
          progress_percentage: data.progress_percentage,
          blockers: data.blockers,
          next_work_plan: data.next_work_plan,
        },
      }),
    onSuccess: () => {
      reset();
      resetForm();
      setShowCommitModal(false);
      setShowHistory(false);
      qc.invalidateQueries({ queryKey: QUERY_KEYS.activeTimer });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.workCommits });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.myTasks });
      refetchEligible();
      toast.success('Timer stopped. Work commit saved.');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const s = err.response?.status;
      if (s === 400) {
        const fieldErrors = extractApiErrors(err);
        if (Object.keys(fieldErrors).length) {
          Object.entries(fieldErrors).forEach(([k, v]) =>
            setError(k as keyof WorkCommitForm, { message: v })
          );
        } else {
          toast.error('Work commit is required');
        }
      } else {
        toast.error(getApiMessage(err));
      }
    },
  });

  const progressValue = watch('progress_percentage');
  const activeTask = timerEligibleTasks.find((t) => t.id === activeTimeLog?.task_id);

  // Final derived state (reuse early derivation)
  const isActive = _isActive;
  const timerIsPaused = _timerIsPaused;
  const timerIsRunning = _timerIsRunning;

  // Show loader only on first load before we have any data
  if (loadingActive && !activeTimeLog && timerEligibleTasks.length === 0) {
    return (
      <div className="flex justify-center py-20"><Spinner /></div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-4">

      {/* ── Idle warning banner ─────────────────────────────────────────── */}
      {idleWarning && timerIsRunning && (
        <div className="card p-3 bg-yellow-50 border border-yellow-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-yellow-700 text-xs font-medium">
            <Coffee size={14} className="shrink-0" />
            <span>
              No activity detected. Timer will <strong>auto-pause in {idleCountdown}s</strong>.
            </span>
          </div>
          <button
            onClick={resetIdle}
            className="shrink-0 text-xs font-semibold text-yellow-700 bg-yellow-200 hover:bg-yellow-300 px-3 py-1 rounded-lg transition-colors"
          >
            I'm here
          </button>
        </div>
      )}

      {/* ── Main timer card ─────────────────────────────────────────────── */}
      <div className="card p-8 text-center space-y-5">
        {isActive ? (
          <>
            <StatusBadge status={status ?? (timerIsPaused ? 'paused' : 'running')} />

            {activeTask && (
              <div>
                <p className="text-xs text-gray-400">Working on</p>
                <p className="text-sm font-semibold text-gray-800 mt-0.5">{activeTask.title}</p>
                {activeTask.project_name && (
                  <p className="text-[10px] text-gray-400 mt-0.5">{activeTask.project_name}</p>
                )}
              </div>
            )}

            {/* Stopwatch display */}
            <div>
              <div className="flex items-center justify-center gap-3">
                {/* Hours */}
                <div className="flex flex-col items-center">
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center font-mono text-3xl font-bold shadow-sm border ${
                    timerIsPaused
                      ? 'bg-yellow-50 border-yellow-200 text-yellow-600'
                      : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}>
                    {String(Math.floor(elapsedSeconds / 3600)).padStart(2, '0')}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium mt-1.5 uppercase tracking-widest">Hours</span>
                </div>

                <span className={`text-3xl font-bold mb-5 ${timerIsPaused ? 'text-yellow-400' : 'text-gray-300'}`}>:</span>

                {/* Minutes */}
                <div className="flex flex-col items-center">
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center font-mono text-3xl font-bold shadow-sm border ${
                    timerIsPaused
                      ? 'bg-yellow-50 border-yellow-200 text-yellow-600'
                      : 'bg-gray-50 border-gray-200 text-gray-900'
                  }`}>
                    {String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, '0')}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium mt-1.5 uppercase tracking-widest">Mins</span>
                </div>

                <span className={`text-3xl font-bold mb-5 ${timerIsPaused ? 'text-yellow-400' : 'text-gray-300'}`}>:</span>

                {/* Seconds */}
                <div className="flex flex-col items-center">
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center font-mono text-3xl font-bold shadow-sm border ${
                    timerIsPaused
                      ? 'bg-yellow-50 border-yellow-200 text-yellow-600'
                      : 'bg-primary-50 border-primary-200 text-primary-600'
                  }`}>
                    {String(elapsedSeconds % 60).padStart(2, '0')}
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium mt-1.5 uppercase tracking-widest">Secs</span>
                </div>
              </div>

              {activeTimeLog?.total_paused_seconds != null && activeTimeLog.total_paused_seconds > 0 && (
                <p className="text-[10px] text-yellow-500 mt-3 flex items-center justify-center gap-1">
                  <Coffee size={10} />
                  {formatSeconds(activeTimeLog.total_paused_seconds)} paused (excluded from net time)
                </p>
              )}
            </div>

            {/* Pause note (shown when running) */}
            {timerIsRunning && (
              <div className="text-left">
                <input
                  value={pauseNote}
                  onChange={(e) => setPauseNote(e.target.value)}
                  className="input text-xs py-1.5"
                  placeholder="Pause note (optional)..."
                />
              </div>
            )}

            {/* ── Action buttons ──────────────────────────────────────── */}
            <div className="space-y-3 pt-1">
              {/* Pause / Resume */}
              {timerIsRunning ? (
                <button
                  onClick={() => pauseTimer.mutate()}
                  disabled={pauseTimer.isPending}
                  className="w-full flex items-center justify-center gap-3 py-4 rounded-xl font-semibold text-sm transition-all bg-yellow-50 hover:bg-yellow-100 text-yellow-700 border-2 border-yellow-200 hover:border-yellow-300 disabled:opacity-50"
                >
                  {pauseTimer.isPending ? (
                    <Spinner size="sm" />
                  ) : (
                    <>
                      <div className="w-8 h-8 rounded-full bg-yellow-200 flex items-center justify-center">
                        <Pause size={16} className="text-yellow-700" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-yellow-700">Pause Timer</p>
                        <p className="text-[10px] font-normal text-yellow-500">Take a break — time won't count</p>
                      </div>
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => resumeTimer.mutate()}
                  disabled={resumeTimer.isPending}
                  className="w-full flex items-center justify-center gap-3 py-4 rounded-xl font-semibold text-sm transition-all bg-primary-50 hover:bg-primary-100 text-primary-700 border-2 border-primary-200 hover:border-primary-300 disabled:opacity-50"
                >
                  {resumeTimer.isPending ? (
                    <Spinner size="sm" />
                  ) : (
                    <>
                      <div className="w-8 h-8 rounded-full bg-primary-200 flex items-center justify-center">
                        <RotateCcw size={16} className="text-primary-700" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-primary-700">Resume Timer</p>
                        <p className="text-[10px] font-normal text-primary-400">Continue tracking time</p>
                      </div>
                    </>
                  )}
                </button>
              )}

              {/* Stop & Submit */}
              <button
                onClick={() => setShowCommitModal(true)}
                className="w-full flex items-center justify-center gap-3 py-4 rounded-xl font-semibold text-sm transition-all bg-red-50 hover:bg-red-100 text-red-700 border-2 border-red-200 hover:border-red-300"
              >
                <div className="w-8 h-8 rounded-full bg-red-200 flex items-center justify-center">
                  <Square size={16} className="text-red-700" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-red-700">Stop & Submit</p>
                  <p className="text-[10px] font-normal text-red-400">End session and save work report</p>
                </div>
              </button>
            </div>

            {/* Session history toggle */}
            {activeTimeLog && (
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center justify-center gap-1 text-xs text-gray-400 hover:text-gray-600 w-full transition-colors"
              >
                <History size={12} />
                Session history
                {showHistory ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}

            {showHistory && activeTimeLog && (
              <div className="text-left border-t border-gray-100 pt-3">
                <TaskHistory taskId={activeTimeLog.task_id} />
              </div>
            )}
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto">
              <Clock size={28} className="text-gray-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-gray-900">No active timer</p>
              <p className="text-xs text-gray-400 mt-1">Select a task and start tracking</p>
            </div>

            <div className="text-left space-y-2">
              <label className="label">Select Task</label>
              <select
                value={selectedTask}
                onChange={(e) => setSelectedTask(e.target.value)}
                className="input"
              >
                <option value="">Choose a task...</option>
                {canStartTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}{t.project_name ? ` — ${t.project_name}` : ''}
                  </option>
                ))}
              </select>

              {/* Tasks with active timers (can't start another) */}
              {hasActiveTimerTasks.length > 0 && (
                <div className="mt-2 space-y-1">
                  <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">
                    Already has active timer
                  </p>
                  {hasActiveTimerTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-yellow-50 border border-yellow-100"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-800 truncate">{t.title}</p>
                        {t.project_name && (
                          <p className="text-[10px] text-gray-400">{t.project_name}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                        <span className="text-[10px] text-yellow-600 font-medium">
                          {t.active_timer?.is_paused ? 'Paused' : 'Running'}
                        </span>
                        {t.active_timer?.elapsed_seconds != null && (
                          <span className="text-[10px] text-gray-400 font-mono ml-1">
                            {formatSeconds(t.active_timer.elapsed_seconds)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* No eligible tasks at all */}
              {timerEligibleTasks.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-3">
                  No tasks assigned to you yet. Ask your team lead to assign a task.
                </p>
              )}

              {/* All tasks have active timers */}
              {timerEligibleTasks.length > 0 && canStartTasks.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-2">
                  All your tasks already have active timers.
                </p>
              )}
            </div>

            {/* Show history for selected task */}
            {selectedTask && (
              <div className="text-left border-t border-gray-100 pt-3">
                <TaskHistory taskId={selectedTask} />
              </div>
            )}

            <button
              onClick={() => startTimer.mutate()}
              disabled={!selectedTask || startTimer.isPending || canStartTasks.length === 0}
              className="btn-primary w-full justify-center py-3"
            >
              {startTimer.isPending ? <Spinner size="sm" /> : <><Play size={14} /> Start Timer</>}
            </button>
          </>
        )}
      </div>

      {/* ── Work Commit Modal ────────────────────────────────────────────── */}
      <Modal
        open={showCommitModal}
        onClose={() => {}}   // intentionally blocked — must submit to stop
        title="Submit Work Report to Stop Timer"
        size="lg"
      >
        <form
          onSubmit={handleSubmit((d) => stopTimer.mutate(d as WorkCommitForm))}
          noValidate
          className="space-y-4"
        >
          <p className="text-xs text-gray-500 -mt-2">
            Complete this report to stop your timer. All fields marked * are required.
          </p>

          {/* Net time summary */}
          <div className="bg-gray-50 rounded-lg px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-gray-500">Net work time</span>
            <span className="font-semibold text-gray-900 font-mono">{formatSeconds(elapsedSeconds)}</span>
          </div>

          <div>
            <label className="label">What did you work on? *</label>
            <textarea
              {...register('work_description')}
              className="input resize-none"
              rows={4}
              placeholder="Describe what you accomplished... (min 20 characters)"
            />
            {errors.work_description && <p className="error-text">{errors.work_description.message}</p>}
          </div>

          <div>
            <label className="label">
              Progress * —{' '}
              <span className="text-primary-600 font-semibold">{progressValue}%</span>
            </label>
            <Controller
              name="progress_percentage"
              control={control}
              render={({ field }) => (
                <input
                  type="range" min={0} max={100} step={1}
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  className="w-full accent-primary-500"
                />
              )}
            />
            <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
              <span>0%</span><span>50%</span><span>100%</span>
            </div>
          </div>

          <div>
            <label className="label">Blockers / Issues</label>
            <textarea
              {...register('blockers')}
              className="input resize-none"
              rows={2}
              placeholder="Any blockers? (optional)"
            />
            {errors.blockers && <p className="error-text">{errors.blockers.message}</p>}
          </div>

          <div>
            <label className="label">Next Work Plan *</label>
            <textarea
              {...register('next_work_plan')}
              className="input resize-none"
              rows={2}
              placeholder="What will you work on next? (min 10 characters)"
            />
            {errors.next_work_plan && <p className="error-text">{errors.next_work_plan.message}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => setShowCommitModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting || stopTimer.isPending} className="btn-primary">
              {isSubmitting || stopTimer.isPending ? <Spinner size="sm" /> : 'Submit & Stop Timer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
