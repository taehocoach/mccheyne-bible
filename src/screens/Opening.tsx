import { useEffect, useMemo, useState } from 'react';
import { useAppData } from '../state/AppDataContext';
import { plan } from '../data/plan';
import { listMemos, pickRandomMemo } from '../domain/memos';
import { memoLength, nextUnread } from '../domain/progress';
import { useOpenMemo } from '../components/MemoEditor';

/**
 * 오프닝 메모 글자 크기. 메모는 150자까지라 범위를 고정해 두면 늘 같은 느낌으로 보인다.
 * - 전체 범위: 18px ~ 26px (글자 크기 설정과 상관없이 고정)
 * - 짧은 메모(40자까지): 22 ~ 26px
 * - 중간(90자까지):      20 ~ 23px
 * - 긴 메모(150자까지):  18 ~ 20px
 * 각 구간 안에서는 화면 너비(vw)를 따라가다 최소·최대에서 멈춘다.
 * 18px, 320px 너비에서도 150자가 스크롤 없이 카드 한 장에 들어간다.
 */
function memoSize(text: string): string {
  const n = memoLength(text);
  if (n <= 40) return 'text-[clamp(22px,7vw,26px)] leading-[1.7]';
  if (n <= 90) return 'text-[clamp(20px,6.2vw,23px)] leading-[1.7]';
  return 'text-[clamp(18px,5.6vw,20px)] leading-[1.65]';
}

/**
 * 앱을 새로 열 때 지난 묵상 하나를 다시 만나는 화면.
 * 날짜는 보여 주지 않고, 장과 스텝만 적는다.
 */
export function Opening({ onEnter }: { onEnter: () => void }) {
  const { data } = useAppData();
  const openMemo = useOpenMemo();
  const memos = useMemo(() => listMemos(data.progress), [data.progress]);
  const [order, setOrder] = useState<number | undefined>(() => pickRandomMemo(memos)?.order);

  const current = memos.find((m) => m.order === order);
  // 보고 있던 메모를 고쳐서 지웠으면 다른 메모로
  useEffect(() => {
    if (!current && memos.length > 0) setOrder(pickRandomMemo(memos)?.order);
  }, [current, memos]);

  const next = nextUnread(data.progress, plan.readings);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] short:pt-[max(0.75rem,env(safe-area-inset-top))]">
      <p className="px-1 text-sm text-subtext">{current ? '지난 묵상' : '묵상 메모'}</p>

      <div className="flex flex-1 flex-col justify-center py-4 short:py-2">
        {current ? (
          <>
            <button
              key={current.order}
              type="button"
              onClick={() => openMemo(current.order)}
              aria-label={`${current.reading.label} 메모 고치기`}
              className="card-in w-full rounded-3xl bg-card px-5 py-7 text-left shadow-sm active:opacity-90 sm:px-7 sm:py-9 short:py-5"
            >
              <p className={`whitespace-pre-wrap font-serif ${memoSize(current.memo)}`}>{current.memo}</p>
              <p className="mt-5 text-sm text-subtext short:mt-3">
                {current.reading.label} · 스텝 {current.reading.stepId}
              </p>
            </button>
            {memos.length > 1 && (
              <button
                type="button"
                onClick={() => setOrder(pickRandomMemo(memos, current.order)?.order)}
                className="mx-auto mt-3 min-h-11 rounded-full px-5 text-sm text-primary active:bg-muted/60"
              >
                다른 메모
              </button>
            )}
          </>
        ) : (
          <div className="card-in rounded-3xl bg-card px-7 py-9">
            <p className="font-serif text-[22px] leading-relaxed">여기에 나의 묵상이 쌓여요</p>
            <p className="mt-4 text-sm leading-relaxed text-subtext">
              장마다 마음에 남은 말씀이나 다짐을 150자까지 남겨 두면, 앱을 열 때 이곳에서 하나씩 다시 만나요.
              메모는 쓰고 싶을 때만 써도 괜찮아요.
            </p>
          </div>
        )}
      </div>

      {/* 아주 작은 화면 + 아주 큰 글자에서도 [이어 읽기]가 늘 보이도록 아래에 붙여 둔다 */}
      <div className="sticky bottom-0 -mx-4 grid gap-3 bg-bg px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 short:gap-2 short:pb-[max(0.75rem,env(safe-area-inset-bottom))] short:pt-2">
        <p className="text-center text-sm text-subtext">
          {next ? `이어서 읽을 장 · ${next.label}` : `${plan.readings.length.toLocaleString('ko-KR')}장을 모두 읽었어요`}
        </p>
        <button
          type="button"
          onClick={onEnter}
          className="min-h-14 w-full rounded-2xl bg-primary text-lg font-semibold text-on-primary active:opacity-85 short:min-h-12"
        >
          이어 읽기
        </button>
      </div>
    </div>
  );
}
