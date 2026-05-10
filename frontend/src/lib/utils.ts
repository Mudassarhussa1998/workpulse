import { format, formatDistanceToNow, parseISO } from 'date-fns';
import type { ApiResponse } from '../types/api';
import type { AxiosError } from 'axios';

export function formatDate(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

/**
 * Normalise task list responses — backend may return either:
 *   Shape A (old): data.data = Task[]
 *   Shape B (new): data.data = { tasks: Task[], meta: TaskMeta }
 * Always returns a plain Task[].
 */
export function extractTasks<T>(raw: unknown): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as T[];
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.tasks)) return obj.tasks as T[];
  if (Array.isArray(obj.results)) return obj.results as T[];
  return [];
}

export function formatDateTime(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d, yyyy h:mm a');
  } catch {
    return iso;
  }
}

export function timeAgo(iso: string): string {
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true });
  } catch {
    return iso;
  }
}

export function formatSeconds(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [
    String(h).padStart(2, '0'),
    String(m).padStart(2, '0'),
    String(s).padStart(2, '0'),
  ].join(':');
}

export function extractApiErrors(
  error: AxiosError<ApiResponse<unknown>>
): Record<string, string> {
  const errors = error.response?.data?.errors;
  if (!errors) return {};
  const flat: Record<string, string> = {};
  for (const [key, msgs] of Object.entries(errors)) {
    flat[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
  }
  return flat;
}

export function getApiMessage(error: AxiosError<ApiResponse<unknown>>): string {
  return (
    error.response?.data?.message ||
    error.message ||
    'Something went wrong'
  );
}

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(' ');
}
