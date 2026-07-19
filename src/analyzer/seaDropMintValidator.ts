import type { PublicClient } from "viem";

export interface SeaDropValidation {
  isCallable: boolean;
  revertReason: string | null;
  mintPrice: bigint | null;
}

// Fixed by SeaDrop spec — safe to hardcode, same reasoning as ERC165 interface IDs.
// SeaDrop স্পেক দ্বারা নির্ধারিত — হার্ডকোড করা নিরাপদ, ERC165 interface ID-এর মতো একই যুক্তি।
const SEADROP_ABI = [
  {
    name: "mintPublic",
    type: "function",
    stateMutability: "payable",
    inputs: [
      { name: "nftContract", type: "address" },
      { name: "feeRecipient", type: "address" },
      { name: "minterIfNotPayer", type: "address" },
      { name: "quantity", type: "uint256" },
    ],
    outputs: [],
  },
  {
    name: "getPublicDrop",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "nftContract", type: "address" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "mintPrice", type: "uint80" },
          { name: "startTime", type: "uint48" },
          { name: "endTime", type: "uint48" },
          { name: "maxTotalMintableByWallet", type: "uint16" },
          { name: "feeBps", type: "uint16" },
          { name: "restrictFeeRecipients", type: "bool" },
        ],
      },
    ],
  },
  // SeaDrop-এর নিজস্ব custom error গুলো — এগুলো ছাড়া viem raw selector
  // (0x13da22f2 টাইপ) ছাড়া কিছু বলতে পারে না, decode করতেই হবে।
  {
    type: "error",
    name: "NotActive",
    inputs: [
      { name: "currentTimestamp", type: "uint256" },
      { name: "startTimestamp", type: "uint256" },
      { name: "endTimestamp", type: "uint256" },
    ],
  },
  {
    type: "error",
    name: "MintQuantityExceedsMaxMintedPerWallet",
    inputs: [
      { name: "quantity", type: "uint256" },
      { name: "maxMinted", type: "uint256" },
    ],
  },
  {
    type: "error",
    name: "InvalidFeeRecipient",
    inputs: [{ name: "feeRecipient", type: "address" }],
  },
  {
    type: "error",
    name: "IncorrectPayment",
    inputs: [
      { name: "got", type: "uint256" },
      { name: "want", type: "uint256" },
    ],
  },
] as const;

export async function validateSeaDropMint(
  client: PublicClient,
  seaDropAddress: `0x${string}`,
  nftContractAddress: `0x${string}`,
  testerAddress: `0x${string}`,
): Promise<SeaDropValidation> {
  // প্রথমে বর্তমান public-drop parameter পড়া হচ্ছে — price, timing, per-wallet limit।
  const publicDrop = await client.readContract({
    address: seaDropAddress,
    abi: SEADROP_ABI,
    functionName: "getPublicDrop",
    args: [nftContractAddress],
  });

  const mintPrice = publicDrop.mintPrice as bigint;

  try {
    await client.simulateContract({
      address: seaDropAddress,
      abi: SEADROP_ABI,
      functionName: "mintPublic",
      args: [
        nftContractAddress,
        testerAddress,
        "0x0000000000000000000000000000000000000000",
        1n,
      ],
      account: testerAddress,
      value: mintPrice,
    });
    return { isCallable: true, revertReason: null, mintPrice };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    return { isCallable: false, revertReason: reason, mintPrice };
  }
}
