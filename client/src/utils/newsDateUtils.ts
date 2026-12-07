
const TIMEZONE = "Asia/Kolkata";

// ==========================================
// FORMAT DATE IN IST
// ==========================================

export function getIndianDate(
  date: Date = new Date()
): string {

  const parts = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const getPart = (type: string) =>
    parts.find(part => part.type === type)?.value;

  return [
    getPart("year"),
    getPart("month"),
    getPart("day"),
  ].join("-");

}

// ==========================================
// GET TODAY
// ==========================================

export function getToday(): string {

  return getIndianDate();

}

// ==========================================
// GET YESTERDAY
// ==========================================

export function getYesterday(): string {

  const yesterday = new Date(
    Date.now() - 24 * 60 * 60 * 1000
  );

  return getIndianDate(yesterday);

}

// ==========================================
// FORMAT ARTICLE PUBLICATION TIME
// ==========================================

export function formatPublishedDate(
  value: string
): string {

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {

    return "Publication date unavailable";

  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      timeZone: TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }
  ).format(date);

}
