import { describe, it, expect } from "vitest";

// Replicate moderation logic for testing (extracted from CommunityChat)
const SPAM_COOLDOWN_MS = 5000;
const BLOCKED_PATTERNS = [
  /\b(?:free\s*mint|airdrop\s*claim|connect\s*wallet\s*at)\b/i,
  /https?:\/\/[^\s]*(?:mint|claim|airdrop|metamask)[^\s]*/i,
];
const lastMessageTime = {};

function isSpam(text, author) {
  const now = Date.now();
  if (lastMessageTime[author] && (now - lastMessageTime[author]) < SPAM_COOLDOWN_MS) {
    return "slow-down";
  }
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) return "blocked-content";
  }
  return false;
}

describe("chat moderation", () => {
  it("blocks scam mint links", () => {
    expect(isSpam("check out this free mint at http://scam-mint.xyz", "0x1234")).toBe("blocked-content");
  });

  it("blocks airdrop claim messages", () => {
    expect(isSpam("airdrop claim now!", "0x1234")).toBe("blocked-content");
  });

  it("blocks connect wallet phishing", () => {
    expect(isSpam("connect wallet at http://fake-metamask.com", "0x1234")).toBe("blocked-content");
  });

  it("allows normal messages", () => {
    expect(isSpam("love this collection, just bought #1234", "0xabcd")).toBe(false);
  });

  it("allows messages mentioning mint without scam pattern", () => {
    expect(isSpam("I minted mine on day one", "0xabcd")).toBe(false);
  });

  it("enforces rate limiting", () => {
    const author = "0xRateTest";
    lastMessageTime[author] = Date.now();
    expect(isSpam("hello", author)).toBe("slow-down");
  });
});
