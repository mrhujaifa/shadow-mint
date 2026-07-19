export type StandardInterface = "ERC721" | "ERC1155" | "ERC2981" | "UNKNOWN";

export interface ProxyInfo {
  isProxy: boolean;
  implementationAddress: `0x${string}` | null;
  detectionMethod: "eip1967-logic" | "eip1967-beacon" | "none";
}

export interface InterfaceInfo {
  standard: StandardInterface;
  supportsRoyalty: boolean;
}

export interface ContractAnalysis {
  address: `0x${string}`;
  chainId: number;
  proxy: ProxyInfo;
  effectiveAddress: `0x${string}`;
  interfaceInfo: InterfaceInfo;
}
