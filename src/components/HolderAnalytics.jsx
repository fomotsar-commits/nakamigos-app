import { useState, useEffect, useMemo } from "react";
import { fetchTopHolders } from "../api";

const DISTRIBUTION_BUCKETS = [
  { label: "1 NFT", min: 1, max: 1 },
  { label: "2-5", min: 2, max: 5 },
  { label: "6-10", min: 6, max: 10 },
  { label: "11-25", min: 11, max: 25 },
  { label: "26-50", min: 26, max: 50 },
  { label: "51-100", min: 51, max: 100 },
  { label: "100+", min: 101, max: Infinity },
];

function DistributionBar({ data, maxValue }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {data.map((item) => (
        <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 56, fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", textAlign: "right", flexShrink: 0 }}>
            {item.label}
          </div>
          <div style={{ flex: 1, height: 18, borderRadius: 4, background: "rgba(255,255,255,0.04)", overflow: "hidden", position: "relative" }}>
            <div style={{
              height: "100%",
              width: `${Math.max((item.value / maxValue) * 100, 1)}%`,
              borderRadius: 4,
              background: item.color || "var(--naka-blue)",
              transition: "width 0.5s ease",
            }} />
            <span style={{
              position: "absolute",
              right: 6,
              top: "50%",
              transform: "translateY(-50%)",
              fontFamily: "var(--mono)",
              fontSize: 9,
              color: "var(--text)",
              fontWeight: 600,
            }}>
              {item.value.toLocaleString()}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HolderAnalytics() {
  const [holders, setHolders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopHolders({ limit: 100 })
      .then((data) => setHolders(data.holders || []))
      .catch(() => setHolders([]))
      .finally(() => setLoading(false));
  }, []);

  const distribution = useMemo(() => {
    return DISTRIBUTION_BUCKETS.map((bucket, i) => ({
      label: bucket.label,
      value: holders.filter((h) => h.count >= bucket.min && h.count <= bucket.max).length,
      color: ["#4ade80", "#34d399", "#22d3ee", "#818cf8", "#a78bfa", "#f472b6", "#fbbf24"][i],
    }));
  }, [holders]);

  const stats = useMemo(() => {
    if (!holders.length) return null;
    const total = holders.reduce((s, h) => s + h.count, 0);
    return {
      uniqueHolders: holders.length,
      avgHeld: (total / holders.length).toFixed(1),
      top10Pct: ((holders.slice(0, 10).reduce((s, h) => s + h.count, 0) / 20000) * 100).toFixed(1),
      whales: holders.filter((h) => h.count >= 50).length,
    };
  }, [holders]);

  const maxDist = Math.max(...distribution.map((d) => d.value), 1);

  return (
    <div className="analytics-panel" style={{ marginTop: 24 }}>
      <div className="analytics-panel-header">
        <h3>Holder Distribution</h3>
      </div>

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="skeleton" style={{ height: 18, borderRadius: 4, animationDelay: `${i * 50}ms` }} />
          ))}
        </div>
      ) : (
        <>
          {stats && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 20 }}>
              {[
                { label: "HOLDERS", value: stats.uniqueHolders.toLocaleString(), color: "var(--naka-blue)" },
                { label: "AVG HELD", value: stats.avgHeld, color: "#4ade80" },
                { label: "TOP 10 OWN", value: `${stats.top10Pct}%`, color: "#fbbf24" },
                { label: "WHALES (50+)", value: stats.whales, color: "#f472b6" },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, color: "var(--text-muted)", letterSpacing: "0.08em", marginBottom: 4 }}>
                    {label}
                  </div>
                  <div style={{ fontFamily: "var(--display)", fontSize: 16, fontWeight: 700, color }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
          )}

          <DistributionBar data={distribution} maxValue={maxDist} />
        </>
      )}
    </div>
  );
}
