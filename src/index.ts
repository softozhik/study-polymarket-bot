import { startScanner } from "./scanner.js";

startScanner().catch((error) => {
  console.error("Fatal scanner error:", error);
  process.exit(1);
});
