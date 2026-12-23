import { runWithWinProbability } from "./shared.js";
import type { ContractType, TradeDecision } from "./types.js";

export function runTrade(contractType: ContractType, prediction: string): TradeDecision {
  return runWithWinProbability(0.7, contractType, prediction);
}
