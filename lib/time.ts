/** Native Intl only — no date library. */

export type ClosingPreset = "1h" | "tonight" | "tomorrow" | "custom" | "none";

export const CLOSING_PRESETS: { id: ClosingPreset; label: string }[] = [
  { id: "1h", label: "In 1 hour" },
  { id: "tonight", label: "Tonight, 7:00 PM" },
  { id: "tomorrow", label: "Tomorrow, 7:00 PM" },
  { id: "custom", label: "Pick a date & time" },
  { id: "none", label: "No deadline" },
];

function atSevenPm(date: Date): Date {
  const d = new Date(date);
  d.setHours(19, 0, 0, 0);
  return d;
}

/** Resolve a closing preset to an ISO timestamp (or null for no deadline). */
export function presetToClosesAt(preset: ClosingPreset, now = new Date()): string | null {
  switch (preset) {
    case "1h":
      return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    case "tonight": {
      const t = atSevenPm(now);
      if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
      return t.toISOString();
    }
    case "tomorrow": {
      const t = atSevenPm(now);
      t.setDate(t.getDate() + 1);
      return t.toISOString();
    }
    case "custom":
    case "none":
      return null;
  }
}

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

/** "Closes today at 7:00 PM" / "Closes tomorrow at 7:00 PM" / "Closes Fri, Dec 12 at 7:00 PM". */
export function formatCloseTime(closesAt: string | null, now = new Date()): string {
  if (!closesAt) return "No closing time";
  const d = new Date(closesAt);
  const time = timeFmt.format(d);
  if (sameDay(d, now)) return `Closes today at ${time}`;
  if (sameDay(d, addDays(now, 1))) return `Closes tomorrow at ${time}`;
  return `Closes ${dayFmt.format(d)} at ${time}`;
}

export function isPast(iso: string | null, now = new Date()): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() <= now.getTime();
}

/** "just now" / "2 min ago" / "1 h ago" / "3 d ago". */
export function timeAgo(iso: string, now = new Date()): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  if (diffMs < 45 * 1000) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} d ago`;
}

/** Value for <input type="datetime-local"> from an ISO string. */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
