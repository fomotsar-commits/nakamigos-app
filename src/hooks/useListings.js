import { useState, useEffect, useCallback } from "react";
import { fetchListings } from "../api";

export default function useListings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [source, setSource] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const result = await fetchListings();

    if (result.error && result.listings.length === 0) {
      setError(result.error);
      setListings([]);
      setSource(null);
    } else {
      setListings(result.listings);
      setSource(result.source || null);
      setLastRefresh(Date.now());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    // Refresh listings every 2 minutes
    const iv = setInterval(load, 120000);
    return () => clearInterval(iv);
  }, [load]);

  return {
    listings,
    listingsLoading: loading,
    listingsError: error,
    listingsSource: source,
    hasRealListings: listings.length > 0,
    refreshListings: load,
    lastRefresh,
  };
}
