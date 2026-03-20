/**
 * Shared ENS resolution hook with localStorage caching.
 * Reuses the existing nakamigos_ens_cache key from WhaleIntelligence.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { getProvider } from "../api";

const CACHE_KEY = "nakamigos_ens_cache";
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { return {}; }
}

function saveCache(cache) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* quota */ }
}

// Shared in-memory cache across hook instances
const memCache = loadCache();
const pendingLookups = new Map();

export async function resolveEns(address) {
  if (!address) return null;
  const lower = address.toLowerCase();

  // Check memory cache
  const cached = memCache[lower];
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.name || null;
  }

  // Deduplicate concurrent lookups
  if (pendingLookups.has(lower)) {
    return pendingLookups.get(lower);
  }

  const promise = (async () => {
    try {
      const { ethers } = await import("ethers");
      const provider = getProvider();
      if (!provider) return null;
      const browserProvider = new ethers.BrowserProvider(provider);
      const name = await browserProvider.lookupAddress(address);

      memCache[lower] = { name: name || "", ts: Date.now() };
      saveCache(memCache);
      return name || null;
    } catch {
      memCache[lower] = { name: "", ts: Date.now() };
      saveCache(memCache);
      return null;
    } finally {
      pendingLookups.delete(lower);
    }
  })();

  pendingLookups.set(lower, promise);
  return promise;
}

export default function useEns(address) {
  const [name, setName] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) { setName(null); return; }
    const lower = address.toLowerCase();

    // Immediate cache check
    const cached = memCache[lower];
    if (cached && cached.name && Date.now() - cached.ts < CACHE_TTL) {
      setName(cached.name);
      return;
    }

    let stale = false;
    setLoading(true);
    resolveEns(address).then((n) => {
      if (!stale) {
        setName(n);
        setLoading(false);
      }
    });
    return () => { stale = true; };
  }, [address]);

  return { ensName: name, loading };
}

/**
 * Display component: shows ENS name or shortened address.
 */
export function EnsName({ address, style }) {
  const { ensName } = useEns(address);
  if (!address) return null;

  const display = ensName || `${address.slice(0, 6)}...${address.slice(-4)}`;

  return (
    <span title={address} style={{ cursor: "pointer", ...style }}>
      {display}
    </span>
  );
}
