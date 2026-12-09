import { describe, expect, it } from 'vitest';
import {
  BackupError,
  backupFileName,
  makeBackup,
  MEMO_JOIN,
  mergeAppData,
  parseBackup,
  settleCelebrated,
  summarize,
} from './backup';
import { emptyAppData, SCHEMA_VERSION, type AppData } from './schema';
import { hasDailySnapshot, pushSnapshot, type Snapshot } from './snapshots';
import { setMemo } from '../domain/progress';

const withProgress = (progress: AppData['progress'], extra: Partial<AppData> = {}): AppData => ({
  ...emptyAppData(),
  progress,
  ...extra,
});

describe('보관 파일', () => {
  it('파일 이름', () => {
    expect(backupFileName('2026-12-09')).toBe('맥체인성경읽기-백업-2026-12-09.json');
  });

  it('만들고 다시 읽으면 같은 기록', () => {
    const data = withProgress(
      { 1: { readAt: '2026-11-01', memo: '감사', memoAt: '2026-11-01' }, 2: { memo: '다짐', memoAt: '2026-11-02' } },
      { celebrated: ['first'] },
    );
    data.settings.theme = 'dark';
    const text = JSON.stringify(makeBackup(data, '2026-12-09'));
    const back = parseBackup(text);
    expect(back.createdAt).toBe('2026-12-09');
    expect(back.data).toEqual(data);
    expect(summarize(back.data)).toEqual({ read: 1, memos: 2 });
  });

  it('예전 버전 앱에서 만든 파일도 읽는다 (버전 1, 메모가 완료 기록 안에)', () => {
    const old = {
      app: 'mccheyne-reading',
      schemaVersion: 1,
      createdAt: '2026-10-01',
      data: { progress: { 3: { readAt: '2026-09-30', memo: '옛 메모' } }, settings: { theme: 'light' } },
    };
    const { data } = parseBackup(JSON.stringify(old));
    expect(data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(data.progress[3]).toEqual({ readAt: '2026-09-30', memo: '옛 메모', memoAt: '2026-09-30' });
    expect(data.settings.theme).toBe('light');
  });

  it('다른 파일이면 알아들을 수 있는 말로 거절', () => {
    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow('맥체인 성경 읽기 보관 파일이 아니에요');
  });
});

describe('합치기', () => {
  it('읽은 장은 모두 읽음, 날짜는 먼저 읽은 날', () => {
    const a = withProgress({ 1: { readAt: '2026-11-05' }, 2: { readAt: '2026-11-05' } });
    const b = withProgress({ 1: { readAt: '2026-11-01' }, 3: { readAt: '2026-11-02' } });
    const m = mergeAppData(a, b);
    expect(m.progress[1].readAt).toBe('2026-11-01');
    expect(m.progress[2].readAt).toBe('2026-11-05');
    expect(m.progress[3].readAt).toBe('2026-11-02');
    expect(summarize(m).read).toBe(3);
  });

  it('같은 장의 메모가 다르면 둘 다 남긴다', () => {
    const a = withProgress({ 1: { readAt: '2026-11-01', memo: '휴대폰 메모', memoAt: '2026-11-01' } });
    const b = withProgress({ 1: { memo: 'PC 메모', memoAt: '2026-11-03' } });
    const m = mergeAppData(a, b);
    expect(m.progress[1]).toEqual({ readAt: '2026-11-01', memo: `휴대폰 메모${MEMO_JOIN}PC 메모`, memoAt: '2026-11-03' });
  });

  it('같은 메모는 하나만, 같은 파일을 두 번 합쳐도 늘어나지 않는다', () => {
    const a = withProgress({ 1: { readAt: '2026-11-01', memo: '감사', memoAt: '2026-11-01' } });
    const b = withProgress({ 1: { readAt: '2026-11-01', memo: '평안', memoAt: '2026-11-02' } });
    const once = mergeAppData(a, b);
    const twice = mergeAppData(once, b);
    expect(twice.progress[1].memo).toBe(once.progress[1].memo);
    expect(mergeAppData(a, a).progress[1].memo).toBe('감사');
  });

  it('합친 긴 메모를 고쳐도 잘리지 않는다', () => {
    const long = 'ㄱ'.repeat(150) + MEMO_JOIN + 'ㄴ'.repeat(150);
    const p = setMemo({}, 1, long.slice(0, -1), '2026-12-09');
    expect(Array.from(p[1].memo!).length).toBe(301);
  });

  it('설정은 지금 기기의 것을 쓴다', () => {
    const a = withProgress({});
    a.settings.fontSize = 'xlarge';
    const b = withProgress({});
    b.settings.fontSize = 'normal';
    expect(mergeAppData(a, b).settings.fontSize).toBe('xlarge');
  });

  it('기록을 바꾼 뒤 이미 받은 배지는 축하한 것으로', () => {
    const d = settleCelebrated(withProgress({ 1: { readAt: '2026-11-01' } }, { celebrated: [] }));
    expect(d.celebrated).toContain('first');
  });
});

describe('자동 스냅숏', () => {
  const snap = (id: string, date: string, kind: Snapshot['kind'] = 'daily'): Snapshot => ({
    id,
    date,
    kind,
    data: emptyAppData(),
  });

  it('하루 한 번만', () => {
    const list = [snap('2026-12-09T01:00:00Z', '2026-12-09')];
    expect(hasDailySnapshot(list, '2026-12-09')).toBe(true);
    expect(hasDailySnapshot(list, '2026-12-10')).toBe(false);
    expect(hasDailySnapshot([snap('2026-12-10T01:00:00Z', '2026-12-10', 'before-import')], '2026-12-10')).toBe(false);
  });

  it('최근 7개만 남기고 최신이 먼저', () => {
    let list: Snapshot[] = [];
    for (let d = 1; d <= 9; d++) {
      const day = `2026-12-0${d}`;
      list = pushSnapshot(list, snap(`${day}T00:00:00Z`, day));
    }
    expect(list).toHaveLength(7);
    expect(list[0].date).toBe('2026-12-09');
    expect(list.at(-1)!.date).toBe('2026-12-03');
  });
});
