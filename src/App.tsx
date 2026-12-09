import { useEffect, useState, type ComponentType } from 'react';
import { useAppData } from './state/AppDataContext';
import { IconBook, IconChart, IconList, IconSettings, IconStar } from './components/icons';
import { ReadingTable } from './screens/ReadingTable';
import { SettingsScreen } from './screens/SettingsScreen';
import { ContinueReading } from './screens/ContinueReading';
import { Dashboard } from './screens/Dashboard';
import { Records } from './screens/Records';
import { BadgeCelebration } from './components/badges';
import { Opening } from './screens/Opening';
import { UpdateBanner, usePwaUpdate } from './components/UpdateBanner';
import { getLastActiveAt, shouldShowOpening, touchActive } from './storage/session';

type TabId = 'continue' | 'table' | 'dashboard' | 'records';
type View = TabId | 'settings';

const TABS: { id: TabId; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { id: 'continue', label: '이어 읽기', Icon: IconBook },
  { id: 'table', label: '읽기표', Icon: IconList },
  { id: 'dashboard', label: '대시보드', Icon: IconChart },
  { id: 'records', label: '기록', Icon: IconStar },
];

function useApplyAppearance() {
  const { data } = useAppData();
  const { theme, fontSize } = data.settings;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.font = fontSize;
  }, [theme, fontSize]);
}

const TOUCH_EVERY_MS = 30_000;

/**
 * 오프닝 화면: 앱을 새로 열 때만 (마지막으로 쓴 뒤 30분 이상 지났을 때).
 * 탭을 오가는 동안에는 다시 나오지 않는다. 백그라운드에 오래 있다가 돌아와도 새로 연 것으로 본다.
 */
function useOpening() {
  const { data } = useAppData();
  const enabled = data.settings.showOpening;
  const [show, setShow] = useState(() => enabled && shouldShowOpening(getLastActiveAt(), Date.now()));

  useEffect(() => {
    touchActive();
    let last = Date.now();
    const onActivity = () => {
      const now = Date.now();
      if (now - last > TOUCH_EVERY_MS) {
        last = now;
        touchActive(now);
      }
    };
    const onVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        touchActive(now);
      } else {
        if (enabled && shouldShowOpening(getLastActiveAt(), now)) setShow(true);
        last = now;
        touchActive(now);
      }
    };
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  return { show: show && enabled, dismiss: () => setShow(false) };
}

export default function App() {
  useApplyAppearance();
  const [view, setView] = useState<View>('continue');
  const [lastTab, setLastTab] = useState<TabId>('continue');
  // 52스텝 지도에서 고른 스텝 (읽기표가 그 스텝을 펼쳐 보여 준다)
  const [focusStep, setFocusStep] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (view !== 'settings') setLastTab(view);
  }, [view]);

  const go = (v: View) => {
    setFocusStep(undefined);
    setView(v);
    window.scrollTo(0, 0);
  };
  const openStep = (stepId: number) => {
    setFocusStep(stepId);
    setView('table');
    window.scrollTo(0, 0);
  };

  const opening = useOpening();
  const pwa = usePwaUpdate();

  const title = view === 'settings' ? '설정' : TABS.find((t) => t.id === view)!.label;

  if (opening.show) {
    return (
      <Opening
        onEnter={() => {
          opening.dismiss();
          go('continue');
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh md:flex md:justify-center">
      {/* 넓은 화면: 왼쪽 메뉴 */}
      <nav
        aria-label="주 메뉴"
        className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-1 border-r border-muted px-3 py-6 md:flex"
      >
        <div className="mb-6 px-3 text-lg font-bold text-primary">맥체인 성경 읽기</div>
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => go(id)}
            aria-current={view === id ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-base ${
              view === id ? 'bg-primary text-on-primary font-semibold' : 'text-subtext hover:bg-muted/60'
            }`}
          >
            <Icon className="size-5 shrink-0" />
            {label}
          </button>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col md:max-w-[1100px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-bg/95 px-4 backdrop-blur md:px-8">
          <h1 className="text-lg font-bold">{title}</h1>
          <button
            type="button"
            aria-label="설정"
            onClick={() => go(view === 'settings' ? lastTab : 'settings')}
            className={`grid size-11 place-items-center rounded-full ${
              view === 'settings' ? 'text-primary' : 'text-subtext'
            } hover:bg-muted/60`}
          >
            <IconSettings className="size-6" />
          </button>
        </header>

        <main className="flex-1 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-10">
          {view === 'table' && <ReadingTable key={focusStep ?? 0} focusStep={focusStep} />}
          {view === 'settings' && <SettingsScreen />}
          {view === 'continue' && <ContinueReading onOpenStep={openStep} />}
          {view === 'dashboard' && <Dashboard onOpenStep={openStep} />}
          {view === 'records' && <Records />}
        </main>
        <BadgeCelebration onContinue={() => go('continue')} />
        {pwa.show && <UpdateBanner update={pwa.update} later={pwa.later} />}
      </div>

      {/* 좁은 화면: 하단 탭 */}
      <nav
        aria-label="주 메뉴"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-muted bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => go(id)}
            aria-current={view === id ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${
              view === id ? 'text-primary font-semibold' : 'text-subtext'
            }`}
          >
            <Icon className="size-6" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
