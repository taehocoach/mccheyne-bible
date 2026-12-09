import { describe, expect, it } from 'vitest';
import { plan, readingsByStep, stepsByPart } from '../data/plan';
import { markManyRead, unmark, type Progress } from './progress';
import { BADGES, earnedBadgeIds, uncelebrated } from './badges';
import { addDays } from '../lib/date';

const D = '2026-12-09';
const orders = (list: { order: number }[]) => list.map((r) => r.order);
const firstN = (n: number) => plan.readings.slice().sort((a, b) => a.order - b.order).slice(0, n).map((r) => r.order);
const has = (p: Progress, id: string) => earnedBadgeIds(p).includes(id);

describe('배지 목록', () => {
  it('23개, id가 겹치지 않는다', () => {
    expect(BADGES).toHaveLength(23);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(23);
  });

  it('시편은 150편', () => {
    expect(plan.readings.filter((r) => r.book === '시편')).toHaveLength(150);
  });
});

describe('배지 조건', () => {
  it('기록이 없으면 배지도 없다', () => {
    expect(earnedBadgeIds({})).toEqual([]);
  });

  it('첫걸음: 어느 장이든 첫 장 완료', () => {
    expect(has(markManyRead({}, [500], D), 'first')).toBe(true);
  });

  it('함께한 날 7일은 연속이 아니어도 된다', () => {
    let p: Progress = {};
    for (let i = 0; i < 6; i++) p = markManyRead(p, [i + 1], addDays(D, i * 10));
    expect(has(p, 'days-7')).toBe(false);
    p = markManyRead(p, [7], addDays(D, 200));
    expect(has(p, 'days-7')).toBe(true);
    expect(has(p, 'days-30')).toBe(false);
  });

  it('분량: 100장, 500장, 반환점 595장', () => {
    expect(has(markManyRead({}, firstN(99), D), 'chapters-100')).toBe(false);
    expect(has(markManyRead({}, firstN(100), D), 'chapters-100')).toBe(true);
    expect(has(markManyRead({}, firstN(594), D), 'halfway')).toBe(false);
    const p = markManyRead({}, firstN(595), D);
    expect(has(p, 'halfway')).toBe(true);
    expect(has(p, 'chapters-500')).toBe(true);
  });

  it('파트 완료: 그 파트의 모든 장', () => {
    const part1 = stepsByPart.get(1)!.flatMap((s) => readingsByStep.get(s.id)!);
    const p = markManyRead({}, orders(part1), D);
    expect(has(p, 'part-1')).toBe(true);
    expect(has(p, 'part-2')).toBe(false);
    expect(has(unmark(p, part1[0].order), 'part-1')).toBe(false);
  });

  it('스텝 10개 완료', () => {
    const nine = plan.steps.slice(0, 9).flatMap((s) => orders(readingsByStep.get(s.id)!));
    expect(has(markManyRead({}, nine, D), 'steps-10')).toBe(false);
    const ten = plan.steps.slice(0, 10).flatMap((s) => orders(readingsByStep.get(s.id)!));
    expect(has(markManyRead({}, ten, D), 'steps-10')).toBe(true);
  });

  it('시편 150편, 신약 완주, 구약 완주', () => {
    const psalms = plan.readings.filter((r) => r.book === '시편');
    expect(has(markManyRead({}, orders(psalms), D), 'psalms')).toBe(true);
    expect(has(markManyRead({}, orders(psalms.slice(1)), D), 'psalms')).toBe(false);
    const nt = plan.readings.filter((r) => r.testament === 'NT');
    const p = markManyRead({}, orders(nt), D);
    expect(has(p, 'nt')).toBe(true);
    expect(has(p, 'ot')).toBe(false);
  });

  it('맥체인 완주: 1,189장 모두 받으면 메모 배지 빼고 다 받는다', () => {
    const p = markManyRead({}, firstN(1189), D);
    const earned = earnedBadgeIds(p);
    expect(earned).toContain('complete');
    expect(earned).toContain('steps-52');
    // 하루에 다 읽었으니 함께한 날 배지는 1일 뿐
    expect(earned).not.toContain('days-7');
    expect(earned).not.toContain('memos-30');
  });

  it('묵상가: 메모 30개', () => {
    const p: Progress = {};
    for (let i = 1; i <= 29; i++) p[i] = { readAt: D, memo: `메모 ${i}` };
    expect(has(p, 'memos-30')).toBe(false);
    p[30] = { readAt: D, memo: '서른' };
    expect(has(p, 'memos-30')).toBe(true);
  });

  it('완료를 취소하면 배지가 사라질 수 있다', () => {
    const p = markManyRead({}, [1], D);
    expect(has(unmark(p, 1), 'first')).toBe(false);
  });
});

describe('축하할 배지', () => {
  it('이미 축하한 배지는 다시 축하하지 않는다', () => {
    expect(uncelebrated(['first', 'days-7'], ['first'])).toEqual(['days-7']);
    expect(uncelebrated(['first'], ['first', 'chapters-100'])).toEqual([]);
  });
});
