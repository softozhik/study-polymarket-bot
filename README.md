# Polymarket CLOB Scanner & Telegram Alert Bot

A real-time prediction market scanner built with **TypeScript** that monitors **Polymarket** markets via Gamma & CLOB APIs, detects rapid live orderbook price spikes and binary arbitrage opportunities (`Yes + No < $1.00`), and delivers formatted alerts with direct market links to **Telegram**.

![Telegram Spike Alerts](docs/telegram-alerts.png)

## Features

- **Gamma + CLOB Two-Stage Pipeline:** Discovers top active markets by 24h volume via Gamma API (safely parsing JSON-encoded outcome arrays), pre-filters settled/illiquid markets (`0.03 <= price <= 0.97`), and inspects live orderbooks via CLOB API.
- **Orderbook Liquidity Aggregation:** Single-pass `O(n)` book analyzer computes exact `bestAsk` and aggregates available share size at the best price level.
- **Live Price-Spike Detection:** Tracks per-market ask history in memory (`Map`) to catch rapid probability swings directly from live CLOB orderbooks without Gamma cache lag.
- **Binary Arbitrage Scanner:** Evaluates combined ask cost (`askA + askB`), net edge, and maximum fillable pair size (`min(sizeA, sizeB)`).
- **Telegram Alerts with Anti-Spam Cooldown:** Sends HTML-formatted cards with inline `Open on Polymarket` buttons and per-market 5-minute cooldowns; gracefully falls back to console-only mode if `.env` credentials are omitted.
- **Fault Tolerance:** Overlap-guarded polling loop, per-market error isolation (`404`/closed books won't crash the cycle), rate-limit pacing, and `SIGINT`/`SIGTERM` shutdown.

## Project Structure

```text
src/
├── polymarket.ts  # Gamma & CLOB API clients, JSON string parser, O(n) orderbook analyzer
├── telegram.ts    # Telegram Bot API notifier with HTML escaping & inline URL buttons
├── scanner.ts     # Polling loop, live spike detector, arb check, alert cooldowns
└── index.ts       # Application entry point
```

## Quick Start

1. **Install dependencies (Node.js >= 20):**
   ```bash
   npm install
   ```

2. **Configure optional Telegram alerts:**
   ```bash
   cp .env.example .env
   ```
   Fill in `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (or leave empty for console-only mode).

3. **Typecheck & run scanner:**
   ```bash
   npm run check
   npm run dev
   ```