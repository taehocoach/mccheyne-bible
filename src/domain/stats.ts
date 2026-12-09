// 대시보드 숫자들. 모두 늘어나기만 하는 기록에서 계산한다.
import { addDays, daysBetween } from '../lib/date';
import type { Reading, Step } from '../data/plan';
import { countRead, readDates, type Progress } from './progress';

/** 함께한 날: 한 장이라도 완료한 서로 다른 날의 수 (연속 아님) */
export function togetherDays(progress: Progress): number {
  return new Set(readDates(progress)).size;
}

export type StepStatus = 'none' | 'reading' | 'done';

export function stepStatus(progress: Progress, stepReadings: Reading[]): StepStatus {
  const read = countRead(progress, stepReadings);
  if (read === 0) return 'none';
  return read === stepReadings.length ? 'done' : 'reading';
}

export function countDoneSteps(
  progress: Progress,
  steps: Step[],
  readingsByStep: Map<number, Reading[]>,
): number {
  return steps.filter((s) => stepStatus(progress, readingsByStep.get(s.id)!) === 'done').length;
}

export type Tally = { read: number; total: number };

export function tally(progress: Progress, readings: Reading[]): Tally {
  return { read: countRead(progress, readings), total: readings.length };
}

/** 소수점 없이 내림한 진도율. 다 읽기 전에는 100%를 보여 주지 않는다. */
export function percent({ read, total }: Tally): number {
  if (total === 0) return 0;
  return Math.floor((read / total) * 100);
}

/** 예상 완독을 보여 주려면 기록이 이만큼은 있어야 한다 */
export const PACE_MIN_DAYS = 3;

export type FinishEstimate =
  | { kind: 'done' }
  | { kind: 'notEnough' }
  | { kind: 'month'; year: number; month: number };

/**
 * 지금 속도라면 언제쯤 다 읽을지 (월 단위).
 * 읽은 날 평균 장 수 × 읽은 날의 비율 = 첫 기록부터 지금까지의 평균 속도.
 */
export function estimateFinish(progress: Progress, totalChapters: number, today: string): FinishEstimate {
  const dates = readDates(progress);
  const read = dates.length;
  if (read >= totalChapters) return { kind: 'done' };
  const readDays = togetherDays(progress);
  if (read === 0 || readDays < PACE_MIN_DAYS) return { kind: 'notEnough' };

  let first = today;
  for (const d of dates) if (d < first) first = d;
  const span = Math.max(1, daysBetween(first, today) + 1);

  const perReadDay = read / readDays;
  const readDayRatio = readDays / span;
  const perDay = perReadDay * readDayRatio;

  const daysLeft = Math.ceil((totalChapters - read) / perDay);
  const finish = addDays(today, daysLeft);
  return { kind: 'month', year: Number(finish.slice(0, 4)), month: Number(finish.slice(5, 7)) };
}
