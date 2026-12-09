import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppData } from '../state/AppDataContext';
import {
  partById,
  plan,
  readingByOrder,
  readingsByStep,
  stepById,
  stepsByPart,
  type Part,
  type Reading,
  type Step,
} from '../data/plan';
import { countRead, nextUnread, ordersUpTo, type Progress } from '../domain/progress';
import { useIsWide, useLongPress } from '../lib/hooks';
import { IconArrowDown, IconCheck, IconChevron, IconMemo } from '../components/icons';
import { Sheet, SheetButton } from '../components/Sheet';
import { useOpenMemo } from '../components/MemoEditor';

export function ReadingTable({ focusStep }: { focusStep?: number } = {}) {
  const { data, complete, completeMany, uncomplete } = useAppData();
  const progress = data.progress;
  const wide = useIsWide();
  const next = nextUnread(progress, plan.readings);

  const startStep = focusStep ?? next?.stepId ?? 1;
  const [openParts, setOpenParts] = useState<Set<number>>(
    () => new Set([stepById.get(startStep)!.partId]),
  );
  const [openSteps, setOpenSteps] = useState<Set<number>>(() => new Set([startStep]));
  const [selectedStep, setSelectedStep] = useState<number>(startStep);
  const [menuFor, setMenuFor] = useState<Reading | null>(null);
  const [confirmUndo, setConfirmUndo] = useState<Reading | null>(null);
  const [justDone, setJustDone] = useState<Set<number>>(() => new Set());
  const [highlight, setHighlight] = useState<number | null>(null);
  const [scrollTo, setScrollTo] = useState<number | null>(null);

  const toggleIn = (set: Set<number>, id: number) => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  };

  const toggleChapter = useCallback(
    (r: Reading) => {
      const entry = progress[r.order];
      if (entry?.readAt) {
        if (entry.memo) setConfirmUndo(r);
        else uncomplete(r.order);
      } else {
        complete(r.order);
        setJustDone(new Set([r.order]));
      }
    },
    [progress, complete, uncomplete],
  );

  const goToNext = () => {
    if (!next) return;
    const partId = stepById.get(next.stepId)!.partId;
    setOpenParts((s) => new Set(s).add(partId));
    setOpenSteps((s) => new Set(s).add(next.stepId));
    setSelectedStep(next.stepId);
    setScrollTo(next.order);
  };

  // 52스텝 지도에서 왔으면 그 스텝을 보여 준다
  useEffect(() => {
    if (focusStep === undefined) return;
    document.getElementById(`step-${focusStep}`)?.scrollIntoView({ block: wide ? 'nearest' : 'start' });
    if (!wide) window.scrollBy(0, -64); // 위쪽 머리글만큼
    // 처음 그릴 때 한 번만. 다른 스텝을 고르면 App이 key를 바꿔 새로 그린다.
  }, []);

  // 펼친 뒤 그려지고 나서 스크롤한다
  useEffect(() => {
    if (scrollTo === null) return;
    const el = document.getElementById(`ch-${scrollTo}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById(`step-${readingByOrder.get(scrollTo)!.stepId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
    setHighlight(scrollTo);
    setScrollTo(null);
    const t = window.setTimeout(() => setHighlight(null), 1600);
    return () => window.clearTimeout(t);
  }, [scrollTo]);

  const rowProps = {
    progress,
    justDone,
    highlight,
    onToggle: toggleChapter,
    onLongPress: setMenuFor,
  };

  return (
    <div className="pt-1">
      {next && (
        <button
          type="button"
          onClick={goToNext}
          className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-secondary bg-card px-4 text-base font-medium text-primary active:opacity-80 md:w-auto"
        >
          <IconArrowDown className="size-5" />
          이어 읽을 곳으로 이동
          <span className="text-sm font-normal text-subtext">· {next.label}</span>
        </button>
      )}

      {wide ? (
        <div className="grid grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)] items-start gap-6">
          <nav
            aria-label="파트와 스텝"
            className="sticky top-16 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl bg-card p-2"
          >
            {plan.parts.map((part) => (
              <WidePartList
                key={part.id}
                part={part}
                progress={progress}
                open={openParts.has(part.id)}
                onToggle={() => setOpenParts((s) => toggleIn(s, part.id))}
                selectedStep={selectedStep}
                onSelectStep={setSelectedStep}
              />
            ))}
          </nav>
          <StepDetail stepId={selectedStep} {...rowProps} />
        </div>
      ) : (
        <div className="grid gap-3">
          {plan.parts.map((part) => (
            <section key={part.id} className="overflow-hidden rounded-2xl bg-card">
              <PartHeader
                part={part}
                progress={progress}
                open={openParts.has(part.id)}
                onToggle={() => setOpenParts((s) => toggleIn(s, part.id))}
              />
              {openParts.has(part.id) && (
                <div className="border-t border-muted">
                  {stepsByPart.get(part.id)!.map((step) => (
                    <div key={step.id} className="border-b border-muted last:border-b-0">
                      <StepHeader
                        step={step}
                        progress={progress}
                        open={openSteps.has(step.id)}
                        onToggle={() => setOpenSteps((s) => toggleIn(s, step.id))}
                      />
                      {openSteps.has(step.id) && (
                        <ul className="px-2 pb-3">
                          {readingsByStep.get(step.id)!.map((r) => (
                            <ChapterRow key={r.order} reading={r} {...rowProps} />
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      <UpToHereSheet
        reading={menuFor}
        progress={progress}
        onClose={() => setMenuFor(null)}
        onConfirm={(orders) => {
          completeMany(orders);
          setJustDone(new Set(orders));
          setMenuFor(null);
        }}
      />

      <Sheet open={!!confirmUndo} onClose={() => setConfirmUndo(null)} title="메모도 함께 지울까요?">
        <p className="mb-5 text-subtext">
          {confirmUndo?.label}에 남긴 메모가 있어요. 완료만 취소하고 메모는 남겨 둘 수 있어요.
        </p>
        <div className="grid gap-2">
          <SheetButton
            variant="primary"
            autoFocus
            onClick={() => {
              if (confirmUndo) uncomplete(confirmUndo.order, true);
              setConfirmUndo(null);
            }}
          >
            완료만 취소하고 메모는 남기기
          </SheetButton>
          <SheetButton
            onClick={() => {
              if (confirmUndo) uncomplete(confirmUndo.order, false);
              setConfirmUndo(null);
            }}
          >
            메모도 함께 지우기
          </SheetButton>
          <SheetButton onClick={() => setConfirmUndo(null)}>그대로 두기</SheetButton>
        </div>
      </Sheet>
    </div>
  );
}

/* ───────── 공통 조각 ───────── */

function ProgressBar({ read, total, className = '' }: { read: number; total: number; className?: string }) {
  const pct = total === 0 ? 0 : (read / total) * 100;
  return (
    <div
      className={`h-1.5 overflow-hidden rounded-full bg-muted ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={read}
    >
      <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Count({ read, total }: { read: number; total: number }) {
  return (
    <span className="shrink-0 text-sm tabular-nums text-subtext">
      {read}/{total}
    </span>
  );
}

/** 스텝 상태 점: 안 읽음(바탕), 읽는 중(보조색), 완료(주색) */
function StepDot({ read, total }: { read: number; total: number }) {
  if (read === total)
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
        <IconCheck className="size-3.5" />
      </span>
    );
  return (
    <span
      className={`size-5 shrink-0 rounded-full border-2 ${read > 0 ? 'border-secondary bg-secondary' : 'border-muted'}`}
    />
  );
}

/* ───────── 휴대폰: 접고 펼치는 목록 ───────── */

function PartHeader({
  part,
  progress,
  open,
  onToggle,
}: {
  part: Part;
  progress: Progress;
  open: boolean;
  onToggle: () => void;
}) {
  const readings = useMemo(
    () => stepsByPart.get(part.id)!.flatMap((s) => readingsByStep.get(s.id)!),
    [part.id],
  );
  const read = countRead(progress, readings);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full items-center gap-3 px-4 py-4 text-left"
    >
      <IconChevron className={`size-5 shrink-0 text-subtext transition-transform ${open ? 'rotate-90' : ''}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-subtext">{part.id}부</span>
        <span className="block font-semibold">{part.title}</span>
      </span>
      <Count read={read} total={readings.length} />
    </button>
  );
}

function StepHeader({
  step,
  progress,
  open,
  onToggle,
}: {
  step: Step;
  progress: Progress;
  open: boolean;
  onToggle: () => void;
}) {
  const readings = readingsByStep.get(step.id)!;
  const read = countRead(progress, readings);
  return (
    <button
      id={`step-${step.id}`}
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full items-start gap-3 px-4 py-3 text-left"
    >
      <span className="mt-0.5">
        <StepDot read={read} total={readings.length} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-subtext">스텝 {step.id}</span>
        <span className="block font-medium">{step.title}</span>
        <span className="mt-0.5 block text-sm text-subtext">{step.summary}</span>
        <span className="mt-2 flex items-center gap-2">
          <ProgressBar read={read} total={readings.length} className="flex-1" />
          <Count read={read} total={readings.length} />
        </span>
      </span>
    </button>
  );
}

type RowProps = {
  progress: Progress;
  justDone: Set<number>;
  highlight: number | null;
  onToggle: (r: Reading) => void;
  onLongPress: (r: Reading) => void;
};

function ChapterRow({ reading, progress, justDone, highlight, onToggle, onLongPress }: RowProps & { reading: Reading }) {
  const entry = progress[reading.order];
  const read = entry?.readAt !== undefined;
  const hasMemo = !!entry?.memo;
  const openMemo = useOpenMemo();
  const press = useLongPress(
    () => onLongPress(reading),
    () => onToggle(reading),
  );
  return (
    <li id={`ch-${reading.order}`} className="flex items-center">
      <button
        type="button"
        role="checkbox"
        aria-checked={read}
        aria-description="길게 누르면 여기까지 모두 완료"
        {...press}
        className={`no-callout flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors active:bg-muted/60 ${
          highlight === reading.order ? 'bg-secondary/40' : ''
        }`}
      >
        <span
          key={read ? 'r' : 'u'}
          className={`grid size-7 shrink-0 place-items-center rounded-full ${
            read ? 'bg-primary text-on-primary' : 'border-2 border-secondary'
          } ${read && justDone.has(reading.order) ? 'check-pop' : ''}`}
        >
          {read && <IconCheck className="size-4" />}
        </span>
        <span className={`min-w-0 flex-1 ${read ? 'text-subtext' : ''}`}>{reading.label}</span>
      </button>
      <button
        type="button"
        onClick={() => openMemo(reading.order)}
        aria-label={hasMemo ? `${reading.label} 메모 보기` : `${reading.label} 메모 쓰기`}
        className={`grid size-11 shrink-0 place-items-center rounded-full active:bg-muted/60 ${
          hasMemo ? 'text-primary' : 'text-subtext/40 hover:text-subtext'
        }`}
      >
        <IconMemo className="size-5" />
      </button>
    </li>
  );
}

/* ───────── 넓은 화면: 왼쪽 목록 + 오른쪽 장 목록 ───────── */

function WidePartList({
  part,
  progress,
  open,
  onToggle,
  selectedStep,
  onSelectStep,
}: {
  part: Part;
  progress: Progress;
  open: boolean;
  onToggle: () => void;
  selectedStep: number;
  onSelectStep: (id: number) => void;
}) {
  return (
    <div className="mb-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-muted/50"
      >
        <IconChevron className={`size-4 shrink-0 text-subtext transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {part.id}부 {part.title}
        </span>
      </button>
      {open && (
        <ul className="mt-0.5 grid gap-0.5 pl-2">
          {stepsByPart.get(part.id)!.map((step) => {
            const readings = readingsByStep.get(step.id)!;
            const read = countRead(progress, readings);
            const selected = selectedStep === step.id;
            return (
              <li key={step.id}>
                <button
                  id={`step-${step.id}`}
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  aria-current={selected ? 'true' : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${
                    selected ? 'bg-secondary/50 font-medium' : 'hover:bg-muted/50'
                  }`}
                >
                  <StepDot read={read} total={readings.length} />
                  <span className="min-w-0 flex-1">
                    <span className="text-subtext">{step.id}.</span> {step.title}
                  </span>
                  <Count read={read} total={readings.length} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function StepDetail({ stepId, ...rowProps }: RowProps & { stepId: number }) {
  const step = stepById.get(stepId)!;
  const part = partById.get(step.partId)!;
  const readings = readingsByStep.get(stepId)!;
  const read = countRead(rowProps.progress, readings);
  return (
    <section className="rounded-2xl bg-card p-5">
      <p className="text-sm text-subtext">
        {part.id}부 {part.title} · 스텝 {step.id}
      </p>
      <h2 className="mt-1 text-xl font-semibold">{step.title}</h2>
      <p className="mt-1 text-sm text-subtext">{step.summary}</p>
      <div className="mt-3 flex items-center gap-2">
        <ProgressBar read={read} total={readings.length} className="flex-1" />
        <Count read={read} total={readings.length} />
      </div>
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-x-2">
        {readings.map((r) => (
          <ChapterRow key={r.order} reading={r} {...rowProps} />
        ))}
      </ul>
    </section>
  );
}

/* ───────── 길게 누르기: 여기까지 모두 완료 ───────── */

function UpToHereSheet({
  reading,
  progress,
  onClose,
  onConfirm,
}: {
  reading: Reading | null;
  progress: Progress;
  onClose: () => void;
  onConfirm: (orders: number[]) => void;
}) {
  const openMemo = useOpenMemo();
  const orders = reading ? ordersUpTo(progress, readingsByStep.get(reading.stepId)!, reading.order) : [];
  const hasMemo = !!(reading && progress[reading.order]?.memo);
  return (
    <Sheet open={!!reading} onClose={onClose} title={reading?.label}>
      <p className="mb-5 text-subtext">
        {orders.length > 0
          ? `스텝 ${reading?.stepId} 안에서 이 장까지 아직 체크하지 않은 ${orders.length}장을 한 번에 완료해요.`
          : '이 스텝에서 여기까지 모두 읽었어요.'}
      </p>
      <div className="grid gap-2">
        {orders.length > 0 && (
          <SheetButton variant="primary" autoFocus onClick={() => onConfirm(orders)}>
            여기까지 모두 완료 ({orders.length}장)
          </SheetButton>
        )}
        <SheetButton
          onClick={() => {
            if (reading) openMemo(reading.order);
            onClose();
          }}
        >
          {hasMemo ? '메모 보기' : '메모 쓰기'}
        </SheetButton>
        <SheetButton onClick={onClose}>닫기</SheetButton>
      </div>
    </Sheet>
  );
}
