import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  addSnapshot,
  emptyAppData,
  ensureDailySnapshot,
  loadAppData,
  requestPersistentStorage,
  saveAppData,
  settleCelebrated,
  type AppData,
  type Settings,
  type SnapshotKind,
} from '../storage';
import { markManyRead, markRead, setMemo, unmark, type Progress } from '../domain/progress';
import { kstDate } from '../lib/date';
import { earnedBadgeIds } from '../domain/badges';

type AppDataApi = {
  data: AppData;
  complete: (order: number) => void;
  completeMany: (orders: number[]) => void;
  /** 완료 취소. keepMemo면 메모는 남긴다. */
  uncomplete: (order: number, keepMemo?: boolean) => void;
  /** 메모 저장. 빈 내용이면 메모를 지운다. 읽음 상태는 바꾸지 않는다. */
  saveMemo: (order: number, text: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** 축하 화면을 띄운 배지를 기록한다 (다시 띄우지 않도록) */
  markCelebrated: (ids: string[]) => void;
  /**
   * 기록을 통째로 바꾼다 (파일 불러오기, 되돌리기, 전체 초기화).
   * 바꾸기 직전 기록을 스냅숏으로 한 번 더 남긴다.
   */
  replaceData: (next: AppData, reason: SnapshotKind) => Promise<void>;
  /** 전체 초기화: 읽음, 메모, 배지 기록을 지운다. 화면 설정은 남긴다. */
  resetAll: () => Promise<void>;
};

const Ctx = createContext<AppDataApi | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const latest = useRef<AppData | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  // 오늘 자동 스냅숏을 이미 확인했는지 (매번 저장소를 읽지 않도록)
  const dailyChecked = useRef<string | null>(null);

  useEffect(() => {
    loadAppData().then((loaded) => {
      let d = loaded;
      // 예전 버전에서 올라왔으면 지금 받은 배지를 이미 축하한 것으로 둔다
      if (!d.celebrated) {
        d = { ...d, celebrated: earnedBadgeIds(d.progress) };
        void saveAppData(d);
      }
      latest.current = d;
      setData(d);
    });
    void requestPersistentStorage();
  }, []);

  /** 저장 작업을 순서대로 한 번에 하나씩 */
  const enqueue = useCallback((task: () => Promise<unknown>) => {
    const p = saving.current.then(task);
    saving.current = p.catch((err) => console.error('기록을 저장하지 못했습니다', err));
    return p;
  }, []);

  // 바뀌는 즉시 저장한다. 그날 처음 바뀔 때는 바뀌기 직전 기록을 스냅숏으로 남긴다.
  const apply = useCallback(
    (fn: (d: AppData) => AppData) => {
      const prev = latest.current;
      if (!prev) return;
      const next = fn(prev);
      if (next === prev) return;
      latest.current = next;
      setData(next);
      const today = kstDate();
      void enqueue(async () => {
        if (dailyChecked.current !== today) {
          await ensureDailySnapshot(prev, today);
          dailyChecked.current = today;
        }
        await saveAppData(next);
      });
    },
    [enqueue],
  );

  const replaceData = useCallback(
    async (incoming: AppData, reason: SnapshotKind) => {
      const prev = latest.current;
      if (!prev) return;
      const next = settleCelebrated(incoming);
      latest.current = next;
      setData(next);
      await enqueue(async () => {
        await addSnapshot(prev, reason, kstDate());
        await saveAppData(next);
      });
    },
    [enqueue],
  );

  const updateProgress = useCallback(
    (fn: (p: Progress) => Progress) =>
      apply((d) => {
        const p = fn(d.progress);
        return p === d.progress ? d : { ...d, progress: p };
      }),
    [apply],
  );

  const api = useMemo<AppDataApi | null>(() => {
    if (!data) return null;
    return {
      data,
      complete: (order) => updateProgress((p) => markRead(p, order, kstDate())),
      completeMany: (orders) => updateProgress((p) => markManyRead(p, orders, kstDate())),
      uncomplete: (order, keepMemo) => updateProgress((p) => unmark(p, order, keepMemo)),
      saveMemo: (order, text) => updateProgress((p) => setMemo(p, order, text, kstDate())),
      updateSettings: (patch) => apply((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      markCelebrated: (ids) =>
        apply((d) => {
          const set = new Set(d.celebrated ?? []);
          const before = set.size;
          for (const id of ids) set.add(id);
          return set.size === before ? d : { ...d, celebrated: [...set] };
        }),
      replaceData,
      resetAll: () => replaceData({ ...emptyAppData(), settings: data.settings }, 'before-reset'),
    };
  }, [data, updateProgress, apply, replaceData]);

  if (!api) return null;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAppData(): AppDataApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppDataProvider 안에서만 쓸 수 있습니다');
  return v;
}
