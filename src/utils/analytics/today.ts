import { Project, TimeEntry } from '../../types';
import { calculateDuration } from './common';

const HOUR = 3600_000;

export interface TimelineSegment {
  id: string;
  projectId: string;
  /** 帯の左端からの位置（%） */
  left: number;
  /** 帯に対する幅（%） */
  width: number;
  /** 以下はツールチップ用。帯で切れても記録そのものの値を持つ */
  startTime: string;
  endTime: string;
  minutes: number;
  /** 計測中の区間。endTime は現在時刻 */
  isRunning: boolean;
}

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

const isSameDay = (iso: string, day: Date) =>
  startOfDay(new Date(iso)).getTime() === startOfDay(day).getTime();

export const getTodaySegments = (
  entries: TimeEntry[],
  now: Date,
  startHour = 6,
  endHour = 21
): TimelineSegment[] => {
  const base = startOfDay(now).getTime();
  const from = base + startHour * HOUR;
  const to = base + endHour * HOUR;
  const span = to - from;

  return entries
    .filter((e) => isSameDay(e.startTime, now))
    .map((e) => {
      const begin = new Date(e.startTime).getTime();
      const duration = calculateDuration(e.startTime, e.endTime);
      const s = Math.max(from, begin);
      const f = Math.min(to, begin + duration);
      return {
        id: e.id,
        projectId: e.projectId,
        left: ((s - from) / span) * 100,
        width: (Math.max(0, f - s) / span) * 100,
        startTime: e.startTime,
        endTime: new Date(begin + duration).toISOString(),
        minutes: Math.round(duration / 60_000),
        isRunning: false,
      };
    })
    .filter((seg) => seg.width > 0);
};

/** 今日の作業時間の合計。丸めると作業履歴の合計とずれるため、丸めは表示するときに1回だけ行う */
export const getTodayTotalMs = (entries: TimeEntry[], now: Date): number =>
  entries
    .filter((e) => isSameDay(e.startTime, now))
    .reduce((sum, e) => sum + calculateDuration(e.startTime, e.endTime), 0);

export const getRecentProjects = (
  projects: Project[],
  entries: TimeEntry[],
  limit: number
): Project[] => {
  const lastUsed = new Map<string, number>();
  entries.forEach((e) => {
    const t = new Date(e.startTime).getTime();
    if (t > (lastUsed.get(e.projectId) ?? -Infinity))
      lastUsed.set(e.projectId, t);
  });
  return projects
    .filter((p) => !p.isArchived)
    .sort((a, b) => (lastUsed.get(b.id) ?? -1) - (lastUsed.get(a.id) ?? -1))
    .slice(0, limit);
};
