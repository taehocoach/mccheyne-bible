import { describe, expect, it } from 'vitest';
import { plan, readingsByStep } from '../data/plan';
import { markManyRead, unmark, type Progress } from './progress';
import { countDoneSteps, estimateFinish, percent, stepStatus, tally, togetherDays } from './stats';
import { addDays, daysBetween } from '../lib/date';

const orders = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('함께한 날', () => {
  it('기록이 없으면 0일', () => {
    expect(togetherDays({})).toBe(0);
  });

  it('같은 날 여러 장은 하루, 떨어진 날도 모두 센다 (연속 아님)', () => {
    let p: Progress = markManyRead({}, [1, 2, 3], '2026-12-01');
    p = markManyRead(p, [4], '2026-12-05');
    p = markManyRead(p, [5, 6], '2027-01-20');
    expect(togetherDays(p)).toBe(3);
  });

  it('메모만 있는 장(안 읽음)은 함께한 날에 들어가지 않는다', () => {
    const p: Progress = { 1: { readAt: '2026-12-01' }, 2: { memo: '다짐', memoAt: '2026-12-03' } };
    expect(togetherDays(p)).toBe(1);
  });

  it('완료를 취소해도 다른 날의 기록은 그대로', () => {
    const p: Progress = { 1: { readAt: '2026-12-01' }, 2: { readAt: '2026-12-02' } };
    expect(togetherDays(unmark(p, 2))).toBe(1);
  });
});

describe('스텝 상태와 진도', () => {
  const step1 = readingsByStep.get(1)!;

  it('안 읽음 / 읽는 중 / 완료', () => {
    expect(stepStatus({}, step1)).toBe('none');
    expect(stepStatus(markManyRead({}, [step1[0].order], '2026-12-01'), step1)).toBe('reading');
    const all = markManyRead({}, step1.map((r) => r.order), '2026-12-01');
    expect(stepStatus(all, step1)).toBe('done');
    expect(countDoneSteps(all, plan.steps, readingsByStep)).toBe(1);
  });

  it('구약·신약 합계', () => {
    const ot = plan.readings.filter((r) => r.testament === 'OT');
    const nt = plan.readings.filter((r) => r.testament === 'NT');
    const p = markManyRead({}, step1.map((r) => r.order), '2026-12-01');
    const n = tally(p, nt);
    const o = tally(p, ot);
    expect(n.total).toBe(260);
    expect(o.total).toBe(929);
    expect(n.read + o.read).toBe(step1.length);
  });

  it('진도율은 내림 (다 읽기 전에는 100%가 아니다)', () => {
    expect(percent({ read: 1188, total: 1189 })).toBe(99);
    expect(percent({ read: 1189, total: 1189 })).toBe(100);
    expect(percent({ read: 0, total: 0 })).toBe(0);
  });
});

describe('예상 완독 시기', () => {
  it('기록이 적으면 아직 보여 주지 않는다', () => {
    expect(estimateFinish({}, 1189, '2026-12-09').kind).toBe('notEnough');
    const p = markManyRead({}, [1, 2], '2026-12-08');
    expect(estimateFinish(p, 1189, '2026-12-09').kind).toBe('notEnough');
  });

  it('다 읽었으면 done', () => {
    const p = markManyRead({}, orders(1, 1189), '2026-12-09');
    expect(estimateFinish(p, 1189, '2026-12-09')).toEqual({ kind: 'done' });
  });

  it('매일 4장씩 10일 읽으면 남은 1,149장은 288일 뒤', () => {
    let p: Progress = {};
    const start = '2026-12-01';
    for (let d = 0; d < 10; d++) p = markManyRead(p, orders(d * 4 + 1, d * 4 + 4), addDays(start, d));
    const today = '2026-12-10';
    const est = estimateFinish(p, 1189, today);
    // 288일 뒤 = 2027-09-24
    expect(addDays(today, 288)).toBe('2027-09-24');
    expect(est).toEqual({ kind: 'month', year: 2027, month: 9 });
  });

  it('이틀에 한 번 8장씩 읽어도 같은 속도로 본다', () => {
    let p: Progress = {};
    const start = '2026-12-01';
    for (let k = 0; k < 5; k++) p = markManyRead(p, orders(k * 8 + 1, k * 8 + 8), addDays(start, k * 2));
    const today = '2026-12-10'; // 10일 동안 40장
    expect(daysBetween(start, today)).toBe(9);
    expect(estimateFinish(p, 1189, today)).toEqual({ kind: 'month', year: 2027, month: 9 });
  });
});
