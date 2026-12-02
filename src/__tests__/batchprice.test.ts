import { describe, expect, it } from "vitest";
import { batchPrice, providerName } from "../price";
import type { Estimate } from "../api";

const est = (o: Partial<Estimate>): Estimate => ({ provider: "kie", model: "m", shots: 1, usd: null, usd_known: 0, unknown: 1, basis: "", ...o });

describe("the price of a batch", () => {
  it("shows what a Kie model cost before, for every picture asked for", () => {
    expect(batchPrice(est({ kie_credits_est: 4, kie_usd_est: 0.02 }), 2)).toBe("about 8 Kie credits (about $0.04), going by what this model cost before");
  });
  it("shows a published price, and says so when there is none", () => {
    expect(batchPrice(est({ usd: 0.5 }), 2)).toBe("about $1.00");
    expect(batchPrice(est({}), 1)).toContain("can't be shown");
    expect(providerName("kie")).toBe("Kie.ai");
  });
});
