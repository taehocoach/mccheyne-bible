/** 한국 시간 기준 YYYY-MM-DD 문자열 */
export function kstDate(now: Date = new Date()): string {
  // en-CA 로캘은 YYYY-MM-DD 형식을 돌려준다.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** '2026-12-09' → '2026년 12월 9일' (withYear가 false면 '12월 9일') */
export function formatDate(ymd: string, withYear = true): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return withYear ? `${y}년 ${m}월 ${d}일` : `${m}월 ${d}일`;
}

/** 올해 날짜면 연도를 빼고, 아니면 붙인다 */
export function formatDateShort(ymd: string, today: string): string {
  return formatDate(ymd, ymd.slice(0, 4) !== today.slice(0, 4));
}

const DAY_MS = 86_400_000;

function toUtcMs(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** a부터 b까지 며칠 차이인지 (b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

/** ymd에 n일을 더한 날짜 */
export function addDays(ymd: string, n: number): string {
  return new Date(toUtcMs(ymd) + n * DAY_MS).toISOString().slice(0, 10);
}
