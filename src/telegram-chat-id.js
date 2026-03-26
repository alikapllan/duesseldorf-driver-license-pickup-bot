function formatChat(chat) {
  const parts = [
    `chat_id=${chat.id}`,
    `type=${chat.type || "unknown"}`,
  ];

  if (chat.username) {
    parts.push(`username=@${chat.username}`);
  }

  if (chat.first_name) {
    parts.push(`first_name=${chat.first_name}`);
  }

  if (chat.last_name) {
    parts.push(`last_name=${chat.last_name}`);
  }

  return parts.join(" | ");
}

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN || "";
  if (!token) {
    throw new Error("Missing TELEGRAM_BOT_TOKEN in .env.");
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
  const payload = await response.json();

  if (!response.ok || payload?.ok === false) {
    const details = payload?.description || `HTTP ${response.status}`;
    throw new Error(`Telegram API request failed: ${details}`);
  }

  const chats = new Map();
  for (const update of payload.result || []) {
    const chat = update.message?.chat || update.edited_message?.chat;
    if (chat?.id != null) {
      chats.set(chat.id, chat);
    }
  }

  if (chats.size === 0) {
    console.log("No chats found.");
    console.log("1. Create a bot with BotFather.");
    console.log("2. Open Telegram and send at least one message to that bot.");
    console.log("3. Run `npm run telegram:chat-id` again.");
    return;
  }

  console.log("Found Telegram chats:");
  for (const chat of chats.values()) {
    console.log(formatChat(chat));
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
