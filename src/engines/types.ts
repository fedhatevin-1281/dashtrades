export type ContractType = "even_odd" | "match_differ" | "over_under";

export interface TradeDecision {
  isWin: boolean;
  resultDigit: number;
}
