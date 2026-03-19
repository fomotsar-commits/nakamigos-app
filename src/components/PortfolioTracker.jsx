import { useState, useEffect, useMemo } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";
import EmptyState from "./EmptyState";
import { fetchWalletNfts } from "../api";
import { exportCSV } from "../lib/csv";

export default function PortfolioTracker({ wallet, onConnect, onPick, addToast, stats }) {
  const [nfts, setNfts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!wallet) return;
    setLoading(true);
    setError(null);
    fetchWalletNfts(wallet)
      .then((data) => {
        setNfts(data.tokens || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [wallet]);

  const portfolioValue = useMemo(() => {
    if (!stats?.floor || nfts.length === 0) return null;
    return {
      floor: stats.floor * nfts.length,
      count: nfts.length,
      avgRank: nfts.reduce((s, n) => s + (n.rank || 10000), 0) / nfts.length,
      rarest: nfts.reduce((best, n) => (!best || (n.rank && n.rank < best.rank)) ? n : best, null),
    };
  }, [nfts, stats]);

  const handleExport = () => {
    if (!nfts.length) return;
    const rows = nfts.map((n) => ({
      "Token ID": n.id,
      Name: n.name,
      Rank: n.rank || "N/A",
      "Est. Value (ETH)": stats?.floor ? stats.floor.toFixed(4) : "N/A",
      Traits: (n.attributes || []).map((a) => `${a.key}: ${a.value}`).join(", "),
    }));
    exportCSV(rows, "nakamigos-portfolio");
    addToast?.("Portfolio exported as CSV", "success");
  };

  if (!wallet) {
    return (
      <section style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 16px" }}>
        <h2 style={{ fontFamily: "var(--display)", fontSize: 28, fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>
          Portfolio
        </h2>
        <div style={{ width: 60, height: 2, background: "linear-gradient(90deg, #c8a850, transparent)", marginBottom: 32 }} />
        <EmptyState type="collection" onAction={onConnect ? () => onConnect() : undefined} />
      </section>
    );
  }

  return (
    <section style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: 28, fontWeight: 700, color: "var(--text)", marginBottom: 4 }}>
            Portfolio
          </h2>
          <div style={{ width: 60, height: 2, background: "linear-gradient(90deg, #c8a850, transparent)" }} />
        </div>
        {nfts.length > 0 && (
          <button
            onClick={handleExport}
            style={{
              fontFamily: "var(--mono)", fontSize: 10, padding: "8px 16px",
              borderRadius: 8, border: "1px solid var(--border)",
              background: "var(--surface-glass)", color: "var(--text-dim)",
              cursor: "pointer", letterSpacing: "0.04em",
            }}
          >
            Export CSV
          </button>
        )}
      </div>

      {/* Value Overview Cards */}
      {portfolioValue && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 32 }}>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">HOLDINGS</div>
            <div className="analytics-stat-value" style={{ color: "var(--naka-blue)" }}>
              {portfolioValue.count}
            </div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">FLOOR VALUE</div>
            <div className="analytics-stat-value" style={{ color: "#c8a850" }}>
              <Eth size={14} /> {portfolioValue.floor.toFixed(4)}
            </div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">FLOOR PRICE</div>
            <div className="analytics-stat-value" style={{ color: "#4ade80" }}>
              <Eth size={14} /> {stats.floor.toFixed(4)}
            </div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">AVG RANK</div>
            <div className="analytics-stat-value" style={{ color: "#818cf8" }}>
              #{Math.round(portfolioValue.avgRank)}
            </div>
          </div>
          {portfolioValue.rarest && (
            <div className="analytics-stat-card">
              <div className="analytics-stat-label">RAREST HELD</div>
              <div className="analytics-stat-value" style={{ color: "#fbbf24" }}>
                #{portfolioValue.rarest.rank}
              </div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>
                {portfolioValue.rarest.name}
              </div>
            </div>
          )}
        </div>
      )}

      {/* NFTs Grid */}
      {loading && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton-card" style={{ animationDelay: `${i * 40}ms` }}>
              <div className="skeleton skeleton-image" style={{ height: 180 }} />
              <div className="skeleton-info" style={{ padding: 10 }}>
                <div className="skeleton skeleton-line" style={{ width: "60%" }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="error-banner" style={{ marginBottom: 16 }}>
          <span>{error}</span>
          <button onClick={() => { setError(null); setLoading(true); fetchWalletNfts(wallet).then(d => setNfts(d.tokens || [])).finally(() => setLoading(false)); }}>
            Retry
          </button>
        </div>
      )}

      {!loading && nfts.length === 0 && !error && (
        <EmptyState type="collection" />
      )}

      {!loading && nfts.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
          {nfts.map((nft) => (
            <div
              key={nft.id}
              onClick={() => onPick?.(nft)}
              style={{
                cursor: "pointer",
                borderRadius: 12,
                overflow: "hidden",
                border: "1px solid var(--border)",
                background: "var(--surface-glass)",
                transition: "transform 0.15s, box-shadow 0.15s",
              }}
              className="card-reveal"
            >
              <div style={{ aspectRatio: "1", overflow: "hidden" }}>
                <NftImage nft={nft} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
              <div style={{ padding: "8px 10px" }}>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {nft.name}
                </div>
                {nft.rank && (
                  <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>
                    Rank #{nft.rank}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
