import { describe, expect, it } from "vitest";
import { formatCloseTime, isPast, presetToClosesAt, timeAgo, toLocalInputValue } from "../time";

describe("presetToClosesAt", () => {
  const now = new Date("2026-12-10T12:00:00");
  it("1h adds one hour", () => {
    expect(presetToClosesAt("1h", now)).toBe("2026-12-10T13:00:00.000Z");
  });
  it("tonight is 7 PM today when it is still ahead", () => {
    expect(presetToClosesAt("tonight", now)).toBe("2026-12-10T19:00:00.000Z");
  });
  it("tonight rolls to tomorrow after 7 PM", () => {
    const late = new Date("2026-12-10T20:00:00");
    expect(presetToClosesAt("tonight", late)).toBe("2026-12-11T19:00:00.000Z");
  });
  it("tomorrow is 7 PM the next day", () => {
    expect(presetToClosesAt("tomorrow", now)).toBe("2026-12-11T19:00:00.000Z");
  });
  it("none has no closing time", () => {
    expect(presetToClosesAt("none", now)).toBeNull();
  });
});

describe("formatCloseTime", () => {
  const now = new Date("2026-12-10T12:00:00");
  it("labels today and tomorrow", () => {
    expect(formatCloseTime("2026-12-10T19:00:00.000Z", now)).toBe("Closes today at 7:00 PM");
    expect(formatCloseTime("2026-12-11T19:00:00.000Z", now)).toBe("Closes tomorrow at 7:00 PM");
  });
  it("labels later dates with weekday", () => {
    expect(formatCloseTime("2026-12-12T19:00:00.000Z", now)).toBe("Closes Sat, Dec 12 at 7:00 PM");
  });
  it("handles no deadline", () => {
    expect(formatCloseTime(null, now)).toBe("No closing time");
  });
});

describe("isPast", () => {
  const now = new Date("2026-12-10T12:00:00");
  it("detects past and future", () => {
    expect(isPast("2026-12-10T11:00:00.000Z", now)).toBe(true);
    expect(isPast("2026-12-10T13:00:00.000Z", now)).toBe(false);
    expect(isPast(null, now)).toBe(false);
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-10T12:00:00");
  it("formats recent times", () => {
    expect(timeAgo("2026-12-10T11:59:30.000Z", now)).toBe("just now");
    expect(timeAgo("2026-12-10T11:58:00.000Z", now)).toBe("2 min ago");
    expect(timeAgo("2026-12-10T10:00:00.000Z", now)).toBe("2 h ago");
    expect(timeAgo("2026-12-09T12:00:00.000Z", now)).toBe("1 d ago");
  });
});

describe("toLocalInputValue", () => {
  it("formats an ISO string for datetime-local", () => {
    expect(toLocalInputValue("2026-12-10T19:00:00.000Z")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
