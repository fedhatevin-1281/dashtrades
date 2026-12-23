import { randomInt } from "node:crypto";
import type { ContractType, TradeDecision } from "./types.js";

export function runWithWinProbability(
  winProbability: number,
  contractType: ContractType,
  prediction: string,
): TradeDecision {
  const isWin = randomInt(10_000) < winProbability * 10_000;
  const winningDigits = getWinningDigits(contractType, prediction);
  const digits = isWin
    ? winningDigits
    : Array.from({ length: 10 }, (_, digit) => digit).filter(
        (digit) => !winningDigits.includes(digit),
      );

  if (digits.length === 0) {
    throw new Error("The prediction does not produce both winning and losing digits");
  }

  return { isWin, resultDigit: digits[randomInt(digits.length)] };
}

function getWinningDigits(contractType: ContractType, prediction: string): number[] {
  if (contractType === "even_odd") {
    const wantsEven = prediction === "even";
    return Array.from({ length: 10 }, (_, digit) => digit).filter(
      (digit) => (digit % 2 === 0) === wantsEven,
    );
  }

  if (contractType === "over_under") {
    const wantsOver = prediction === "over";
    return Array.from({ length: 10 }, (_, digit) => digit).filter(
      (digit) => digit >= 5 === wantsOver,
    );
  }

  const [, action, selectedDigit] = prediction.match(/^(match|differ):([0-9])$/) ?? [];
  if (!action || selectedDigit === undefined) {
    throw new Error("match_differ prediction must use match:<digit> or differ:<digit>");
  }
  return Array.from({ length: 10 }, (_, digit) => digit).filter(
    (digit) => (digit === Number(selectedDigit)) === (action === "match"),
  );
}
