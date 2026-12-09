// plan.json은 검증이 끝난 고정 데이터다. 여기서는 읽기만 한다.
import raw from '../../plan.json';

export type Testament = 'OT' | 'NT';

export type Part = { id: number; title: string };
export type Step = { id: number; partId: number; title: string; summary: string };
export type Reading = {
  order: number;
  stepId: number;
  book: string;
  chapter: number;
  label: string;
  testament: Testament;
};

export type Plan = {
  parts: Part[];
  steps: Step[];
  readings: Reading[];
};

export const plan: Plan = raw as Plan;

/** 읽기표 출처 (앱 정보에 표기) */
export const planSource: string = (raw as { source?: string }).source ?? '';

export const TOTAL_CHAPTERS = plan.readings.length;

/** 스텝 id → 그 스텝의 장 목록 (order 순) */
export const readingsByStep: Map<number, Reading[]> = (() => {
  const map = new Map<number, Reading[]>();
  for (const s of plan.steps) map.set(s.id, []);
  for (const r of [...plan.readings].sort((a, b) => a.order - b.order)) {
    map.get(r.stepId)?.push(r);
  }
  return map;
})();

/** 파트 id → 그 파트의 스텝 목록 */
export const stepsByPart: Map<number, Step[]> = (() => {
  const map = new Map<number, Step[]>();
  for (const p of plan.parts) map.set(p.id, []);
  for (const s of plan.steps) map.get(s.partId)?.push(s);
  return map;
})();

export const readingByOrder: Map<number, Reading> = new Map(
  plan.readings.map((r) => [r.order, r]),
);

export const stepById: Map<number, Step> = new Map(plan.steps.map((s) => [s.id, s]));
export const partById: Map<number, Part> = new Map(plan.parts.map((p) => [p.id, p]));
