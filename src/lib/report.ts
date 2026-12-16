import { formatClock, lateMinutes } from "@/lib/day";

export type OutsideSpan = { start: number; end: number | null };

export type DaySlice = {
  employeeId: string;
  employeeName: string;
  workDate: string;
  arrivedAt: number;
  leftAt: number | null;
  outside: OutsideSpan[];
};

export type SpentWords = { hour: string; minute: string };

export type DayFigures = {
  lateMinutes: number;
  officeMinutes: number | null;
  outsideMinutes: number | null;
};

function clip(start: number, end: number, from: number, to: number) {
  const left = Math.max(start, from);
  const right = Math.min(end, to);
  if (right <= left) return null;
  return { start: left, end: right };
}

function mergedMinutes(spans: { start: number; end: number }[]) {
  const ordered = [...spans].sort((a, b) => a.start - b.start);
  let total = 0;
  let cursor = -1;
  for (const span of ordered) {
    const start = Math.max(span.start, cursor);
    if (span.end > start) total += span.end - start;
    cursor = Math.max(cursor, span.end);
  }
  return Math.round(total / 60000);
}

export function dayFigures(slice: Pick<DaySlice, "arrivedAt" | "leftAt" | "outside">): DayFigures {
  const late = lateMinutes(new Date(slice.arrivedAt));
  if (slice.leftAt == null || slice.leftAt <= slice.arrivedAt) {
    return { lateMinutes: late, officeMinutes: slice.leftAt == null ? null : 0, outsideMinutes: slice.leftAt == null ? null : 0 };
  }

  const clipped = slice.outside.flatMap((span) => {
    const end = span.end ?? slice.leftAt;
    if (end == null) return [];
    const piece = clip(span.start, end, slice.arrivedAt, slice.leftAt as number);
    return piece ? [piece] : [];
  });
  const outsideMinutes = mergedMinutes(clipped);
  const spanMinutes = Math.round((slice.leftAt - slice.arrivedAt) / 60000);
  return {
    lateMinutes: late,
    officeMinutes: Math.max(0, spanMinutes - outsideMinutes),
    outsideMinutes,
  };
}

export function formatSpent(minutes: number, words: SpentWords) {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const mins = whole % 60;
  if (hours === 0 && mins === 0) return `0 ${words.hour}`;
  if (mins === 0) return `${hours} ${words.hour}`;
  if (hours === 0) return `${mins} ${words.minute}`;
  return `${hours} ${words.hour} ${mins} ${words.minute}`;
}

export function formatWorkDate(workDate: string) {
  const [year, month, day] = workDate.split("-");
  if (!year || !month || !day) return workDate;
  return `${day}.${month}.${year}`;
}

export type DayRow = {
  workDate: string;
  employeeName: string;
  arrived: string;
  left: string;
  lateMinutes: number;
  office: string;
  outside: string;
  officeMinutes: number;
  outsideMinutes: number;
  counted: boolean;
};

export type SummaryRow = {
  employeeName: string;
  days: number;
  lateDays: number;
  office: string;
  outside: string;
};

export function dayRows(slices: DaySlice[], words: SpentWords): DayRow[] {
  return [...slices]
    .sort((a, b) => a.workDate.localeCompare(b.workDate) || a.employeeName.localeCompare(b.employeeName, "ru"))
    .map((slice) => {
      const figures = dayFigures(slice);
      const counted = figures.officeMinutes != null && figures.outsideMinutes != null;
      return {
        workDate: formatWorkDate(slice.workDate),
        employeeName: slice.employeeName,
        arrived: formatClock(slice.arrivedAt),
        left: slice.leftAt == null ? "" : formatClock(slice.leftAt),
        lateMinutes: figures.lateMinutes,
        office: counted ? formatSpent(figures.officeMinutes as number, words) : "",
        outside: counted ? formatSpent(figures.outsideMinutes as number, words) : "",
        officeMinutes: figures.officeMinutes ?? 0,
        outsideMinutes: figures.outsideMinutes ?? 0,
        counted,
      };
    });
}

export function summaryRows(people: { id: string; name: string }[], slices: DaySlice[], words: SpentWords): SummaryRow[] {
  return [...people]
    .sort((a, b) => a.name.localeCompare(b.name, "ru"))
    .map((person) => {
      const own = slices.filter((slice) => slice.employeeId === person.id);
      let lateDays = 0;
      let officeMinutes = 0;
      let outsideMinutes = 0;
      for (const slice of own) {
        const figures = dayFigures(slice);
        if (figures.lateMinutes > 0) lateDays += 1;
        if (figures.officeMinutes != null && figures.outsideMinutes != null) {
          officeMinutes += figures.officeMinutes;
          outsideMinutes += figures.outsideMinutes;
        }
      }
      return {
        employeeName: person.name,
        days: own.length,
        lateDays,
        office: formatSpent(officeMinutes, words),
        outside: formatSpent(outsideMinutes, words),
      };
    });
}
