import type { PublicClient } from "viem";
import type { InterfaceInfo, StandardInterface } from "../types/contract.js";

const ERC165_ABI = [
  {
    name: "supportsInterface",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "interfaceId", type: "bytes4" }],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

// Fixed by EIP spec — safe to hardcode.
// EIP স্পেক দ্বারা নির্ধারিত — হার্ডকোড করা নিরাপদ।
const INTERFACE_IDS = {
  ERC721: "0x80ac58cd",
  ERC1155: "0xd9b67a26",
  ERC2981: "0x2a55205a",
} as const;

async function safeSupportsInterface(
  client: PublicClient,
  address: `0x${string}`,
  interfaceId: `0x${string}`,
): Promise<boolean> {
  try {
    return await client.readContract({
      address,
      abi: ERC165_ABI,
      functionName: "supportsInterface",
      args: [interfaceId],
    });
  } catch {
    // Contract may not implement ERC165 at all — this is a normal case, not a crash-worthy error.
    // কনট্র্যাক্ট-এ ERC165 নাও থাকতে পারে — এটা স্বাভাবিক কেস, crash হওয়ার মতো error না।
    return false;
  }
}

export async function detectInterface(
  client: PublicClient,
  address: `0x${string}`,
): Promise<InterfaceInfo> {
  // Run all three checks in parallel to save time during time-critical mint windows.
  // সময় বাঁচাতে তিনটা চেক একসাথে (parallel) চালানো হচ্ছে, drop-এর সময় এটা জরুরি।
  const [isErc721, isErc1155, isErc2981] = await Promise.all([
    safeSupportsInterface(client, address, INTERFACE_IDS.ERC721),
    safeSupportsInterface(client, address, INTERFACE_IDS.ERC1155),
    safeSupportsInterface(client, address, INTERFACE_IDS.ERC2981),
  ]);

  let standard: StandardInterface = "UNKNOWN";
  if (isErc721) standard = "ERC721";
  else if (isErc1155) standard = "ERC1155";

  return { standard, supportsRoyalty: isErc2981 };
}
