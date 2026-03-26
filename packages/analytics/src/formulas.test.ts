import { describe, expect, it } from "vitest";
import {
  networkDiversificationIndex,
  nativeRatio,
  reserveEfficiency,
  supplyToUsageConversion,
} from "./formulas";

describe("analytics formulas", () => {
  it("computes reserve efficiency", () => {
    expect(reserveEfficiency(10, 100)).toBe(0.1);
  });

  it("returns null for zero denominator", () => {
    expect(nativeRatio(10, 0)).toBeNull();
  });

  it("computes diversification index", () => {
    const value = networkDiversificationIndex([0.5, 0.3, 0.2]);
    expect(value).toBeCloseTo(0.62, 2);
  });

  it("computes supply to usage conversion", () => {
    const value = supplyToUsageConversion({
      netIssuanceGrowth: 0.1,
      transferVolumeGrowth: 0.2,
      activeAddressGrowth: 0.05,
    });
    expect(value).toBeCloseTo(1.4, 2);
  });
});
