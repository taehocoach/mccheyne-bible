import { describe, expect, it } from 'vitest';
import { defaultSettings, migrate, SCHEMA_VERSION } from './schema';
import { kstDate } from '../lib/date';

describe('migrate', () => {
  it('데이터가 없으면 빈 기록과 기본 설정', () => {
    const d = migrate(undefined);
    expect(d.schemaVersion).toBe(SCHEMA_VERSION);
    expect(d.progress).toEqual({});
    expect(d.settings).toEqual(defaultSettings);
  });

  it('schemaVersion이 없는 예전 데이터도 기록을 지우지 않는다', () => {
    const d = migrate({ progress: { 1: { readAt: '2026-12-09', memo: '시작' } } });
    expect(d.schemaVersion).toBe(SCHEMA_VERSION);
    expect(d.progress[1]).toEqual({ readAt: '2026-12-09', memo: '시작', memoAt: '2026-12-09' });
  });

  it('2 → 3: 예전 메모는 그대로, memoAt은 완료 날짜로 채운다', () => {
    const d = migrate({
      schemaVersion: 2,
      progress: { 7: { readAt: '2026-11-01', memo: '감사' }, 8: { readAt: '2026-11-02' } },
      celebrated: ['first'],
    });
    expect(d.schemaVersion).toBe(3);
    expect(d.progress[7]).toEqual({ readAt: '2026-11-01', memo: '감사', memoAt: '2026-11-01' });
    expect(d.progress[8]).toEqual({ readAt: '2026-11-02' });
    expect(d.celebrated).toEqual(['first']);
  });

  it('3: 안 읽은 장의 메모도 남긴다', () => {
    const d = migrate({ schemaVersion: 3, progress: { 9: { memo: '읽기 전에', memoAt: '2026-12-01' } } });
    expect(d.progress[9]).toEqual({ memo: '읽기 전에', memoAt: '2026-12-01' });
  });

  it('1 → 2: 축하한 배지 목록은 비워 두고 기록은 그대로', () => {
    const d = migrate({ schemaVersion: 1, progress: { 1: { readAt: '2026-12-09' } }, settings: {} });
    expect(d.schemaVersion).toBe(SCHEMA_VERSION);
    expect(d.celebrated).toBeUndefined();
    expect(d.progress[1]).toEqual({ readAt: '2026-12-09' });
  });

  it('2: 축하한 배지 목록을 읽고 중복과 이상한 값은 걸러 낸다', () => {
    const d = migrate({ schemaVersion: 2, progress: {}, celebrated: ['first', 'first', 3, 'days-7'] });
    expect(d.celebrated).toEqual(['first', 'days-7']);
  });

  it('빠진 설정은 기본값으로 채운다', () => {
    const d = migrate({ schemaVersion: 1, progress: {}, settings: { theme: 'dark' } });
    expect(d.settings).toEqual({ ...defaultSettings, theme: 'dark' });
  });

  it('잘못된 항목만 걸러 내고, 합친 긴 메모는 지우지 않는다 (안전 한도 1,000자)', () => {
    const d = migrate({
      schemaVersion: 1,
      progress: {
        2: { readAt: 'bad' },
        3: { readAt: '2026-12-09', memo: 'ㄱ'.repeat(300) },
        4: { readAt: '2026-12-09', memo: 'ㄴ'.repeat(5000) },
        x: { readAt: '2026-12-09' },
      },
    });
    expect(Object.keys(d.progress)).toEqual(['3', '4']);
    expect(d.progress[3].memo).toHaveLength(300);
    expect(d.progress[4].memo).toHaveLength(1000);
  });
});

describe('kstDate', () => {
  it('한국 시간 기준 날짜', () => {
    // UTC 12월 9일 15:30 = 한국 12월 10일 00:30
    expect(kstDate(new Date('2026-12-09T15:30:00Z'))).toBe('2026-12-10');
    expect(kstDate(new Date('2026-12-09T14:59:00Z'))).toBe('2026-12-09');
  });
});
