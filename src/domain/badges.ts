// 배지: 시간 제약이 없고 쌓이기만 한다. 연속 읽기 배지는 없다.
// 받은 배지는 기록에서 다시 계산한다 (완료를 취소하면 사라질 수 있음).
import { plan, readingsByStep, stepsByPart, TOTAL_CHAPTERS, type Reading } from '../data/plan';
import { countRead, type Progress } from './progress';
import { countDoneSteps, togetherDays } from './stats';

export type BadgeCategory = '시작' | '함께한 날' | '분량' | '파트' | '스텝' | '특별' | '완독' | '기록';

export type Badge = {
  id: string;
  category: BadgeCategory;
  name: string;
  /** 아직 못 받았을 때 보여 주는 조건 */
  condition: string;
  /** 배지 안에 들어가는 짧은 표시 */
  mark: string;
  earned: (s: BadgeStats) => boolean;
};

export type BadgeStats = {
  read: number;
  days: number;
  doneSteps: number;
  memos: number;
  partDone: Set<number>;
  psalmsDone: boolean;
  ntDone: boolean;
  otDone: boolean;
};

const PSALMS: Reading[] = plan.readings.filter((r) => r.book === '시편');
const NT: Reading[] = plan.readings.filter((r) => r.testament === 'NT');
const OT: Reading[] = plan.readings.filter((r) => r.testament === 'OT');
const PART_READINGS: Map<number, Reading[]> = new Map(
  plan.parts.map((p) => [p.id, stepsByPart.get(p.id)!.flatMap((s) => readingsByStep.get(s.id)!)]),
);

export function badgeStats(progress: Progress): BadgeStats {
  const all = (list: Reading[]) => countRead(progress, list) === list.length;
  const partDone = new Set<number>();
  for (const [id, list] of PART_READINGS) if (all(list)) partDone.add(id);
  return {
    read: countRead(progress, plan.readings),
    days: togetherDays(progress),
    doneSteps: countDoneSteps(progress, plan.steps, readingsByStep),
    memos: Object.values(progress).filter((e) => !!e.memo).length,
    partDone,
    psalmsDone: all(PSALMS),
    ntDone: all(NT),
    otDone: all(OT),
  };
}

const fmt = (n: number) => n.toLocaleString('ko-KR');
const HALF = Math.ceil(TOTAL_CHAPTERS / 2); // 595

export const BADGES: Badge[] = [
  { id: 'first', category: '시작', name: '첫걸음', condition: '첫 장 완료', mark: '첫', earned: (s) => s.read >= 1 },

  ...[7, 30, 100].map(
    (n): Badge => ({
      id: `days-${n}`,
      category: '함께한 날',
      name: `함께한 날 ${n}일`,
      condition: `성경을 읽은 날 누적 ${n}일`,
      mark: `${n}일`,
      earned: (s) => s.days >= n,
    }),
  ),

  ...[100, 500].map(
    (n): Badge => ({
      id: `chapters-${n}`,
      category: '분량',
      name: `${n}장`,
      condition: `누적 ${n}장 완료`,
      mark: `${n}`,
      earned: (s) => s.read >= n,
    }),
  ),
  {
    id: 'halfway',
    category: '분량',
    name: '반환점',
    condition: `누적 ${fmt(HALF)}장 완료`,
    mark: '½',
    earned: (s) => s.read >= HALF,
  },

  ...plan.parts.map(
    (p): Badge => ({
      id: `part-${p.id}`,
      category: '파트',
      name: `${p.id}부 완료`,
      condition: `${p.id}부의 모든 장 완료`,
      mark: `${p.id}부`,
      earned: (s) => s.partDone.has(p.id),
    }),
  ),

  ...[10, 26, 52].map(
    (n): Badge => ({
      id: `steps-${n}`,
      category: '스텝',
      name: `스텝 ${n}`,
      condition: `스텝 ${n}개 완료`,
      mark: `S${n}`,
      earned: (s) => s.doneSteps >= n,
    }),
  ),

  {
    id: 'psalms',
    category: '특별',
    name: '시편 150편',
    condition: '흩어져 있는 시편 150편을 모두 읽기',
    mark: '시',
    earned: (s) => s.psalmsDone,
  },
  {
    id: 'nt',
    category: '특별',
    name: '신약 완주',
    condition: `신약 ${fmt(NT.length)}장 완료`,
    mark: '신',
    earned: (s) => s.ntDone,
  },
  {
    id: 'ot',
    category: '특별',
    name: '구약 완주',
    condition: `구약 ${fmt(OT.length)}장 완료`,
    mark: '구',
    earned: (s) => s.otDone,
  },

  {
    id: 'complete',
    category: '완독',
    name: '맥체인 완주',
    condition: `${fmt(TOTAL_CHAPTERS)}장 완료`,
    mark: '완',
    earned: (s) => s.read >= TOTAL_CHAPTERS,
  },

  {
    id: 'memos-30',
    category: '기록',
    name: '묵상가',
    condition: '메모 30개 작성',
    mark: '묵',
    earned: (s) => s.memos >= 30,
  },
];

export const BADGE_BY_ID: Map<string, Badge> = new Map(BADGES.map((b) => [b.id, b]));

/** 지금 기록으로 받은 배지 id 목록 (BADGES 순서) */
export function earnedBadgeIds(progress: Progress): string[] {
  const s = badgeStats(progress);
  return BADGES.filter((b) => b.earned(s)).map((b) => b.id);
}

/** 받았지만 아직 축하하지 않은 배지 */
export function uncelebrated(earned: string[], celebrated: string[]): string[] {
  const seen = new Set(celebrated);
  return earned.filter((id) => !seen.has(id));
}
