import { useMemo } from "react";
import { Eth } from "./Icons";

// ═══ ORDER BOOK DEPTH VISUALIZATION ═══
// Battle-tested pattern from Blur, Sudoswap, and every pro exchange.
// Shows bid/ask spread with cumulative depth bars.

function bucketize(values, bucketCount = 10) {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return [{ price: min, count: values.length, cumulative: values.length }];
  const step = (max - min) / bucketCount;
  const buckets = [];
  for (let i = 0; i < bucketCount; i++) {
    const lo = min + i * step;
    const hi = lo + step;
    const count = values.filter(v => v >= lo && (i === bucketCount - 1 ? v <= hi : v < hi)).length;
    buckets.push({ price: lo + step / 2, lo, hi, count });
  }
  return buckets;
}

export default function OrderBookPanel({ listings = [], collectionOffers = [], floorPrice }) {
  const { bidBuckets, askBuckets, spread, spreadPct, maxCumulative } = useMemo(() => {
    // Ask side: listing prices (sellers)
    const askPrices = listings
      .map(l => l.price)
      .filter(p => p != null && p > 0)
      .sort((a, b) => a - b);

    // Bid side: collection offer prices (buyers)
    const bidPrices = collectionOffers
      .map(o => o.price)
      .filter(p => p != null && p > 0)
      .sort((a, b) => b - a);

    const askBuckets = bucketize(askPrices, 8);
    const bidBuckets = bucketize(bidPrices, 8).reverse(); // highest bids first

    // Add cumulative depth
    let cumAsk = 0;
    for (const b of askBuckets) {
      cumAsk += b.count;
      b.cumulative = cumAsk;
    }
    let cumBid = 0;
    for (const b of bidBuckets) {
      cumBid += b.count;
      b.cumulative = cumBid;
    }

    const bestBid = bidPrices[0] || 0;
    const bestAsk = askPrices[0] || 0;
    const spread = bestAsk && bestBid ? bestAsk - bestBid : 0;
    const spreadPct = bestAsk && bestBid ? ((spread / bestAsk) * 100).toFixed(1) : null;
    const maxCumulative = Math.max(
      ...askBuckets.map(b => b.cumulative),
      ...bidBuckets.map(b => b.cumulative),
      1
    );

    return { bidBuckets, askBuckets, spread, spreadPct, maxCumulative };
  }, [listings, collectionOffers]);

  const hasBids = bidBuckets.some(b => b.count > 0);
  const hasAsks = askBuckets.some(b => b.count > 0);

  if (!hasBids && !hasAsks) return null;

  const bidPricesValid = collectionOffers.map(o => o.price).filter(p => p != null && p > 0);
  const askPricesValid = listings.map(l => l.price).filter(p => p != null && p > 0);
  const bestBid = bidPricesValid.length > 0 ? Math.max(...bidPricesValid) : null;
  const bestAsk = askPricesValid.length > 0 ? Math.min(...askPricesValid) : null;

  return (
    <div style={{
      background: "rgba(111,168,220,0.02)",
      border: "1px solid rgba(111,168,220,0.08)",
      borderRadius: 12,
      padding: "20px",
      marginBottom: 24,
    }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <div style={{ fontFamily: "var(--pixel)", fontSize: 10, color: "var(--naka-blue)", letterSpacing: "0.1em" }}>
            ORDER BOOK
          </div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
            Bid/ask depth &middot; {listings.length} asks &middot; {collectionOffers.length} bids
          </div>
        </div>
        {spreadPct && (
          <div style={{
            fontFamily: "var(--mono)", fontSize: 11,
            background: "rgba(111,168,220,0.08)", borderRadius: 8, padding: "6px 12px",
          }}>
            <span style={{ color: "var(--text-muted)" }}>Spread </span>
            <span style={{ color: "var(--gold)" }}>{spread.toFixed(4)}</span>
            <span style={{ color: "var(--text-muted)" }}> ({spreadPct}%)</span>
          </div>
        )}
      </div>

      {/* Best Bid / Best Ask summary */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
        <div style={{
          background: "rgba(76,175,80,0.06)", border: "1px solid rgba(76,175,80,0.15)",
          borderRadius: 8, padding: "10px 14px", textAlign: "center",
        }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--green)", letterSpacing: "0.1em", marginBottom: 4 }}>
            BEST BID
          </div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 16, color: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <Eth size={12} />
            {bestBid ? bestBid.toFixed(4) : "—"}
          </div>
        </div>
        <div style={{
          background: "rgba(244,67,54,0.06)", border: "1px solid rgba(244,67,54,0.15)",
          borderRadius: 8, padding: "10px 14px", textAlign: "center",
        }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--red)", letterSpacing: "0.1em", marginBottom: 4 }}>
            BEST ASK
          </div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 16, color: "var(--red)", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <Eth size={12} />
            {bestAsk ? bestAsk.toFixed(4) : "—"}
          </div>
        </div>
      </div>

      {/* Depth Chart */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
        {/* Bid side (green, right-aligned bars) */}
        <div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginBottom: 8, letterSpacing: "0.05em" }}>
            BIDS (BUYERS)
          </div>
          {bidBuckets.map((b, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2, height: 22 }}>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", width: 52, textAlign: "right", flexShrink: 0 }}>
                {b.price.toFixed(4)}
              </span>
              <div style={{ flex: 1, position: "relative", height: 16, borderRadius: 3, overflow: "hidden" }}>
                <div style={{
                  position: "absolute", right: 0, top: 0, bottom: 0,
                  width: `${(b.cumulative / maxCumulative) * 100}%`,
                  background: "rgba(76,175,80,0.15)",
                  borderRadius: 3,
                  transition: "width 0.3s ease",
                }} />
                <div style={{
                  position: "absolute", right: 0, top: 0, bottom: 0,
                  width: `${(b.count / maxCumulative) * 100}%`,
                  background: "rgba(76,175,80,0.35)",
                  borderRadius: 3,
                  transition: "width 0.3s ease",
                }} />
              </div>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--green)", width: 28, textAlign: "right", flexShrink: 0 }}>
                {b.count || ""}
              </span>
            </div>
          ))}
        </div>

        {/* Ask side (red, left-aligned bars) */}
        <div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginBottom: 8, letterSpacing: "0.05em" }}>
            ASKS (SELLERS)
          </div>
          {askBuckets.map((b, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2, height: 22 }}>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--red)", width: 28, flexShrink: 0 }}>
                {b.count || ""}
              </span>
              <div style={{ flex: 1, position: "relative", height: 16, borderRadius: 3, overflow: "hidden" }}>
                <div style={{
                  position: "absolute", left: 0, top: 0, bottom: 0,
                  width: `${(b.cumulative / maxCumulative) * 100}%`,
                  background: "rgba(244,67,54,0.15)",
                  borderRadius: 3,
                  transition: "width 0.3s ease",
                }} />
                <div style={{
                  position: "absolute", left: 0, top: 0, bottom: 0,
                  width: `${(b.count / maxCumulative) * 100}%`,
                  background: "rgba(244,67,54,0.35)",
                  borderRadius: 3,
                  transition: "width 0.3s ease",
                }} />
              </div>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", width: 52, flexShrink: 0 }}>
                {b.price.toFixed(4)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
