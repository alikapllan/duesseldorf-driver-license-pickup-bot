const DEFAULT_URL = "https://termine.duesseldorf.de/select2?md=3";
const DEFAULT_INTERVAL_SECONDS = 30;
const DEFAULT_NAVIGATION_TIMEOUT_MS = 45_000;

function parseBoolean(value, fallback) {
  if (value == null || value === "") {
    return fallback;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(normalized)) {
    return true;
  }

  if (["0", "false", "no", "n", "off"].includes(normalized)) {
    return false;
  }

  return fallback;
}

function parseNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(argv = process.argv.slice(2)) {
  const intervalSeconds = parseNumber(
    process.env.CHECK_INTERVAL_SECONDS,
    DEFAULT_INTERVAL_SECONDS,
  );

  return {
    url: process.env.TERMINE_URL || DEFAULT_URL,
    headless: parseBoolean(process.env.HEADLESS, true),
    intervalMs: intervalSeconds * 1000,
    navigationTimeoutMs: parseNumber(
      process.env.NAVIGATION_TIMEOUT_MS,
      DEFAULT_NAVIGATION_TIMEOUT_MS,
    ),
    debug: parseBoolean(process.env.DEBUG, false),
    phoneNumber: process.env.PHONE_NUMBER || "",
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
    telegramChatId: process.env.TELEGRAM_CHAT_ID || "",
    once: argv.includes("--once"),
  };
}
