import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../state/AppDataContext';
import { partById, plan, readingsByStep, stepById, TOTAL_CHAPTERS, type Reading } from '../data/plan';
import { countRead, nextUnread, upcomingUnread } from '../domain/progress';
import { IconCheck, IconMemo } from '../components/icons';
import { useOpenMemo } from '../components/MemoEditor';
import { Sheet, SheetButton } from '../components/Sheet';
import { OverallCard, StepMapCard } from '../components/dashboard';

const DONE_ANIMATION_MS = 550;

export function ContinueReading({ onOpenStep }: { onOpenStep: (stepId: number) => void }) {
  const { data, complete, completeMany } = useAppData();
  const progress = data.progress;
  const next = nextUnread(progress, plan.readings);

  // 완료를 누른 뒤 체크 애니메이션 동안 방금 읽은 장을 잠깐 그대로 보여 준다
  const [finishing, setFinishing] = useState<Reading | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const [bulkOpen, setBulkOpen] = useState(false);
  const openMemo = useOpenMemo();

  const shown = finishing ?? next;

  const onComplete = () => {
    if (!next || finishing) return;
    complete(next.order); // 저장은 바로 한다
    setFinishing(next);
    timer.current = window.setTimeout(() => setFinishing(null), DONE_ANIMATION_MS);
  };

  if (!shown) return <AllDone />;

  const step = stepById.get(shown.stepId)!;
  const part = partById.get(step.partId)!;
  const stepReadings = readingsByStep.get(step.id)!;
  const stepRead = countRead(progress, stepReadings);
  const hasMemo = !!progress[shown.order]?.memo;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-4 pt-1">
      <section className="grid gap-4">
        <p className="px-1 text-sm text-subtext">
          {part.id}부 {part.title} · 스텝 {step.id} {step.title}
        </p>

        <div className="rounded-3xl bg-card p-6 shadow-sm">
          <div className="-mr-2 -mt-2 flex items-center justify-between gap-2">
            <p className="text-sm text-subtext">이어서 읽을 장</p>
            <button
              type="button"
              onClick={() => openMemo(shown.order)}
              aria-label={hasMemo ? `${shown.label} 메모 보기` : `${shown.label} 메모 쓰기`}
              className={`grid size-11 place-items-center rounded-full active:bg-muted/60 ${
                hasMemo ? 'text-primary' : 'text-subtext/60 hover:text-subtext'
              }`}
            >
              <IconMemo className="size-5" />
            </button>
          </div>
          <h2
            key={shown.order}
            className={`mt-2 text-3xl font-bold tracking-tight ${finishing ? 'text-subtext' : 'card-in'}`}
          >
            {shown.label}
          </h2>

          <button
            type="button"
            onClick={onComplete}
            disabled={!!finishing}
            aria-label={finishing ? `${finishing.label} 완료됨` : `${shown.label} 완료`}
            className="mt-8 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-semibold text-on-primary transition-opacity active:opacity-85"
          >
            {finishing ? (
              <span className="check-pop grid size-8 place-items-center rounded-full bg-on-primary text-primary">
                <IconCheck className="size-5" />
              </span>
            ) : (
              '완료'
            )}
          </button>

          <div className="mt-6">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-subtext">이 스텝</span>
              <span className="tabular-nums">
                {stepReadings.length}장 중 {stepRead}장 읽음
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${(stepRead / stepReadings.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setBulkOpen(true)}
          className="min-h-12 rounded-xl border border-secondary bg-card px-4 text-base font-medium text-primary active:opacity-80"
        >
          여러 장 한꺼번에 완료
        </button>
      </section>

      {/* 넓은 화면에서는 오른쪽 칸, 좁은 화면에서는 아래로 이어진다 */}
      <section className="grid gap-4">
        <OverallCard />
        <StepMapCard onOpenStep={onOpenStep} />
      </section>

      <BulkCompleteSheet
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onConfirm={(orders) => {
          completeMany(orders);
          setBulkOpen(false);
        }}
      />
    </div>
  );
}

function AllDone() {
  return (
    <div className="card-in mx-auto mt-6 max-w-md rounded-3xl bg-card p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary text-on-primary">
        <IconCheck className="size-8" />
      </span>
      <h2 className="mt-4 text-xl font-bold">{TOTAL_CHAPTERS.toLocaleString('ko-KR')}장을 모두 읽었어요</h2>
      <p className="mt-2 text-subtext">맥체인 읽기표의 모든 장을 함께 걸어왔어요.</p>
    </div>
  );
}

/* ───────── 여러 장 한꺼번에 완료 ───────── */

const PAGE = 10;

function BulkCompleteSheet({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (orders: number[]) => void;
}) {
  const { data } = useAppData();
  const [limit, setLimit] = useState(PAGE);
  // 목록의 몇 번째까지 읽었는지 (-1이면 아직 고르지 않음)
  const [upTo, setUpTo] = useState(-1);

  // 창을 열 때마다 처음 상태로. 열려 있는 동안은 목록이 바뀌지 않게 고정한다.
  const [list, setList] = useState<Reading[]>([]);
  useEffect(() => {
    if (!open) return;
    setLimit(PAGE);
    setUpTo(-1);
    setList(upcomingUnread(data.progress, plan.readings, PAGE));
    // data.progress는 일부러 뺀다: 열 때의 목록만 쓴다
  }, [open]);

  const showMore = () => {
    const nextLimit = limit + PAGE;
    setLimit(nextLimit);
    setList(upcomingUnread(data.progress, plan.readings, nextLimit));
  };

  const hasMore = useMemo(
    () => upcomingUnread(data.progress, plan.readings, limit + 1).length > list.length,
    [data.progress, limit, list.length],
  );

  const count = upTo + 1;

  return (
    <Sheet open={open} onClose={onClose} title="여러 장 한꺼번에 완료">
      <p className="mb-3 text-sm text-subtext">읽은 곳까지 누르면 그 앞의 장도 함께 체크돼요.</p>
      <ul className="grid gap-0.5">
        {list.map((r, i) => {
          const checked = i <= upTo;
          const showStep = i === 0 || list[i - 1].stepId !== r.stepId;
          return (
            <li key={r.order}>
              {showStep && (
                <p className="px-3 pb-1 pt-3 text-xs text-subtext first:pt-0">
                  스텝 {r.stepId} {stepById.get(r.stepId)!.title}
                </p>
              )}
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => setUpTo(i === upTo ? i - 1 : i)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left active:bg-muted/60"
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full ${
                    checked ? 'bg-primary text-on-primary' : 'border-2 border-secondary'
                  }`}
                >
                  {checked && <IconCheck className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">{r.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {hasMore && (
        <button
          type="button"
          onClick={showMore}
          className="mt-1 min-h-11 w-full rounded-xl text-sm text-primary active:bg-muted/60"
        >
          다음 장 더 보기
        </button>
      )}
      <div className="sticky bottom-0 -mx-5 mt-3 grid gap-2 bg-card px-5 pt-3">
        <SheetButton
          variant="primary"
          onClick={() => count > 0 && onConfirm(list.slice(0, count).map((r) => r.order))}
        >
          {count > 0 ? `${count}장 완료` : '읽은 곳까지 눌러 주세요'}
        </SheetButton>
        <SheetButton onClick={onClose}>닫기</SheetButton>
      </div>
    </Sheet>
  );
}
