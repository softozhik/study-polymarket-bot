import { fetchOrderBook, fetchTopActiveMarkets } from "./polymarket.js";

async function main() {
  try {
    const markets = await fetchTopActiveMarkets(5);

    console.log("Top 5 Active Markets:");
    markets.forEach((market, index) => {
      const outcomesWithProbabilities = market.outcomes
        .map((outcome, i) => {
          const probability = (market.prices[i] ?? 0) * 100;
          return `${outcome}: ${probability.toFixed(1)}%`;
        })
        .join(" | ");

      console.log(`${index + 1}. Question: ${market.question}`);
      console.log(`   Outcomes: ${outcomesWithProbabilities}`);
      console.log(`   24hr Volume: $${Math.round(market.volume24hr)}`);
    });

    const liquidMarket = markets.find((market) => {
      const firstOutcomePrice = market.prices[0];
      return firstOutcomePrice !== undefined
        && firstOutcomePrice >= 0.05
        && firstOutcomePrice <= 0.95
        && market.clobTokenIds.length > 0;
    });

    if (liquidMarket) {
      const tokenId = liquidMarket.clobTokenIds[0];

      if (!tokenId) {
        console.log("\nNo CLOB token ID available for the first market.");
        return;
      }

      const orderBook = await fetchOrderBook(tokenId);
      const bidPrices = orderBook.bids
        .map((bid) => Number(bid.price))
        .filter((price) => Number.isFinite(price));
      const askPrices = orderBook.asks
        .map((ask) => Number(ask.price))
        .filter((price) => Number.isFinite(price));

      const bestBid = bidPrices.reduce<number | null>(
        (max, p) => (max === null || p > max ? p : max),
        null,
      );
      const bestAsk = askPrices.reduce<number | null>(
        (min, p) => (min === null || p < min ? p : min),
        null,
      );
      const spread =
        bestBid !== null && bestAsk !== null ? bestAsk - bestBid : null;

      console.log(`\nOrder Book for Token ID: ${tokenId}`);
      console.log(`Market: ${liquidMarket.question}`);
      console.log(
        `Best Bid: ${bestBid !== null ? bestBid.toFixed(4) : "N/A (no bids)"}`,
      );
      console.log(
        `Best Ask: ${bestAsk !== null ? bestAsk.toFixed(4) : "N/A (no asks)"}`,
      );
      console.log(`Spread: ${spread !== null ? spread.toFixed(4) : "N/A"}`);
    } else {
      console.log(
        "\nNo active market found with the first outcome price between 0.05 and 0.95.",
      );
    }
  } catch (error) {
    console.error("Error fetching markets:", error);
  }
}

main();
