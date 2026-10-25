import { DatabaseBackup, X } from "lucide-react";
import { backupDue, describeBackupAge } from "../lib/backup";
import { useStore } from "../store";

const SNOOZE_DAYS = 3;

/** A gentle nudge to export a backup, shown only when one is due. */
export function BackupReminder() {
  const lastBackupAt = useStore((s) => s.lastBackupAt);
  const firstSeenAt = useStore((s) => s.firstSeenAt);
  const intervalDays = useStore((s) => s.backupIntervalDays);
  const snoozedUntil = useStore((s) => s.backupSnoozedUntil);
  const hasData = useStore((s) => s.cards.length > 0);
  const { exportBackup, snoozeBackup, setDataOpen } = useStore();

  const now = Date.now();
  if (!backupDue({ lastBackupAt, firstSeenAt, intervalDays, snoozedUntil, hasData }, now)) return null;

  return (
    <section
      aria-label="Backup reminder"
      className="flex shrink-0 items-start gap-3 border-b border-line bg-warn-soft px-3 py-2.5 sm:px-5"
    >
      <DatabaseBackup size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[12px] leading-relaxed text-ink-2">
        <p className="m-0">
          <strong className="text-ink">{describeBackupAge(lastBackupAt, now)}.</strong> Your boards live only in this
          browser, so a backup file protects them if the browser data is ever cleared.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            onClick={exportBackup}
            className="h-7 rounded-[7px] bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover pointer-coarse:h-10"
          >
            Export backup
          </button>
          <button
            onClick={() => snoozeBackup(SNOOZE_DAYS)}
            className="h-7 rounded-[7px] border border-line bg-surface px-2.5 text-[11px] font-semibold hover:bg-surface-2 pointer-coarse:h-10"
          >
            Remind me in {SNOOZE_DAYS} days
          </button>
          <button
            onClick={() => setDataOpen(true)}
            className="h-7 rounded-[7px] px-2.5 text-[11px] font-semibold text-link hover:bg-surface pointer-coarse:h-10"
          >
            Details
          </button>
        </div>
      </div>
      <button
        aria-label={`Dismiss backup reminder for ${SNOOZE_DAYS} days`}
        onClick={() => snoozeBackup(SNOOZE_DAYS)}
        className="grid size-6 shrink-0 place-items-center rounded text-muted hover:bg-surface hover:text-ink pointer-coarse:size-9"
      >
        <X size={14} />
      </button>
    </section>
  );
}
