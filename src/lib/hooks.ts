import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';

/** 창 너비가 바뀌면 따라 바뀌는 미디어 쿼리 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** 768px 이상이면 넓은 배치 */
export function useIsWide(): boolean {
  return useMediaQuery('(min-width: 768px)');
}

/**
 * 길게 누르기. 손가락이 움직이면(스크롤) 취소한다.
 * PC에서는 오른쪽 클릭으로도 같은 동작을 한다.
 * 길게 누른 직후의 클릭은 무시하도록 onClick을 감싸 준다.
 */
export function useLongPress(onLongPress: () => void, onClick: () => void, ms = 500) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  const clear = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    start.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        fired.current = true;
        start.current = null;
        if (navigator.vibrate) navigator.vibrate(15);
        onLongPress();
      }, ms);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: ReactMouseEvent) => {
      e.preventDefault();
      if (fired.current) return;
      clear();
      fired.current = true;
      onLongPress();
    },
    onClick: () => {
      if (fired.current) {
        fired.current = false;
        return;
      }
      onClick();
    },
  };
}
