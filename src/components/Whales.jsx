import { useState, useEffect } from "react";
import { Eth } from "./Icons";
import { fetchActivity, fetchTopHolders, shortenAddress } from "../api";

function formatTimeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 0) return "now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const EVENT_COLORS = {
  sale: "#4ade80",
  ask: "#fbbf24",
  bid: "#818cf8",
  transfer: "var(--text-dim)",
  mint: "#c8a850",
};

const EVENT_LABELS = {
  sale: "Sale",
  ask: "List",
  bid: "Bid",
  transfer: "Transfer",
  mint: "Mint",
};

export default function Whales() {
  const [activities, setActivities] = useState([]);
  const [holders, setHolders] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [loadingHolders, setLoadingHolders] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [holdersLive, setHoldersLive] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadActivity() {
      const data = await fetchActivity({ limit: 20 });
      if (!mounted) return;
      setActivities(data.activities || []);
      setIsLive(!data.fallback);
      setLoadingActivity(false);
    }

    async function loadHolders() {
      const data = await fetchTopHolders({ limit: 15 });
      if (!mounted) return;
      setHolders(data.holders || []);
      setHoldersLive(!data.fallback);
      setLoadingHolders(false);
    }

    loadActivity();
    loadHolders();

    const iv = setInterval(loadActivity, 30000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  return (
    <section className="whales-section">
      <div className="whales-grid">
        {/* Top Holders */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
            <h2 style={{ fontFamily: "var(--serif)", fontSize: 28, fontWeight: 600, color: "var(--text)" }}>
              Top Holders
            </h2>
            {!loadingHolders && holdersLive && holders.length > 0 && (
              <>
                <div className="live-dot" />
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "#4ade80" }}>LIVE</span>
              </>
            )}
          </div>

          {loadingHolders ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className="skeleton" style={{ height: 56, borderRadius: 12 }} />
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {holders.map((h, i) => (
                <div key={i} className="whale-card card-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{
                        fontFamily: "var(--mono)", fontSize: 11, fontWeight: 600,
                        width: 24, height: 24, borderRadius: 6, display: "grid", placeItems: "center",
                        background: i < 3 ? "rgba(200,170,100,0.1)" : "var(--border)",
                        color: i < 3 ? "#c8a850" : "var(--text-dim)",
                        border: i < 3 ? "1px solid rgba(200,170,100,0.15)" : "1px solid transparent",
                      }}>
                        {i + 1}
                      </span>
                      <div>
                        <a
                          href={`https://etherscan.io/address/${h.address}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontFamily: "var(--display)", fontSize: 13, fontWeight: 600, color: "var(--text)", textDecoration: "none" }}
                        >
                          {h.ens || shortenAddress(h.address)}
                        </a>
                        {h.ens && (
                          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>
                            {shortenAddress(h.address)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontFamily: "var(--mono)", fontSize: 13, fontWeight: 600, color: "#c8a850" }}>
                        {h.count}
                      </span>
                      <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginLeft: 4 }}>
                        NFTs
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Feed */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
            <h2 style={{ fontFamily: "var(--serif)", fontSize: 28, fontWeight: 600, color: "var(--text)" }}>Live Feed</h2>
            {isLive && <span className="api-badge live"><span className="live-dot" style={{ width: 4, height: 4 }} /> API</span>}
          </div>

          {loadingActivity ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="skeleton" style={{ height: 48, borderRadius: 10 }} />
              ))}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {activities.map((a, i) => {
                const color = EVENT_COLORS[a.type] || "#888";
                const label = EVENT_LABELS[a.type] || a.type;
                return (
                  <div key={i} className="activity-item card-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                    <span
                      className="event-badge"
                      style={{
                        background: `${color}0c`,
                        color,
                        border: `1px solid ${color}18`,
                      }}
                    >
                      {label}
                    </span>
                    <span style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text-dim)", fontWeight: 500 }}>
                      {a.token?.name || "\u2014"}
                    </span>
                    {a.from && (
                      <span style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)" }}>
                        {a.from} {"\u2192"} {a.to || "\u2014"}
                      </span>
                    )}
                    <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: a.price ? "#c8a850" : "var(--text-muted)", marginLeft: "auto" }}>
                      {a.price ? <><Eth />{a.price}</> : "\u2014"}
                    </span>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)" }}>
                      {formatTimeAgo(a.time)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
