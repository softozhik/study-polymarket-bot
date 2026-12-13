import {
    analyzeOrderBook,
    fetchOrderBook,
    fetchTopActiveMarkets,
    sleep,
    type ParsedMarket,
} from "./polymarket.js";

const SCAN_INTERVAL_MS = 20_000;
const SPIKE_THRESHOLD = 0.02; // 2 percentage points
const ARB_MAX_COST = 0.995; // Require at least 0.5% edge before fees/slippage

export interface ArbitrageCheckResult {
  question: string;
  outcomeA: string;
  askA: number;
  outcomeB: string;
  askB: number;
  totalCost: number;
  edge: number;
  maxShares: number;
}

export async function checkMarketArbitrage(
  market: ParsedMarket,
): Promise<ArbitrageCheckResult | null> {
  const tokenA = market.clobTokenIds[0];
  const tokenB = market.clobTokenIds[1];
  if (!tokenA || !tokenB) return null;

  const [bookA, bookB] = await Promise.all([
    fetchOrderBook(tokenA),
    fetchOrderBook(tokenB),
  ]);

  const summaryA = analyzeOrderBook(bookA);
  const summaryB = analyzeOrderBook(bookB);

  if (summaryA.bestAsk === null || summaryB.bestAsk === null) {
    return null;
  }

  const totalCost = summaryA.bestAsk + summaryB.bestAsk;
  const edge = 1 - totalCost;
  const maxShares = Math.min(summaryA.bestAskSize, summaryB.bestAskSize);

  return {
    question: market.question,
    outcomeA: market.outcomes[0] ?? "Outcome A",
    askA: summaryA.bestAsk,
    outcomeB: market.outcomes[1] ?? "Outcome B",
    askB: summaryB.bestAsk,
    totalCost,
    edge,
    maxShares,
  };
}

function checkPriceSpike(
  marketId: string,
  question: string,
  currentAsk: number,
  previousPrices: Map<string, number>,
): void {
  const prevAsk = previousPrices.get(marketId);
  if (prevAsk !== undefined) {
    const diff = currentAsk - prevAsk;
    if (Math.abs(diff) >= SPIKE_THRESHOLD) {
      const sign = diff > 0 ? "+" : "";
      console.log(
        `[SPIKE] ${question} | ${(prevAsk * 100).toFixed(1)}% -> ${(currentAsk * 100).toFixed(1)}% (${sign}${(diff * 100).toFixed(1)}%)`,
      );
    }
  }
  previousPrices.set(marketId, currentAsk);
}

export async function runScanCycle(
  previousPrices: Map<string, number>,
): Promise<void> {
  const markets = await fetchTopActiveMarkets(15);
  console.log(
    `\n[${new Date().toLocaleTimeString("en-GB")}] Scanning ${markets.length} markets...`,
  );

  
  // Filter live binary markets (prices between 0.03 and 0.97) before calling CLOB API
  const liveMarkets = markets.filter((m) => {
      const p = m.prices[0];
      return (
          p !== undefined && p >= 0.03 && p <= 0.97 && m.clobTokenIds.length === 2
        );
    });
    
    console.log(`Live binary markets to check in CLOB: ${liveMarkets.length}`);
    
    for (const market of liveMarkets) {
        try {
            const result = await checkMarketArbitrage(market);
            if (!result) continue;
            checkPriceSpike(market.id, result.question, result.askA, previousPrices);

      const tag =
        result.totalCost <= ARB_MAX_COST ? "[ARB OPPORTUNITY]" : "[OK]";
      console.log(
        `${tag} ${result.question}\n` +
          `   ${result.outcomeA} ask: $${result.askA.toFixed(3)} + ${result.outcomeB} ask: $${result.askB.toFixed(3)} ` +
          `= $${result.totalCost.toFixed(4)} | Edge: ${(result.edge * 100).toFixed(2)}% | Max size: ${result.maxShares.toFixed(1)} shares`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`Skipped "${market.question}": ${msg}`);
    }

    await sleep(150);
  }
}

export async function startScanner(): Promise<void> {
  const previousPrices = new Map<string, number>();
  let isRunning = false;

  // Run the first cycle immediately
  try {
    isRunning = true;
    await runScanCycle(previousPrices);
  } catch (error) {
    console.error("Error during initial scan cycle:", error);
  } finally {
    isRunning = false;
  }

  const timer = setInterval(async () => {
    if (isRunning) {
      console.warn(
        "Previous scan cycle still running. Skipping this interval.",
      );
      return;
    }

    try {
      isRunning = true;
      await runScanCycle(previousPrices);
    } catch (error) {
      console.error("Error during scan cycle:", error);
    } finally {
      isRunning = false;
    }
  }, SCAN_INTERVAL_MS);

  // Handle graceful shutdown
  const shutdownHandler = () => {
    console.log("\nShutting down scanner...");
    clearInterval(timer);
    process.exit(0);
  };

  process.once("SIGINT", shutdownHandler);
  process.once("SIGTERM", shutdownHandler);
}
