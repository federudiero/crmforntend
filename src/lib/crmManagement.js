export const CRM_STATUS_OPTIONS = [
  ["nuevo", "Nuevo"],
  ["pendiente", "Pendiente"],
  ["en_seguimiento", "En seguimiento"],
  ["atendido", "Atendido"],
  ["no_contesto", "No contestó"],
  ["vendido", "Vendido"],
  ["no_interesa", "No interesa"],
  ["numero_incorrecto", "Número incorrecto"],
];

export const CRM_STATUS_LABELS = Object.fromEntries(CRM_STATUS_OPTIONS);

export const CRM_STATUS_TONES = {
  nuevo: "badge-info",
  pendiente: "badge-warning",
  en_seguimiento: "badge-accent",
  atendido: "badge-success",
  no_contesto: "badge-neutral",
  vendido: "badge-success",
  no_interesa: "badge-error",
  numero_incorrecto: "badge-error",
};

export function asDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value) {
  const date = asDate(value);
  return date
    ? date.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })
    : "—";
}

export function formatDuration(seconds) {
  const value = Number(seconds);
  if (seconds === null || seconds === undefined || seconds === "" || !Number.isFinite(value) || value < 0) return "Sin medición";
  if (value < 60) return `${Math.round(value)} s`;
  if (value < 3600) return `${Math.floor(value / 60)} min ${Math.round(value % 60)} s`;
  return `${Math.floor(value / 3600)} h ${Math.floor((value % 3600) / 60)} min`;
}

export function formatPercent(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value))
    ? `${Number(value).toFixed(1)}%`
    : "—";
}

export function statusLabel(value) {
  return CRM_STATUS_LABELS[value] || value || "Nuevo";
}

export function digits(value) {
  return String(value || "").replace(/\D+/g, "");
}

export function whatsappUrl(phone) {
  const normalized = digits(phone);
  return normalized ? `https://wa.me/${normalized}` : "";
}

export function isOverdue(contact, now = Date.now()) {
  const followUp = asDate(contact?.followUpAt);
  return Boolean(followUp && !contact?.followUpCompleted && followUp.getTime() < now);
}

export function isToday(value, now = new Date()) {
  const date = asDate(value);
  return Boolean(
    date &&
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
  );
}

export function waitingLabel(contact) {
  const since = asDate(contact?.lastInboundAt || contact?.firstInboundAt);
  if (!since || contact?.hasConfirmedResponse) return "—";
  return formatDuration(Math.max(0, (Date.now() - since.getTime()) / 1000));
}

export function dateInputValue(value) {
  const date = asDate(value);
  if (!date) return "";
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function periodRange(period, customStart = "", customEnd = "") {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  let start = null;
  let end = null;
  if (period === "today") {
    start = startOfToday;
    end = new Date(start.getTime() + 86400000);
  } else if (period === "yesterday") {
    end = startOfToday;
    start = new Date(end.getTime() - 86400000);
  } else if (period === "7d" || period === "30d") {
    const days = period === "7d" ? 7 : 30;
    start = new Date(startOfToday.getTime() - (days - 1) * 86400000);
    end = new Date(startOfToday.getTime() + 86400000);
  } else if (period === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(startOfToday.getTime() + 86400000);
  } else if (period === "custom") {
    const parseLocalDay = (value) => {
      const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return asDate(value);
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    };
    start = parseLocalDay(customStart);
    const customEndDate = parseLocalDay(customEnd);
    if (customEndDate) {
      end = new Date(customEndDate.getTime() + 86400000);
    }
  }
  return {
    start: start?.toISOString() || null,
    end: end?.toISOString() || null,
  };
}
