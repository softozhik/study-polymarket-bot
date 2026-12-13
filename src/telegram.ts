import "dotenv/config";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export function isTelegramConfigured(): boolean {
  return Boolean(BOT_TOKEN && CHAT_ID);
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export async function sendTelegramAlert(
  htmlMessage: string,
  marketUrl?: string,
): Promise<void> {
  if (!BOT_TOKEN || !CHAT_ID) return;

  try {
    const body: Record<string, unknown> = {
      chat_id: CHAT_ID,
      text: htmlMessage,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };

    if (marketUrl) {
      body.reply_markup = {
        inline_keyboard: [[{ text: "📊 Open on Polymarket", url: marketUrl }]],
      };
    }

    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Telegram API error ${response.status}: ${errorText}`);
    }
  } catch (error) {
    console.error("Failed to send Telegram alert:", error);
  }
}