import type { Abi } from "viem";
import { env } from "../config/env.config";

const abiCache = new Map<string, Abi>();

// Try Etherscan first — covers most mainnet contracts.
// প্রথমে Etherscan try করা হয় — বেশিরভাগ mainnet contract এখানেই পাওয়া যায়।
async function fetchFromEtherscan(
  address: `0x${string}`,
  chainId: number,
): Promise<Abi | null> {
  const apiKey = env.apiKey.etherscanApiKey;
  if (!apiKey) return null;

  // Etherscan V2 unified API supports multiple chains via chainid param.
  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}&module=contract&action=getabi&address=${address}&apikey=${apiKey}`;
  const response = await fetch(url);
  const data = (await response.json()) as { status: string; result: string };

  if (data.status !== "1") return null;
  return JSON.parse(data.result) as Abi;
}

// Fallback — Sourcify covers many testnet/verified-elsewhere contracts
// that Etherscan doesn't have (like our Remix-deployed test contract).
// ফলব্যাক — Sourcify অনেক testnet/অন্য-জায়গায়-verified contract কভার করে
// যেগুলো Etherscan-এ নেই (যেমন আমাদের Remix দিয়ে deploy করা test contract)।
async function fetchFromSourcify(
  address: `0x${string}`,
  chainId: number,
): Promise<Abi | null> {
  const url = `https://sourcify.dev/server/v2/contract/${chainId}/${address}?fields=abi`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = (await response.json()) as { abi?: Abi };
  return data.abi ?? null;
}

export async function resolveAbi(
  address: `0x${string}`,
  chainId: number,
): Promise<Abi | null> {
  const cacheKey = `${chainId}-${address.toLowerCase()}`;
  const cached = abiCache.get(cacheKey);
  if (cached) return cached;

  const abi =
    (await fetchFromEtherscan(address, chainId)) ??
    (await fetchFromSourcify(address, chainId));

  if (abi) {
    abiCache.set(cacheKey, abi);
  }

  return abi;
}
