import { useEffect, useMemo, useState } from 'react';
import { useAppData } from '../state/AppDataContext';
import { BADGE_BY_ID, BADGES, earnedBadgeIds, uncelebrated, type Badge, type BadgeCategory } from '../domain/badges';

/** 배지 동그라미: 받은 배지는 금색, 아직이면 연한 윤곽선 */
export function BadgeMedal({ badge, earned, size = 'md', pop }: { badge: Badge; earned: boolean; size?: 'md' | 'lg'; pop?: boolean }) {
  const dim = size === 'lg' ? 'size-24 text-2xl' : 'size-16 text-base';
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-bold tabular-nums ${dim} ${
        earned
          ? 'bg-gold text-card shadow-[inset_0_0_0_4px_color-mix(in_srgb,var(--card)_35%,transparent)]'
          : 'border-2 border-dashed border-muted text-subtext/70'
      } ${pop ? 'check-pop' : ''}`}
    >
      {badge.mark}
    </span>
  );
}

/* ───────── 배지 모음 (기록 탭) ───────── */

const CATEGORIES: BadgeCategory[] = ['시작', '함께한 날', '분량', '파트', '스텝', '특별', '완독', '기록'];

export function BadgeCollection() {
  const { data } = useAppData();
  const earned = useMemo(() => new Set(earnedBadgeIds(data.progress)), [data.progress]);
  return (
    <section className="rounded-2xl bg-card p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">배지</h2>
        <span className="text-sm tabular-nums text-subtext">
          받은 배지 <span className="font-semibold text-gold">{earned.size}</span> / {BADGES.length}
        </span>
      </div>
      <div className="grid gap-5">
        {CATEGORIES.map((cat) => (
          <div key={cat}>
            <h3 className="mb-2 text-xs font-medium text-subtext">{cat}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-x-2 gap-y-4">
              {BADGES.filter((b) => b.category === cat).map((b) => {
                const got = earned.has(b.id);
                return (
                  <li key={b.id} className="flex flex-col items-center text-center">
                    <BadgeMedal badge={b} earned={got} />
                    <span className={`mt-2 text-sm ${got ? 'font-semibold' : 'text-subtext'}`}>{b.name}</span>
                    <span className="sr-only">{got ? '받음' : '아직'}</span>
                    {!got && <span className="mt-0.5 text-xs leading-snug text-subtext/80">{b.condition}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ───────── 새 배지 축하 화면 ───────── */

const SHOW_DELAY_MS = 650; // 완료 체크 애니메이션이 끝난 뒤에

export function BadgeCelebration({ onContinue }: { onContinue: () => void }) {
  const { data, markCelebrated } = useAppData();
  const earned = useMemo(() => earnedBadgeIds(data.progress), [data.progress]);
  const pending = useMemo(
    () => uncelebrated(earned, data.celebrated ?? earned),
    [earned, data.celebrated],
  );
  const [shown, setShown] = useState<string[] | null>(null);

  useEffect(() => {
    if (shown || pending.length === 0) return;
    const t = window.setTimeout(() => {
      setShown(pending);
      // 띄우는 순간 기록해 둔다: 창을 닫기 전에 앱을 나가도 다시 띄우지 않는다
      markCelebrated(pending);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [pending, shown, markCelebrated]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!shown) return null;
  const badges = shown.map((id) => BADGE_BY_ID.get(id)!).filter(Boolean);

  function close() {
    setShown(null);
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-text/30 p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="새 배지"
        onClick={(e) => e.stopPropagation()}
        className="card-in w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-xl"
      >
        <p className="text-sm font-medium text-gold">새 배지를 받았어요</p>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {badges.map((b) => (
            <BadgeMedal key={b.id} badge={b} earned size={badges.length > 2 ? 'md' : 'lg'} pop />
          ))}
        </div>

        <ul className="mt-5 grid gap-2">
          {badges.map((b) => (
            <li key={b.id}>
              <p className="text-lg font-bold">{b.name}</p>
              <p className="text-sm text-subtext">{b.condition}</p>
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => {
              close();
              onContinue();
            }}
            className="min-h-12 rounded-xl bg-primary text-base font-semibold text-on-primary active:opacity-85"
          >
            이어 읽기
          </button>
          <button
            type="button"
            onClick={close}
            className="min-h-11 rounded-xl text-sm text-subtext active:bg-muted/60"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
