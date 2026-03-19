import { describe, it, expect } from "vitest";
import { computeRarity, extractTraitFilters, shortenAddress } from "../api";

describe("shortenAddress", () => {
  it("shortens a valid address", () => {
    expect(shortenAddress("0xd774557b647330c91bf44cfeab205095f7e6c367")).toBe("0xd774...c367");
  });

  it("returns empty string for null", () => {
    expect(shortenAddress(null)).toBe("");
    expect(shortenAddress(undefined)).toBe("");
  });
});

describe("computeRarity", () => {
  it("returns empty array for no tokens", () => {
    expect(computeRarity([])).toEqual([]);
  });

  it("returns single token as-is (below threshold)", () => {
    const tokens = [{ id: "1", attributes: [{ key: "Type", value: "Human" }] }];
    const result = computeRarity(tokens);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("1");
  });

  it("ranks tokens by rarity score", () => {
    const tokens = [
      { id: "1", attributes: [{ key: "Type", value: "Human" }, { key: "Hair", value: "Bald" }] },
      { id: "2", attributes: [{ key: "Type", value: "Human" }, { key: "Hair", value: "Mohawk" }] },
      { id: "3", attributes: [{ key: "Type", value: "Robot" }, { key: "Hair", value: "Antenna" }] },
    ];
    const ranked = computeRarity(tokens);
    expect(ranked).toHaveLength(3);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].rank).toBe(2);
    expect(ranked[2].rank).toBe(3);
    // Robot + Antenna are unique traits, should rank highest (rarest)
    expect(ranked[0].id).toBe("3");
  });
});

describe("extractTraitFilters", () => {
  it("extracts trait categories and values with counts", () => {
    const tokens = [
      { attributes: [{ key: "Type", value: "Human" }, { key: "Hair", value: "Bald" }] },
      { attributes: [{ key: "Type", value: "Human" }, { key: "Hair", value: "Mohawk" }] },
      { attributes: [{ key: "Type", value: "Robot" }] },
    ];
    const filters = extractTraitFilters(tokens);
    expect(filters).toHaveLength(2);

    const typeFilter = filters.find(f => f.key === "Type");
    expect(typeFilter).toBeDefined();
    expect(typeFilter.values).toHaveLength(2);
    expect(typeFilter.values[0]).toEqual({ value: "Human", count: 2 });
    expect(typeFilter.values[1]).toEqual({ value: "Robot", count: 1 });
  });

  it("handles empty tokens", () => {
    expect(extractTraitFilters([])).toEqual([]);
  });
});
