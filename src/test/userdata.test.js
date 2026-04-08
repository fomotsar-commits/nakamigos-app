import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock supabase module before importing userdata
vi.mock("../lib/supabase", () => ({
  CHAT_ENABLED: false, // Test localStorage fallback path
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      }),
    })),
  },
}));

import {
  getCurrentWeek,
  getProfile,
  saveProfile,
  castVote,
  getWeekVotes,
  getUserVote,
} from "../lib/userdata";

// ═══ localStorage helpers ═══
const storage = {};
const localStorageMock = {
  getItem: vi.fn((key) => storage[key] ?? null),
  setItem: vi.fn((key, val) => { storage[key] = val; }),
  removeItem: vi.fn((key) => { delete storage[key]; }),
  clear: vi.fn(() => { for (const k in storage) delete storage[k]; }),
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorageMock.clear();
  Object.defineProperty(globalThis, "localStorage", { value: localStorageMock, writable: true });
});

// ═══ getCurrentWeek ═══

describe("getCurrentWeek", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns a string in YYYY-WXX format", () => {
    const result = getCurrentWeek();
    expect(result).toMatch(/^\d{4}-W\d{2}$/);
  });

  it("returns correct ISO week for a known date (2026-03-18 = Wed → W12)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 18)); // March 18 2026, Wednesday
    expect(getCurrentWeek()).toBe("2026-W12");
    vi.useRealTimers();
  });

  it("returns correct ISO week for Jan 1 2024 (Monday → W01)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1)); // Jan 1 2024 is a Monday
    expect(getCurrentWeek()).toBe("2024-W01");
    vi.useRealTimers();
  });

  it("handles year boundary: Dec 31 2024 (Tue) → 2025-W01", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 11, 31)); // Dec 31 2024 is a Tuesday
    expect(getCurrentWeek()).toBe("2025-W01");
    vi.useRealTimers();
  });

  it("handles year boundary: Jan 1 2023 (Sun) → 2022-W52", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2023, 0, 1)); // Jan 1 2023 is a Sunday
    expect(getCurrentWeek()).toBe("2022-W52");
    vi.useRealTimers();
  });

  it("handles Jan 4 always being in W01", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 4)); // Jan 4 2026, Sunday
    expect(getCurrentWeek()).toBe("2026-W01");
    vi.useRealTimers();
  });

  it("handles mid-year date (July 15 2025 = Tue → W29)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2025, 6, 15)); // July 15 2025
    expect(getCurrentWeek()).toBe("2025-W29");
    vi.useRealTimers();
  });
});

// ═══ getProfile / saveProfile ═══

describe("getProfile", () => {
  it("returns null for null wallet", async () => {
    expect(await getProfile(null)).toBeNull();
    expect(await getProfile(undefined)).toBeNull();
  });

  it("returns null when no cached profile exists", async () => {
    expect(await getProfile("0xABC123", "nakamigos")).toBeNull();
  });

  it("returns cached profile after saveProfile", async () => {
    await saveProfile("0xABC123", {
      displayName: "TestUser",
      bio: "Hello world",
      twitter: "testuser",
    }, "nakamigos");

    const profile = await getProfile("0xabc123", "nakamigos");
    expect(profile).not.toBeNull();
    expect(profile.displayName).toBe("TestUser");
    expect(profile.bio).toBe("Hello world");
    expect(profile.twitter).toBe("testuser");
  });

  it("lowercases wallet address in cache key", async () => {
    await saveProfile("0xABCDEF", { displayName: "Test", bio: "", twitter: "" }, "nakamigos");
    // Should find with different casing
    const profile = await getProfile("0xabcdef", "nakamigos");
    expect(profile.displayName).toBe("Test");
  });
});

describe("saveProfile", () => {
  it("returns false for null wallet", async () => {
    expect(await saveProfile(null, { displayName: "x" }, "nakamigos")).toBe(false);
  });

  it("returns true on successful save", async () => {
    const result = await saveProfile("0xABC", { displayName: "Test", bio: "Bio", twitter: "tw" }, "nakamigos");
    expect(result).toBe(true);
  });

  it("preserves existing cache fields like avatarUrl", async () => {
    // Pre-seed cache with avatarUrl
    storage.nakamigos_profiles = JSON.stringify({
      "0xabc": { wallet: "0xabc", displayName: "Old", avatarUrl: "https://example.com/img.png" },
    });

    await saveProfile("0xABC", { displayName: "New", bio: "Bio", twitter: "" }, "nakamigos");
    const profile = await getProfile("0xabc", "nakamigos");
    expect(profile.displayName).toBe("New");
    expect(profile.avatarUrl).toBe("https://example.com/img.png");
  });
});

// ═══ Votes (localStorage path since SYNC_ENABLED = false) ═══

describe("castVote", () => {
  it("returns false for null wallet", async () => {
    expect(await castVote(null, "123", "nakamigos")).toBe(false);
  });

  it("stores vote in localStorage and returns true", async () => {
    const result = await castVote("0xABC", "42", "nakamigos");
    expect(result).toBe(true);

    const stored = JSON.parse(storage.nakamigos_votes);
    expect(stored["0xabc"]).toBeDefined();
    expect(stored["0xabc"].tokenId).toBe("42");
  });

  it("overwrites previous vote for same wallet", async () => {
    await castVote("0xABC", "42", "nakamigos");
    await castVote("0xABC", "99", "nakamigos");

    const stored = JSON.parse(storage.nakamigos_votes);
    expect(stored["0xabc"].tokenId).toBe("99");
  });
});

describe("getWeekVotes", () => {
  it("returns empty object when no votes exist", async () => {
    expect(await getWeekVotes(undefined, "nakamigos")).toEqual({});
  });

  it("tallies votes for the current week", async () => {
    await castVote("0xAAA", "10", "nakamigos");
    await castVote("0xBBB", "10", "nakamigos");
    await castVote("0xCCC", "20", "nakamigos");

    const tally = await getWeekVotes(undefined, "nakamigos");
    expect(tally["10"]).toBe(2);
    expect(tally["20"]).toBe(1);
  });
});

describe("getUserVote", () => {
  it("returns null for null wallet", async () => {
    expect(await getUserVote(null, undefined, "nakamigos")).toBeNull();
  });

  it("returns null when user has not voted", async () => {
    expect(await getUserVote("0xABC", undefined, "nakamigos")).toBeNull();
  });

  it("returns the token ID the user voted for", async () => {
    await castVote("0xABC", "42", "nakamigos");
    const vote = await getUserVote("0xABC", undefined, "nakamigos");
    expect(vote).toBe("42");
  });

  it("returns null for a different week", async () => {
    await castVote("0xABC", "42", "nakamigos");
    const vote = await getUserVote("0xABC", "1999-W01", "nakamigos");
    expect(vote).toBeNull();
  });
});
