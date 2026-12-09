// 저장 로직은 이 폴더에만 둔다. 화면 코드는 이 모듈의 함수만 쓴다.
import { createStore, get, set } from 'idb-keyval';
import { emptyAppData, migrate, type AppData } from './schema';
import { hasDailySnapshot, isEmptyData, pushSnapshot, type Snapshot, type SnapshotKind } from './snapshots';
import { backupFileName, makeBackup } from './backup';

export * from './schema';
export * from './snapshots';
export * from './backup';

const store = createStore('mccheyne-reading', 'kv');
const KEY = 'appData';
const SNAPSHOTS_KEY = 'snapshots';

export async function loadAppData(): Promise<AppData> {
  try {
    const raw = await get(KEY, store);
    if (raw === undefined) return emptyAppData();
    const data = migrate(raw);
    // 예전 구조였으면 새 구조로 바로 저장해 둔다.
    if ((raw as { schemaVersion?: number }).schemaVersion !== data.schemaVersion) {
      await set(KEY, data, store);
    }
    return data;
  } catch (err) {
    console.error('기록을 불러오지 못했습니다', err);
    return emptyAppData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  await set(KEY, data, store);
}

/** 브라우저가 저장 공간이 부족할 때 기록을 임의로 지우지 않도록 요청한다. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/* ───────── 자동 스냅숏 ───────── */

export async function listSnapshots(): Promise<Snapshot[]> {
  try {
    const raw = await get(SNAPSHOTS_KEY, store);
    return Array.isArray(raw) ? (raw as Snapshot[]) : [];
  } catch {
    return [];
  }
}

/** 스냅숏을 남긴다. 기록이 하나도 없으면 남기지 않는다. */
export async function addSnapshot(data: AppData, kind: SnapshotKind, today: string): Promise<void> {
  if (isEmptyData(data)) return;
  const list = await listSnapshots();
  const snap: Snapshot = { id: new Date().toISOString(), date: today, kind, data };
  await set(SNAPSHOTS_KEY, pushSnapshot(list, snap), store);
}

/** 그날 처음 기록이 바뀔 때: 바뀌기 직전 기록을 하루 한 번 남긴다. 남겼으면 true. */
export async function ensureDailySnapshot(before: AppData, today: string): Promise<boolean> {
  const list = await listSnapshots();
  if (hasDailySnapshot(list, today)) return false;
  await addSnapshot(before, 'daily', today);
  return true;
}

/** 스냅숏의 데이터를 지금 구조로 읽는다 (예전 버전에서 남긴 것도) */
export function snapshotData(s: Snapshot): AppData {
  return migrate(s.data);
}

/* ───────── 기록 보관하기 (파일) ───────── */

export type ExportResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * 보관 파일을 만든다. 휴대폰에서는 공유 창을 띄우고, 공유 창이 없으면 내려받는다.
 * 브라우저는 사용자가 누를 때만 파일을 내보낼 수 있으므로 버튼에서 바로 부른다.
 */
export async function exportBackup(data: AppData, today: string): Promise<ExportResult> {
  const name = backupFileName(today);
  const json = JSON.stringify(makeBackup(data, today), null, 2);
  const file = new File([json], name, { type: 'application/json' });

  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled';
      // 공유가 안 되면 내려받기로
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export async function readBackupFile(file: File): Promise<string> {
  return file.text();
}
