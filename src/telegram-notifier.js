export async function sendTelegramMessage(config, message) {
  const response = await fetch(
    `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        chat_id: config.telegramChatId,
        text: message,
        disable_web_page_preview: true,
      }),
    },
  );

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Leave payload as null and fall back to the HTTP status below.
  }

  if (!response.ok || payload?.ok === false) {
    const details = payload?.description || `HTTP ${response.status}`;
    throw new Error(`Telegram API request failed: ${details}`);
  }
}
