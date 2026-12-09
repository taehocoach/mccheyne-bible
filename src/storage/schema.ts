import { clampMemo, MEMO_STORE_MAX, type Progress, type ProgressEntry } from '../domain/progress';

/**
 * 1: progress, settings
 * 2: celebrated 추가 (축하 화면을 이미 띄운 배지 id). 1에서 올라오면 비워 두고,
 *    앱이 처음 열릴 때 그때 받은 배지로 채운다 (예전 배지를 한꺼번에 축하하지 않도록).
 * 3: 메모를 읽음과 따로 둔다 (readAt 없이 memo만 있는 장 = 안 읽음 + 메모). memoAt 추가.
 */
export const SCHEMA_VERSION = 3;

export type Theme = 'light' | 'dark' | 'system';
export type FontSize = 'normal' | 'large' | 'xlarge';

export type Settings = {
  showPace: boolean;
  showOpening: boolean;
  theme: Theme;
  fontSize: FontSize;
  lastBackupAt?: string;
};

export type AppData = {
  schemaVersion: number;
  progress: Progress;
  settings: Settings;
  /** 축하 화면을 이미 띄운 배지 id. 늘어나기만 한다. 없으면 아직 기준을 정하지 않은 상태. */
  celebrated?: string[];
};

export const defaultSettings: Settings = {
  showPace: false,
  showOpening: true,
  theme: 'system',
  fontSize: 'normal',
};

export function emptyAppData(): AppData {
  return { schemaVersion: SCHEMA_VERSION, progress: {}, settings: { ...defaultSettings }, celebrated: [] };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (x: unknown): x is string => typeof x === 'string' && DATE_RE.test(x);

/** 읽음(readAt)과 메모(memo)는 따로 남을 수 있다. 둘 다 없으면 기록이 없는 것. */
function sanitizeProgress(input: unknown): Progress {
  const out: Progress = {};
  if (!input || typeof input !== 'object') return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    const order = Number(key);
    if (!Number.isInteger(order) || order < 1) continue;
    if (!value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const entry: ProgressEntry = {};
    if (isDate(v.readAt)) entry.readAt = v.readAt;
    if (typeof v.memo === 'string' && v.memo.trim() !== '') {
      entry.memo = clampMemo(v.memo, MEMO_STORE_MAX);
      // 3 이전 메모에는 memoAt이 없다: 최신순 정렬을 위해 완료 날짜로 채운다
      if (isDate(v.memoAt)) entry.memoAt = v.memoAt;
      else if (entry.readAt) entry.memoAt = entry.readAt;
    }
    if (entry.readAt === undefined && entry.memo === undefined) continue;
    out[order] = entry;
  }
  return out;
}

function sanitizeSettings(input: unknown): Settings {
  const s = { ...defaultSettings };
  if (!input || typeof input !== 'object') return s;
  const v = input as Record<string, unknown>;
  if (typeof v.showPace === 'boolean') s.showPace = v.showPace;
  if (typeof v.showOpening === 'boolean') s.showOpening = v.showOpening;
  if (v.theme === 'light' || v.theme === 'dark' || v.theme === 'system') s.theme = v.theme;
  if (v.fontSize === 'normal' || v.fontSize === 'large' || v.fontSize === 'xlarge') s.fontSize = v.fontSize;
  if (isDate(v.lastBackupAt)) s.lastBackupAt = v.lastBackupAt;
  return s;
}

/**
 * 어떤 버전의 저장 데이터든 현재 구조로 바꾼다. 읽을 수 있는 기록은 지우지 않는다.
 * 구조가 바뀌면 여기에 `if (version < N)` 단계를 차례로 더한다.
 */
export function migrate(input: unknown): AppData {
  if (!input || typeof input !== 'object') return emptyAppData();
  const v = input as Record<string, unknown>;
  const version = typeof v.schemaVersion === 'number' ? v.schemaVersion : 0;

  // 0 (schemaVersion 없음) → 1: 같은 모양으로 보고 그대로 읽는다.
  // 1 → 2: celebrated를 비워 둔다 (앱이 처음 열릴 때 채운다).
  // 2 → 3: 메모가 읽음과 따로 남을 수 있게 됐다. 예전 기록은 모두 readAt이 있으므로 그대로 읽고,
  //        메모의 memoAt은 readAt으로 채운다 (sanitizeProgress).
  // (앞으로 바뀌는 단계는 이 아래에 추가)
  const celebrated =
    version >= 2 && Array.isArray(v.celebrated)
      ? [...new Set(v.celebrated.filter((x): x is string => typeof x === 'string'))]
      : undefined;

  const out: AppData = {
    schemaVersion: SCHEMA_VERSION,
    progress: sanitizeProgress(v.progress),
    settings: sanitizeSettings(v.settings),
  };
  if (celebrated) out.celebrated = celebrated;
  return out;
}
