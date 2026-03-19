import { useState, useMemo, useEffect, useRef } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";

const TOTAL_SUPPLY = 20000;

function computeSnipeScore(rank, priceIndex, totalListings) {
  const rarityPct = ((TOTAL_SUPPLY - rank) / TOTAL_SUPPLY) * 100;
  const pricePct = ((priceIndex + 1) / totalListings) * 100;
  if (pricePct <= 0) return 999;
  return Math.min(rarityPct / pricePct, 999);
}

function rankColor(rank) {
  if (rank <= TOTAL_SUPPLY * 0.01) return "var(--gold)";
  if (rank <= TOTAL_SUPPLY * 0.05) return "var(--naka-blue)";
  if (rank <= TOTAL_SUPPLY * 0.1) return "var(--green)";
  return "var(--text)";
}

function scoreGradient(score) {
  if (score >= 5) return "linear-gradient(90deg, var(--gold), #ff6b00)";
  if (score >= 2) return "linear-gradient(90deg, var(--naka-blue), var(--gold))";
  if (score >= 1) return "linear-gradient(90deg, var(--green), var(--naka-blue))";
  return "linear-gradient(90deg, var(--border), var(--green))";
}

const keyframesInjected = { current: false };

function injectKeyframes() {
  if (keyframesInjected.current) return;
  keyframesInjected.current = true;
  const sheet = document.createElement("style");
  sheet.textContent = `
    @keyframes snipeGlow {
      0%, 100% { box-shadow: 0 0 8px rgba(255,215,0,0.2); }
      50% { box-shadow: 0 0 22px rgba(255,215,0,0.5); }
    }
  `;
  document.head.appendChild(sheet);
}

/* ─── Styles ─── */

const s = {
  panel: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 20,
    fontFamily: "var(--mono)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  title: {
    fontFamily: "var(--pixel)",
    fontSize: 16,
    color: "var(--gold)",
    margin: 0,
    letterSpacing: 1,
  },
  summary: {
    fontFamily: "var(--mono)",
    fontSize: 12,
    color: "var(--text-dim)",
    marginBottom: 14,
    lineHeight: 1.6,
  },
  filterBar: {
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    alignItems: "flex-end",
    marginBottom: 16,
    padding: "12px 14px",
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
  },
  filterGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    flex: "1 1 120px",
    minWidth: 100,
  },
  filterLabel: {
    fontFamily: "var(--pixel)",
    fontSize: 10,
    color: "var(--text-dim)",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "6px 10px",
    color: "inherit",
    fontFamily: "var(--mono)",
    fontSize: 13,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  },
  table: {
    width: "100%",
    borderCollapse: "separate",
    borderSpacing: "0 6px",
  },
  th: {
    fontFamily: "var(--pixel)",
    fontSize: 10,
    color: "var(--text-dim)",
    textTransform: "uppercase",
    textAlign: "left",
    padding: "4px 8px",
    letterSpacing: 0.5,
    borderBottom: "1px solid var(--border)",
  },
  row: (isTop) => ({
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    cursor: "pointer",
    transition: "box-shadow 0.3s, border-color 0.3s",
    animation: isTop ? "snipeGlow 2s ease-in-out infinite" : "none",
    borderColor: isTop ? "var(--gold)" : "var(--border)",
  }),
  td: {
    padding: "8px 8px",
    verticalAlign: "middle",
    fontFamily: "var(--mono)",
    fontSize: 13,
  },
  thumb: {
    width: 36,
    height: 36,
    borderRadius: 6,
    objectFit: "cover",
  },
  scoreBar: {
    height: 6,
    borderRadius: 3,
    minWidth: 40,
    maxWidth: 80,
  },
  cartBtn: {
    background: "var(--naka-blue)",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "5px 10px",
    fontFamily: "var(--pixel)",
    fontSize: 10,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  empty: {
    textAlign: "center",
    opacity: 0.5,
    fontFamily: "var(--pixel)",
    fontSize: 12,
    padding: 30,
  },
};

/* ─── Component ─── */

export default function RaritySniper({
  tokens = [],
  listings = [],
  onPick,
  addToast,
  onAddToCart,
  wallet,
  onConnect,
}) {
  const [maxPrice, setMaxPrice] = useState("");
  const [maxRank, setMaxRank] = useState("");
  const [minScore, setMinScore] = useState("");
  const prevListingsRef = useRef(listings);

  useEffect(() => { injectKeyframes(); }, []);

  // Auto-refresh notification when listings change
  useEffect(() => {
    if (prevListingsRef.current !== listings && prevListingsRef.current.length > 0) {
      addToast?.("Listings updated — snipe scores refreshed", "info");
    }
    prevListingsRef.current = listings;
  }, [listings, addToast]);

  // Build token lookup by id
  const tokenMap = useMemo(() => {
    const map = new Map();
    tokens.forEach((t) => map.set(String(t.id ?? t.tokenId), t));
    return map;
  }, [tokens]);

  // Compute scored opportunities
  const opportunities = useMemo(() => {
    if (!listings.length) return [];

    // Listings are assumed sorted by price ascending; build price index
    const sorted = [...listings].sort((a, b) => (a.price || 0) - (b.price || 0));
    const totalListings = sorted.length;

    return sorted
      .map((listing, priceIndex) => {
        const tid = String(listing.tokenId);
        const token = tokenMap.get(tid);
        if (!token) return null;

        const rank = token.rarityRank ?? token.rarity_rank ?? token.rank;
        if (rank == null || rank <= 0) return null;

        const score = computeSnipeScore(rank, priceIndex, totalListings);

        return {
          listing,
          token,
          tokenId: tid,
          rank,
          price: listing.price || 0,
          score,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);
  }, [listings, tokenMap]);

  // Apply filters
  const filtered = useMemo(() => {
    let result = opportunities;
    const mp = parseFloat(maxPrice);
    const mr = parseInt(maxRank, 10);
    const ms = parseFloat(minScore);

    if (!isNaN(mp) && mp > 0) result = result.filter((o) => o.price <= mp);
    if (!isNaN(mr) && mr > 0) result = result.filter((o) => o.rank <= mr);
    if (!isNaN(ms) && ms > 0) result = result.filter((o) => o.score >= ms);

    return result;
  }, [opportunities, maxPrice, maxRank, minScore]);

  const best = filtered[0] || null;
  const maxScoreInList = filtered.length > 0 ? filtered[0].score : 1;

  const handleAddToCart = (e, item) => {
    e.stopPropagation();
    if (!wallet) {
      onConnect?.();
      return;
    }
    onAddToCart?.(item.listing);
    addToast?.(`#${item.tokenId} added to cart`, "success");
  };

  return (
    <div style={s.panel}>
      <div className="pixel-border-top" />

      {/* Header */}
      <div style={s.header}>
        <h3 style={s.title}>RARITY SNIPER</h3>
        <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
          {filtered.length} / {opportunities.length} opportunities
        </span>
      </div>

      {/* Summary Stats */}
      <div style={s.summary}>
        <span style={{ color: "var(--naka-blue)", fontWeight: 700 }}>
          {filtered.length} sniping {filtered.length === 1 ? "opportunity" : "opportunities"} found
        </span>
        {best && (
          <>
            {" | "}
            Best deal:{" "}
            <span
              style={{ color: "var(--gold)", cursor: "pointer", textDecoration: "underline" }}
              onClick={() => onPick?.(best.token)}
            >
              #{best.tokenId}
            </span>
            {" "}
            (Rank #{best.rank} at <Eth size={10} /> {best.price.toFixed(4)} ETH)
          </>
        )}
      </div>

      {/* Filters */}
      <div style={s.filterBar}>
        <div style={s.filterGroup}>
          <label style={s.filterLabel}>Max Price (ETH)</label>
          <input
            type="number"
            placeholder="e.g. 0.5"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            style={s.input}
            step="0.01"
            min="0"
          />
        </div>
        <div style={s.filterGroup}>
          <label style={s.filterLabel}>Max Rank</label>
          <input
            type="number"
            placeholder="e.g. 500"
            value={maxRank}
            onChange={(e) => setMaxRank(e.target.value)}
            style={s.input}
            step="1"
            min="1"
          />
        </div>
        <div style={s.filterGroup}>
          <label style={s.filterLabel}>Min Snipe Score</label>
          <input
            type="number"
            placeholder="e.g. 1.5"
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
            style={s.input}
            step="0.1"
            min="0"
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div style={s.empty}>
          {opportunities.length === 0
            ? "No ranked listings available right now."
            : "No matches for current filters. Try loosening them."}
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th} />
                <th style={s.th}>ID</th>
                <th style={s.th}>Rank</th>
                <th style={s.th}>Price</th>
                <th style={s.th}>Snipe Score</th>
                <th style={s.th} />
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 50).map((item, idx) => {
                const isTop = idx < 3;
                const barWidth = Math.min((item.score / maxScoreInList) * 100, 100);
                return (
                  <tr
                    key={item.tokenId}
                    style={s.row(isTop)}
                    onClick={() => onPick?.(item.token)}
                  >
                    <td style={s.td}>
                      <NftImage nft={item.token} style={s.thumb} />
                    </td>
                    <td style={{ ...s.td, fontWeight: 700 }}>#{item.tokenId}</td>
                    <td style={{ ...s.td, color: rankColor(item.rank), fontWeight: 700 }}>
                      #{item.rank}
                    </td>
                    <td style={s.td}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                        <Eth size={11} /> {item.price.toFixed(4)}
                      </span>
                    </td>
                    <td style={s.td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontWeight: 700, minWidth: 36 }}>
                          {item.score.toFixed(1)}
                        </span>
                        <div
                          style={{
                            ...s.scoreBar,
                            width: `${barWidth}%`,
                            background: scoreGradient(item.score),
                          }}
                        />
                      </div>
                    </td>
                    <td style={s.td}>
                      <button style={s.cartBtn} onClick={(e) => handleAddToCart(e, item)}>
                        + Cart
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
