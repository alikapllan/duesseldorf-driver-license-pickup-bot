# Fuehrerscheinbot

This project checks the Duesseldorf appointment system for:

- the service group label `Abholung Fuehrerschein / Rueckfragen`
- the service label `Abholung Fuehrerschein`
- the location label `1: Fahrerlaubnisbehoerde Abholschalter`

If the site stops showing `Im Moment sind leider keine freien Termine verfuegbar`, the script sends you a Telegram message so you can book the appointment yourself.

## Requirements

- Node.js 22+
- A Telegram bot token from BotFather

## Setup

```powershell
npm install
npx playwright install chromium
```

Fill in [`.env`]:

```dotenv
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
CHECK_INTERVAL_SECONDS=30
HEADLESS=true
DEBUG=false
```

`PHONE_NUMBER` is stored there because you asked for it, but Telegram delivery uses `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.

## Get your Telegram chat id

1. Create a bot with BotFather and copy the token into `.env`.
2. Open Telegram and send one message to your bot.
3. Run:

```powershell
npm run telegram:chat-id
```

4. Copy the printed `chat_id` into `.env` as `TELEGRAM_CHAT_ID`.

## Run once

```powershell
npm run check
```

## Run continuously

```powershell
npm start
```

The default check interval is 30 seconds.

## Optional environment variables

Edit `.env` and change the values there.

- `CHECK_INTERVAL_SECONDS`: polling interval in seconds
- `HEADLESS`: `true` or `false`
- `DEBUG`: when `true`, saves a screenshot and HTML dump into `debug/` if a check fails
- `NAVIGATION_TIMEOUT_MS`: override the default 45000 ms timeout
- `TERMINE_URL`: override the appointment URL
- `TELEGRAM_BOT_TOKEN`: required for Telegram sending
- `TELEGRAM_CHAT_ID`: required target chat for Telegram sending

## Notes

- The checker only notifies you. It does not complete the booking.
- Telegram bots cannot send to a phone number directly. They need a bot token and a chat id.
