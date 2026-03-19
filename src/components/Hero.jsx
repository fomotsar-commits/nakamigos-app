import { useState, useEffect, useMemo } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";

function HeroShowcase({ tokens, onPick }) {
  const featured = useMemo(
    () => tokens.filter((n) => n.image).slice(0, 6),
    [tokens]
  );
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!featured.length) return;
    const iv = setInterval(() => setActive((p) => (p + 1) % featured.length), 4000);
    return () => clearInterval(iv);
  }, [featured.length]);

  if (!featured.length) return null;
  const cur = featured[active % featured.length];

  return (
    <div style={{ display: "flex", gap: 32, alignItems: "center", padding: "20px 0", flexWrap: "wrap" }}>
      <div onClick={() => onPick(cur)} className="hero-feature">
        <NftImage nft={cur} large style={{ width: "100%", height: "100%", objectFit: "cover", transition: "opacity 0.6s, transform 0.6s" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(transparent 40%, rgba(9,9,11,0.85))" }} />
        {cur.rank && (
          <div className="hero-rank-pill">
            <span style={{ fontFamily: "var(--pixel)", fontSize: 7 }}>RANK</span> #{cur.rank}
          </div>
        )}
        <div style={{ position: "absolute", bottom: 16, left: 16, right: 16 }}>
          <div style={{ fontFamily: "var(--pixel)", fontSize: 10, fontWeight: 400, color: "#fff", letterSpacing: "0.02em" }}>{cur.name}</div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "#c8a850", marginTop: 6 }}>
            {cur.attributes?.length > 0 && (
              <span style={{ color: "var(--text-dim)" }}>{cur.attributes.map(a => a.value).join(" \u00b7 ")}</span>
            )}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {featured.map((n, idx) => (
          <div
            key={n.id}
            onClick={() => setActive(idx)}
            className={`hero-side-item ${idx === active ? "active" : ""}`}
          >
            <NftImage nft={n} style={{ width: 44, height: 44, borderRadius: 4, objectFit: "cover", imageRendering: "pixelated" }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: "var(--display)", fontSize: 12, fontWeight: 600, color: idx === active ? "#e8dcc8" : "var(--text-dim)" }}>{n.name}</div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: idx === active ? "#c8a850" : "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {n.attributes?.[0] && `${n.attributes[0].key}: ${n.attributes[0].value}`}
              </div>
            </div>
            {n.rank && (
              <span className="hero-side-rank">#{n.rank}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function formatVolume(n) {
  if (n == null) return "\u2014";
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function Hero({ stats, tokens, onPick }) {
  const statItems = [];
  if (stats.floor != null) statItems.push({ value: stats.floor, suffix: " ETH", label: "FLOOR", color: "#c8a850" });
  if (stats.volume != null) statItems.push({ value: formatVolume(stats.volume), suffix: " ETH", label: "ALL-TIME VOL", color: "#6fa8dc" });
  if (stats.owners != null) statItems.push({ value: stats.owners.toLocaleString(), suffix: "", label: "OWNERS", color: "#4ade80" });
  if (stats.totalSales != null) statItems.push({ value: formatVolume(stats.totalSales), suffix: "", label: "TOTAL SALES", color: "#818cf8" });
  if (stats.volume24h != null) statItems.push({ value: stats.volume24h, suffix: " ETH", label: "24H VOL", color: stats.volume24h > 0 ? "#4ade80" : "var(--text-dim)" });

  if (statItems.length === 0) {
    statItems.push({ value: stats.supply?.toLocaleString() || "20,000", suffix: "", label: "SUPPLY", color: "var(--text)" });
  }

  return (
    <section className="hero">
      {/* Pixel art decorative corners */}
      <div className="hero-pixel-deco top-right" />
      <div className="hero-pixel-deco bottom-left" />

      <div className="hero-wrap">
        <div className="hero-info">
          <div className="hero-badge-row">
            <span className="pixel-badge blue">{"\u25C6"} ERC-721</span>
            <span className="pixel-badge blue">ETHEREUM</span>
            <span className="pixel-badge gold">{"\u2605"} HIFO LABS</span>
          </div>
          <h1 className="hero-title">
            <span className="hero-title-accent">20,000</span> unique crypto investors on the blockchain.
          </h1>
          <p className="hero-desc">
            Created by HiFo Labs. Holders are granted the same commercial rights as Yuga Labs provided for CryptoPunks.
          </p>

          {/* Premium stat cards */}
          <div className="stats-row">
            {statItems.map(({ value, suffix, label, color }) => (
              <div key={label} className="stat-card">
                <div className="stat-value" style={{ color }}>
                  {value}
                  {suffix && <span className="stat-suffix">{suffix}</span>}
                </div>
                <div className="stat-label">{label}</div>
              </div>
            ))}
          </div>

          {/* Collection highlights */}
          <div style={{ display: "flex", gap: 16, marginTop: 20, flexWrap: "wrap" }}>
            <div className="hero-highlight-tag">
              <span style={{ color: "var(--green)", fontSize: 10 }}>{"\u25CF"}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Live on Ethereum</span>
            </div>
            <div className="hero-highlight-tag">
              <span style={{ color: "var(--gold)", fontSize: 10 }}>{"\u25CF"}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Commercial Rights</span>
            </div>
            <div className="hero-highlight-tag">
              <span style={{ color: "var(--purple)", fontSize: 10 }}>{"\u25CF"}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Gaming Rights</span>
            </div>
          </div>
        </div>
        <HeroShowcase tokens={tokens} onPick={onPick} />
      </div>
      <div className="hero-divider" />
    </section>
  );
}
