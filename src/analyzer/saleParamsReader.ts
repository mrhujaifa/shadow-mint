import type { Abi, AbiFunction, PublicClient } from "viem";

export interface SaleParams {
  mintPrice: bigint;
  /** which function name was actually used — useful for debugging/logging */
  sourceFunctionName: string | null;
}

// Common naming patterns across real-world contracts, scored by likelihood.
// বাস্তব contract-এ price variable-এর সাধারণ নাম, সম্ভাবনা অনুযায়ী স্কোর করা।
const PRICE_NAME_HINTS = ["mintprice", "price", "cost", "fee", "salesprice"];

function scoreFunctionName(name: string): number {
  const lower = name.toLowerCase();
  const index = PRICE_NAME_HINTS.findIndex((hint) => lower.includes(hint));
  return index === -1 ? -1 : PRICE_NAME_HINTS.length - index;
}

// Finds view/pure functions with zero inputs and a single uint256 output —
// the general shape of any "price"-like getter, regardless of its actual name.
// শূন্য input আর একটা uint256 output — এমন view function খোঁজা হচ্ছে,
// এটাই যেকোনো "price"-ঘরানার getter-এর সাধারণ shape, নাম যাই হোক না কেন।
function findPriceCandidates(abi: Abi): AbiFunction[] {
  return abi.filter((item): item is AbiFunction => {
    if (item.type !== "function") return false;
    const isReadOnly =
      item.stateMutability === "view" || item.stateMutability === "pure";
    const noInputs = item.inputs.length === 0;
    const singleUintOutput =
      item.outputs.length === 1 && item.outputs[0]?.type === "uint256";
    return isReadOnly && noInputs && singleUintOutput;
  });
}

export async function readSaleParams(
  client: PublicClient,
  contractAddress: `0x${string}`,
  abi: Abi,
): Promise<SaleParams> {
  const candidates = findPriceCandidates(abi);

  // Rank by name similarity to known price-keywords; highest score first.
  // Price-keyword-এর সাথে নামের মিল অনুযায়ী র‍্যাঙ্ক করা, সবচেয়ে বেশি স্কোর আগে।
  const ranked = candidates
    .map((fn) => ({ fn, score: scoreFunctionName(fn.name) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    // No plausible price getter found — assume free mint as a safe default.
    // সম্ভাব্য কোনো price getter পাওয়া যায়নি — নিরাপদ ধরে নেওয়া হচ্ছে এটা ফ্রি mint।
    return { mintPrice: 0n, sourceFunctionName: null };
  }

  const best = ranked[0]!.fn;
  const value = await client.readContract({
    address: contractAddress,
    abi: [best],
    functionName: best.name,
  });

  return { mintPrice: value as bigint, sourceFunctionName: best.name };
}
