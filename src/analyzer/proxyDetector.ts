import type { PublicClient } from "viem";
import type { ProxyInfo } from "../types/contract.js";

// EIP-1967 standard storage slots — fixed by spec, safe to hardcode.
const EIP1967_LOGIC_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bb" as const;
const EIP1967_BEACON_SLOT =
  "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d5" as const;

// Standard function every EIP-1967 beacon contract implements.
// প্রতিটা EIP-1967 beacon contract এই স্ট্যান্ডার্ড function implement করে।
const BEACON_ABI = [
  {
    name: "implementation",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
] as const;

function slotToAddress(slotValue: `0x${string}`): `0x${string}` | null {
  // Storage slot is 32 bytes; address occupies the last 20 bytes.
  const stripped = slotValue.slice(-40);
  if (/^0+$/.test(stripped)) return null;
  return `0x${stripped}` as `0x${string}`;
}

// Reads known storage slots directly — works on unverified contracts too,
// since this does not depend on ABI or function names.
export async function detectProxy(
  client: PublicClient,
  address: `0x${string}`,
): Promise<ProxyInfo> {
  const logicSlotValue = await client.getStorageAt({
    address,
    slot: EIP1967_LOGIC_SLOT,
  });
  if (logicSlotValue) {
    const impl = slotToAddress(logicSlotValue);
    if (impl) {
      return {
        isProxy: true,
        implementationAddress: impl,
        detectionMethod: "eip1967-logic",
      };
    }
  }

  const beaconSlotValue = await client.getStorageAt({
    address,
    slot: EIP1967_BEACON_SLOT,
  });
  if (beaconSlotValue) {
    const beaconAddress = slotToAddress(beaconSlotValue);
    if (beaconAddress) {
      // Beacon proxies store the beacon contract address, not the implementation
      // directly — call the beacon's implementation() to resolve the real address.
      // Beacon proxy আসল implementation না, beacon contract-এর address রাখে —
      // beacon-এর implementation() কল করে আসল address বের করা হচ্ছে।
      try {
        const actualImplementation = await client.readContract({
          address: beaconAddress,
          abi: BEACON_ABI,
          functionName: "implementation",
        });
        return {
          isProxy: true,
          implementationAddress: actualImplementation,
          detectionMethod: "eip1967-beacon",
        };
      } catch {
        // Beacon call fail করলে, অন্তত beacon address-ই ফেরত দেওয়া হচ্ছে
        // (safe fallback, আগের behavior)।
        return {
          isProxy: true,
          implementationAddress: beaconAddress,
          detectionMethod: "eip1967-beacon",
        };
      }
    }
  }

  return {
    isProxy: false,
    implementationAddress: null,
    detectionMethod: "none",
  };
}
