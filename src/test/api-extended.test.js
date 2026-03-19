import { describe, it, expect } from "vitest";
import { shortenAddress, computeRarity } from "../api";

// ═══ Extended API pure function tests ═══

describe("shortenAddress (extended)", () => {
  it("shortens a checksummed address", () => {
    expect(shortenAddress("0xD774557B647330C91Bf44cFEaB205095F7E6c367")).toBe("0xD774...c367");
  });

  it("handles very short string gracefully", () => {
    const result = shortenAddress("0x");
    expect(typeof result).toBe("string");
  });

  it("returns empty string for empty string input", () => {
    expect(shortenAddress("")).toBe("");
  });
});

describe("computeRarity (extended edge cases)", () => {
  it("handles tokens with no attributes", () => {
    const tokens = [
      { id: "1", attributes: [] },
      { id: "2", attributes: [] },
    ];
    const result = computeRarity(tokens);
    expect(result).toHaveLength(2);
    // Both have same rarity (no traits), so rank should still be assigned
    expect(result[0].rank).toBeDefined();
  });

  it("handles tokens with undefined attributes", () => {
    const tokens = [
      { id: "1" },
      { id: "2", attributes: null },
    ];
    // Should not throw
    const result = computeRarity(tokens);
    expect(result).toHaveLength(2);
  });

  it("handles large token set without performance issues", () => {
    const tokens = Array.from({ length: 1000 }, (_, i) => ({
      id: String(i),
      attributes: [
        { key: "Type", value: i % 10 === 0 ? "Rare" : "Common" },
        { key: "Hair", value: `Style${i % 50}` },
      ],
    }));
    const start = Date.now();
    const result = computeRarity(tokens);
    const elapsed = Date.now() - start;
    expect(result).toHaveLength(1000);
    expect(result[0].rank).toBe(1);
    expect(elapsed).toBeLessThan(2000); // Should complete well under 2s
  });

  it("ranks unique traits as rarest", () => {
    const tokens = [
      { id: "common1", attributes: [{ key: "Type", value: "Human" }] },
      { id: "common2", attributes: [{ key: "Type", value: "Human" }] },
      { id: "common3", attributes: [{ key: "Type", value: "Human" }] },
      { id: "rare", attributes: [{ key: "Type", value: "Alien" }] },
    ];
    const ranked = computeRarity(tokens);
    expect(ranked[0].id).toBe("rare");
    expect(ranked[0].rank).toBe(1);
  });
});

// ═══ BigInt price precision ═══

describe("BigInt price calculation pattern", () => {
  // This tests the pattern used in api.js for converting wei to ETH
  // Number(BigInt(priceWei) * 10000n / BigInt(1e18)) / 10000

  function weiToEth(priceWei) {
    return Number(BigInt(priceWei) * 10000n / BigInt(1e18)) / 10000;
  }

  it("converts 1 ETH correctly", () => {
    expect(weiToEth("1000000000000000000")).toBe(1);
  });

  it("converts 0.1 ETH correctly", () => {
    expect(weiToEth("100000000000000000")).toBe(0.1);
  });

  it("converts 0.0001 ETH correctly", () => {
    expect(weiToEth("100000000000000")).toBe(0.0001);
  });

  it("handles large values (100 ETH) without precision loss", () => {
    expect(weiToEth("100000000000000000000")).toBe(100);
  });

  it("handles very large values (9999 ETH)", () => {
    expect(weiToEth("9999000000000000000000")).toBe(9999);
  });

  it("truncates sub-0.0001 amounts", () => {
    // 1.00005 ETH → should be 1.0000 (truncated by BigInt division)
    expect(weiToEth("1000050000000000000")).toBe(1);
  });

  it("handles 2.5 ETH (common NFT price)", () => {
    expect(weiToEth("2500000000000000000")).toBe(2.5);
  });

  it("handles 0.42069 ETH (meme price)", () => {
    // 0.42069 ETH = 420690000000000000 wei
    // BigInt: 420690000000000000 * 10000 / 1e18 = 4206
    // 4206 / 10000 = 0.4206
    expect(weiToEth("420690000000000000")).toBe(0.4206);
  });
});
