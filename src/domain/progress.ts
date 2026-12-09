import type { Reading } from '../data/plan';

/** 새로 쓸 수 있는 메모 길이 (입력 창의 한도) */
export const MEMO_MAX = 150;
/**
 * 저장할 수 있는 최대 길이 (안전장치). 기록 합치기에서 같은 장의 서로 다른 메모를
 * 둘 다 남기면 150자를 넘을 수 있어서, 저장 한도는 넉넉히 둔다.
 */
export const MEMO_STORE_MAX = 1000;

export type ProgressEntry = {
  /** 완료 버튼을 누른 날 (한국 시간 YYYY-MM-DD). 있으면 읽음, 없으면 안 읽음. */
  readAt?: string;
  /** 묵상 메모 (선택, 최대 150자). 읽음과 따로 남을 수 있다. */
  memo?: string;
  /** 메모를 마지막으로 고친 날. 최신순 정렬에만 쓰고 화면에 보여 주지 않는다. */
  memoAt?: string;
};

/** order → 기록. 장마다 상태는 읽음(readAt 있음) / 안 읽음 두 가지뿐이다. */
export type Progress = Record<number, ProgressEntry>;

export function isRead(progress: Progress, order: number): boolean {
  return progress[order]?.readAt !== undefined;
}

export function countRead(progress: Progress, readings: Reading[]): number {
  let n = 0;
  for (const r of readings) if (isRead(progress, r.order)) n++;
  return n;
}

/** 읽은 장의 완료 날짜들 */
export function readDates(progress: Progress): string[] {
  const out: string[] = [];
  for (const e of Object.values(progress)) if (e.readAt) out.push(e.readAt);
  return out;
}

/** 아직 안 읽은 장 중 순서가 가장 빠른 장. 다 읽었으면 undefined. */
export function nextUnread(progress: Progress, readings: Reading[]): Reading | undefined {
  let best: Reading | undefined;
  for (const r of readings) {
    if (isRead(progress, r.order)) continue;
    if (!best || r.order < best.order) best = r;
  }
  return best;
}

/** 이어서 읽을 장부터 안 읽은 장을 순서대로 최대 limit개. 중간에 이미 읽은 장은 건너뛴다. */
export function upcomingUnread(progress: Progress, readings: Reading[], limit: number): Reading[] {
  return readings
    .filter((r) => !isRead(progress, r.order))
    .sort((a, b) => a.order - b.order)
    .slice(0, limit);
}

/** 한 장을 완료로 표시한다. 이미 읽은 장이면 그대로 둔다. 메모는 그대로 남는다. */
export function markRead(progress: Progress, order: number, today: string): Progress {
  return markManyRead(progress, [order], today);
}

/** 여러 장을 완료로 표시한다. 이미 읽은 장의 날짜와 메모는 바꾸지 않는다. */
export function markManyRead(progress: Progress, orders: number[], today: string): Progress {
  let changed = false;
  const next = { ...progress };
  for (const o of orders) {
    if (next[o]?.readAt === undefined) {
      next[o] = { ...next[o], readAt: today };
      changed = true;
    }
  }
  return changed ? next : progress;
}

/**
 * 완료 취소. keepMemo가 true면 메모는 남기고 읽음만 지운다.
 * 아니면 그 장의 기록(메모 포함)을 모두 지운다.
 */
export function unmark(progress: Progress, order: number, keepMemo = false): Progress {
  const entry = progress[order];
  if (entry?.readAt === undefined) return progress;
  const next = { ...progress };
  if (keepMemo && entry.memo) {
    next[order] = { memo: entry.memo, ...(entry.memoAt ? { memoAt: entry.memoAt } : {}) };
  } else {
    delete next[order];
  }
  return next;
}

/** 글자 수 (이모지 같은 글자도 한 글자로 센다) */
export function memoLength(text: string): number {
  return Array.from(text).length;
}

/** max자를 넘으면 앞의 max자만 (기본 150자) */
export function clampMemo(text: string, max = MEMO_MAX): string {
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max).join('') : text;
}

/**
 * 메모를 쓰거나 고친다. 읽음 상태는 바꾸지 않는다.
 * 내용을 모두 지우면 메모가 없어진 것으로 처리한다.
 * 150자 한도는 입력 창이 지킨다 (합친 메모를 고칠 때 잘리지 않도록 여기서는 자르지 않음).
 */
export function setMemo(progress: Progress, order: number, text: string, today: string): Progress {
  const memo = clampMemo(text, MEMO_STORE_MAX);
  const entry = progress[order] ?? {};
  if (memo.trim() === '') {
    if (entry.memo === undefined) return progress;
    const next = { ...progress };
    if (entry.readAt) next[order] = { readAt: entry.readAt };
    else delete next[order];
    return next;
  }
  if (entry.memo === memo) return progress;
  return { ...progress, [order]: { ...entry, memo, memoAt: today } };
}

/**
 * "여기까지 모두 완료": 같은 스텝 안에서 이 장까지(이 장 포함) 안 읽은 장의 order 목록.
 * stepReadings는 그 스텝의 장 목록이다.
 */
export function ordersUpTo(progress: Progress, stepReadings: Reading[], order: number): number[] {
  return stepReadings
    .filter((r) => r.order <= order && !isRead(progress, r.order))
    .map((r) => r.order);
}
