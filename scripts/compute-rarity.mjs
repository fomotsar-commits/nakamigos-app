#!/usr/bin/env node
/**
 * Pre-compute rarity scores for the full Nakamigos 20K collection.
 *
 * Usage:
 *   VITE_ALCHEMY_API_KEY=your_key node scripts/compute-rarity.mjs
 *
 * Outputs: src/data/rarity.json
 *   A map of tokenId -> { rank, score } for every token in the collection.
 */

import { writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = join(__dirname, "..", "src", "data", "rarity.json");

const CONTRACT = "0xd774557b647330c91bf44cfeab205095f7e6c367";
const ALCHEMY_KEY = process.env.VITE_ALCHEMY_API_KEY || "demo";
const ALCHEMY_NFT = `https://eth-mainnet.g.alchemy.com/nft/v3/${ALCHEMY_KEY}`;
const BATCH_SIZE = 100;
const TOTAL_SUPPLY = 20000;

async function fetchBatch(startToken) {
  const url = new URL(`${ALCHEMY_NFT}/getNFTsForContract`);
  url.searchParams.set("contractAddress", CONTRACT);
  url.searchParams.set("withMetadata", "true");
  url.searchParams.set("limit", String(BATCH_SIZE));
  if (startToken) url.searchParams.set("startToken", startToken);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Alchemy ${res.status}: ${res.statusText}`);
  return res.json();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchAllTokens() {
  const allTokens = [];
  let pageKey = undefined;
  let batch = 0;

  console.log(`Fetching all ${TOTAL_SUPPLY} tokens from Alchemy...`);

  while (true) {
    batch++;
    const data = await fetchBatch(pageKey);
    const nfts = data.nfts || [];

    for (const nft of nfts) {
      const attrs = (nft.raw?.metadata?.attributes || [])
        .filter((a) => a.trait_type != null && a.value != null)
        .map((a) => ({ key: a.trait_type, value: a.value }));
      allTokens.push({ id: nft.tokenId, attributes: attrs });
    }

    const pct = ((allTokens.length / TOTAL_SUPPLY) * 100).toFixed(1);
    process.stdout.write(
      `\r  Batch ${batch}: ${allTokens.length}/${TOTAL_SUPPLY} tokens (${pct}%)`
    );

    pageKey = data.pageKey;
    if (!pageKey || allTokens.length >= TOTAL_SUPPLY) break;

    // Rate-limit: ~5 req/s for demo key, faster for paid keys
    await sleep(ALCHEMY_KEY === "demo" ? 250 : 50);
  }

  console.log(`\n  Fetched ${allTokens.length} tokens total.`);
  return allTokens;
}

function computeRarity(tokens) {
  console.log("Computing rarity scores...");

  // Count trait occurrences
  const traitCounts = {};
  const total = tokens.length;

  for (const token of tokens) {
    for (const attr of token.attributes) {
      const key = `${attr.key}::${attr.value}`;
      traitCounts[key] = (traitCounts[key] || 0) + 1;
    }
  }

  // Score each token: sum of (1 / frequency) for each trait
  const scored = tokens.map((token) => {
    let score = 0;
    for (const attr of token.attributes) {
      const key = `${attr.key}::${attr.value}`;
      const freq = traitCounts[key] / total;
      score += 1 / freq;
    }
    return { id: token.id, score };
  });

  // Rank by score descending (higher = rarer)
  scored.sort((a, b) => b.score - a.score);

  // Build output map: tokenId -> { rank, score }
  const rarityMap = {};
  for (let i = 0; i < scored.length; i++) {
    rarityMap[scored[i].id] = {
      rank: i + 1,
      score: Math.round(scored[i].score * 100) / 100,
    };
  }

  return { rarityMap, traitCounts, totalTokens: total };
}

async function main() {
  const tokens = await fetchAllTokens();

  if (tokens.length === 0) {
    console.error("No tokens fetched. Check your VITE_ALCHEMY_API_KEY.");
    process.exit(1);
  }

  const { rarityMap, traitCounts, totalTokens } = computeRarity(tokens);

  const output = {
    generatedAt: new Date().toISOString(),
    totalTokens,
    traitCount: Object.keys(traitCounts).length,
    rarity: rarityMap,
  };

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, JSON.stringify(output));

  const sizeMb = (Buffer.byteLength(JSON.stringify(output)) / 1024 / 1024).toFixed(2);
  console.log(`\nWrote ${OUTPUT_PATH} (${sizeMb} MB)`);
  console.log(`  ${totalTokens} tokens ranked`);
  console.log(`  ${Object.keys(traitCounts).length} unique trait combinations`);
  console.log(`  Rarest: #${Object.entries(rarityMap).find(([, v]) => v.rank === 1)?.[0]}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
