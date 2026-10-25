import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  FIRST_BACKUP_GRACE_DAYS,
  backupDue,
  backupDueAt,
  backupFileName,
  describeBackupAge,
  formatBytes,
  type BackupState,
} from "./backup";

const T0 = Date.UTC(2026, 9, 1, 12, 0, 0);
const base: BackupState = { lastBackupAt: null, firstSeenAt: T0, intervalDays: 7, snoozedUntil: 0, hasData: true };

describe("backupDueAt", () => {
  it("is null when reminders are off", () => {
    expect(backupDueAt({ ...base, intervalDays: 0 })).toBeNull();
  });

  it("waits a few days after first use if you've never exported", () => {
    expect(backupDueAt(base)).toBe(T0 + FIRST_BACKUP_GRACE_DAYS * DAY_MS);
  });

  it("never waits longer than the interval for the first backup", () => {
    expect(backupDueAt({ ...base, intervalDays: 2 })).toBe(T0 + 2 * DAY_MS);
  });

  it("counts from the last export once there is one", () => {
    const last = T0 + 10 * DAY_MS;
    expect(backupDueAt({ ...base, lastBackupAt: last, intervalDays: 14 })).toBe(last + 14 * DAY_MS);
  });
});

describe("backupDue", () => {
  it("is not due on day one, and becomes due after the grace period", () => {
    expect(backupDue(base, T0 + DAY_MS)).toBe(false);
    expect(backupDue(base, T0 + 3 * DAY_MS)).toBe(true);
  });

  it("is due again an interval after each export, not before", () => {
    const last = T0 + 5 * DAY_MS;
    const s = { ...base, lastBackupAt: last };
    expect(backupDue(s, last + 6 * DAY_MS)).toBe(false);
    expect(backupDue(s, last + 7 * DAY_MS)).toBe(true);
  });

  it("stays quiet while snoozed and returns when the snooze ends", () => {
    const s = { ...base, snoozedUntil: T0 + 10 * DAY_MS };
    expect(backupDue(s, T0 + 5 * DAY_MS)).toBe(false);
    expect(backupDue(s, T0 + 10 * DAY_MS)).toBe(true);
  });

  it("never nags with nothing to back up, or when switched off", () => {
    expect(backupDue({ ...base, hasData: false }, T0 + 30 * DAY_MS)).toBe(false);
    expect(backupDue({ ...base, intervalDays: 0 }, T0 + 30 * DAY_MS)).toBe(false);
  });
});

describe("describeBackupAge", () => {
  it("handles never, today, and N days ago", () => {
    expect(describeBackupAge(null, T0)).toBe("You haven't saved a backup yet");
    expect(describeBackupAge(T0, T0 + 3 * 3_600_000)).toBe("Your last backup was today");
    expect(describeBackupAge(T0, T0 + DAY_MS)).toBe("Your last backup was 1 day ago");
    expect(describeBackupAge(T0, T0 + 9 * DAY_MS + 5)).toBe("Your last backup was 9 days ago");
  });
});

describe("helpers", () => {
  it("names backup files by date", () => {
    expect(backupFileName(new Date("2026-10-25T08:00:00Z"))).toBe("kanso-backup-2026-10-25.json");
  });

  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
  });
});
