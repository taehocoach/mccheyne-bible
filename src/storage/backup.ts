// 기록 보관하기 (백업 파일) — 만들기, 읽기, 합치기. 모두 순수 함수.
import { earnedBadgeIds } from '../domain/badges';
import type { Progress, ProgressEntry } from '../domain/progress';
import { migrate, SCHEMA_VERSION, type AppData } from './schema';

export const BACKUP_APP_ID = 'mccheyne-reading';

export type BackupFile = {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  /** 파일을 만든 날 (한국 시간 YYYY-MM-DD) */
  createdAt: string;
  data: AppData;
};

export type DataSummary = { read: number; memos: number };

export function summarize(data: Pick<AppData, 'progress'>): DataSummary {
  let read = 0;
  let memos = 0;
  for (const e of Object.values(data.progress)) {
    if (e.readAt) read++;
    if (e.memo) memos++;
  }
  return { read, memos };
}

export function backupFileName(today: string): string {
  return `맥체인성경읽기-백업-${today}.json`;
}

export function makeBackup(data: AppData, today: string): BackupFile {
  return { app: BACKUP_APP_ID, schemaVersion: SCHEMA_VERSION, createdAt: today, data };
}

export class BackupError extends Error {}

/**
 * 보관 파일을 읽는다. 예전 버전 앱에서 만든 파일도 지금 구조로 바꿔 읽는다.
 * 읽을 수 없으면 BackupError (화면에 그대로 보여 줄 수 있는 문장).
 */
export function parseBackup(text: string): { data: AppData; createdAt?: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('맥체인 성경 읽기 보관 파일이 아니에요. 파일을 다시 골라 주세요.');
  }
  if (!raw || typeof raw !== 'object' || (raw as { app?: unknown }).app !== BACKUP_APP_ID) {
    throw new BackupError('맥체인 성경 읽기 보관 파일이 아니에요. 파일을 다시 골라 주세요.');
  }
  const f = raw as { createdAt?: unknown; data?: unknown; schemaVersion?: unknown };
  const inner = f.data && typeof f.data === 'object' ? { ...(f.data as object) } : {};
  // 파일 바깥의 schemaVersion이 안쪽 데이터의 버전이다
  if (typeof f.schemaVersion === 'number' && (inner as { schemaVersion?: unknown }).schemaVersion === undefined) {
    (inner as { schemaVersion?: number }).schemaVersion = f.schemaVersion;
  }
  const data = migrate(inner);
  const createdAt =
    typeof f.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.createdAt) ? f.createdAt : undefined;
  return { data, createdAt };
}

const minDate = (a?: string, b?: string) => (a && b ? (a < b ? a : b) : (a ?? b));
const maxDate = (a?: string, b?: string) => (a && b ? (a > b ? a : b) : (a ?? b));

/** 메모 둘을 함께 남길 때 사이에 넣는 줄 */
export const MEMO_JOIN = '\n\n';

function mergeEntry(a: ProgressEntry | undefined, b: ProgressEntry | undefined): ProgressEntry {
  if (!a) return { ...b! };
  if (!b) return { ...a };
  const out: ProgressEntry = {};
  // 읽음: 둘 중 하나라도 읽었으면 읽음. 날짜는 먼저 읽은 날 (함께한 날이 줄지 않게).
  const readAt = minDate(a.readAt, b.readAt);
  if (readAt) out.readAt = readAt;
  // 메모: 같으면 하나, 다르면 둘 다 남긴다 (한쪽이 다른 쪽을 이미 담고 있으면 긴 쪽만).
  if (a.memo && b.memo) {
    if (a.memo === b.memo || a.memo.includes(b.memo)) out.memo = a.memo;
    else if (b.memo.includes(a.memo)) out.memo = b.memo;
    else out.memo = `${a.memo}${MEMO_JOIN}${b.memo}`;
    out.memoAt = maxDate(a.memoAt, b.memoAt);
  } else if (a.memo || b.memo) {
    const src = a.memo ? a : b;
    out.memo = src.memo;
    if (src.memoAt) out.memoAt = src.memoAt;
  }
  return out;
}

/**
 * 합치기: 지금 기기의 기록(current)과 파일(incoming)을 합친다.
 * 읽은 장은 모두 읽음으로, 같은 장의 메모가 다르면 둘 다 남긴다.
 * 설정은 지금 기기의 것을 그대로 쓴다.
 */
export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const progress: Progress = {};
  const orders = new Set([...Object.keys(current.progress), ...Object.keys(incoming.progress)].map(Number));
  for (const o of orders) progress[o] = mergeEntry(current.progress[o], incoming.progress[o]);
  return {
    ...current,
    schemaVersion: SCHEMA_VERSION,
    progress,
    celebrated: [...new Set([...(current.celebrated ?? []), ...(incoming.celebrated ?? [])])],
  };
}

/**
 * 기록을 통째로 바꾼 뒤(불러오기, 되돌리기) 이미 받은 배지를 한꺼번에 축하하지 않도록
 * 지금 받은 배지는 축하한 것으로 둔다.
 */
export function settleCelebrated(data: AppData): AppData {
  return {
    ...data,
    celebrated: [...new Set([...(data.celebrated ?? []), ...earnedBadgeIds(data.progress)])],
  };
}
