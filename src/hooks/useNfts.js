import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { fetchTokens, extractTraitFilters, computeRarity } from "../api";

export default function useNfts() {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [traitFilters, setTraitFilters] = useState([]);
  const [activeFilters, setActiveFilters] = useState({});
  const [sortBy, setSortBy] = useState("tokenId");
  const continuation = useRef(null);

  const load = useCallback(async (reset = false) => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchTokens({
        pageKey: reset ? undefined : continuation.current,
        limit: 40,
      });

      setIsLive(!data.fallback);

      if (reset) {
        setTokens(data.tokens);
        setTraitFilters(extractTraitFilters(data.tokens));
      } else {
        setTokens((prev) => {
          const existing = new Set(prev.map((t) => t.id));
          const newTokens = data.tokens.filter((t) => !existing.has(t.id));
          const all = [...prev, ...newTokens];
          setTraitFilters(extractTraitFilters(all));
          return all;
        });
      }

      continuation.current = data.continuation;
      setHasMore(!!data.continuation);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) load(false);
  }, [loading, hasMore, load]);

  const changeFilter = useCallback((filters) => {
    setActiveFilters(filters);
  }, []);

  // Compute rarity ranks from all loaded tokens
  const rankedTokens = useMemo(() => {
    if (tokens.length < 2) return tokens;
    return computeRarity(tokens);
  }, [tokens]);

  // Client-side filtering
  const filtered = Object.keys(activeFilters).length > 0
    ? rankedTokens.filter(token =>
        Object.entries(activeFilters).every(([key, value]) =>
          token.attributes?.some(a => a.key === key && a.value === value)
        )
      )
    : rankedTokens;

  // Client-side sorting
  const filteredTokens = [...filtered].sort((a, b) => {
    const idA = parseInt(a.id);
    const idB = parseInt(b.id);
    if (sortBy === "tokenId-desc") return idB - idA;
    if (sortBy === "price") return (b.price || 0) - (a.price || 0);
    if (sortBy === "price-asc") return (a.price || 0) - (b.price || 0);
    if (sortBy === "rarity") return (a.rank || Infinity) - (b.rank || Infinity);
    return idA - idB;
  });

  const refresh = useCallback(() => {
    continuation.current = null;
    load(true);
  }, [load]);

  return {
    tokens: filteredTokens,
    allTokens: rankedTokens,
    loading,
    error,
    hasMore,
    isLive,
    traitFilters,
    activeFilters,
    sortBy,
    loadMore,
    changeFilter,
    setSortBy,
    refresh,
  };
}
