import type { ReactNode } from 'react';
import { useAppData } from '../state/AppDataContext';
import { plan, readingsByStep, stepsByPart, TOTAL_CHAPTERS } from '../data/plan';
import { estimateFinish, percent, stepStatus, tally, togetherDays, type StepStatus } from '../domain/stats';
import { kstDate } from '../lib/date';

const fmt = (n: number) => n.toLocaleString('ko-KR');

export function Card({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-card p-5 ${className}`}>
      <h2 className="mb-4 text-sm font-medium text-subtext">{title}</h2>
      {children}
    </section>
  );
}

function Bar({ read, total, thick }: { read: number; total: number; thick?: boolean }) {
  return (
    <div
      className={`${thick ? 'h-2.5' : 'h-2'} overflow-hidden rounded-full bg-muted`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={read}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-500"
        style={{ width: `${total ? (read / total) * 100 : 0}%` }}
      />
    </div>
  );
}

/* 전체 진도: 원형 그래프 */
export function OverallCard() {
  const { data } = useAppData();
  const t = tally(data.progress, plan.readings);
  const pct = percent(t);
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <Card title="전체 진도">
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative size-32 shrink-0">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-muted" />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              strokeWidth="12"
              strokeLinecap="round"
              className="stroke-primary transition-[stroke-dashoffset] duration-700"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - t.read / t.total)}
              style={{ opacity: t.read === 0 ? 0 : 1 }}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-2xl font-bold tabular-nums">{pct}%</span>
        </div>
        <div className="min-w-0">
          <p className="text-3xl font-bold tabular-nums">{fmt(t.read)}장</p>
          <p className="mt-1 text-subtext">{fmt(TOTAL_CHAPTERS)}장 중</p>
        </div>
      </div>
    </Card>
  );
}

/* 파트별 진도: 8개 가로 막대 */
export function PartsCard() {
  const { data } = useAppData();
  return (
    <Card title="파트별 진도">
      <ul className="grid gap-3.5">
        {plan.parts.map((part) => {
          const readings = stepsByPart.get(part.id)!.flatMap((s) => readingsByStep.get(s.id)!);
          const t = tally(data.progress, readings);
          return (
            <li key={part.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="text-subtext">{part.id}부</span> {part.title}
                </span>
                <span className="shrink-0 tabular-nums text-subtext">
                  {t.read}/{t.total}
                </span>
              </div>
              <Bar {...t} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const STATUS_LABEL: Record<StepStatus, string> = { none: '', reading: '읽는 중', done: '완료' };
const STATUS_CLASS: Record<StepStatus, string> = {
  none: 'bg-muted text-subtext',
  reading: 'bg-secondary text-text',
  done: 'bg-primary text-on-primary',
};

/* 52스텝 지도: 완료는 진한 올리브, 읽는 중은 연한 올리브, 나머지는 바탕 */
export function StepMapCard({ onOpenStep }: { onOpenStep: (stepId: number) => void }) {
  const { data } = useAppData();
  return (
    <Card title="52스텝 지도">
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1.5">
        {plan.steps.map((step) => {
          const status = stepStatus(data.progress, readingsByStep.get(step.id)!);
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onOpenStep(step.id)}
                title={`스텝 ${step.id} ${step.title}`}
                aria-label={`스텝 ${step.id} ${step.title}${status !== 'none' ? `, ${STATUS_LABEL[status]}` : ''}`}
                className={`grid aspect-square w-full place-items-center rounded-lg text-xs font-medium tabular-nums transition-colors hover:ring-2 hover:ring-secondary ${STATUS_CLASS[status]}`}
              >
                {step.id}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtext">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-primary" /> 완료
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-secondary" /> 읽는 중
        </span>
      </div>
    </Card>
  );
}

/* 함께한 날: 누적, 줄어들지 않음. 금색은 여기와 배지에만. */
export function TogetherDaysCard() {
  const { data } = useAppData();
  const days = togetherDays(data.progress);
  return (
    <Card title="함께한 날">
      <p className="text-4xl font-bold tabular-nums text-gold">
        {fmt(days)}
        <span className="ml-1 text-2xl">일</span>
      </p>
      <p className="mt-2 text-sm text-subtext">성경을 펼친 날이 하루하루 쌓여요.</p>
    </Card>
  );
}

/* 구약·신약 */
export function TestamentCard() {
  const { data } = useAppData();
  const rows = [
    { label: '구약', t: tally(data.progress, plan.readings.filter((r) => r.testament === 'OT')) },
    { label: '신약', t: tally(data.progress, plan.readings.filter((r) => r.testament === 'NT')) },
  ];
  return (
    <Card title="구약 · 신약">
      <ul className="grid gap-4">
        {rows.map(({ label, t }) => (
          <li key={label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="font-medium">{label}</span>
              <span className="text-sm tabular-nums text-subtext">
                {fmt(t.read)} / {fmt(t.total)}장 · {percent(t)}%
              </span>
            </div>
            <Bar {...t} thick />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* 예상 완독 시기: 설정에서 켰을 때만, 월 단위로 */
export function PaceCard() {
  const { data } = useAppData();
  const est = estimateFinish(data.progress, TOTAL_CHAPTERS, kstDate());
  if (est.kind === 'done') return null;
  return (
    <Card title="예상 완독 시기">
      {est.kind === 'month' ? (
        <p className="text-lg">
          지금 속도라면 <span className="font-bold">{est.year}년 {est.month}월</span>쯤
        </p>
      ) : (
        <p className="text-subtext">며칠 더 읽고 나면 예상 시기를 알려 드릴게요.</p>
      )}
    </Card>
  );
}
