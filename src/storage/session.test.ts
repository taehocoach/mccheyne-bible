import { describe, expect, it } from 'vitest';
import { OPENING_IDLE_MS, shouldShowOpening } from './session';

describe('오프닝을 띄우는 때', () => {
  const now = 1_800_000_000_000;

  it('처음 열면 띄운다', () => {
    expect(shouldShowOpening(null, now)).toBe(true);
  });

  it('30분이 안 지났으면 띄우지 않는다 (탭을 오가는 중)', () => {
    expect(shouldShowOpening(now - 5 * 60 * 1000, now)).toBe(false);
    expect(shouldShowOpening(now - OPENING_IDLE_MS + 1, now)).toBe(false);
  });

  it('30분 이상 지나면 띄운다', () => {
    expect(shouldShowOpening(now - OPENING_IDLE_MS, now)).toBe(true);
    expect(shouldShowOpening(now - 3 * 24 * 60 * 60 * 1000, now)).toBe(true);
  });
});
