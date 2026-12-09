import { readingByOrder, stepById, type Reading } from '../data/plan';
import type { Progress } from './progress';

export type MemoItem = {
  order: number;
  memo: string;
  memoAt: string;
  reading: Reading;
  partId: number;
};

export type MemoSort = 'order' | 'recent';

/**
 * 오프닝 화면의 무작위 메모. 바로 앞에 본 메모(exclude)는 다시 고르지 않는다.
 * 메모가 하나뿐이면 그 메모를 돌려준다.
 */
export function pickRandomMemo<T extends { order: number }>(
  items: T[],
  exclude?: number,
  rand: () => number = Math.random,
): T | undefined {
  if (items.length === 0) return undefined;
  const pool = items.length > 1 ? items.filter((m) => m.order !== exclude) : items;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}

/** 메모 목록. 날짜는 정렬에만 쓴다. 최신순에서 같은 날이면 읽기 순서가 뒤인 것을 먼저. */
export function listMemos(
  progress: Progress,
  { sort = 'order', partId, query = '' }: { sort?: MemoSort; partId?: number; query?: string } = {},
): MemoItem[] {
  const q = query.trim().toLowerCase();
  const items: MemoItem[] = [];
  for (const [key, e] of Object.entries(progress)) {
    if (!e.memo) continue;
    const order = Number(key);
    const reading = readingByOrder.get(order);
    if (!reading) continue;
    const pId = stepById.get(reading.stepId)!.partId;
    if (partId !== undefined && pId !== partId) continue;
    if (q && !e.memo.toLowerCase().includes(q) && !reading.label.toLowerCase().includes(q)) continue;
    items.push({ order, memo: e.memo, memoAt: e.memoAt ?? e.readAt ?? '', reading, partId: pId });
  }
  if (sort === 'recent') {
    items.sort((a, b) => (a.memoAt === b.memoAt ? b.order - a.order : a.memoAt < b.memoAt ? 1 : -1));
  } else {
    items.sort((a, b) => a.order - b.order);
  }
  return items;
}
