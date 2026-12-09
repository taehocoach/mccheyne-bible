import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * 앱을 기기에 저장(서비스 워커 등록)하고, 새 버전이 올라왔는지 살핀다.
 * 오프닝 화면이 먼저 나와도 등록은 바로 되도록 App 맨 위에서 부른다.
 */
export function usePwaUpdate() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // 앱을 오래 켜 두어도 한 시간에 한 번 새 버전을 확인한다 (인터넷이 있을 때만)
      if (reg) setInterval(() => navigator.onLine && reg.update(), CHECK_EVERY_MS);
    },
  });
  const [later, setLater] = useState(false);
  return {
    show: needRefresh && !later,
    update: () => updateServiceWorker(true),
    later: () => setLater(true),
  };
}

/**
 * 새 버전 안내. 조용히 한 줄로만 알리고, [나중에]를 누르면 앱을 다시 열 때 저절로 바뀐다.
 * 기록은 기기에 그대로 남는다.
 */
export function UpdateBanner({ update, later }: { update: () => void; later: () => void }) {
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-card py-2 pl-4 pr-2 shadow-lg ring-1 ring-muted md:bottom-6 md:right-6 md:left-auto md:mx-0"
    >
      <p className="min-w-0 flex-1 text-sm">새 버전이 준비됐어요.</p>
      <button type="button" onClick={later} className="min-h-11 shrink-0 rounded-xl px-3 text-sm text-subtext active:bg-muted/60">
        나중에
      </button>
      <button
        type="button"
        onClick={update}
        className="min-h-11 shrink-0 rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary active:opacity-85"
      >
        지금 바꾸기
      </button>
    </div>
  );
}
