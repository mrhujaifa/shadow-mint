import type { Abi, AbiFunction } from "viem";

export interface AntiSnipingInfo {
  suspectedCommitReveal: boolean;
  matchedFunctionNames: string[];
}

// Commit-reveal contracts split minting into two calls (commit a hash first,
// reveal the actual value later) — this deliberately defeats speed-bots.
// We detect this by name-pattern, since the actual on-chain behavior (two
// separate state-changing calls with a hash-storage step) is hard to prove
// generically without deep bytecode/storage analysis.
// Commit-reveal contract mint-কে দুই ধাপে ভাগ করে (আগে hash জমা, পরে reveal) —
// ইচ্ছাকৃতভাবে speed-bot-কে অকার্যকর করার জন্য। নাম-প্যাটার্ন দিয়ে detect করা
// হচ্ছে, কারণ প্রকৃত on-chain আচরণ bytecode-level এ generically প্রমাণ করা কঠিন।
const COMMIT_REVEAL_HINTS = ["commit", "reveal"];

export function detectAntiSniping(abi: Abi): AntiSnipingInfo {
  const functionNames = abi
    .filter((item): item is AbiFunction => item.type === "function")
    .map((item) => item.name.toLowerCase());

  const matched = COMMIT_REVEAL_HINTS.filter((hint) =>
    functionNames.some((name) => name.includes(hint)),
  );

  return {
    suspectedCommitReveal: matched.length > 0,
    matchedFunctionNames: matched,
  };
}
