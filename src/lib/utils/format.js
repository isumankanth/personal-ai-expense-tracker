export const DEFAULT_CURRENCY = "INR";
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_LOCALE = "en-IN";

const inrFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, {
  style: "currency",
  currency: DEFAULT_CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const indianNumberFormatter = new Intl.NumberFormat(DEFAULT_LOCALE, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Formats a numeric value in INR using Indian numbering system (e.g. ₹1,25,000).
 * @param {number|string|null|undefined} amount
 * @returns {string}
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return inrFormatter.format(0);
  }
  return inrFormatter.format(num);
}

/**
 * Formats a plain number with Indian grouping without currency symbol.
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
export function formatIndianNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return "0";
  }
  return indianNumberFormatter.format(num);
}

/**
 * Returns the YYYY-MM-DD date string in Asia/Kolkata timezone for a Date object.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function getKolkataDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Returns the HH:mm:ss (24h) time string in Asia/Kolkata timezone for a Date object.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function getKolkataTimeString(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DEFAULT_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Formats a YYYY-MM-DD date string into a readable Indian date label (e.g., 30 Nov 2026).
 * @param {string} dateStr
 * @returns {string}
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: DEFAULT_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcDate);
}

/**
 * Formats an HH:mm or HH:mm:ss time string into 12-hour readable format (e.g., 5:34 PM).
 * @param {string|null|undefined} timeStr
 * @returns {string}
 */
export function formatDisplayTime(timeStr) {
  if (!timeStr) return "";
  const [hourRaw, minuteRaw] = timeStr.split(":").map(Number);
  if (!Number.isFinite(hourRaw) || !Number.isFinite(minuteRaw)) return timeStr;
  const period = hourRaw >= 12 ? "PM" : "AM";
  const hour12 = hourRaw % 12 || 12;
  return `${hour12}:${String(minuteRaw).padStart(2, "0")} ${period}`;
}

/**
 * Computes start and end YYYY-MM-DD bounds (inclusive) for dashboard date filter presets
 * relative to the current date in Asia/Kolkata.
 * @param {"today"|"week"|"month"|"previous_month"|"custom"} preset
 * @param {{ from?: string, to?: string, referenceDate?: Date }} [options]
 * @returns {{ from: string, to: string, label: string }}
 */
export function getDateRangeForPreset(preset, options = {}) {
  const todayStr =
    options.referenceDateStr ||
    getKolkataDateString(options.referenceDate || new Date());
  const [y, m, d] = todayStr.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));

  if (preset === "today") {
    return { from: todayStr, to: todayStr, label: "Today" };
  }

  if (preset === "week") {
    // Week starting Monday (common in India) through today
    const dayOfWeek = anchor.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(anchor);
    monday.setUTCDate(anchor.getUTCDate() - diffToMonday);
    return {
      from: monday.toISOString().slice(0, 10),
      to: todayStr,
      label: "This week",
    };
  }

  if (preset === "previous_month") {
    const firstPrev = new Date(Date.UTC(y, m - 2, 1));
    const lastPrev = new Date(Date.UTC(y, m - 1, 0));
    return {
      from: firstPrev.toISOString().slice(0, 10),
      to: lastPrev.toISOString().slice(0, 10),
      label: "Previous month",
    };
  }

  if (preset === "custom" && options.from && options.to) {
    const start = options.from <= options.to ? options.from : options.to;
    const end = options.from <= options.to ? options.to : options.from;
    return {
      from: start,
      to: end,
      label: `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`,
    };
  }

  // Default: "month"
  const firstCurr = `${y}-${String(m).padStart(2, "0")}-01`;
  return {
    from: firstCurr,
    to: todayStr,
    label: "This month",
  };
}
