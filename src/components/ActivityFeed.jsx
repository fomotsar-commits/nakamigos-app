import { useState, useEffect, useMemo, useCallback } from "react";
import { Eth } from "./Icons";
import { EnsName } from "../hooks/useEns.jsx";
import { fetchActivity } from "../api";

const EVENT_COLORS = {
  sale: "#4ade80",
  ask: "#fbbf24",
  bid: "#818cf8",
  transfer: "var(--text-dim)",
  mint: "#c8a850",
};
const EVENT_LABELS = {
  sale: "Sale",
  ask: "Listed",
  bid: "Bid",
  transfer: "Transfer",
  mint: "Mint",
};

const DATE_RANGE_OPTIONS = [
  { label: "24h", value: 1 },
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "All Time", value: 3650 },
];

function formatTimeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 0) return "just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function ActivityFeed({ activities: propActivities, isLive, isWebSocketConnected, addToast }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [daysBack, setDaysBack] = useState(30);
  const [fetchedActivities, setFetchedActivities] = useState([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingFresh, setLoadingFresh] = useState(false);
  const [nextPageKey, setNextPageKey] = useState(null);

  // Fetch activities with selected date range
  const loadActivities = useCallback(async (days, pageKey = null) => {
    if (pageKey) {
      setLoadingMore(true);
    } else {
      setLoadingFresh(true);
    }
    try {
      const data = await fetchActivity({ limit: 50, daysBack: days, pageKey });
      if (pageKey) {
        setFetchedActivities(prev => [...prev, ...(data.activities || [])]);
      } else {
        setFetchedActivities(data.activities || []);
      }
      setNextPageKey(data.pageKey || null);
    } catch (err) {
      console.warn("ActivityFeed: fetchActivity error:", err.message);
      addToast?.("Failed to load activity", "error");
    } finally {
      setLoadingMore(false);
      setLoadingFresh(false);
    }
  }, [addToast]);

  // Re-fetch when daysBack changes
  useEffect(() => {
    loadActivities(daysBack);
  }, [daysBack, loadActivities]);

  // Merge: WebSocket/prop activities overlay on top of fetched data
  const activities = useMemo(() => {
    if (!propActivities?.length) return fetchedActivities;
    if (!fetchedActivities.length) return propActivities;
    // Deduplicate by hash, prop activities (real-time) take priority
    const seen = new Set();
    const merged = [];
    for (const a of propActivities) {
      if (a.hash) seen.add(a.hash);
      merged.push(a);
    }
    for (const a of fetchedActivities) {
      if (a.hash && seen.has(a.hash)) continue;
      merged.push(a);
    }
    return merged;
  }, [propActivities, fetchedActivities]);

  // Only show filter types that exist in the data
  const availableTypes = useMemo(() => {
    const types = new Set((activities || []).map((a) => a.type));
    return ["all", ...Array.from(types)];
  }, [activities]);

  const filtered = useMemo(() => {
    let list = activities || [];
    if (filter !== "all") {
      list = list.filter((a) => a.type === filter);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) =>
          a.token?.name?.toLowerCase().includes(q) ||
          a.token?.id?.includes(q) ||
          a.from?.toLowerCase().includes(q) ||
          a.to?.toLowerCase().includes(q) ||
          a.marketplace?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [activities, filter, search]);

  const totalVolume = useMemo(() => {
    return (activities || [])
      .filter((a) => a.type === "sale" && a.price)
      .reduce((sum, a) => sum + a.price, 0);
  }, [activities]);

  const salesCount = useMemo(() => {
    return (activities || []).filter((a) => a.type === "sale").length;
  }, [activities]);

  return (
    <section className="activity-section">
      <div className="activity-header">
        <div>
          <div className="activity-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            ACTIVITY FEED
            {isWebSocketConnected && (
              <span role="status" aria-label="Live WebSocket connection active" style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 9,
                fontFamily: "var(--mono)",
                fontWeight: 700,
                color: "#4ade80",
                background: "rgba(74, 222, 128, 0.08)",
                border: "1px solid rgba(74, 222, 128, 0.2)",
                borderRadius: 4,
                padding: "2px 6px",
                letterSpacing: "0.05em",
              }}>
                <span style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#4ade80",
                  display: "inline-block",
                  animation: "pulse 2s ease-in-out infinite",
                }} />
                LIVE
              </span>
            )}
          </div>
          <div className="activity-subtitle">
            {isWebSocketConnected
              ? "Real-time transfers via WebSocket"
              : "Recent trades and transfers"}
          </div>
        </div>
        <div className="activity-stats-mini">
          <div className="activity-stat-mini">
            <span style={{ color: "#4ade80", fontFamily: "var(--mono)", fontSize: 16, fontWeight: 700 }}>
              {salesCount}
            </span>
            <span style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>SALES</span>
          </div>
          <div className="activity-stat-mini">
            <span style={{ color: "var(--gold)", fontFamily: "var(--mono)", fontSize: 16, fontWeight: 700 }}>
              <Eth size={12} /> {totalVolume.toFixed(2)}
            </span>
            <span style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>VOLUME</span>
          </div>
        </div>
      </div>

      {/* Fallback data banner */}
      {isLive === false && activities?.length > 0 && (
        <div style={{
          padding: "10px 16px", borderRadius: 8, marginBottom: 16,
          background: "rgba(251, 191, 36, 0.04)", border: "1px solid rgba(251, 191, 36, 0.1)",
          fontFamily: "var(--mono)", fontSize: 10, color: "var(--yellow)",
          display: "flex", alignItems: "center", gap: 6,
        }}>
          {"\u26A0"} Showing cached example data — live API unavailable
        </div>
      )}

      {/* Date range filter + type filters */}
      <div className="activity-filters">
        <div style={{
          display: "inline-flex",
          gap: 0,
          borderRadius: 8,
          overflow: "hidden",
          border: "1px solid var(--border)",
          marginRight: 12,
          flexShrink: 0,
        }}>
          {DATE_RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setDaysBack(opt.value)}
              style={{
                padding: "5px 10px",
                fontFamily: "var(--pixel)",
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: "0.04em",
                border: "none",
                cursor: "pointer",
                background: daysBack === opt.value ? "rgba(200,168,80,0.15)" : "transparent",
                color: daysBack === opt.value ? "var(--gold)" : "var(--text-dim)",
                borderRight: "1px solid var(--border)",
                transition: "background 0.15s, color 0.15s",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {availableTypes.map((f) => (
          <button
            key={f}
            className={`activity-filter-btn ${filter === f ? "active" : ""}`}
            onClick={() => setFilter(f)}
            style={filter === f && f !== "all" ? { borderColor: EVENT_COLORS[f], color: EVENT_COLORS[f] } : undefined}
          >
            {f === "all" ? "All" : EVENT_LABELS[f] || f}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <input
          className="activity-search"
          placeholder="Search activity..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Activity List */}
      <div className="activity-list">
        {loadingFresh && filtered.length === 0 && (
          <div style={{
            padding: 40,
            textAlign: "center",
            fontFamily: "var(--mono)",
            fontSize: 11,
            color: "var(--text-dim)",
          }}>
            Loading activity...
          </div>
        )}
        {!loadingFresh && filtered.length === 0 && (
          <div className="empty-state" style={{ padding: 40 }}>
            No activity matches your filters.
          </div>
        )}
        {filtered.map((a, i) => (
          <div key={a.hash ? `${a.hash}-${i}` : i} className="activity-row" style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}>
            <div
              className="activity-type-badge"
              style={{ background: `${EVENT_COLORS[a.type] || "#666"}15`, color: EVENT_COLORS[a.type] || "#666", borderColor: `${EVENT_COLORS[a.type] || "#666"}30` }}
            >
              {EVENT_LABELS[a.type] || a.type}
            </div>
            <div className="activity-token-name">
              {a.token?.name || "Unknown"}
            </div>
            <div className="activity-parties">
              {(a.fromFull || a.from) && (
                <span className="activity-addr">
                  {a.fromFull ? <EnsName address={a.fromFull} /> : a.from}
                </span>
              )}
              {a.from && a.to && (
                <span style={{ color: "var(--text-muted)", margin: "0 4px" }}>{"\u2192"}</span>
              )}
              {(a.toFull || a.to) && (
                <span className="activity-addr">
                  {a.toFull ? <EnsName address={a.toFull} /> : a.to}
                </span>
              )}
            </div>
            <div className="activity-price">
              {a.price ? (
                <><Eth size={11} /> {a.price}</>
              ) : (
                <span style={{ color: "var(--text-muted)" }}>{"\u2014"}</span>
              )}
            </div>
            <div className="activity-marketplace">
              {a.marketplace || ""}
            </div>
            <div className="activity-time">
              {formatTimeAgo(a.time)}
            </div>
            {a.hash && (
              <a
                href={`https://etherscan.io/tx/${a.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="activity-tx-link"
                title="View on Etherscan"
              >
                {"\u2197"}
              </a>
            )}
          </div>
        ))}
      </div>

      {/* Load More button */}
      {nextPageKey && (
        <div style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}>
          <button
            onClick={() => loadActivities(daysBack, nextPageKey)}
            disabled={loadingMore}
            style={{
              fontFamily: "var(--pixel)",
              fontSize: 11,
              fontWeight: 600,
              padding: "8px 24px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--surface-glass)",
              color: loadingMore ? "var(--text-muted)" : "var(--gold)",
              cursor: loadingMore ? "default" : "pointer",
              letterSpacing: "0.06em",
              transition: "background 0.15s, color 0.15s",
            }}
          >
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </section>
  );
}
