// 마지막으로 앱을 쓴 시각. 이 기기에서 오프닝을 띄울지 정하는 데만 쓰는 편의 정보라
// 기록(IndexedDB)이 아니라 localStorage에 둔다. 읽거나 쓰지 못해도 앱은 그대로 동작한다.

export const OPENING_IDLE_MS = 30 * 60 * 1000;
const KEY = 'mccheyne-reading:lastActiveAt';

/** 마지막으로 쓴 지 30분 이상 지났거나 처음 열면 오프닝을 띄운다 */
export function shouldShowOpening(lastActiveAt: number | null, now: number): boolean {
  if (lastActiveAt === null) return true;
  return now - lastActiveAt >= OPENING_IDLE_MS;
}

export function getLastActiveAt(): number | null {
  try {
    const v = localStorage.getItem(KEY);
    const n = v === null ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function touchActive(now: number = Date.now()): void {
  try {
    localStorage.setItem(KEY, String(now));
  } catch {
    // 저장하지 못하면 다음에 오프닝이 한 번 더 나올 뿐이다
  }
}
