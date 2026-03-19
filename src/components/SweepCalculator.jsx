import { useState, useMemo, useCallback } from "react";
import { Eth } from "./Icons";
import { fulfillSeaportOrder } from "../api";

export default function SweepCalculator({ stats, listings, wallet, onConnect, addToast }) {
  const [count, setCount] = useState(5);
  const [sweeping, setSweeping] = useState(false);
  const [progress, setProgress] = useState(0);
  const floor = stats?.floor || null;
  const hasListings = listings && listings.length > 0;

  // Calculate sweep cost from real listings if available
  const sweepData = useMemo(() => {
    if (!hasListings) {
      return {
        totalEth: floor != null ? floor * count : null,
        source: floor != null ? "Floor estimate" : null,
        avgPrice: floor,
        maxPrice: floor,
      };
    }

    // Sum the N cheapest listings (already sorted by price)
    const sweep = listings.slice(0, count);
    const totalEth = sweep.reduce((sum, l) => sum + (l.price || 0), 0);
    const avgPrice = sweep.length > 0 ? totalEth / sweep.length : null;
    const maxPrice = sweep.length > 0 ? sweep[sweep.length - 1].price : null;

    return {
      totalEth,
      source: "Live listings",
      avgPrice,
      maxPrice,
      available: listings.length,
    };
  }, [hasListings, listings, count, floor]);

  const maxSlider = hasListings ? Math.min(listings.length, 50) : 50;

  const handleSweep = useCallback(async () => {
    if (!wallet) {
      onConnect?.();
      return;
    }
    if (!hasListings) return;

    const sweepList = listings.slice(0, count).filter(l => l.orderHash);
    if (sweepList.length === 0) return;

    setSweeping(true);
    setProgress(0);
    addToast?.(`Sweeping ${sweepList.length} Nakamigos...`, "info");

    let bought = 0;
    for (let i = 0; i < sweepList.length; i++) {
      setProgress(i + 1);
      const nft = sweepList[i];
      const result = await fulfillSeaportOrder(nft);

      if (result.success) {
        bought++;
      } else if (result.error === "rejected") {
        addToast?.(`Sweep stopped — cancelled at #${i + 1}`, "info");
        break;
      } else if (result.error === "insufficient") {
        addToast?.(`Insufficient ETH — bought ${bought}/${sweepList.length}`, "error");
        break;
      } else {
        addToast?.(result.message || `Failed on item ${i + 1}`, "error");
        break;
      }
    }

    if (bought > 0) {
      addToast?.(`Swept ${bought} Nakamigos!`, "success");
    }
    setSweeping(false);
    setProgress(0);
  }, [wallet, onConnect, hasListings, listings, count, addToast]);

  return (
    <div className="sweep-calculator">
      <div className="sweep-title">SWEEP CALCULATOR</div>

      <div className="sweep-count">{count}</div>
      <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", textAlign: "center", marginBottom: 4 }}>
        NFTs to sweep
      </div>

      <input
        type="range"
        min="1"
        max={maxSlider}
        value={Math.min(count, maxSlider)}
        onChange={(e) => setCount(Number(e.target.value))}
        className="sweep-slider"
        disabled={sweeping}
      />

      <div className="sweep-breakdown">
        <div className="sweep-stat">
          <div className="sweep-stat-label">{hasListings ? "CHEAPEST" : "FLOOR PRICE"}</div>
          <div className="sweep-stat-value" style={{ color: "var(--gold)" }}>
            {hasListings
              ? <><Eth size={12} /> {listings[0]?.price?.toFixed(4)}</>
              : floor != null ? <><Eth size={12} /> {floor}</> : "\u2014"}
          </div>
        </div>
        {hasListings && sweepData.maxPrice && count > 1 && (
          <div className="sweep-stat">
            <div className="sweep-stat-label">MOST EXPENSIVE</div>
            <div className="sweep-stat-value" style={{ color: "var(--text)" }}>
              <Eth size={12} /> {sweepData.maxPrice.toFixed(4)}
            </div>
          </div>
        )}
        <div className="sweep-stat">
          <div className="sweep-stat-label">QUANTITY</div>
          <div className="sweep-stat-value" style={{ color: "var(--text)" }}>
            {count} NFTs
          </div>
        </div>
        <div className="sweep-stat">
          <div className="sweep-stat-label">TOTAL ETH</div>
          <div className="sweep-stat-value" style={{ color: "var(--naka-blue)" }}>
            {sweepData.totalEth != null ? <><Eth size={12} /> {sweepData.totalEth.toFixed(4)}</> : "\u2014"}
          </div>
        </div>
        <div className="sweep-stat">
          <div className="sweep-stat-label">DATA SOURCE</div>
          <div className="sweep-stat-value" style={{ color: "var(--green)", fontSize: 11 }}>
            {sweepData.source || "Unavailable"}
          </div>
        </div>
      </div>

      <button
        className="btn-primary"
        style={{ display: "block", width: "100%", textAlign: "center", marginTop: 18, fontSize: 12 }}
        disabled={sweeping}
        onClick={handleSweep}
      >
        {sweeping
          ? `Sweeping ${progress}/${count}...`
          : !wallet
            ? `Connect & Sweep ${count}`
            : `Sweep ${count} for ${sweepData.totalEth?.toFixed(4) || "?"} ETH`}
      </button>
    </div>
  );
}
