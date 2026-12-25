const TIME_ZONE = "Asia/Karachi"; // fixed, so server and browser render the same text

const day = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

export function formatSlotTime(slot: { startTime: string; endTime: string }): string {
  const start = new Date(slot.startTime);
  return `${day.format(start)}, ${time.format(start)} to ${time.format(new Date(slot.endTime))}`;
}
