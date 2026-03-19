import { useState, useMemo, lazy, Suspense } from "react";
import { Eth } from "./Icons";
import { exportCSV } from "../lib/csv";

const HolderAnalytics = lazy(() => import("./HolderAnalytics"));

function BarChart({ data, maxValue, color = "#c8a850" }) {
  return (
    <div className="bar-chart">
      {data.map((item) => (
        <div key={item.label} className="bar-row">
          <div className="bar-label">{item.label}</div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max((item.value / maxValue) * 100, 2)}%`,
                background: color,
              }}
            />
          </div>
          <div className="bar-value">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ segments, size = 160 }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  const radius = 60;
  const circumference = 2 * Math.PI * radius;

  const segmentData = useMemo(() => {
    let cumulative = 0;
    return segments.map((seg) => {
      const percent = seg.value / total;
      const offset = cumulative * circumference;
      const dashLength = percent * circumference;
      cumulative += percent;
      return { ...seg, offset, dashLength };
    });
  }, [segments, total, circumference]);

  return (
    <svg width={size} height={size} viewBox="0 0 160 160" style={{ transform: "rotate(-90deg)" }}>
      {segmentData.map((seg, i) => {
        return (
          <circle
            key={i}
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth="20"
            strokeDasharray={`${seg.dashLength} ${circumference - seg.dashLength}`}
            strokeDashoffset={-seg.offset}
            style={{ opacity: 0.8 }}
          />
        );
      })}
      <text
        x="80"
        y="80"
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--text)"
        fontSize="20"
        fontWeight="700"
        fontFamily="var(--display)"
        style={{ transform: "rotate(90deg)", transformOrigin: "80px 80px" }}
      >
        {total.toLocaleString()}
      </text>
    </svg>
  );
}

const TRAIT_COLORS = [
  "#c8a850", "#4ade80", "#818cf8", "#fbbf24", "#f472b6",
  "#22d3ee", "#fb923c", "#a78bfa", "#34d399", "#f87171",
];

export default function Analytics({ tokens, stats, activities }) {
  const [selectedTrait, setSelectedTrait] = useState(null);

  // Compute trait distributions
  const traitDistributions = useMemo(() => {
    const traitMap = {};
    for (const token of tokens) {
      for (const attr of token.attributes || []) {
        if (!traitMap[attr.key]) traitMap[attr.key] = {};
        traitMap[attr.key][attr.value] = (traitMap[attr.key][attr.value] || 0) + 1;
      }
    }
    return Object.entries(traitMap)
      .map(([key, values]) => ({
        key,
        values: Object.entries(values)
          .map(([value, count]) => ({ label: value, value: count }))
          .sort((a, b) => b.value - a.value),
        total: Object.values(values).reduce((s, c) => s + c, 0),
      }))
      .sort((a, b) => b.total - a.total);
  }, [tokens]);

  // Activity stats
  const activityStats = useMemo(() => {
    if (!activities.length) return null;
    const prices = activities.filter(a => a.price > 0).map(a => a.price);
    if (!prices.length) return null;
    return {
      avgPrice: (prices.reduce((s, p) => s + p, 0) / prices.length).toFixed(4),
      highestSale: Math.max(...prices).toFixed(4),
      lowestSale: Math.min(...prices).toFixed(4),
      totalSales: prices.length,
    };
  }, [activities]);

  // Price distribution buckets
  const priceDistribution = useMemo(() => {
    const prices = activities.filter(a => a.price > 0).map(a => a.price);
    if (!prices.length) return [];
    const buckets = [
      { label: "< 0.1 ETH", min: 0, max: 0.1 },
      { label: "0.1 - 0.15", min: 0.1, max: 0.15 },
      { label: "0.15 - 0.2", min: 0.15, max: 0.2 },
      { label: "0.2 - 0.5", min: 0.2, max: 0.5 },
      { label: "0.5+ ETH", min: 0.5, max: Infinity },
    ];
    return buckets.map(b => ({
      label: b.label,
      value: prices.filter(p => p >= b.min && p < b.max).length,
    }));
  }, [activities]);

  const activeTrait = selectedTrait
    ? traitDistributions.find(t => t.key === selectedTrait)
    : traitDistributions[0];

  const handleExportAnalytics = () => {
    const rows = [];
    // Overview stats
    rows.push({
      Section: "Overview",
      Metric: "Floor Price",
      Value: stats.floor != null ? `${stats.floor.toFixed(4)} ETH` : "N/A",
    });
    rows.push({ Section: "Overview", Metric: "Owners", Value: stats.owners?.toLocaleString() || "N/A" });
    rows.push({ Section: "Overview", Metric: "Supply", Value: "20000" });
    rows.push({ Section: "Overview", Metric: "Unique Traits", Value: String(traitDistributions.reduce((s, t) => s + t.values.length, 0)) });
    // Trait distributions
    for (const td of traitDistributions) {
      for (const v of td.values) {
        rows.push({ Section: "Trait Distribution", Metric: `${td.key}: ${v.label}`, Value: String(v.value) });
      }
    }
    // Activity stats
    if (activityStats) {
      rows.push({ Section: "Sales", Metric: "Average Price", Value: `${activityStats.avgPrice} ETH` });
      rows.push({ Section: "Sales", Metric: "Highest", Value: `${activityStats.highestSale} ETH` });
      rows.push({ Section: "Sales", Metric: "Lowest", Value: `${activityStats.lowestSale} ETH` });
      rows.push({ Section: "Sales", Metric: "Total Sales", Value: String(activityStats.totalSales) });
    }
    exportCSV(rows, "nakamigos-analytics");
  };

  return (
    <section className="analytics-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <h2 style={{ fontFamily: "var(--serif)", fontSize: 32, fontWeight: 600, color: "var(--text)" }}>
          Analytics
        </h2>
        <button
          onClick={handleExportAnalytics}
          style={{
            fontFamily: "var(--mono)", fontSize: 10, padding: "8px 16px",
            borderRadius: 8, border: "1px solid var(--border)",
            background: "var(--surface-glass)", color: "var(--text-dim)",
            cursor: "pointer", letterSpacing: "0.04em",
          }}
        >
          Export CSV
        </button>
      </div>
      <div style={{ width: 60, height: 2, background: "linear-gradient(90deg, #c8a850, transparent)", marginBottom: 32 }} />

      {/* Overview Stats */}
      <div className="analytics-overview">
        {[
          { label: "FLOOR PRICE", value: stats.floor != null ? `${stats.floor.toFixed(4)} ETH` : "\u2014", color: "#c8a850" },
          { label: "OWNERS", value: stats.owners != null ? stats.owners.toLocaleString() : "\u2014", color: "#4ade80" },
          { label: "SUPPLY", value: "20,000", color: "var(--text)" },
          { label: "UNIQUE TRAITS", value: traitDistributions.reduce((s, t) => s + t.values.length, 0), color: "#818cf8" },
          { label: "TRAIT TYPES", value: traitDistributions.length, color: "#fbbf24" },
          { label: "LOADED", value: tokens.length, color: "#22d3ee" },
        ].map(({ label, value, color }) => (
          <div key={label} className="analytics-stat-card">
            <div className="analytics-stat-label">{label}</div>
            <div className="analytics-stat-value" style={{ color }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      <div className="analytics-grid">
        {/* Trait Distribution */}
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <h3>Trait Distribution</h3>
            <select
              className="trait-select"
              value={activeTrait?.key || ""}
              onChange={(e) => setSelectedTrait(e.target.value)}
            >
              {traitDistributions.map(t => (
                <option key={t.key} value={t.key}>{t.key} ({t.values.length})</option>
              ))}
            </select>
          </div>
          {activeTrait && (
            <>
              <BarChart
                data={activeTrait.values.slice(0, 12)}
                maxValue={Math.max(...activeTrait.values.map(v => v.value))}
              />
              {activeTrait.values.length > 12 && (
                <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginTop: 8 }}>
                  + {activeTrait.values.length - 12} more values
                </div>
              )}
            </>
          )}
        </div>

        {/* Trait Type Overview */}
        <div className="analytics-panel">
          <div className="analytics-panel-header">
            <h3>Trait Types</h3>
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
            <DonutChart
              segments={traitDistributions.slice(0, 8).map((t, i) => ({
                value: t.values.length,
                color: TRAIT_COLORS[i % TRAIT_COLORS.length],
              }))}
            />
          </div>
          <div className="donut-legend">
            {traitDistributions.slice(0, 8).map((t, i) => (
              <div key={t.key} className="donut-legend-item">
                <span className="donut-legend-dot" style={{ background: TRAIT_COLORS[i % TRAIT_COLORS.length] }} />
                <span className="donut-legend-label">{t.key}</span>
                <span className="donut-legend-count">{t.values.length}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sales Analysis */}
        {activityStats && (
          <div className="analytics-panel">
            <div className="analytics-panel-header">
              <h3>Recent Sales</h3>
            </div>
            <div className="analytics-sales-grid">
              <div className="analytics-sale-stat">
                <div className="analytics-stat-label">AVG SALE</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "#c8a850" }}>
                  <Eth />{activityStats.avgPrice}
                </div>
              </div>
              <div className="analytics-sale-stat">
                <div className="analytics-stat-label">HIGHEST</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "#4ade80" }}>
                  <Eth />{activityStats.highestSale}
                </div>
              </div>
              <div className="analytics-sale-stat">
                <div className="analytics-stat-label">LOWEST</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "#f87171" }}>
                  <Eth />{activityStats.lowestSale}
                </div>
              </div>
              <div className="analytics-sale-stat">
                <div className="analytics-stat-label">SALES COUNT</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 700, color: "var(--text)" }}>
                  {activityStats.totalSales}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Price Distribution */}
        {priceDistribution.length > 0 && (
          <div className="analytics-panel">
            <div className="analytics-panel-header">
              <h3>Price Distribution</h3>
            </div>
            <BarChart
              data={priceDistribution}
              maxValue={Math.max(...priceDistribution.map(b => b.value), 1)}
              color="#818cf8"
            />
          </div>
        )}
      </div>

      {/* Holder Distribution */}
      <Suspense fallback={null}>
        <HolderAnalytics />
      </Suspense>

      {/* Rarest Traits */}
      {traitDistributions.length > 0 && (
        <div className="analytics-panel" style={{ marginTop: 24 }}>
          <div className="analytics-panel-header">
            <h3>Rarest Traits (from loaded NFTs)</h3>
          </div>
          <div className="rarest-grid">
            {traitDistributions
              .flatMap(t => t.values.map(v => ({ type: t.key, value: v.label, count: v.value, total: t.total })))
              .sort((a, b) => a.count - b.count)
              .slice(0, 12)
              .map((trait, i) => (
                <div key={`${trait.type}-${trait.value}`} className="rarest-item card-reveal" style={{ animationDelay: `${i * 40}ms` }}>
                  <div className="rarest-rank">#{i + 1}</div>
                  <div>
                    <div style={{ fontFamily: "var(--mono)", fontSize: 8, color: "var(--text-dim)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                      {trait.type}
                    </div>
                    <div style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text)", fontWeight: 500 }}>
                      {trait.value}
                    </div>
                  </div>
                  <div style={{ marginLeft: "auto", textAlign: "right" }}>
                    <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "#c8a850", fontWeight: 600 }}>
                      {trait.count}
                    </div>
                    <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)" }}>
                      {tokens.length ? ((trait.count / tokens.length) * 100).toFixed(1) : 0}%
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </section>
  );
}
