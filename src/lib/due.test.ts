import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dueInfo } from "./due";

describe("dueInfo", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 24, 23, 30, 0)); // late evening: still "today"
  });
  afterEach(() => vi.useRealTimers());

  it("labels the same calendar day as Today even late in the evening", () => {
    expect(dueInfo("2026-10-24")).toEqual({ label: "Today", state: "today" });
  });

  it("labels tomorrow as soon", () => {
    expect(dueInfo("2026-10-25")).toEqual({ label: "Tomorrow", state: "soon" });
  });

  it("formats later dates and marks them as later", () => {
    expect(dueInfo("2026-11-03")).toEqual({ label: "Nov 3", state: "later" });
  });

  it("marks past dates as overdue with their date", () => {
    expect(dueInfo("2026-10-20")).toEqual({ label: "Oct 20", state: "overdue" });
  });
});
