import { CONTRACT, METADATA_BASE, FALLBACK_NFTS, FALLBACK_STATS, FALLBACK_ACTIVITY, FALLBACK_WHALES } from "./constants";

const ALCHEMY_KEY = import.meta.env.VITE_ALCHEMY_API_KEY || "demo";
const ALCHEMY_NFT = `https://eth-mainnet.g.alchemy.com/nft/v3/${ALCHEMY_KEY}`;

const OPENSEA_KEY = import.meta.env.VITE_OPENSEA_API_KEY || "";

// ═══ RETRY WITH EXPONENTIAL BACKOFF ═══
async function withRetry(fn, { maxRetries = 3, baseDelay = 1000 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 500;
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

async function alchemyGet(endpoint, params = {}) {
  return withRetry(async () => {
    const url = new URL(`${ALCHEMY_NFT}/${endpoint}`);
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== "") url.searchParams.set(k, String(v));
    });
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`Alchemy ${res.status}: ${res.statusText}`);
    return res.json();
  }, { maxRetries: 2 });
}

// Normalize an Alchemy NFT object
function normalizeToken(nft) {
  const attrs = nft.raw?.metadata?.attributes || [];
  return {
    id: nft.tokenId,
    name: nft.name || `Nakamigos #${nft.tokenId}`,
    image: nft.image?.cachedUrl || nft.image?.pngUrl || nft.image?.originalUrl || `${METADATA_BASE}/${nft.tokenId}.png`,
    imageLarge: nft.image?.cachedUrl || nft.image?.pngUrl || nft.image?.originalUrl || `${METADATA_BASE}/${nft.tokenId}.png`,
    attributes: attrs.filter(a => a.trait_type != null && a.value != null).map(a => ({
      key: a.trait_type,
      value: a.value,
    })),
    owner: Array.isArray(nft.owners) ? nft.owners[0] : null,
    price: null,
    lastSale: null,
    rank: null,
  };
}

// ═══ TOKENS ═══
export async function fetchTokens({ pageKey, limit = 40 } = {}) {
  try {
    const params = {
      contractAddress: CONTRACT,
      withMetadata: "true",
      limit: String(limit),
    };
    if (pageKey) params.startToken = pageKey;
    const data = await alchemyGet("getNFTsForContract", params);
    return {
      tokens: (data.nfts || []).map(normalizeToken),
      continuation: data.pageKey || null,
    };
  } catch (err) {
    console.warn("Alchemy API unavailable, using fallback:", err.message);
    return { tokens: FALLBACK_NFTS, continuation: null, fallback: true };
  }
}

// ═══ COLLECTION STATS (Alchemy primary, OpenSea secondary) ═══
export async function fetchCollectionStats() {
  try {
    // Alchemy — works with demo key, no extra auth needed
    const [floorData, metaData, ownersData] = await Promise.all([
      alchemyGet("getFloorPrice", { contractAddress: CONTRACT }),
      alchemyGet("getContractMetadata", { contractAddress: CONTRACT }),
      alchemyGet("getOwnersForContract", { contractAddress: CONTRACT, withTokenBalances: "false" }),
    ]);
    const contract = metaData.contract || metaData;
    return {
      floor: floorData.openSea?.floorPrice ?? null,
      volume: null,
      owners: ownersData.owners?.length ?? null,
      supply: parseInt(contract.totalSupply, 10) || 20000,
    };
  } catch (err) {
    console.warn("Alchemy stats unavailable, trying OpenSea:", err.message);
    // Fallback to OpenSea public API
    try {
      const osRes = await fetch("https://api.opensea.io/api/v2/collections/nakamigos/stats", {
        headers: { Accept: "application/json" },
      });
      if (!osRes.ok) throw new Error(`OpenSea ${osRes.status}`);
      const osData = await osRes.json();
      const total = osData.total || {};
      return {
        floor: total.floor_price ?? null,
        volume: total.volume ? Math.round(total.volume) : null,
        owners: total.num_owners ?? null,
        supply: 20000,
      };
    } catch {
      return { ...FALLBACK_STATS, fallback: true };
    }
  }
}

// Estimate timestamp from block number (post-merge: ~12.06s/block)
const MERGE_BLOCK = 15537393;
const MERGE_TIME = 1663224162000; // Sep 15, 2022 06:42:42 UTC in ms
function blockToTimestamp(blockNumber) {
  if (!blockNumber) return Date.now();
  return MERGE_TIME + (blockNumber - MERGE_BLOCK) * 12060;
}

// ═══ ACTIVITY (recent sales via Alchemy getNFTSales) ═══
export async function fetchActivity({ limit = 50, daysBack = 30, pageKey } = {}) {
  try {
    // Calculate a recent fromBlock to avoid fetching ancient transactions
    const fromBlock = MERGE_BLOCK + Math.floor((Date.now() - daysBack * 86400000 - MERGE_TIME) / 12060);

    const params = {
      contractAddress: CONTRACT,
      order: "desc",
      limit: String(limit),
      fromBlock: String(Math.max(fromBlock, MERGE_BLOCK)),
    };
    if (pageKey) params.pageKey = pageKey;

    const data = await alchemyGet("getNFTSales", params);

    const sales = data.nftSales || [];
    if (sales.length === 0) throw new Error("No sales data");

    return {
      activities: sales.map(sale => {
        const tokenId = sale.tokenId;
        // Use BigInt to avoid precision loss on large wei values
        const sellerAmt = BigInt(sale.sellerFee?.amount || "0");
        const protocolAmt = BigInt(sale.protocolFee?.amount || "0");
        const royaltyAmt = BigInt(sale.royaltyFee?.amount || "0");
        const totalWei = sellerAmt + protocolAmt + royaltyAmt;
        const priceEth = totalWei > 0n ? Number(totalWei * 10000n / BigInt(1e18)) / 10000 : null;
        return {
          type: "sale",
          token: {
            id: tokenId,
            name: tokenId ? `#${tokenId}` : "\u2014",
          },
          price: priceEth,
          from: sale.sellerAddress ? `${sale.sellerAddress.slice(0, 6)}...${sale.sellerAddress.slice(-4)}` : null,
          to: sale.buyerAddress ? `${sale.buyerAddress.slice(0, 6)}...${sale.buyerAddress.slice(-4)}` : null,
          fromFull: sale.sellerAddress || null,
          toFull: sale.buyerAddress || null,
          time: blockToTimestamp(sale.blockNumber),
          marketplace: sale.marketplace || null,
          hash: sale.transactionHash,
        };
      }),
      pageKey: data.pageKey || null,
    };
  } catch (err) {
    console.warn("Activity API unavailable, using fallback:", err.message);
    return { activities: FALLBACK_ACTIVITY, fallback: true, pageKey: null };
  }
}

// ═══ TOKEN SALES HISTORY (per-NFT price chart) ═══
export async function fetchTokenSalesHistory(tokenId) {
  try {
    const data = await alchemyGet("getNFTSales", {
      contractAddress: CONTRACT,
      tokenId: String(tokenId),
      order: "asc",
      limit: "50",
    });

    const sales = data.nftSales || [];
    return sales.map(sale => {
      const sellerAmt = BigInt(sale.sellerFee?.amount || "0");
      const protocolAmt = BigInt(sale.protocolFee?.amount || "0");
      const royaltyAmt = BigInt(sale.royaltyFee?.amount || "0");
      const totalWei = sellerAmt + protocolAmt + royaltyAmt;
      return {
        price: totalWei > 0n ? Number(totalWei * 10000n / BigInt(1e18)) / 10000 : null,
        time: blockToTimestamp(sale.blockNumber),
        from: sale.sellerAddress,
        to: sale.buyerAddress,
        hash: sale.transactionHash,
        marketplace: sale.marketplace || null,
      };
    }).filter(s => s.price != null);
  } catch (err) {
    console.warn("Token sales history unavailable:", err.message);
    return [];
  }
}

// ═══ TOP HOLDERS ═══
export async function fetchTopHolders({ limit = 10 } = {}) {
  try {
    const data = await alchemyGet("getOwnersForContract", {
      contractAddress: CONTRACT,
      withTokenBalances: "true",
    });
    const owners = (data.owners || [])
      .map(o => ({
        address: o.ownerAddress,
        count: o.tokenBalances?.length || 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return { holders: owners };
  } catch (err) {
    console.warn("Holders API unavailable:", err.message);
    return {
      holders: FALLBACK_WHALES.map(w => ({
        address: w.addr,
        ens: w.ens,
        count: w.held,
      })),
      fallback: true,
    };
  }
}

// ═══ WALLET NFTs ═══
export async function fetchWalletNfts(walletAddress) {
  try {
    const data = await alchemyGet("getNFTsForOwner", {
      owner: walletAddress,
      "contractAddresses[]": CONTRACT,
      withMetadata: "true",
      pageSize: "100",
    });
    return {
      tokens: (data.ownedNfts || []).map(normalizeToken),
      totalCount: data.totalCount || 0,
    };
  } catch (err) {
    console.warn("Wallet NFTs unavailable:", err.message);
    return { tokens: [], totalCount: 0, error: err.message };
  }
}

// ═══ ACTIVE LISTINGS (OpenSea primary, Alchemy floor fallback) ═══

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function fetchOpenSeaListings() {
  if (!OPENSEA_KEY) throw new Error("No OpenSea API key configured");

  const MAX_PAGES = 5;
  const PER_PAGE = 200;
  const allRawListings = [];
  let cursor = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    let url = `https://api.opensea.io/api/v2/listings/collection/nakamigos/best?limit=${PER_PAGE}`;
    if (cursor) url += `&next=${cursor}`;

    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: "application/json", "x-api-key": OPENSEA_KEY } },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();

    const pageListings = data.listings || [];
    allRawListings.push(...pageListings);

    // Stop if no next cursor or empty page
    if (!data.next || pageListings.length === 0) break;
    cursor = data.next;
  }

  if (allRawListings.length === 0) throw new Error("No OpenSea listings");

  const allListings = allRawListings.map(listing => {
    const offer = listing.protocol_data?.parameters?.offer?.[0];
    const tokenId = offer?.identifierOrCriteria || null;
    const priceWei = listing.price?.current?.value;
    const price = priceWei ? Number(BigInt(priceWei) * 10000n / BigInt(1e18)) / 10000 : null;
    return {
      tokenId: tokenId ? String(tokenId) : null,
      price,
      priceWei: priceWei || null,
      priceUsd: null,
      marketplace: "OpenSea",
      marketplaceIcon: null,
      maker: listing.protocol_data?.parameters?.offerer || null,
      expiry: listing.protocol_data?.parameters?.endTime
        ? new Date(parseInt(listing.protocol_data.parameters.endTime) * 1000).toISOString()
        : null,
      createdAt: null,
      // Order data for direct fulfillment via OpenSea API
      orderData: listing.protocol_data || null,
      orderHash: listing.order_hash || null,
      protocolAddress: listing.protocol_address || null,
    };
  }).filter(l => l.tokenId != null && l.price != null);

  // Deduplicate by tokenId, keeping the cheapest listing
  const seen = new Map();
  for (const l of allListings) {
    const existing = seen.get(l.tokenId);
    if (!existing || l.price < existing.price) seen.set(l.tokenId, l);
  }

  return {
    listings: [...seen.values()].sort((a, b) => a.price - b.price),
    source: "opensea",
  };
}

export async function fetchListings() {
  // OpenSea is the primary listing source (Reservoir shut down Oct 2025)
  try {
    const result = await fetchOpenSeaListings();
    if (result.listings.length > 0) return result;
  } catch (err) {
    console.warn("OpenSea listings unavailable:", err.message);
  }

  return { listings: [], source: null, error: "No listing APIs available" };
}

// ═══ RARITY SCORING ═══
// Pre-computed rarity data (generated by scripts/compute-rarity.mjs)
import precomputedRarity from "./data/rarity.json";

const _precomputed = precomputedRarity?.totalTokens > 0 ? precomputedRarity.rarity : null;

export function computeRarity(tokens) {
  if (!tokens.length) return tokens;

  // Use pre-computed rarity ranks when available (covers the full 20K collection)
  if (_precomputed) {
    return tokens.map(token => {
      const entry = _precomputed[token.id];
      return {
        ...token,
        rank: entry?.rank ?? null,
        rarityScore: entry?.score ?? 0,
      };
    });
  }

  // Fallback: compute from currently loaded tokens (less accurate with partial data)
  const traitCounts = {};
  const total = tokens.length;

  for (const token of tokens) {
    for (const attr of token.attributes || []) {
      const key = `${attr.key}::${attr.value}`;
      traitCounts[key] = (traitCounts[key] || 0) + 1;
    }
  }

  const scored = tokens.map(token => {
    let score = 0;
    for (const attr of token.attributes || []) {
      const key = `${attr.key}::${attr.value}`;
      const freq = traitCounts[key] / total;
      score += 1 / freq;
    }
    return { ...token, rarityScore: score };
  });

  scored.sort((a, b) => b.rarityScore - a.rarityScore);
  return scored.map((t, i) => ({ ...t, rank: i + 1 }));
}

export const hasPrecomputedRarity = !!_precomputed;

// ═══ FETCH SPECIFIC TOKENS BY ID (for listings images) ═══
export async function fetchTokensByIds(tokenIds) {
  if (!tokenIds || tokenIds.length === 0) return [];
  try {
    const res = await fetch(`${ALCHEMY_NFT}/getNFTMetadataBatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tokens: tokenIds.map(id => ({ contractAddress: CONTRACT, tokenId: String(id) })),
      }),
    });
    if (!res.ok) throw new Error(`Alchemy batch ${res.status}`);
    const data = await res.json();
    const nfts = Array.isArray(data.nfts) ? data.nfts : Array.isArray(data) ? data : [];
    return nfts.map(normalizeToken);
  } catch (err) {
    console.warn("Batch token fetch failed:", err.message);
    return [];
  }
}

// ═══ CLIPBOARD ═══
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
    return true;
  }
}

// ═══ TRAIT EXTRACTION (client-side from loaded tokens) ═══
export function extractTraitFilters(tokens) {
  const traitMap = {};
  for (const token of tokens) {
    for (const attr of token.attributes || []) {
      if (!traitMap[attr.key]) traitMap[attr.key] = {};
      traitMap[attr.key][attr.value] = (traitMap[attr.key][attr.value] || 0) + 1;
    }
  }
  return Object.entries(traitMap).map(([key, values]) => ({
    key,
    values: Object.entries(values)
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count),
  }));
}

// ═══ WALLET CONNECTION (MetaMask) ═══
// Get the real MetaMask provider, bypassing any multi-wallet proxy
export function getProvider() {
  const eth = window.ethereum;
  if (!eth) return null;
  if (eth.providers?.length) {
    return eth.providers.find(p => p.isMetaMask) || eth.providers[0];
  }
  return eth;
}

export async function connectWallet() {
  const provider = getProvider();
  if (!provider) return { error: "no-metamask" };

  try {
    // Check selectedAddress first (synchronous, no proxy issues)
    if (provider.selectedAddress) {
      return { address: provider.selectedAddress };
    }

    // Try eth_accounts (no popup)
    const existing = await Promise.race([
      provider.request({ method: "eth_accounts" }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000)),
    ]);
    if (existing && existing.length > 0) {
      return { address: existing[0] };
    }

    // Request new connection (triggers MetaMask popup)
    const accounts = await Promise.race([
      provider.request({ method: "eth_requestAccounts" }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 15000)),
    ]);
    if (!accounts || accounts.length === 0) return { error: "denied" };
    return { address: accounts[0] };
  } catch (err) {
    if (err.message === "timeout" || err.code === -32002) {
      return { error: "timeout" };
    }
    return { error: err.code === 4001 ? "denied" : err.message };
  }
}

export function shortenAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

// ═══ DIRECT PURCHASE VIA OPENSEA FULFILLMENT API ═══
export async function fulfillSeaportOrder(listing) {
  const ethProvider = getProvider();
  if (!ethProvider) {
    return { error: "no-metamask", message: "MetaMask not found" };
  }

  if (!listing.orderHash) {
    return { error: "no-order", message: "Order data not available" };
  }

  try {
    const { ethers } = await import("ethers");
    const provider = new ethers.BrowserProvider(ethProvider);
    const signer = await provider.getSigner();
    const buyerAddress = await signer.getAddress();

    // Step 1: Get fulfillment transaction data from OpenSea
    const fulfillRes = await fetch("https://api.opensea.io/api/v2/listings/fulfillment_data", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-api-key": OPENSEA_KEY,
      },
      body: JSON.stringify({
        listing: {
          hash: listing.orderHash,
          chain: "ethereum",
          protocol_address: listing.protocolAddress || listing.orderData?.protocolAddress,
        },
        fulfiller: { address: buyerAddress },
      }),
    });

    if (!fulfillRes.ok) {
      const errText = await fulfillRes.text();
      console.error("Fulfillment API error:", fulfillRes.status, errText);
      return { error: "failed", message: "Could not get fulfillment data from OpenSea" };
    }

    const fulfillData = await fulfillRes.json();
    const txData = fulfillData.fulfillment_data?.transaction;

    if (!txData?.to || !txData?.value) {
      return { error: "failed", message: "Invalid fulfillment data" };
    }

    // Validate the transaction target is a known Seaport contract
    const knownSeaportAddresses = new Set([
      "0x00000000000000adc04c56bf30ac9d3c0aaf14dc", // Seaport 1.5
      "0x0000000000000068f116a894984e2db1123eb395", // Seaport 1.6
    ]);
    if (!knownSeaportAddresses.has(txData.to.toLowerCase())) {
      return { error: "failed", message: "Unexpected transaction target — aborting for safety" };
    }

    // Step 2: Encode calldata using ABI parameter names to avoid
    // depending on Object.values() insertion order from the API.
    function toPositional(val) {
      if (val === null || val === undefined) return val;
      if (typeof val === "string" || typeof val === "bigint" || typeof val === "number" || typeof val === "boolean") return val;
      if (Array.isArray(val)) return val.map(toPositional);
      if (typeof val === "object") return Object.values(val).map(toPositional);
      return val;
    }

    const iface = new ethers.Interface([`function ${txData.function}`]);
    const fnName = txData.function.split("(")[0];
    const fnFragment = iface.getFunction(fnName);

    // Map by ABI parameter name when available, fall back to positional order
    let inputValues;
    if (fnFragment && fnFragment.inputs.every(p => p.name && p.name in txData.input_data)) {
      inputValues = fnFragment.inputs.map(p => toPositional(txData.input_data[p.name]));
    } else {
      inputValues = Object.values(txData.input_data).map(toPositional);
    }
    const encoded = iface.encodeFunctionData(fnName, inputValues);

    // Step 3: Send the transaction via MetaMask
    const tx = await signer.sendTransaction({
      to: txData.to,
      value: BigInt(txData.value),
      data: encoded,
    });

    return { success: true, hash: tx.hash, tx };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Transaction rejected by user" };
    }
    if (err.message?.includes("insufficient funds")) {
      return { error: "insufficient", message: "Insufficient ETH balance" };
    }
    console.error("Seaport fulfillment error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Transaction failed" };
  }
}
