import type { PublicClient } from "viem";
import type { ContractAnalysis } from "../types/contract.js";
import { detectProxy } from "./proxyDetector.js";
import { detectInterface } from "./interfaceDetector.js";
import { resolveAbi } from "./abiResolver.js";
import { findMintCandidates } from "./functionClassifier.js";
import { validateCandidates, type ValidatedMint } from "./mintValidator.js";
import { readSaleParams } from "./saleParamsReader.js";
import { detectSeaDrop, type SeaDropInfo } from "./seaDropDetector.js";
import {
  validateSeaDropMint,
  type SeaDropValidation,
} from "./seaDropMintValidator.js";
import {
  detectAntiSniping,
  type AntiSnipingInfo,
} from "./antiSnipingDetector.js";

export interface FullAnalysis extends ContractAnalysis {
  validatedMints: ValidatedMint[];
  confirmedMint: ValidatedMint | null;
  seaDropInfo: SeaDropInfo;
  seaDropValidation: SeaDropValidation | null;
  antiSnipingInfo: AntiSnipingInfo;
}

const NO_ANTI_SNIPING: AntiSnipingInfo = {
  suspectedCommitReveal: false,
  matchedFunctionNames: [],
};

export async function analyzeContract(
  client: PublicClient,
  address: `0x${string}`,
  chainId: number,
  testerAddress: `0x${string}`,
): Promise<FullAnalysis> {
  // Step 1: proxy কিনা check — যদি হয়, বাকি সব read effectiveAddress থেকে হবে।
  const proxy = await detectProxy(client, address);
  const effectiveAddress =
    proxy.isProxy && proxy.implementationAddress
      ? proxy.implementationAddress
      : address;

  // Step 2: standard interface (ERC721/1155) check।
  const interfaceInfo = await detectInterface(client, address);

  // Step 3: ABI আনা — effectiveAddress থেকে (proxy হলে implementation-এর ABI)।
  const abi = await resolveAbi(effectiveAddress, chainId);
  if (!abi) {
    // Unverified contract — এখনো bytecode-selector fallback বানানো হয়নি (future TODO)।
    return {
      address,
      chainId,
      proxy,
      effectiveAddress,
      interfaceInfo,
      validatedMints: [],
      confirmedMint: null,
      seaDropInfo: { isSeaDrop: false, seaDropContractAddress: null },
      seaDropValidation: null,
      antiSnipingInfo: NO_ANTI_SNIPING,
    };
  }

  // Step 4: candidate খোঁজা (payable + কম parameter)।
  const candidates = findMintCandidates(abi);

  // Step 5: Anti-sniping (commit-reveal) pattern flag।
  const antiSnipingInfo = detectAntiSniping(abi);

  // Step 6: SeaDrop delegation check — NFT contract নিজে mint করে, নাকি delegate করে।
  const seaDropInfo = await detectSeaDrop(client, effectiveAddress, abi);

  // SeaDrop হলে সম্পূর্ণ আলাদা pathway — generic candidate/validator ব্যবহার হবে না।
  if (seaDropInfo.isSeaDrop && seaDropInfo.seaDropContractAddress) {
    const seaDropValidation = await validateSeaDropMint(
      client,
      seaDropInfo.seaDropContractAddress,
      effectiveAddress,
      testerAddress,
    );

    return {
      address,
      chainId,
      proxy,
      effectiveAddress,
      interfaceInfo,
      validatedMints: [],
      confirmedMint: null,
      seaDropInfo,
      seaDropValidation,
      antiSnipingInfo,
    };
  }

  // Non-SeaDrop pathway — আগের generic logic অপরিবর্তিত।
  const saleParams = await readSaleParams(client, effectiveAddress, abi);

  const validatedMints = await validateCandidates(
    client,
    effectiveAddress,
    candidates,
    testerAddress,
    saleParams.mintPrice,
  );

  const successfulCandidates = validatedMints.filter((v) => v.isCallable);

  let confirmedMint: ValidatedMint | null = null;
  if (successfulCandidates.length === 1) {
    confirmedMint = successfulCandidates[0]!;
  } else if (successfulCandidates.length > 1) {
    const mintNamed = successfulCandidates.find((v) =>
      v.candidate.functionName.toLowerCase().includes("mint"),
    );
    confirmedMint = mintNamed ?? successfulCandidates[0]!;
  }

  return {
    address,
    chainId,
    proxy,
    effectiveAddress,
    interfaceInfo,
    validatedMints,
    confirmedMint,
    seaDropInfo,
    seaDropValidation: null,
    antiSnipingInfo,
  };
}
