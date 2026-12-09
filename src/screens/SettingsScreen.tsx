import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppData } from '../state/AppDataContext';
import {
  BackupError,
  exportBackup,
  listSnapshots,
  mergeAppData,
  parseBackup,
  readBackupFile,
  SNAPSHOT_LABEL,
  snapshotData,
  summarize,
  type AppData,
  type DataSummary,
  type FontSize,
  type Snapshot,
  type Theme,
} from '../storage';
import { planSource } from '../data/plan';
import { formatDate, formatDateShort, kstDate } from '../lib/date';
import { Sheet, SheetButton } from '../components/Sheet';

const fmt = (n: number) => n.toLocaleString('ko-KR');
const summaryText = (s: DataSummary) => `읽은 장 ${fmt(s.read)}장, 메모 ${fmt(s.memos)}개`;

export function SettingsScreen() {
  const { data, updateSettings } = useAppData();
  const { theme, fontSize, showPace, showOpening } = data.settings;

  // 스냅숏 목록은 기록을 바꾼 뒤 다시 읽는다
  const [snapshots, setSnapshots] = useState<Snapshot[] | null>(null);
  const reloadSnapshots = useCallback(() => {
    listSnapshots().then(setSnapshots);
  }, []);
  useEffect(reloadSnapshots, [reloadSnapshots]);

  return (
    <div className="mx-auto mt-2 grid max-w-xl gap-4 pb-4">
      <Section>
        <div className="grid gap-5">
          <Switch
            checked={showOpening}
            onChange={(v) => updateSettings({ showOpening: v })}
            label="오프닝 화면"
            description="앱을 새로 열 때 지난 묵상 메모 하나를 먼저 보여 줘요."
          />
          <Switch
            checked={showPace}
            onChange={(v) => updateSettings({ showPace: v })}
            label="예상 완독 시기 보기"
            description='대시보드에 "지금 속도라면 ○월쯤"을 보여 줘요.'
          />
        </div>
      </Section>

      <Section title="화면 모드">
        <Segmented<Theme>
          value={theme}
          onChange={(v) => updateSettings({ theme: v })}
          options={[
            ['light', '라이트'],
            ['dark', '다크'],
            ['system', '시스템'],
          ]}
        />
      </Section>

      <Section title="글자 크기">
        <Segmented<FontSize>
          value={fontSize}
          onChange={(v) => updateSettings({ fontSize: v })}
          options={[
            ['normal', '보통'],
            ['large', '크게'],
            ['xlarge', '아주 크게'],
          ]}
        />
      </Section>

      <BackupSection onChanged={reloadSnapshots} />
      <RestoreSection snapshots={snapshots} onChanged={reloadSnapshots} />
      <ResetSection onChanged={reloadSnapshots} />

      <Section title="앱 정보">
        <p className="text-sm leading-relaxed text-subtext">읽기표 출처: {planSource}</p>
        <p className="mt-2 text-sm leading-relaxed text-subtext">
          기록은 이 기기의 브라우저에만 저장돼요. 서버로 보내지 않아요.
        </p>
      </Section>
    </div>
  );
}

/* ───────── 기록 보관하기 ───────── */

type ImportPreview = { data: AppData; createdAt?: string; summary: DataSummary };

function BackupSection({ onChanged }: { onChanged: () => void }) {
  const { data, updateSettings, replaceData } = useAppData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [error, setError] = useState('');
  const today = kstDate();
  const last = data.settings.lastBackupAt;

  const onExport = async () => {
    setBusy(true);
    setStatus('');
    try {
      const result = await exportBackup(data, today);
      if (result !== 'cancelled') {
        updateSettings({ lastBackupAt: today });
        setStatus(result === 'shared' ? '보관 파일을 보냈어요.' : '보관 파일을 내려받았어요.');
      }
    } catch {
      setStatus('파일을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setStatus('');
    try {
      const parsed = parseBackup(await readBackupFile(file));
      setPreview({ ...parsed, summary: summarize(parsed.data) });
    } catch (err) {
      setError(err instanceof BackupError ? err.message : '파일을 읽지 못했어요. 파일을 다시 골라 주세요.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const apply = async (mode: 'replace' | 'merge') => {
    if (!preview) return;
    const next =
      mode === 'replace'
        ? // 바꾸기: 기록과 설정 모두 파일 내용으로. 마지막 보관 날짜만 이 기기의 것을 남긴다.
          { ...preview.data, settings: { ...preview.data.settings, lastBackupAt: data.settings.lastBackupAt } }
        : mergeAppData(data, preview.data);
    setPreview(null);
    await replaceData(next, 'before-import');
    setStatus(mode === 'replace' ? '파일 내용으로 바꿨어요.' : '두 기록을 합쳤어요.');
    onChanged();
  };

  return (
    <Section title="기록 보관하기">
      <p className="mb-4 text-sm leading-relaxed text-subtext">
        기록은 기기마다 따로 저장돼요. 기기를 바꾸거나 따로 보관하고 싶을 때 파일로 만들어 두세요. 주로 쓸 기기
        하나를 정해 두면 편해요.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onExport}
          disabled={busy}
          className="min-h-12 rounded-xl bg-primary px-4 text-base font-medium text-on-primary active:opacity-85 disabled:opacity-60"
        >
          보관 파일 만들기
        </button>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="min-h-12 rounded-xl border border-secondary px-4 text-base font-medium text-primary active:bg-muted/60"
        >
          보관 파일 불러오기
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </div>
      <p className="mt-3 text-sm text-subtext" aria-live="polite">
        {status || (last ? `마지막 보관: ${formatDateShort(last, today)}` : '아직 만든 보관 파일이 없어요.')}
      </p>

      <Sheet open={!!preview} onClose={() => setPreview(null)} title="보관 파일 불러오기">
        {preview && (
          <>
            <div className="rounded-xl bg-bg p-4">
              <p className="font-medium">{summaryText(preview.summary)}</p>
              {preview.createdAt && (
                <p className="mt-1 text-sm text-subtext">{formatDate(preview.createdAt)}에 만든 파일</p>
              )}
            </div>
            <p className="mt-3 text-sm text-subtext">지금 이 기기: {summaryText(summarize(data))}</p>
            <ul className="mt-4 grid gap-1.5 text-sm leading-relaxed text-subtext">
              <li>
                <span className="font-medium text-text">합치기</span>: 두 기록에서 읽은 장은 모두 읽음으로, 같은 장의
                메모가 다르면 둘 다 남겨요.
              </li>
              <li>
                <span className="font-medium text-text">바꾸기</span>: 이 기기의 기록을 파일 내용으로 바꿔요.
              </li>
              <li>어느 쪽이든 지금 기록은 &lsquo;이전 기록으로 되돌리기&rsquo;에 한 번 더 남겨 둬요.</li>
            </ul>
            <div className="mt-5 grid gap-2">
              <SheetButton variant="primary" autoFocus onClick={() => apply('merge')}>
                합치기
              </SheetButton>
              <SheetButton onClick={() => apply('replace')}>파일 내용으로 바꾸기</SheetButton>
              <SheetButton onClick={() => setPreview(null)}>그만두기</SheetButton>
            </div>
          </>
        )}
      </Sheet>

      <Sheet open={!!error} onClose={() => setError('')} title="보관 파일 불러오기">
        <p className="mb-5 text-subtext">{error}</p>
        <SheetButton autoFocus onClick={() => setError('')}>
          닫기
        </SheetButton>
      </Sheet>
    </Section>
  );
}

/* ───────── 이전 기록으로 되돌리기 ───────── */

function RestoreSection({ snapshots, onChanged }: { snapshots: Snapshot[] | null; onChanged: () => void }) {
  const { replaceData } = useAppData();
  const [target, setTarget] = useState<Snapshot | null>(null);
  const [done, setDone] = useState('');

  const restore = async () => {
    if (!target) return;
    const s = target;
    setTarget(null);
    await replaceData(snapshotData(s), 'before-restore');
    setDone(`${formatDate(s.date)} 기록으로 되돌렸어요.`);
    onChanged();
  };

  return (
    <Section title="이전 기록으로 되돌리기">
      <p className="mb-3 text-sm leading-relaxed text-subtext">
        기록이 바뀌는 날마다 하루 한 번, 바뀌기 직전 기록을 이 기기에 자동으로 남겨요. 최근 7개까지 보관해요.
      </p>
      {snapshots === null ? null : snapshots.length === 0 ? (
        <p className="text-sm text-subtext">아직 남겨 둔 이전 기록이 없어요.</p>
      ) : (
        <ul className="grid gap-1.5">
          {snapshots.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setTarget(s)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-bg px-4 py-2.5 text-left active:opacity-80"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{formatDate(s.date)}</span>
                  <span className="block text-sm text-subtext">{summaryText(summarize(snapshotData(s)))}</span>
                </span>
                <span className="shrink-0 text-xs text-subtext">{SNAPSHOT_LABEL[s.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {done && (
        <p className="mt-3 text-sm text-subtext" aria-live="polite">
          {done}
        </p>
      )}

      <Sheet open={!!target} onClose={() => setTarget(null)} title="이 기록으로 되돌릴까요?">
        {target && (
          <>
            <div className="rounded-xl bg-bg p-4">
              <p className="font-medium">{formatDate(target.date)}</p>
              <p className="mt-1 text-sm text-subtext">{summaryText(summarize(snapshotData(target)))}</p>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-subtext">
              지금 기록은 &lsquo;되돌리기 전&rsquo; 기록으로 한 번 더 남겨 두니, 다시 돌아올 수 있어요.
            </p>
            <div className="mt-5 grid gap-2">
              <SheetButton variant="primary" autoFocus onClick={restore}>
                되돌리기
              </SheetButton>
              <SheetButton onClick={() => setTarget(null)}>그만두기</SheetButton>
            </div>
          </>
        )}
      </Sheet>
    </Section>
  );
}

/* ───────── 전체 초기화 (두 번 확인, 빨간색은 여기서만) ───────── */

function ResetSection({ onChanged }: { onChanged: () => void }) {
  const { data, resetAll } = useAppData();
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [done, setDone] = useState(false);
  const s = summarize(data);

  const reset = async () => {
    setStage(0);
    await resetAll();
    setDone(true);
    onChanged();
  };

  return (
    <Section title="전체 초기화">
      <p className="mb-3 text-sm leading-relaxed text-subtext">
        읽은 장, 메모, 배지를 모두 지우고 처음부터 시작해요. 화면 설정은 그대로 남아요.
      </p>
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setStage(1);
        }}
        className="min-h-12 w-full rounded-xl bg-muted/60 px-4 text-base font-medium active:opacity-80"
      >
        전체 초기화
      </button>
      {done && (
        <p className="mt-3 text-sm text-subtext" aria-live="polite">
          기록을 모두 지웠어요. 지우기 직전 기록은 &lsquo;이전 기록으로 되돌리기&rsquo;에 남아 있어요.
        </p>
      )}

      <Sheet open={stage === 1} onClose={() => setStage(0)} title="모든 기록을 지울까요?">
        <p className="mb-5 text-sm leading-relaxed text-subtext">
          {summaryText(s)}와 받은 배지가 모두 지워져요. 지우기 직전 기록은 이 기기의 &lsquo;이전 기록으로
          되돌리기&rsquo;에 남겨 둬요.
        </p>
        <div className="grid gap-2">
          <SheetButton autoFocus onClick={() => setStage(0)}>
            그만두기
          </SheetButton>
          <SheetButton onClick={() => setStage(2)}>계속</SheetButton>
        </div>
      </Sheet>

      <Sheet open={stage === 2} onClose={() => setStage(0)} title="정말 모두 지울까요?">
        <p className="mb-5 text-sm leading-relaxed text-danger">
          이 기기에서 {summaryText(s)}가 지워져요. 보관 파일이 없다면 다른 기기에서도 되살릴 수 없어요.
        </p>
        <div className="grid gap-2">
          <SheetButton autoFocus onClick={() => setStage(0)}>
            그만두기
          </SheetButton>
          <SheetButton variant="danger" onClick={reset}>
            모두 지우기
          </SheetButton>
        </div>
      </Sheet>
    </Section>
  );
}

/* ───────── 조각 ───────── */

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5">
      {title && <h2 className="mb-3 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 text-left"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="mt-1 block text-sm text-subtext">{description}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-muted'}`}
      >
        <span
          className={`absolute top-1 size-5 rounded-full bg-card shadow transition-[left] ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </button>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  return (
    <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`min-h-11 rounded-lg px-2 text-sm ${
            value === v ? 'bg-primary font-semibold text-on-primary' : 'text-text'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
