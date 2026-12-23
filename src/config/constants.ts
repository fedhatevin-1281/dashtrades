export const USD_TO_KES_RATE = 129;
export const MIN_DEPOSIT_USD = 4;

export const SUPPORTED_VOLATILITIES = [
  "10",
  "10_1s",
  "25",
  "25_1s",
  "50",
  "50_1s",
  "75",
  "75_1s",
  "100",
  "100_1s",
] as const;

export const CONTRACT_TYPES = ["even_odd", "match_differ", "over_under"] as const;
