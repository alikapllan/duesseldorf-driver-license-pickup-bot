import { loadConfig } from "./config.js";
import { checkAppointmentAvailability } from "./appointment-checker.js";
import { sendTelegramMessage } from "./telegram-notifier.js";

function formatTimestamp(date = new Date()) {
  return new Intl.DateTimeFormat("de-DE", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateNotificationConfig(config) {
  const missing = [];

  if (!config.telegramBotToken) {
    missing.push("TELEGRAM_BOT_TOKEN");
  }

  if (!config.telegramChatId) {
    missing.push("TELEGRAM_CHAT_ID");
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing Telegram configuration in .env: ${missing.join(", ")}. PHONE_NUMBER can be stored there too, but Telegram delivery needs bot token and chat id.`,
    );
  }
}

async function runSingleCheck(config, state) {
  const result = await checkAppointmentAvailability(config);
  const status = result.available ? "AVAILABLE" : "not available";
  console.log(`[${formatTimestamp()}] Appointment status: ${status}`);

  if (result.available && !state.hasOpenAppointment) {
    const message = [
      "Driver's license appointment found.",
      "",
      `Checked at: ${result.checkedAt}`,
      "Location: Driver's License Office pickup counter",
      "Open the appointment page and complete the booking manually.",
      config.url,
    ].join("\n");

    await sendTelegramMessage(config, message);
    console.log(`[${formatTimestamp()}] Telegram notification sent.`);
  }

  state.hasOpenAppointment = result.available;
}

async function sendStartupMessage(config) {
  const message = [
    "Started looking for an appointment.",
    "",
    `Started at: ${new Date().toISOString()}`,
    `Interval: ${Math.round(config.intervalMs / 1000)} seconds`,
    config.url,
  ].join("\n");

  await sendTelegramMessage(config, message);
  console.log(`[${formatTimestamp()}] Telegram startup message sent.`);
}

async function main() {
  const config = loadConfig();
  validateNotificationConfig(config);
  await sendStartupMessage(config);
  const state = {
    hasOpenAppointment: false,
  };

  do {
    try {
      await runSingleCheck(config, state);
    } catch (error) {
      console.error(`[${formatTimestamp()}] Check failed: ${error.message}`);
      state.hasOpenAppointment = false;
    }

    if (config.once) {
      return;
    }

    console.log(
      `[${formatTimestamp()}] Waiting ${Math.round(config.intervalMs / 1000)} seconds for the next check...`,
    );
    await sleep(config.intervalMs);
  } while (true);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
