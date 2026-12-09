import { useMemo, useState } from 'react';
import { useAppData } from '../state/AppDataContext';
import { plan } from '../data/plan';
import { listMemos, type MemoSort } from '../domain/memos';
import { useOpenMemo } from './MemoEditor';

export function MemoList() {
  const { data } = useAppData();
  const openMemo = useOpenMemo();
  const [sort, setSort] = useState<MemoSort>('order');
  const [partId, setPartId] = useState<number | undefined>(undefined);
  const [query, setQuery] = useState('');

  const total = useMemo(() => listMemos(data.progress).length, [data.progress]);
  const items = useMemo(
    () => listMemos(data.progress, { sort, partId, query }),
    [data.progress, sort, partId, query],
  );

  return (
    <section className="rounded-2xl bg-card p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">묵상 메모</h2>
        {total > 0 && <span className="text-sm tabular-nums text-subtext">{total}개</span>}
      </div>

      {total === 0 ? (
        <div className="rounded-xl bg-bg p-5 text-center">
          <p className="font-medium">여기에 나의 묵상이 쌓여요</p>
          <p className="mt-2 text-sm leading-relaxed text-subtext">
            이어 읽기 카드나 읽기표의 연필 아이콘을 누르면 장마다 150자까지 짧은 묵상을 남길 수 있어요.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="메모나 장 이름으로 찾기"
              aria-label="메모 검색"
              className="min-h-11 w-full rounded-xl border border-muted bg-bg px-3 text-base outline-none placeholder:text-subtext/70 focus:border-secondary"
            />
            <div className="flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="정렬" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {(
                  [
                    ['order', '읽기 순서'],
                    ['recent', '최신순'],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={sort === v}
                    onClick={() => setSort(v)}
                    className={`min-h-9 rounded-lg px-3 text-sm ${
                      sort === v ? 'bg-primary font-semibold text-on-primary' : 'text-text'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <select
                value={partId ?? ''}
                onChange={(e) => setPartId(e.target.value ? Number(e.target.value) : undefined)}
                aria-label="파트별 보기"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-muted bg-bg px-3 text-sm outline-none focus:border-secondary"
              >
                <option value="">모든 파트</option>
                {plan.parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id}부 {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {items.length === 0 ? (
            <p className="mt-6 text-center text-sm text-subtext">찾는 메모가 없어요.</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {items.map((m) => (
                <li key={m.order}>
                  <button
                    type="button"
                    onClick={() => openMemo(m.order)}
                    className="w-full rounded-xl bg-bg px-4 py-3 text-left active:opacity-80"
                  >
                    <span className="block whitespace-pre-wrap leading-relaxed">{m.memo}</span>
                    <span className="mt-1.5 block text-sm text-subtext">
                      {m.reading.label} · 스텝 {m.reading.stepId}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
