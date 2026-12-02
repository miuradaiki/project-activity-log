import {
  getTodaySegments,
  getTodayTotalMs,
  getRecentProjects,
  getWeekProjectShares,
} from '../today';
import { Project, TimeEntry } from '../../../types';

const entry = (
  id: string,
  projectId: string,
  start: string,
  end: string
): TimeEntry => ({
  id,
  projectId,
  startTime: new Date(start).toISOString(),
  endTime: new Date(end).toISOString(),
  description: '',
  createdAt: '',
  updatedAt: '',
});

const project = (id: string, isArchived = false): Project => ({
  id,
  name: id,
  description: '',
  monthlyCapacity: 0.3,
  isArchived,
  createdAt: '',
  updatedAt: '',
});

const NOW = new Date(2026, 10, 26, 13, 30);

describe('getTodaySegments', () => {
  it('帯で切れても、ツールチップ用に記録そのものの時刻と分数を持つ', () => {
    const entries = [
      entry('early', 'p1', '2026-11-26T05:00:00', '2026-11-26T07:00:00'),
    ];

    const [segment] = getTodaySegments(entries, NOW);

    expect(segment).toMatchObject({
      startTime: new Date('2026-11-26T05:00:00').toISOString(),
      endTime: new Date('2026-11-26T07:00:00').toISOString(),
      minutes: 120,
      isRunning: false,
    });
  });

  it('今日の記録を 6:00〜21:00 の帯に対する位置と幅（%）に変換する', () => {
    const entries = [
      entry('a', 'p1', '2026-11-26T09:00:00', '2026-11-26T10:30:00'),
      entry('old', 'p1', '2026-11-25T09:00:00', '2026-11-25T10:00:00'),
    ];

    const segments = getTodaySegments(entries, NOW);

    expect(segments).toHaveLength(1);
    expect(segments[0].projectId).toBe('p1');
    expect(segments[0].left).toBeCloseTo(20, 5); // 3h / 15h
    expect(segments[0].width).toBeCloseTo(10, 5); // 1.5h / 15h
  });

  it('帯の外にはみ出す部分は切り詰める', () => {
    const entries = [
      entry('a', 'p1', '2026-11-26T05:00:00', '2026-11-26T07:30:00'),
    ];

    const [segment] = getTodaySegments(entries, NOW);

    expect(segment.left).toBe(0);
    expect(segment.width).toBeCloseTo(10, 5); // 6:00〜7:30
  });
});

describe('getTodayTotalMs', () => {
  it('今日の記録だけをミリ秒で合計する', () => {
    const entries = [
      entry('a', 'p1', '2026-11-26T09:00:00', '2026-11-26T10:00:00'),
      entry('b', 'p2', '2026-11-26T10:00:00', '2026-11-26T12:30:00'),
      entry('d', 'p2', '2026-11-25T10:00:00', '2026-11-25T12:00:00'),
    ];

    expect(getTodayTotalMs(entries, NOW)).toBe(3.5 * 3600_000);
  });

  it('プロジェクトごとに丸めず合計する（作業履歴の合計とずれないように）', () => {
    const entries = [
      entry('a', 'p1', '2026-11-26T09:00:00', '2026-11-26T09:20:00'),
      entry('b', 'p2', '2026-11-26T10:00:00', '2026-11-26T10:20:00'),
    ];

    expect(getTodayTotalMs(entries, NOW)).toBe(40 * 60_000);
  });
});

describe('getWeekProjectShares', () => {
  // NOW は 2026-11-26（木）。週は 11/23（月）〜 11/29（日）
  it('今週（月〜日）の記録をプロジェクトごとに合計し、割合の大きい順に並べる', () => {
    const entries = [
      entry('a', 'p1', '2026-11-23T09:00:00', '2026-11-23T12:00:00'),
      entry('b', 'p2', '2026-11-24T09:00:00', '2026-11-24T10:00:00'),
      entry('c', 'p1', '2026-11-26T09:00:00', '2026-11-26T09:30:00'),
      entry('d', 'p3', '2026-11-29T09:00:00', '2026-11-29T09:30:00'),
      entry('prev', 'p2', '2026-11-22T09:00:00', '2026-11-22T18:00:00'),
      entry('next', 'p2', '2026-11-30T09:00:00', '2026-11-30T18:00:00'),
    ];

    const week = getWeekProjectShares(entries, NOW);

    expect(week.start).toEqual(new Date(2026, 10, 23));
    expect(week.end).toEqual(new Date(2026, 10, 29));
    expect(week.totalHours).toBe(5);
    expect(week.rows).toEqual([
      { projectId: 'p1', hours: 3.5, share: 0.7 },
      { projectId: 'p2', hours: 1, share: 0.2 },
      { projectId: 'p3', hours: 0.5, share: 0.1 },
    ]);
  });

  it('日曜日は、その日までの週（前の月曜から）として扱う', () => {
    const sunday = new Date(2026, 10, 29, 20, 0);

    expect(getWeekProjectShares([], sunday).start).toEqual(
      new Date(2026, 10, 23)
    );
  });

  it('長さ0の記録しかないプロジェクトは行に出さない', () => {
    const entries = [
      entry('z', 'p1', '2026-11-24T09:00:00', '2026-11-24T09:00:00'),
    ];

    expect(getWeekProjectShares(entries, NOW).rows).toEqual([]);
  });

  it('記録がなければ合計0で行もない', () => {
    expect(getWeekProjectShares([], NOW)).toMatchObject({
      totalHours: 0,
      rows: [],
    });
  });
});

describe('getRecentProjects', () => {
  it('アーカイブ以外を最近使った順に返し、上限で切る', () => {
    const projects = [
      project('p1'),
      project('p2'),
      project('p3'),
      project('arch', true),
    ];
    const entries = [
      entry('a', 'p1', '2026-11-20T09:00:00', '2026-11-20T10:00:00'),
      entry('b', 'p3', '2026-11-25T09:00:00', '2026-11-25T10:00:00'),
      entry('c', 'arch', '2026-11-26T09:00:00', '2026-11-26T10:00:00'),
    ];

    expect(getRecentProjects(projects, entries, 2).map((p) => p.id)).toEqual([
      'p3',
      'p1',
    ]);
  });
});

describe('終了時刻のない記録', () => {
  it('今日の集計では現在時刻までとして扱う', () => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    const open = {
      ...entry('o', 'p1', '2026-11-26T12:00:00', '2026-11-26T12:00:00'),
      endTime: '',
    };

    const total = getTodayTotalMs([open], NOW);
    jest.useRealTimers();

    expect(total).toBe(1.5 * 3600_000);
  });
});
