/**
 * useTimerController フック テスト
 *
 * このテストファイルはタイマーの高レベル機能に焦点を当てています：
 * - プロジェクトとの連携
 * - TimeEntry の生成
 * - Electron API 連携
 * - ビジネスロジック（1分未満エントリーの破棄、8時間制限など）
 *
 * 低レベルのタイマー基本動作のテストは
 * useTimer.test.tsx を参照してください。
 */
import { renderHook, act, waitFor } from '@testing-library/react';
import { useTimerController } from '../useTimerController';
import { createMockProject } from '../../__tests__/helpers';
import {
  setupLocalStorageMock,
  LocalStorageMockStore,
} from '../../__tests__/helpers';

const mockProject = createMockProject({
  id: 'project-1',
  name: 'Test Project',
  description: 'Test Description',
});

const mockProjects = [mockProject];

describe('useTimerController', () => {
  let localStorage: LocalStorageMockStore;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage = setupLocalStorageMock();
    jest.useFakeTimers();
  });

  afterEach(() => {
    localStorage.reset();
    jest.useRealTimers();
  });

  describe('初期状態', () => {
    it('タイマーは停止状態で開始する', () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      expect(result.current.isRunning).toBe(false);
      expect(result.current.activeProject).toBeNull();
      expect(result.current.startTime).toBeNull();
    });
  });

  describe('タイマー開始', () => {
    it('startでタイマーを開始できる', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.start(mockProject);
      });

      expect(result.current.isRunning).toBe(true);
      expect(result.current.activeProject).toEqual(mockProject);
      expect(result.current.startTime).not.toBeNull();
    });

    it('開始時にelectronAPIのtimerStartを呼ぶ', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.start(mockProject);
      });

      expect(window.electronAPI.timerStart).toHaveBeenCalledWith(
        mockProject.name
      );
    });

    it('開始時にlocalStorageに状態を保存する', async () => {
      jest.useRealTimers();
      const localStorageMock = window.localStorage as jest.Mocked<
        typeof window.localStorage
      >;
      const { result } = renderHook(() => useTimerController(mockProjects));

      // 初期化を待つ
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });

      localStorageMock.setItem.mockClear();

      await act(async () => {
        await result.current.start(mockProject);
      });

      // start後にuseEffectによる保存を待つ
      await waitFor(
        () => {
          expect(result.current.isRunning).toBe(true);
          expect(localStorageMock.setItem).toHaveBeenCalled();
        },
        { timeout: 3000 }
      );
    });
  });

  describe('タイマー停止', () => {
    it('stopでタイマーを停止できる', async () => {
      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });

      // 2分経過させる
      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      await act(async () => {
        await result.current.stop();
      });

      expect(result.current.isRunning).toBe(false);
      expect(result.current.activeProject).toBeNull();
      expect(result.current.startTime).toBeNull();
    });

    it('停止時にelectronAPIのtimerStopを呼ぶ', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.start(mockProject);
      });

      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      await act(async () => {
        await result.current.stop();
      });

      expect(window.electronAPI.timerStop).toHaveBeenCalled();
    });

    it('1分以上経過した場合、TimeEntryが作成される', async () => {
      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });

      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      let returned: unknown;
      await act(async () => {
        returned = await result.current.stop();
      });

      expect(onTimeEntriesCreated).toHaveBeenCalled();
      const entries = onTimeEntriesCreated.mock.calls[0][0];
      expect(entries.length).toBeGreaterThan(0);
      expect(entries[0].projectId).toBe(mockProject.id);
      // プロジェクト削除で、停止分の記録も取り消し対象にするため返す
      expect(returned).toEqual(entries);
    });

    it('8時間を超えてから停止すると（スリープ明けの自動停止など）、記録は開始から8時間で区切る', async () => {
      jest.setSystemTime(new Date('2026-11-27T01:00:00.000Z'));
      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });
      // スリープ中はインターバルが動かないため、時計だけを12時間進める
      jest.setSystemTime(new Date('2026-11-27T13:00:00.000Z'));

      await act(async () => {
        await result.current.stop();
      });

      const entries = onTimeEntriesCreated.mock.calls[0][0];
      const total = entries.reduce(
        (sum: number, e: { startTime: string; endTime: string }) =>
          sum + new Date(e.endTime).getTime() - new Date(e.startTime).getTime(),
        0
      );
      expect(total).toBe(8 * 60 * 60 * 1000);
      expect(entries[entries.length - 1].endTime).toBe(
        '2026-11-27T09:00:00.000Z'
      );
    });

    it('トレイへの停止通知が失敗しても、記録は保存する', async () => {
      const onTimeEntriesCreated = jest.fn();
      (window.electronAPI.timerStop as jest.Mock).mockRejectedValueOnce(
        new Error('ipc failed')
      );
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });
      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });
      await act(async () => {
        await result.current.stop();
      });

      expect(onTimeEntriesCreated).toHaveBeenCalledTimes(1);
    });

    it('1分未満の場合、TimeEntryは作成されず、alert ではなく onDiscarded で知らせる', async () => {
      const onTimeEntriesCreated = jest.fn();
      const onDiscarded = jest.fn();
      const alertMock = jest
        .spyOn(window, 'alert')
        .mockImplementation(() => {});

      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated, onDiscarded)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });

      // 30秒だけ経過
      act(() => {
        jest.advanceTimersByTime(30 * 1000);
      });

      await act(async () => {
        await result.current.stop();
      });

      expect(onTimeEntriesCreated).not.toHaveBeenCalled();
      expect(onDiscarded).toHaveBeenCalledTimes(1);
      expect(alertMock).not.toHaveBeenCalled();

      alertMock.mockRestore();
    });

    it('タイマーが動いていない場合、stopは何もしない', async () => {
      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.stop();
      });

      expect(onTimeEntriesCreated).not.toHaveBeenCalled();
      expect(window.electronAPI.timerStop).not.toHaveBeenCalled();
    });
  });

  describe('タイマートグル', () => {
    it('停止中にtoggleを呼ぶとタイマーが開始する', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.toggle(mockProject);
      });

      expect(result.current.isRunning).toBe(true);
    });

    it('実行中にtoggleを呼ぶとタイマーが停止する', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.start(mockProject);
      });

      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      await act(async () => {
        await result.current.toggle();
      });

      expect(result.current.isRunning).toBe(false);
    });

    it('実行中に同じプロジェクトでtoggleを呼ぶと停止し、再開しない', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      await act(async () => {
        await result.current.start(mockProject);
      });
      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      await act(async () => {
        await result.current.toggle(mockProject);
      });

      expect(result.current.isRunning).toBe(false);
      expect(result.current.activeProject).toBeNull();
    });

    it('実行中に別プロジェクトでtoggleを呼ぶと、記録を保存してそのプロジェクトに切り替える', async () => {
      const otherProject = createMockProject({
        id: 'project-2',
        name: 'Other',
      });
      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController([mockProject, otherProject], onTimeEntriesCreated)
      );

      await act(async () => {
        await result.current.start(mockProject);
      });
      act(() => {
        jest.advanceTimersByTime(2 * 60 * 1000);
      });

      await act(async () => {
        await result.current.toggle(otherProject);
      });

      expect(onTimeEntriesCreated).toHaveBeenCalledTimes(1);
      expect(onTimeEntriesCreated.mock.calls[0][0][0].projectId).toBe(
        mockProject.id
      );
      expect(result.current.isRunning).toBe(true);
      expect(result.current.activeProject).toEqual(otherProject);
    });
  });

  describe('状態復元', () => {
    it('localStorageから状態を復元する', async () => {
      jest.useRealTimers();
      const localStorageMock = window.localStorage as jest.Mocked<
        typeof window.localStorage
      >;
      const startTime = new Date().toISOString();
      localStorageMock.getItem.mockImplementation((key: string) => {
        if (key === 'project_activity_log_timer_state') {
          return JSON.stringify({
            projectId: mockProject.id,
            isRunning: true,
            startTime,
          });
        }
        return null;
      });

      const { result } = renderHook(() => useTimerController(mockProjects));

      // 復元は非同期で行われるため、waitForを使う
      await waitFor(
        () => {
          expect(result.current.isRunning).toBe(true);
          expect(result.current.activeProject).toEqual(mockProject);
        },
        { timeout: 3000 }
      );
    });

    it('8時間以上前の状態は復元せず、開始から8時間分を記録として保存する', async () => {
      // 開始から8時間が0時をまたぐと日ごとに分割され、1日目が 23:59:59.999 で終わって合計が 1ms 減る。
      // 実行時刻で結果が変わらないよう、日をまたがない時刻に固定する
      jest.useFakeTimers({
        now: new Date('2026-12-04T12:00:00+09:00'),
        advanceTimers: true,
      });
      const localStorageMock = window.localStorage as jest.Mocked<
        typeof window.localStorage
      >;
      const oldStartTime = new Date(
        Date.now() - 9 * 60 * 60 * 1000
      ).toISOString();
      localStorageMock.getItem.mockImplementation((key: string) => {
        if (key === 'project_activity_log_timer_state') {
          return JSON.stringify({
            projectId: mockProject.id,
            isRunning: true,
            startTime: oldStartTime,
          });
        }
        return null;
      });

      const onTimeEntriesCreated = jest.fn();
      const { result } = renderHook(() =>
        useTimerController(mockProjects, onTimeEntriesCreated)
      );

      // 初期化を待つ
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });

      expect(result.current.isRunning).toBe(false);
      // アプリを閉じている間に8時間を過ぎても、停止したときと同じく8時間分は記録に残す
      const entries = onTimeEntriesCreated.mock.calls[0][0];
      const total = entries.reduce(
        (sum: number, e: { startTime: string; endTime: string }) =>
          sum + new Date(e.endTime).getTime() - new Date(e.startTime).getTime(),
        0
      );
      expect(total).toBe(8 * 60 * 60 * 1000);
      expect(entries[0].startTime).toBe(oldStartTime);
    });

    it('アーカイブされたプロジェクトの状態は復元しない', async () => {
      jest.useRealTimers();
      const localStorageMock = window.localStorage as jest.Mocked<
        typeof window.localStorage
      >;
      const archivedProject = { ...mockProject, isArchived: true };
      const startTime = new Date().toISOString();
      localStorageMock.getItem.mockImplementation((key: string) => {
        if (key === 'project_activity_log_timer_state') {
          return JSON.stringify({
            projectId: archivedProject.id,
            isRunning: true,
            startTime,
          });
        }
        return null;
      });

      const { result } = renderHook(() =>
        useTimerController([archivedProject])
      );

      // 初期化を待つ
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });

      expect(result.current.isRunning).toBe(false);
    });
  });

  describe('ヘルパープロパティ', () => {
    it('canStartはタイマーが停止中にtrueを返す', () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      expect(result.current.canStart).toBe(true);
    });

    it('canStopはタイマーが実行中にtrueを返す', async () => {
      const { result } = renderHook(() => useTimerController(mockProjects));

      expect(result.current.canStop).toBe(false);

      await act(async () => {
        await result.current.start(mockProject);
      });

      expect(result.current.canStop).toBe(true);
    });
  });
});
