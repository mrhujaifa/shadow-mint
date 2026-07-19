import { config as loadEnv } from "dotenv";

// Load .env once at process start, before anything else reads process.env.
loadEnv();

interface EnvConfig {
  rpcUrls: Record<string, string | undefined>;
  apiKey: Record<string, string | undefined>;
}

// Centralized env access — rest of the app imports from here,
// never reads process.env directly. Keeps env logic in one place.
export const env: EnvConfig = {
  rpcUrls: {
    mainnet: process.env.RPC_URL_MAINNET,
    sepolia: process.env.RPC_URL_SEPOLIA,
    base: process.env.RPC_URL_BASE,
    baseSepolia: process.env.RPC_URL_BASESEPOLIA,
  },
  apiKey: {
    etherscanApiKey: process.env.ETHERSCAN_API_KEY,
  },
};
