import { describe, expect, it } from 'vitest';
import { listMemos, pickRandomMemo } from './memos';
import type { Progress } from './progress';
import { readingsByStep, stepsByPart } from '../data/plan';

const part2First = readingsByStep.get(stepsByPart.get(2)![0].id)![0];

const p: Progress = {
  1: { readAt: '2026-11-01', memo: '평안', memoAt: '2026-11-01' },
  2: { readAt: '2026-11-01' },
  3: { readAt: '2026-11-02', memo: '소망', memoAt: '2026-12-05' },
  5: { memo: '읽기 전 다짐', memoAt: '2026-12-05' },
  [part2First.order]: { readAt: '2026-11-20', memo: '욥의 고난', memoAt: '2026-11-20' },
};

describe('무작위 메모 (오프닝)', () => {
  const items = [{ order: 1 }, { order: 3 }, { order: 5 }];

  it('메모가 없으면 없음', () => {
    expect(pickRandomMemo([], 1)).toBeUndefined();
  });

  it('바로 앞에 본 메모는 다시 나오지 않는다', () => {
    for (const r of [0, 0.3, 0.6, 0.999]) {
      expect(pickRandomMemo(items, 3, () => r)?.order).not.toBe(3);
    }
  });

  it('메모가 하나뿐이면 그 메모', () => {
    expect(pickRandomMemo([{ order: 7 }], 7)?.order).toBe(7);
  });

  it('최근 메모로 치우치지 않고 고르게 고른다', () => {
    expect(pickRandomMemo(items, undefined, () => 0)?.order).toBe(1);
    expect(pickRandomMemo(items, undefined, () => 0.5)?.order).toBe(3);
    expect(pickRandomMemo(items, undefined, () => 0.99)?.order).toBe(5);
  });
});

describe('메모 모아보기', () => {
  it('읽기 순서대로, 메모 없는 장은 빼고, 안 읽은 장의 메모도 포함', () => {
    expect(listMemos(p).map((m) => m.order)).toEqual([1, 3, 5, part2First.order]);
  });

  it('최신순: 같은 날이면 순서가 뒤인 것 먼저', () => {
    expect(listMemos(p, { sort: 'recent' }).map((m) => m.order)).toEqual([5, 3, part2First.order, 1]);
  });

  it('파트별 보기', () => {
    expect(listMemos(p, { partId: 2 }).map((m) => m.order)).toEqual([part2First.order]);
  });

  it('검색: 메모 내용이나 장 이름', () => {
    expect(listMemos(p, { query: '소망' }).map((m) => m.order)).toEqual([3]);
    expect(listMemos(p, { query: part2First.book }).map((m) => m.order)).toContain(part2First.order);
    expect(listMemos(p, { query: '   ' })).toHaveLength(4);
  });
});
