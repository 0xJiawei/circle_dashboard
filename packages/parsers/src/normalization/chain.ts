import type {
  ChainRegistryRecord,
  NativeBridgedClassificationInput,
  NativeBridgedClassificationResult,
} from "../types";

const CHAIN_ALIASES: Record<string, string> = {
  eth: "ethereum",
  ethereum: "ethereum",
  sol: "solana",
  solana: "solana",
  arbitrum: "arbitrum",
  "arbitrum one": "arbitrum",
  base: "base",
  avalanche: "avalanche",
  avax: "avalanche",
  polygon: "polygon",
  op: "optimism",
  optimism: "optimism",
};

const normalizeAddress = (address?: string): string | undefined => {
  if (!address) return undefined;
  return address.trim().toLowerCase();
};

export const normalizeChainName = (value: string): string => {
  const key = value.trim().toLowerCase();
  return CHAIN_ALIASES[key] ?? key;
};

export const classifyNativeVsBridged = (
  input: NativeBridgedClassificationInput,
  registry: ChainRegistryRecord[],
): NativeBridgedClassificationResult => {
  const normalizedChain = normalizeChainName(input.chain);
  const normalizedAddress = normalizeAddress(input.contractAddress);

  const matchedRow = registry.find((row) => {
    const sameChain = normalizeChainName(row.chain) === normalizedChain;
    if (!sameChain) return false;
    if (!normalizedAddress || !row.contractAddress) return true;
    return normalizeAddress(row.contractAddress) === normalizedAddress;
  });

  if (matchedRow) {
    return {
      chain: input.chain,
      normalizedChain,
      classification: matchedRow.officialNative ? "native" : "bridged",
      reason: matchedRow.officialNative
        ? "Matched official native registry record"
        : "Matched non-native registry record",
      auditedBy: "registry_match",
      matchedRegistryContract: matchedRow.contractAddress,
    };
  }

  if (input.sourceHint === "official_native") {
    return {
      chain: input.chain,
      normalizedChain,
      classification: "native",
      reason: "Source explicitly identifies official native representation",
      auditedBy: "source_hint",
    };
  }

  if (input.sourceHint === "bridge") {
    return {
      chain: input.chain,
      normalizedChain,
      classification: "bridged",
      reason: "Source explicitly identifies bridge-based representation",
      auditedBy: "source_hint",
    };
  }

  return {
    chain: input.chain,
    normalizedChain,
    classification: "unknown",
    reason: "No registry or source evidence for native/bridged classification",
    auditedBy: "fallback",
  };
};
