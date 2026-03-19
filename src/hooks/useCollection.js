import { useState, useEffect, useMemo } from "react";
import { fetchCollectionStats, fetchActivity } from "../api";
import { FALLBACK_STATS } from "../constants";
import useActivityWebSocket from "./useActivityWebSocket";

// Poll every 5 minutes when WebSocket is connected, 60s otherwise
const POLL_INTERVAL_WS = 300000;
const POLL_INTERVAL_FALLBACK = 60000;

export default function useCollection() {
  const [stats, setStats] = useState(FALLBACK_STATS);
  const [activities, setActivities] = useState([]);
  const [isLive, setIsLive] = useState(false);

  const { liveActivities, isWebSocketConnected } = useActivityWebSocket();

  useEffect(() => {
    let mounted = true;

    async function load() {
      const [statsData, actData] = await Promise.all([
        fetchCollectionStats(),
        fetchActivity({ limit: 50 }),
      ]);

      if (!mounted) return;

      setStats(statsData);
      setActivities(actData.activities || []);
      setIsLive(!statsData.fallback && !actData.fallback);
    }

    load();

    const interval = isWebSocketConnected ? POLL_INTERVAL_WS : POLL_INTERVAL_FALLBACK;
    const iv = setInterval(load, interval);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
  }, [isWebSocketConnected]);

  // Merge live WebSocket activities with polled activities
  const mergedActivities = useMemo(() => {
    if (liveActivities.length === 0) return activities;

    // Build a set of existing tx hashes to avoid duplicates
    const existingKeys = new Set(
      activities
        .filter((a) => a.hash)
        .map((a) => `${a.hash}-${a.token?.id}`)
    );

    // Filter out live activities that already exist in polled data
    const newLive = liveActivities.filter(
      (a) => !existingKeys.has(`${a.hash}-${a.token?.id}`)
    );

    if (newLive.length === 0) return activities;

    // Prepend new live activities, cap at 500 to prevent unbounded growth
    return [...newLive, ...activities].slice(0, 500);
  }, [activities, liveActivities]);

  return {
    stats,
    activities: mergedActivities,
    isLive,
    isWebSocketConnected,
  };
}
