const ZONE = "Asia/Tashkent";
const START_MINUTES = 9 * 60;
const GRACE_MINUTES = 5;

function parts(instant: Date) {
  const read = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) => read.find((part) => part.type === type)?.value ?? "";
  const hour = Number(value("hour"));
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: hour === 24 ? 0 : hour,
    minute: Number(value("minute")),
  };
}

export function workDate(instant: Date) {
  const clock = parts(instant);
  return `${clock.year}-${clock.month}-${clock.day}`;
}

/** Arrival at 09:05 is on time. 09:06 and later is late. */
export function isLateArrival(instant: Date) {
  return lateMinutes(instant) > 0;
}

/** Minutes after 09:00. 09:05 is 0. 09:12 is 12. */
export function lateMinutes(instant: Date) {
  const clock = parts(instant);
  const minutes = clock.hour * 60 + clock.minute;
  if (minutes <= START_MINUTES + GRACE_MINUTES) return 0;
  return minutes - START_MINUTES;
}

export function formatClock(instant: number) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(instant));
}
