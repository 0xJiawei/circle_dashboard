import { describe, expect, it } from "vitest";
import { classifyNativeVsBridged } from "./chain";

describe("native vs bridged classification", () => {
  it("classifies native from registry", () => {
    const result = classifyNativeVsBridged(
      {
        chain: "Ethereum",
        contractAddress: "0xA0b86991C6218B36C1D19D4A2E9EB0CE3606EB48",
      },
      [
        {
          chain: "ethereum",
          officialNative: true,
          contractAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        },
      ],
    );

    expect(result.classification).toBe("native");
    expect(result.auditedBy).toBe("registry_match");
  });

  it("falls back to source hint", () => {
    const result = classifyNativeVsBridged(
      {
        chain: "UnknownChain",
        sourceHint: "bridge",
      },
      [],
    );

    expect(result.classification).toBe("bridged");
    expect(result.auditedBy).toBe("source_hint");
  });
});
