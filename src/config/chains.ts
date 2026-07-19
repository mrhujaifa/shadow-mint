import { createPublicClient, http, type PublicClient } from "viem";
import { mainnet, sepolia, base, baseSepolia } from "viem/chains";
import { env } from "./env.config";

// Registry of chains this bot supports. Add new chains here only.
const SUPPORTED_CHAINS = { mainnet, sepolia, base, baseSepolia } as const;

export type SupportedChainKey = keyof typeof SUPPORTED_CHAINS;

// Cache clients per chainId to avoid re-creating transports on every call.
const clientCache = new Map<number, PublicClient>();

export function getClient(chainKey: SupportedChainKey): PublicClient {
  const chain = SUPPORTED_CHAINS[chainKey];

  const cached = clientCache.get(chain.id);
  if (cached) return cached;

  const rpcUrl = env.rpcUrls[chainKey];
  console.log(`Using RPC for ${chainKey}:`, rpcUrl); // ডিবাগ লাইন

  const client = createPublicClient({
    chain,
    transport: http(rpcUrl),
  }) as PublicClient;

  clientCache.set(chain.id, client);
  return client;
}
