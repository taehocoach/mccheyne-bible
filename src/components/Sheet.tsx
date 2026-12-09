import { useEffect, type ReactNode } from 'react';

/** 휴대폰에서는 아래에서 올라오는 시트, 넓은 화면에서는 가운데 작은 창 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/30 md:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl md:rounded-2xl md:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function SheetButton({
  children,
  onClick,
  variant = 'plain',
  autoFocus,
}: {
  children: ReactNode;
  onClick: () => void;
  /** danger는 전체 초기화 확인 창에서만 쓴다 */
  variant?: 'primary' | 'plain' | 'danger';
  autoFocus?: boolean;
}) {
  const cls =
    variant === 'primary'
      ? 'bg-primary text-on-primary'
      : variant === 'danger'
        ? 'bg-danger text-card'
        : 'bg-muted/60 text-text';
  return (
    <button
      type="button"
      autoFocus={autoFocus}
      onClick={onClick}
      className={`min-h-12 w-full rounded-xl px-4 text-base font-medium ${cls} active:opacity-80`}
    >
      {children}
    </button>
  );
}
