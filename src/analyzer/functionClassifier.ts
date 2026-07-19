import type { Abi, AbiFunction } from "viem";

export interface MintCandidate {
  functionName: string;
  inputs: readonly { name?: string; type: string }[];
  stateMutability: string;
}

// Heuristic filter — does NOT confirm the function is mint, only shortlists candidates.
// Final confirmation happens later via simulation, not here.
// হিউরিস্টিক ফিল্টার — এটা কনফার্ম করে না যে ফাংশনটা mint-ই, শুধু candidate বাছাই করে।
// আসল কনফার্মেশন হবে পরে simulation দিয়ে, এখানে না।
export function findMintCandidates(abi: Abi): MintCandidate[] {
  const functions = abi.filter(
    (item): item is AbiFunction => item.type === "function",
  );

  return functions
    .filter((fn) => {
      // Public mint can be free (nonpayable) or paid (payable) — both are valid.
      // Public mint ফ্রি (nonpayable) বা পেইড (payable) দুটোই হতে পারে — দুটোই valid।
      const isPayableOrFree =
        fn.stateMutability === "payable" || fn.stateMutability === "nonpayable";
      const paramCount = fn.inputs.length;
      // Most public-mint functions take 0-2 params (quantity, or quantity+recipient).
      // বেশিরভাগ public-mint function ০-২টা প্যারামিটার নেয় (quantity, বা quantity+recipient)।
      const reasonableParamCount = paramCount <= 2;
      return isPayableOrFree && reasonableParamCount;
    })
    .map((fn) => ({
      functionName: fn.name,
      inputs: fn.inputs,
      stateMutability: fn.stateMutability,
    }));
}
