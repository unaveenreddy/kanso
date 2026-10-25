export const DAY_MS = 86_400_000;

/** If you have never exported, the first reminder comes this many days after you started (or sooner if your interval is shorter). */
export const FIRST_BACKUP_GRACE_DAYS = 3;

export const DEFAULT_INTERVAL_DAYS = 7;

export const INTERVAL_OPTIONS = [
  { days: 3, label: "Every 3 days" },
  { days: 7, label: "Every week" },
  { days: 14, label: "Every 2 weeks" },
  { days: 30, label: "Every month" },
  { days: 0, label: "Never remind me" },
] as const;

export interface BackupState {
  /** When the last export happened (ms since epoch), or null if never. */
  lastBackupAt: number | null;
  /** When this browser first opened Kanso. */
  firstSeenAt: number;
  /** 0 turns reminders off. */
  intervalDays: number;
  /** "Remind me later" hides the reminder until this time. */
  snoozedUntil: number;
  /** Nothing to back up on an empty board. */
  hasData: boolean;
}

/** The moment the reminder becomes due, or null when reminders are off. */
export function backupDueAt(s: Pick<BackupState, "lastBackupAt" | "firstSeenAt" | "intervalDays">): number | null {
  if (s.intervalDays <= 0) return null;
  if (s.lastBackupAt !== null) return s.lastBackupAt + s.intervalDays * DAY_MS;
  return s.firstSeenAt + Math.min(FIRST_BACKUP_GRACE_DAYS, s.intervalDays) * DAY_MS;
}

export function backupDue(s: BackupState, now: number): boolean {
  if (!s.hasData || now < s.snoozedUntil) return false;
  const due = backupDueAt(s);
  return due !== null && now >= due;
}

const pluralDays = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** "You haven't backed up yet" / "Your last backup was 9 days ago". */
export function describeBackupAge(lastBackupAt: number | null, now: number): string {
  if (lastBackupAt === null) return "You haven't saved a backup yet";
  const days = Math.floor((now - lastBackupAt) / DAY_MS);
  if (days < 1) return "Your last backup was today";
  return `Your last backup was ${pluralDays(days)} ago`;
}

export function backupFileName(now = new Date()): string {
  return `kanso-backup-${now.toISOString().slice(0, 10)}.json`;
}

/** Saves the JSON as a file in the browser's downloads. */
export function downloadBackup(json: string, now = new Date()): void {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = backupFileName(now);
  a.click();
  URL.revokeObjectURL(url);
}

/** Opens the file picker and resolves with the chosen file, or null if it was cancelled. */
export function chooseJsonFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
