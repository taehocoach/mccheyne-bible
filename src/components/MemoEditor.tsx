import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppData } from '../state/AppDataContext';
import { readingByOrder, stepById } from '../data/plan';
import { clampMemo, MEMO_MAX, memoLength } from '../domain/progress';
import { Sheet } from './Sheet';

const SAVE_DELAY_MS = 500;

type OpenMemo = (order: number) => void;
const Ctx = createContext<OpenMemo>(() => {});

/** 어느 화면에서든 useOpenMemo()(order)로 메모 창을 연다 */
export function useOpenMemo(): OpenMemo {
  return useContext(Ctx);
}

export function MemoEditorProvider({ children }: { children: ReactNode }) {
  const [order, setOrder] = useState<number | null>(null);
  const open = useCallback((o: number) => setOrder(o), []);
  return (
    <Ctx.Provider value={open}>
      {children}
      {order !== null && <MemoSheet key={order} order={order} onClose={() => setOrder(null)} />}
    </Ctx.Provider>
  );
}

function MemoSheet({ order, onClose }: { order: number; onClose: () => void }) {
  const { data, saveMemo } = useAppData();
  const reading = readingByOrder.get(order)!;
  const step = stepById.get(reading.stepId)!;

  const [text, setText] = useState(() => data.progress[order]?.memo ?? '');
  const [clipped, setClipped] = useState(false);

  // 입력이 멈추고 0.5초 뒤 저장. 창을 닫거나 앱을 나갈 때는 바로 저장.
  const saveRef = useRef(saveMemo);
  saveRef.current = saveMemo;
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (pending.current !== null) {
      saveRef.current(order, pending.current);
      pending.current = null;
    }
  }, [order]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  const onChange = (raw: string) => {
    let v = raw;
    const rawLen = memoLength(raw);
    const over = rawLen - MEMO_MAX;
    if (over > 0) {
      const curLen = memoLength(text);
      if (curLen > MEMO_MAX) {
        // 기록 합치기로 150자가 넘은 메모: 줄이는 것만 받고 늘리는 것은 받지 않는다
        if (rawLen > curLen) return;
      } else {
        v = clampMemo(raw);
        // 한 글자씩 칠 때는 조용히 멈추고, 붙여 넣어서 잘렸을 때만 알려 준다
        if (over > 1) setClipped(true);
      }
    } else if (clipped) {
      setClipped(false);
    }
    setText(v);
    pending.current = v;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  const close = () => {
    flush();
    onClose();
  };

  const len = memoLength(text);
  const full = len >= MEMO_MAX;

  return (
    <Sheet open onClose={close} title={`${reading.label} 묵상`}>
      <p className="-mt-2 mb-3 text-sm text-subtext">
        스텝 {step.id} {step.title}
      </p>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        placeholder="마음에 남은 말씀, 다짐, 기도를 짧게 남겨 보세요."
        aria-label={`${reading.label} 묵상 메모`}
        className="w-full resize-none rounded-xl border border-muted bg-bg p-3 text-lg leading-relaxed outline-none placeholder:text-subtext/70 focus:border-secondary"
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-sm">
        <span className="text-subtext">{clipped ? '150자까지만 담겼어요' : '쓰는 동안 바로 저장돼요'}</span>
        <span
          className={`shrink-0 tabular-nums ${full ? 'font-semibold text-primary' : 'text-subtext'}`}
          aria-live="polite"
        >
          {len} / {MEMO_MAX}
        </span>
      </div>
      <button
        type="button"
        onClick={close}
        className="mt-4 min-h-12 w-full rounded-xl bg-muted/60 text-base font-medium active:opacity-80"
      >
        닫기
      </button>
    </Sheet>
  );
}
