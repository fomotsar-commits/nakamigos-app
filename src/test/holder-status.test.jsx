import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  getHolderTier,
  holderTierLabel,
  holderTierColor,
  HolderBadge,
} from "../hooks/useHolderStatus";

// Mock useActiveCollection so HolderBadge resolves a collection name
// without needing a full CollectionProvider wrapper.
vi.mock("../contexts/CollectionContext", () => ({
  useActiveCollection: () => ({ name: "Nakamigos", slug: "nakamigos" }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

// ═══ getHolderTier ═══

describe("getHolderTier", () => {
  it("returns null for 0 NFTs", () => {
    expect(getHolderTier(0)).toBeNull();
  });

  it('returns "holder" for 1 NFT', () => {
    expect(getHolderTier(1)).toBe("holder");
  });

  it('returns "holder" for 4 NFTs (upper boundary)', () => {
    expect(getHolderTier(4)).toBe("holder");
  });

  it('returns "collector" for 5 NFTs (lower boundary)', () => {
    expect(getHolderTier(5)).toBe("collector");
  });

  it('returns "collector" for 9 NFTs (upper boundary)', () => {
    expect(getHolderTier(9)).toBe("collector");
  });

  it('returns "whale" for 10 NFTs (lower boundary)', () => {
    expect(getHolderTier(10)).toBe("whale");
  });

  it('returns "whale" for 100 NFTs', () => {
    expect(getHolderTier(100)).toBe("whale");
  });

  it("returns null for negative numbers", () => {
    expect(getHolderTier(-1)).toBeNull();
  });
});

// ═══ holderTierLabel ═══

describe("holderTierLabel", () => {
  it('returns "Whale" for whale tier', () => {
    expect(holderTierLabel("whale")).toBe("Whale");
  });

  it('returns "Collector" for collector tier', () => {
    expect(holderTierLabel("collector")).toBe("Collector");
  });

  it('returns "Holder" for holder tier', () => {
    expect(holderTierLabel("holder")).toBe("Holder");
  });

  it("returns null for null/undefined", () => {
    expect(holderTierLabel(null)).toBeNull();
    expect(holderTierLabel(undefined)).toBeNull();
  });

  it("returns null for unknown tier", () => {
    expect(holderTierLabel("unknown")).toBeNull();
  });
});

// ═══ holderTierColor ═══

describe("holderTierColor", () => {
  it("returns gold for whale", () => {
    expect(holderTierColor("whale")).toBe("#d4a843");
  });

  it("returns blue for collector", () => {
    expect(holderTierColor("collector")).toBe("#6fa8dc");
  });

  it("returns green for holder", () => {
    expect(holderTierColor("holder")).toBe("#4ade80");
  });

  it("returns dim color for null/undefined", () => {
    expect(holderTierColor(null)).toBe("var(--text-dim)");
    expect(holderTierColor(undefined)).toBe("var(--text-dim)");
  });
});

// ═══ HolderBadge ═══

describe("HolderBadge", () => {
  it("renders nothing for null tier", () => {
    const { container } = render(<HolderBadge tier={null} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders whale badge with whale icon", () => {
    render(<HolderBadge tier="whale" size="default" />);
    expect(screen.getByText("🐋")).toBeInTheDocument();
    expect(screen.getByText("WHALE")).toBeInTheDocument();
  });

  it("renders collector badge", () => {
    render(<HolderBadge tier="collector" size="default" />);
    expect(screen.getByText("⭐")).toBeInTheDocument();
    expect(screen.getByText("COLLECTOR")).toBeInTheDocument();
  });

  it("renders holder badge with checkmark", () => {
    render(<HolderBadge tier="holder" size="default" />);
    expect(screen.getByText("✓")).toBeInTheDocument();
    expect(screen.getByText("HOLDER")).toBeInTheDocument();
  });

  it("renders small badge without label text", () => {
    render(<HolderBadge tier="whale" size="small" />);
    expect(screen.getByText("🐋")).toBeInTheDocument();
    expect(screen.queryByText("WHALE")).not.toBeInTheDocument();
  });

  it("includes correct title attribute", () => {
    render(<HolderBadge tier="whale" size="default" />);
    expect(screen.getByTitle("Whale — Verified Nakamigos holder")).toBeInTheDocument();
  });

  it("uses custom collectionName in title when provided", () => {
    render(<HolderBadge tier="holder" size="default" collectionName="GNSS Art" />);
    expect(screen.getByTitle("Holder — Verified GNSS Art holder")).toBeInTheDocument();
  });
});
