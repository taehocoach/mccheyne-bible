// 자동 스냅숏: 같은 기기 안에 남겨 두는 이전 기록. 최근 7개만 보관한다.
import type { AppData } from './schema';

export const SNAPSHOT_MAX = 7;

export type SnapshotKind =
  /** 그날 처음 기록이 바뀌기 직전 (하루 한 번) */
  | 'daily'
  /** 보관 파일로 바꾸거나 합치기 직전 */
  | 'before-import'
  /** 이전 기록으로 되돌리기 직전 */
  | 'before-restore'
  /** 전체 초기화 직전 */
  | 'before-reset';

export const SNAPSHOT_LABEL: Record<SnapshotKind, string> = {
  daily: '자동 보관',
  'before-import': '파일 불러오기 전',
  'before-restore': '되돌리기 전',
  'before-reset': '초기화 전',
};

export type Snapshot = {
  /** 만든 시각 (ISO). 고유 id로도 쓴다. */
  id: string;
  /** 한국 시간 날짜 YYYY-MM-DD */
  date: string;
  kind: SnapshotKind;
  data: AppData;
};

/** 오늘 하루 한 번 스냅숏을 이미 남겼는지 */
export function hasDailySnapshot(list: Snapshot[], today: string): boolean {
  return list.some((s) => s.kind === 'daily' && s.date === today);
}

/** 새 스냅숏을 앞에 넣고 최근 SNAPSHOT_MAX개만 남긴다 (최신이 먼저) */
export function pushSnapshot(list: Snapshot[], s: Snapshot, max = SNAPSHOT_MAX): Snapshot[] {
  return [s, ...list.filter((x) => x.id !== s.id)].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, max);
}

/** 기록이 하나도 없으면 남길 필요가 없다 */
export function isEmptyData(data: AppData): boolean {
  return Object.keys(data.progress).length === 0;
}
