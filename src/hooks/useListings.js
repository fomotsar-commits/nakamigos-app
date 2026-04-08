import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { fetchListings } from "../api";
import { useActiveCollection } from "../contexts/CollectionContext";

export default function useListings() {
  const collection = useActiveCollection();
  const slug = collection.openseaSlug || collection.slug;
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [source, setSource] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  // Track current slug so in-flight fetches for a previous collection are discarded
  const activeSlugRef = useRef(slug);
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    // Abort any previous in-flight fetch
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const currentSlug = activeSlugRef.current;
    setLoading(true);
    setError(null);

    try {
      const result = await fetchListings(currentSlug, { signal: controller.signal });

      // Discard result if aborted or collection changed while we were fetching
      if (controller.signal.aborted) return;
      if (activeSlugRef.current !== currentSlug) return;

      if (result.error) {
        setError(result.error);
      }
      if (result.listings.length === 0 && result.error) {
        setListings([]);
        setSource(null);
      } else {
        setListings(result.listings);
        setSource(result.source || null);
        setLastRefresh(Date.now());
      }
    } catch (err) {
      // Silently discard aborted fetches
      if (controller.signal.aborted) return;
      // Discard if collection changed
      if (activeSlugRef.current !== currentSlug) return;
      setError("Listing data temporarily unavailable. Please try again shortly.");
      setListings([]);
      setSource(null);
    }
    // Only clear loading if this fetch was not aborted and is still for the active collection
    if (!controller.signal.aborted && activeSlugRef.current === currentSlug) setLoading(false);
  }, []);

  // Clear stale listings immediately when collection changes, before re-fetching
  useEffect(() => {
    activeSlugRef.current = slug;
    setListings([]);
    setSource(null);
    setLastRefresh(null);
    setError(null);
    setLoading(true);
  }, [slug]);

  useEffect(() => {
    load();
    // Refresh listings every 2 minutes
    const iv = setInterval(load, 120_000);
    return () => {
      clearInterval(iv);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [slug, load]);

  return useMemo(() => ({
    listings,
    listingsLoading: loading,
    listingsError: error,
    listingsSource: source,
    hasRealListings: listings.length > 0,
    refreshListings: load,
    lastRefresh,
  }), [listings, loading, error, source, load, lastRefresh]);
}
