import { describe, it, expect, vi, beforeEach } from "vitest";

// Stub env vars BEFORE importing the module so CHAT_ENABLED resolves to false
vi.stubEnv("VITE_SUPABASE_URL", "");
vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");

// Now import — the module will see empty env vars → CHAT_ENABLED = false
const { fetchMessages, sendMessage, toggleLike, subscribeToMessages } = await import("../lib/supabase");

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

// ═══ fetchMessages ═══

describe("fetchMessages (localStorage fallback)", () => {
  it("returns empty array when no messages exist", async () => {
    const result = await fetchMessages({ slug: "nakamigos" });
    expect(result).toEqual([]);
  });

  it("returns messages stored in localStorage", async () => {
    storage.nakamigos_chat = JSON.stringify([
      { id: "1", text: "Hello", author: "0xabc", tokenId: null, likes: [], ts: Date.now() },
      { id: "2", text: "World", author: "0xdef", tokenId: null, likes: [], ts: Date.now() },
    ]);

    const result = await fetchMessages({ limit: 10, slug: "nakamigos" });
    expect(result).toHaveLength(2);
    expect(result[0].text).toBe("Hello");
  });

  it("respects limit parameter", async () => {
    const msgs = Array.from({ length: 20 }, (_, i) => ({
      id: String(i), text: `msg${i}`, author: "0xabc", tokenId: null, likes: [], ts: Date.now() - i,
    }));
    storage.nakamigos_chat = JSON.stringify(msgs);

    const result = await fetchMessages({ limit: 5, slug: "nakamigos" });
    expect(result.length).toBeLessThanOrEqual(5);
  });

  it("filters by tokenId when provided", async () => {
    storage.nakamigos_chat = JSON.stringify([
      { id: "1", text: "General", author: "0xabc", tokenId: null, likes: [], ts: Date.now() },
      { id: "2", text: "About #42", author: "0xabc", tokenId: "42", likes: [], ts: Date.now() },
    ]);

    const result = await fetchMessages({ tokenId: "42", slug: "nakamigos" });
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe("About #42");
  });
});

// ═══ sendMessage ═══

describe("sendMessage (localStorage fallback)", () => {
  it("creates a message with correct shape", async () => {
    const msg = await sendMessage({ author: "0xABC", text: "Hello!", slug: "nakamigos" });
    expect(msg).not.toBeNull();
    expect(msg.text).toBe("Hello!");
    expect(msg.author).toBe("0xabc"); // lowercased
    expect(msg.likes).toEqual([]);
    expect(msg.id).toBeDefined();
  });

  it("lowercases the author address", async () => {
    const msg = await sendMessage({ author: "0xABCDEF", text: "Test", slug: "nakamigos" });
    expect(msg.author).toBe("0xabcdef");
  });

  it("stores messages in localStorage", async () => {
    await sendMessage({ author: "0xabc", text: "First", slug: "nakamigos" });
    await sendMessage({ author: "0xabc", text: "Second", slug: "nakamigos" });

    const stored = JSON.parse(storage.nakamigos_chat);
    expect(stored).toHaveLength(2);
  });
});

// ═══ toggleLike ═══

describe("toggleLike (localStorage fallback)", () => {
  it("adds a like when user has not liked", async () => {
    // Seed a message
    storage.nakamigos_chat = JSON.stringify([
      { id: "msg1", text: "Hello", author: "0xabc", tokenId: null, likes: [], ts: Date.now() },
    ]);

    const result = await toggleLike({ messageId: "msg1", wallet: "0xDEF", slug: "nakamigos" });
    expect(result).not.toBeNull();
    expect(result.likes).toContain("0xdef"); // lowercased
  });

  it("removes a like when user already liked", async () => {
    storage.nakamigos_chat = JSON.stringify([
      { id: "msg1", text: "Hello", author: "0xabc", tokenId: null, likes: ["0xdef"], ts: Date.now() },
    ]);

    const result = await toggleLike({ messageId: "msg1", wallet: "0xDEF", slug: "nakamigos" });
    expect(result).not.toBeNull();
    expect(result.likes).not.toContain("0xdef");
  });

  it("lowercases wallet for consistent comparison", async () => {
    storage.nakamigos_chat = JSON.stringify([
      { id: "msg1", text: "Hello", author: "0xabc", tokenId: null, likes: ["0xdef"], ts: Date.now() },
    ]);

    // Use uppercase — should still find and remove the lowercase like
    const result = await toggleLike({ messageId: "msg1", wallet: "0xDEF", slug: "nakamigos" });
    expect(result.likes).not.toContain("0xdef");
  });

  it("returns null for non-existent message", async () => {
    storage.nakamigos_chat = JSON.stringify([]);
    const result = await toggleLike({ messageId: "nonexistent", wallet: "0xabc", slug: "nakamigos" });
    expect(result).toBeNull();
  });
});

// ═══ subscribeToMessages ═══

describe("subscribeToMessages (localStorage fallback)", () => {
  it("returns a subscription handle", () => {
    const sub = subscribeToMessages(() => {}, { slug: "nakamigos" });
    expect(sub).toBeDefined();
    // In localStorage mode, it returns a polling interval object
    // Clean up if it's an interval
    if (typeof sub === "number") clearInterval(sub);
    if (sub && typeof sub.unsubscribe === "function") sub.unsubscribe();
  });
});
