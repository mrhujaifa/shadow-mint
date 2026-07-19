import type { Abi, PublicClient } from "viem";

export interface SeaDropInfo {
  isSeaDrop: boolean;
  seaDropContractAddress: `0x${string}` | null;
}

// Fixed cross-chain SeaDrop deployment address — same on every EVM chain,
// per OpenSea's official spec. Safe fallback when getAllowedSeaDrop() isn't
// available on the verified ABI.
// প্রতিটা EVM chain-এ একই fixed SeaDrop deployment address, OpenSea-এর অফিসিয়াল
// spec অনুযায়ী। getAllowedSeaDrop() ABI-তে না থাকলে এটাই নিরাপদ ফলব্যাক।
const CANONICAL_SEADROP_ADDRESS =
  "0x00005EA00Ac477B1030CE78506496e8C2dE24bf5" as const;

// Some verified ABIs omit the getter but always include the setter plus
// the SeaDrop-specific mint entrypoint — a reliable fingerprint either way.
// কিছু verified ABI-তে getter বাদ পড়ে, কিন্তু setter আর SeaDrop-নির্দিষ্ট mint
// entrypoint সবসময় থাকে — যেভাবেই হোক এটা নির্ভরযোগ্য সনাক্তকরণ।
function isSeaDropContract(abi: Abi): boolean {
  const names = new Set(
    abi.filter((item) => item.type === "function").map((item) => item.name),
  );
  const hasGetter = names.has("getAllowedSeaDrop");
  const hasSetterAndMint =
    names.has("updateAllowedSeaDrop") && names.has("mintSeaDrop");
  return hasGetter || hasSetterAndMint;
}

export async function detectSeaDrop(
  client: PublicClient,
  nftContractAddress: `0x${string}`,
  abi: Abi,
): Promise<SeaDropInfo> {
  if (!isSeaDropContract(abi)) {
    return { isSeaDrop: false, seaDropContractAddress: null };
  }

  const hasGetter = abi.some(
    (item) => item.type === "function" && item.name === "getAllowedSeaDrop",
  );

  if (hasGetter) {
    try {
      const allowedSeaDrops = await client.readContract({
        address: nftContractAddress,
        abi: [
          {
            name: "getAllowedSeaDrop",
            type: "function",
            stateMutability: "view",
            inputs: [],
            outputs: [{ type: "address[]" }],
          },
        ],
        functionName: "getAllowedSeaDrop",
      });

      const addresses = allowedSeaDrops as readonly `0x${string}`[];
      if (addresses[0]) {
        return { isSeaDrop: true, seaDropContractAddress: addresses[0] };
      }
    } catch {
      // Getter exists in ABI but reverts on-chain — fall through to canonical address.
      // Getter ABI-তে আছে কিন্তু on-chain revert করছে — canonical address-এ fallback করা হচ্ছে।
    }
  }

  // No usable getter — fall back to the known canonical SeaDrop address.
  // কোনো ব্যবহারযোগ্য getter নেই — পরিচিত canonical SeaDrop address ব্যবহার করা হচ্ছে।
  return { isSeaDrop: true, seaDropContractAddress: CANONICAL_SEADROP_ADDRESS };
}

// Temporary debug helper — remove once detection is confirmed stable.
// টেম্পোরারি ডিবাগ হেল্পার — detection stable কনফার্ম হলে সরিয়ে ফেলা হবে।
export function debugSeaDropFunctions(abi: Abi): void {
  const seaDropRelated = abi.filter(
    (item): item is Extract<typeof item, { type: "function" }> =>
      item.type === "function" && item.name.toLowerCase().includes("seadrop"),
  );
  console.log(
    "SeaDrop-related functions found:",
    seaDropRelated.map((f) => f.name),
  );
}
