import { useEffect, useRef, type ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import { Download, ShieldCheck, ShieldAlert, Upload, X } from "lucide-react";
import { INTERVAL_OPTIONS, backupDueAt, chooseJsonFile, describeBackupAge, formatBytes } from "../lib/backup";
import { useDialog } from "../lib/useDialog";
import { restoreFromFile } from "../lib/restore";
import { useStore } from "../store";

const button =
  "inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-line px-3 text-[12px] font-semibold hover:bg-surface-2 pointer-coarse:h-10";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <h3 className="m-0 text-[10px] font-bold tracking-wider text-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Where your data lives, how safe it is, and how to back it up and restore it. */
export function DataDialog() {
  const lastBackupAt = useStore((s) => s.lastBackupAt);
  const firstSeenAt = useStore((s) => s.firstSeenAt);
  const intervalDays = useStore((s) => s.backupIntervalDays);
  const persisted = useStore((s) => s.storagePersisted);
  const usage = useStore((s) => s.storageUsage);
  const { setDataOpen, exportBackup, setBackupInterval, requestPersistence, refreshStorageStatus } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref);

  useEffect(() => {
    void refreshStorageStatus();
  }, [refreshStorageStatus]);

  const close = () => setDataOpen(false);
  const now = Date.now();
  const dueAt = backupDueAt({ lastBackupAt, firstSeenAt, intervalDays });

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="flex max-h-full w-full max-w-[520px] flex-col rounded-column border border-line bg-surface shadow-card-hover"
      >
        <div className="flex items-center border-b border-line px-4 py-3">
          <h2 id="data-title" className="m-0 text-base font-semibold tracking-tight">
            Data &amp; backup
          </h2>
          <button
            data-autofocus
            aria-label="Close data and backup"
            onClick={close}
            className="ml-auto grid size-7 place-items-center rounded text-muted hover:bg-surface-2 pointer-coarse:size-10"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 text-[12.5px] leading-relaxed text-ink-2">
          <p className="m-0">
            Your boards are saved <strong className="text-ink">only in this browser, on this device</strong>. There is
            no account and no copy on a server. A backup file is how you keep your tasks safe and move them to another
            device.
          </p>

          <Section title="Backup">
            <p className="m-0" data-testid="backup-status">
              {describeBackupAge(lastBackupAt, now)}
              {lastBackupAt !== null && <> ({formatDistanceToNow(lastBackupAt, { addSuffix: true })})</>}.
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={exportBackup} className={`${button} border-primary bg-primary text-white hover:bg-primary-hover`}>
                <Download size={13} />
                Export backup now
              </button>
              <button
                onClick={async () => {
                  const file = await chooseJsonFile();
                  if (file && (await restoreFromFile(file))) close();
                }}
                className={button}
              >
                <Upload size={13} />
                Restore from a file…
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="backup-interval" className="text-ink-2">
                Remind me
              </label>
              <select
                id="backup-interval"
                value={intervalDays}
                onChange={(e) => setBackupInterval(Number(e.target.value))}
                className="h-8 rounded-[7px] border border-line bg-surface px-2 text-[12px] pointer-coarse:h-10"
              >
                {INTERVAL_OPTIONS.map((o) => (
                  <option key={o.days} value={o.days}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {dueAt !== null && (
              <p className="m-0 text-[11.5px] text-muted">
                {dueAt <= now
                  ? "A backup is due now."
                  : `Next reminder ${formatDistanceToNow(dueAt, { addSuffix: true })}.`}
              </p>
            )}
          </Section>

          <Section title="Protection from automatic clean-up">
            {persisted === true && (
              <p className="m-0 flex items-start gap-2">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  <strong className="text-ink">Protected.</strong> Your browser has promised not to clear Kanso's data on
                  its own when the device runs low on space.
                </span>
              </p>
            )}
            {persisted === false && (
              <>
                <p className="m-0 flex items-start gap-2">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                  <span>
                    <strong className="text-ink">Not protected.</strong> The browser may delete this data if the device
                    runs low on space. Installing Kanso as an app, or allowing the request below, usually fixes this.
                  </span>
                </p>
                <button
                  onClick={async () => {
                    const granted = await requestPersistence();
                    useStore.getState().notify(
                      granted
                        ? "Your data is now protected from automatic clean-up."
                        : "The browser didn't agree. Installing Kanso as an app often helps; keep making backups either way.",
                    );
                  }}
                  className={button}
                >
                  Ask the browser to protect my data
                </button>
              </>
            )}
            {persisted === null && (
              <p className="m-0">This browser doesn't say whether it protects stored data, so rely on backups.</p>
            )}
            {usage !== null && <p className="m-0 text-[11.5px] text-muted">Kanso is using about {formatBytes(usage)} on this device.</p>}
          </Section>

          <p className="m-0 text-[11.5px] text-muted">
            Clearing your browser's site data, using a private window, or switching browser or device starts you with
            an empty Kanso. A backup file brings everything back.
          </p>
        </div>
      </div>
    </div>
  );
}
