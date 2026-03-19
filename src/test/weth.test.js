import { describe, it, expect } from "vitest";
import { formatEth } from "../lib/weth";

describe("formatEth", () => {
  it("formats zero wei", () => {
    expect(formatEth(0n)).toBe("0.0000");
  });

  it("formats exactly 1 ETH", () => {
    expect(formatEth(1000000000000000000n)).toBe("1.0000");
  });

  it("formats 1.5 ETH", () => {
    expect(formatEth(1500000000000000000n)).toBe("1.5000");
  });

  it("formats 0.1 ETH", () => {
    expect(formatEth(100000000000000000n)).toBe("0.1000");
  });

  it("formats 0.0001 ETH (1 unit of 4th decimal)", () => {
    expect(formatEth(100000000000000n)).toBe("0.0001");
  });

  it("formats large values (100 ETH)", () => {
    expect(formatEth(100000000000000000000n)).toBe("100.0000");
  });

  it("formats very large values (1000 ETH) without precision loss", () => {
    expect(formatEth(1000000000000000000000n)).toBe("1000.0000");
  });

  it("formats fractional with all 4 decimal places", () => {
    // 2.3456 ETH
    expect(formatEth(2345600000000000000n)).toBe("2.3456");
  });

  it("truncates sub-0.0001 precision (no rounding)", () => {
    // 1.00005 ETH — should display as 1.0000 (truncated, not rounded)
    expect(formatEth(1000050000000000000n)).toBe("1.0000");
  });

  it("handles string input via BigInt constructor", () => {
    expect(formatEth(BigInt("500000000000000000"))).toBe("0.5000");
  });

  it("pads fractional part to 4 digits", () => {
    // 0.01 ETH
    expect(formatEth(10000000000000000n)).toBe("0.0100");
  });
});
