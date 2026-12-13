export interface GammaMarket {
  id: string;
  question: string;
  slug: string;
  outcomes: string[] | string;
  outcomePrices: string[] | string;
  clobTokenIds: string[] | string;
  volume24hr?: number;
  liquidityNum?: number;
  active: boolean;
  closed: boolean;
  events?: Array<{ slug: string }>;
}

export interface ParsedMarket {
  id: string;
  question: string;
  slug: string;
  outcomes: string[];
  prices: number[];
  clobTokenIds: string[];
  volume24hr: number;
  url: string;
}

export interface OrderLevel {
  price: string;
  size: string;
}

export interface OrderBook {
  market: string;
  asset_id: string;
  bids: OrderLevel[];
  asks: OrderLevel[];
}

interface OrderBookSide {
  price: string | number;
  size: string | number;
}

interface OrderBookSummary {
  bestAsk: number | null;
  bestAskSize: number;
}

const GAMMA_API_URL = "https://gamma-api.polymarket.com";
const CLOB_API_URL = "https://clob.polymarket.com";

// Gamma API sometimes returns JSON-encoded strings instead of arrays
function parseStringArray(raw: string[] | string | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function fetchTopActiveMarkets(
  limit = 5,
): Promise<ParsedMarket[]> {
  const url = `${GAMMA_API_URL}/markets?active=true&closed=false&limit=${limit}&order=volume24hr&ascending=false`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Gamma API error: ${response.status} ${response.statusText}`,
    );
  }

  const rawMarkets = (await response.json()) as GammaMarket[];

  return rawMarkets.map((m) => {
    const eventSlug = m.events?.[0]?.slug;
    const url = eventSlug
      ? `https://polymarket.com/event/${eventSlug}/${m.slug}`
      : `https://polymarket.com/event/${m.slug}`;

    return {
      id: m.id,
      question: m.question,
      slug: m.slug,
      outcomes: parseStringArray(m.outcomes),
      prices: parseStringArray(m.outcomePrices).map(Number),
      clobTokenIds: parseStringArray(m.clobTokenIds),
      volume24hr: Number(m.volume24hr ?? 0),
      url,
    };
  });
}

export async function fetchOrderBook(tokenId: string): Promise<OrderBook> {
  const url = `${CLOB_API_URL}/book?token_id=${encodeURIComponent(tokenId)}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `CLOB API error: ${response.status} ${response.statusText}`,
    );
  }

  return (await response.json()) as OrderBook;
}

export function analyzeOrderBook(book: {
  asks?: OrderBookSide[];
}): OrderBookSummary {
  if (!book.asks?.length) {
    return { bestAsk: null, bestAskSize: 0 };
  }

  let bestAsk = Number.POSITIVE_INFINITY;
  let bestAskSize = 0;

  for (const ask of book.asks) {
    const price = Number(ask.price);
    const size = Number(ask.size);
    if (Number.isFinite(price) && price < bestAsk) {
      bestAsk = price;
      bestAskSize = Number.isFinite(size) ? size : 0;
    } else if (price === bestAsk) {
      bestAskSize += Number.isFinite(size) ? size : 0;
    }
  }

  if (!Number.isFinite(bestAsk)) {
    return { bestAsk: null, bestAskSize: 0 };
  }

  return { bestAsk, bestAskSize };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
