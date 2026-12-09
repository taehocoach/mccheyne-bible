import { describe, expect, it } from 'vitest';
import { plan, readingsByStep, TOTAL_CHAPTERS } from '../data/plan';
import {
  countRead,
  isRead,
  markManyRead,
  markRead,
  nextUnread,
  ordersUpTo,
  unmark,
  upcomingUnread,
  setMemo,
  clampMemo,
  memoLength,
  MEMO_MAX,
  type Progress,
} from './progress';

const D1 = '2026-12-09';
const D2 = '2026-12-10';

describe('plan 데이터', () => {
  it('파트 8, 스텝 52, 장 1,189 (구약 929, 신약 260)', () => {
    expect(plan.parts).toHaveLength(8);
    expect(plan.steps).toHaveLength(52);
    expect(TOTAL_CHAPTERS).toBe(1189);
    expect(plan.readings.filter((r) => r.testament === 'OT')).toHaveLength(929);
    expect(plan.readings.filter((r) => r.testament === 'NT')).toHaveLength(260);
  });

  it('order는 1부터 1,189까지 한 번씩', () => {
    const orders = plan.readings.map((r) => r.order).sort((a, b) => a - b);
    expect(orders).toEqual(Array.from({ length: 1189 }, (_, i) => i + 1));
  });

  it('스텝별 장 목록의 합이 전체와 같다', () => {
    let sum = 0;
    for (const list of readingsByStep.values()) sum += list.length;
    expect(sum).toBe(1189);
  });
});

describe('진도 계산', () => {
  it('빈 기록에서는 1번이 이어서 읽을 장', () => {
    expect(nextUnread({}, plan.readings)?.order).toBe(1);
  });

  it('순서와 상관없이 완료해도 가장 빠른 안 읽은 장을 고른다', () => {
    let p: Progress = {};
    p = markRead(p, 1, D1);
    p = markRead(p, 3, D1);
    expect(nextUnread(p, plan.readings)?.order).toBe(2);
    expect(countRead(p, plan.readings)).toBe(2);
  });

  it('다 읽으면 이어서 읽을 장이 없다', () => {
    const p = markManyRead({}, plan.readings.map((r) => r.order), D1);
    expect(nextUnread(p, plan.readings)).toBeUndefined();
    expect(countRead(p, plan.readings)).toBe(1189);
  });

  it('이미 읽은 장을 다시 완료해도 날짜와 메모가 바뀌지 않는다', () => {
    const p: Progress = { 5: { readAt: D1, memo: '감사' } };
    expect(markRead(p, 5, D2)).toBe(p);
    const q = markManyRead(p, [4, 5, 6], D2);
    expect(q[5]).toEqual({ readAt: D1, memo: '감사' });
    expect(q[4]).toEqual({ readAt: D2 });
    expect(q[6]).toEqual({ readAt: D2 });
  });

  it('완료 취소는 기록(메모 포함)을 지운다', () => {
    const p: Progress = { 5: { readAt: D1, memo: '감사' } };
    const q = unmark(p, 5);
    expect(isRead(q, 5)).toBe(false);
    expect(q[5]).toBeUndefined();
    expect(p[5]).toBeDefined(); // 원본은 그대로
  });

  it('메모가 있으면 완료 취소 때 메모만 남길 수 있다', () => {
    const p: Progress = { 5: { readAt: D1, memo: '감사', memoAt: D1 } };
    const q = unmark(p, 5, true);
    expect(isRead(q, 5)).toBe(false);
    expect(q[5]).toEqual({ memo: '감사', memoAt: D1 });
    // 메모가 없으면 keepMemo여도 기록이 사라진다
    expect(unmark({ 6: { readAt: D1 } }, 6, true)[6]).toBeUndefined();
  });

  it('완료 이어 읽기 순서와 진도는 메모만 있는 장을 안 읽음으로 본다', () => {
    const p = setMemo({}, 1, '읽기 전 다짐', D1);
    expect(isRead(p, 1)).toBe(false);
    expect(nextUnread(p, plan.readings)?.order).toBe(1);
    expect(countRead(p, plan.readings)).toBe(0);
    // 나중에 완료해도 메모는 그대로
    const q = markRead(p, 1, D2);
    expect(q[1]).toEqual({ readAt: D2, memo: '읽기 전 다짐', memoAt: D1 });
  });
});

describe('메모', () => {
  it('쓰면 memoAt이 기록되고 읽음 상태는 바뀌지 않는다', () => {
    const p = setMemo({ 3: { readAt: D1 } }, 3, '은혜', D2);
    expect(p[3]).toEqual({ readAt: D1, memo: '은혜', memoAt: D2 });
  });

  it('같은 내용이면 바꾸지 않는다', () => {
    const p: Progress = { 3: { readAt: D1, memo: '은혜', memoAt: D1 } };
    expect(setMemo(p, 3, '은혜', D2)).toBe(p);
  });

  it('모두 지우면 메모가 없어지고 읽음은 남는다', () => {
    const p: Progress = { 3: { readAt: D1, memo: '은혜', memoAt: D1 } };
    expect(setMemo(p, 3, '   ', D2)[3]).toEqual({ readAt: D1 });
    // 안 읽은 장의 메모를 지우면 기록 자체가 없어진다
    expect(setMemo({ 4: { memo: 'x', memoAt: D1 } }, 4, '', D2)[4]).toBeUndefined();
  });

  it('150자를 넘으면 앞의 150자만, 이모지도 한 글자', () => {
    expect(memoLength(clampMemo('가'.repeat(200)))).toBe(MEMO_MAX);
    expect(memoLength('🙏🙏')).toBe(2);
    const long = '🙏'.repeat(151);
    const c = clampMemo(long);
    expect(memoLength(c)).toBe(150);
    expect(c.endsWith('🙏')).toBe(true);
  });
});

describe('여러 장', () => {
  it('여러 장 한꺼번에 완료 목록: 안 읽은 장만 순서대로, 스텝을 넘어가도 이어진다', () => {
    const p = markManyRead({}, [1, 3], D1);
    expect(upcomingUnread(p, plan.readings, 4).map((r) => r.order)).toEqual([2, 4, 5, 6]);
    const step1Last = readingsByStep.get(1)!.at(-1)!.order;
    const q = markManyRead({}, Array.from({ length: step1Last - 1 }, (_, i) => i + 1), D1);
    const list = upcomingUnread(q, plan.readings, 3);
    expect(list[0].order).toBe(step1Last);
    expect(list[1].stepId).toBe(2);
    expect(upcomingUnread(markManyRead({}, plan.readings.map((r) => r.order), D1), plan.readings, 5)).toEqual([]);
  });

  it('여기까지 모두 완료: 같은 스텝 안, 이 장까지 안 읽은 장만', () => {
    const step1 = readingsByStep.get(1)!;
    const target = step1[4].order;
    const p: Progress = { [step1[1].order]: { readAt: D1 } };
    const orders = ordersUpTo(p, step1, target);
    expect(orders).toEqual([step1[0].order, step1[2].order, step1[3].order, step1[4].order]);
    // 다른 스텝의 장은 들어가지 않는다
    for (const o of orders) expect(step1.some((r) => r.order === o)).toBe(true);
  });
});
