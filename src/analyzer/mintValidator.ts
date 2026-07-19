import type { PublicClient } from "viem";
import type { MintCandidate } from "./functionClassifier.js";

export interface ValidatedMint {
  candidate: MintCandidate;
  isCallable: boolean;
  revertReason: string | null;
}

export async function validateCandidates(
  client: PublicClient,
  contractAddress: `0x${string}`,
  candidates: MintCandidate[],
  testerAddress: `0x${string}`,
  valuePerUnit: bigint, // নতুন: প্রতি quantity-এর জন্য price
): Promise<ValidatedMint[]> {
  const results: ValidatedMint[] = [];

  for (const candidate of candidates) {
    const singleFunctionAbi = [
      {
        name: candidate.functionName,
        type: "function",
        stateMutability: candidate.stateMutability,
        inputs: candidate.inputs,
        outputs: [],
      },
    ] as const;

    const guessedArgs = candidate.inputs.map((input) =>
      input.type === "uint256" ? 1n : testerAddress,
    );

    // Assume quantity=1 (matches guessedArgs above), so total value = price × 1.
    // ধরে নেওয়া হচ্ছে quantity=1 (উপরের guessedArgs-এর সাথে মেলানো), তাই মোট value = price × ১।
    const totalValue = valuePerUnit;

    try {
      await client.simulateContract({
        address: contractAddress,
        abi: singleFunctionAbi,
        functionName: candidate.functionName,
        args: guessedArgs,
        account: testerAddress,
        value: totalValue,
      });
      results.push({ candidate, isCallable: true, revertReason: null });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";
      results.push({ candidate, isCallable: false, revertReason: reason });
    }
  }

  return results;
}
