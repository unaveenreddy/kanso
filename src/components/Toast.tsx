import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useStore } from "../store";

/**
 * Short status messages ("Card archived. Undo", "List is full"). The live region is always
 * mounted so screen readers announce each new message. A message with an action stays longer,
 * and nothing disappears while the pointer or keyboard focus is on it.
 */
export function Toast() {
  const notice = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!notice || held) return;
    const timer = setTimeout(dismiss, notice.action ? 9000 : 6000);
    return () => clearTimeout(timer);
  }, [notice, held, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3"
    >
      {notice && (
        <div
          key={notice.id}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="pointer-events-auto flex max-w-[460px] items-center gap-3 rounded-[10px] border border-line-strong bg-surface py-2 pr-2 pl-3.5 text-[12.5px] shadow-card-hover"
        >
          <span className="min-w-0 flex-1">{notice.text}</span>
          {notice.action && (
            <button
              onClick={() => {
                notice.action!.run();
                dismiss();
              }}
              className="h-7 shrink-0 rounded-[7px] px-2.5 text-[12px] font-semibold text-link hover:bg-primary-soft pointer-coarse:h-10"
            >
              {notice.action.label}
            </button>
          )}
          <button
            aria-label="Dismiss message"
            onClick={dismiss}
            className="grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
