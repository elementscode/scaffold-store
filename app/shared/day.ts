/* Two digits for a month or a day of the month: "03" for 3. */
function two(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * The calendar day of a time on this machine's clock, as "2026-12-23".
 * Today unless a time is given. The day is the machine's local day and not
 * the UTC day, so at 5pm in Los Angeles on December 23 it is "2026-12-23",
 * which is the day the Today page prints, while the UTC day is already
 * "2026-12-24".
 */
export function localDay(time: Date = new Date()): string {
  return `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
}
