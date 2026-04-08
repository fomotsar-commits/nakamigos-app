import { useState, useMemo, useCallback, useEffect } from "react";
import { Eth } from "./Icons";
import { fulfillSeaportOrder } from "../api";
import { useActiveCollection } from "../contexts/CollectionContext";

// Rough gas estimate per Seaport fulfillment (~150k gas units)
const GAS_PER_FILL = 150_000n;
const GWEI_DECIMALS = 1e9;

function estimateGas(count, gasPriceGwei = 30) {
  const totalGas = Number(GAS_PER_FILL) * count;
  return (totalGas * gasPriceGwei) / GWEI_DECIMALS;
}

export default function SweepCalculator({ stats, listings, wallet, onConnect, addToast }) {
  const collection = useActiveCollection();
  const [count, setCount] = useState(5);
  const [sweeping, setSweeping] = useState(false);
  const [progress, setProgress] = useState(0);
  const floor = stats?.floor ?? null;
  const hasListings = Array.isArray(listings) && listings.length > 0;

  const maxSlider = hasListings ? Math.min(listings.length, 50) : 50;

  // Clamp count when available listings change (e.g. collection switch)
  useEffect(() => {
    if (hasListings && count > maxSlider) {
      setCount(maxSlider);
    }
  }, [hasListings, maxSlider, count]);

  // Calculate sweep cost from real listings if available
  const sweepData = useMemo(() => {
    if (!hasListings) {
      return {
        totalEth: floor != null ? floor * count : null,
        source: floor != null ? "Floor estimate" : null,
        avgPrice: floor,
        maxPrice: floor,
        gasEst: estimateGas(count),
      };
    }

    const clampedCount = Math.min(count, listings.length);
    // Sum the N cheapest listings (already sorted by price)
    const sweep = listings.slice(0, clampedCount);
    const totalEth = sweep.reduce((sum, l) => sum + (Number(l.price) || 0), 0);
    const avgPrice = sweep.length > 0 ? totalEth / sweep.length : null;
    const maxPrice = sweep.length > 0 ? (Number(sweep[sweep.length - 1]?.price) || null) : null;

    return {
      totalEth,
      source: "Live listings",
      avgPrice,
      maxPrice,
      available: listings.length,
      gasEst: estimateGas(clampedCount),
    };
  }, [hasListings, listings, count, floor]);

  const handleSweep = useCallback(async () => {
    if (!wallet) {
      onConnect?.();
      return;
    }
    if (!hasListings) return;

    const sweepList = listings.slice(0, count).filter(l => l.orderHash);
    if (sweepList.length === 0) {
      addToast?.("No purchasable listings found.", "error");
      return;
    }

    setSweeping(true);
    setProgress(0);
    addToast?.(`Sweeping ${sweepList.length} ${collection.name}...`, "info");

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
        addToast?.(`Failed to purchase item ${i + 1}. Please try again.`, "error");
        break;
      }
    }

    if (bought > 0) {
      addToast?.(`Swept ${bought} ${collection.name}!`, "success");
    }
    setSweeping(false);
    setProgress(0);
  }, [wallet, onConnect, hasListings, listings, count, addToast, collection.name]);

  const collectionLabel = collection.name || "NFTs";
  const effectiveCount = hasListings ? Math.min(count, listings.length) : count;

  return (
    <div className="sweep-calculator">
      <div className="sweep-title">SWEEP {collectionLabel.toUpperCase()}</div>

      <div className="sweep-count">{effectiveCount}</div>
      <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", textAlign: "center", marginBottom: 4 }}>
        {collectionLabel} to sweep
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
            {hasListings && listings[0]?.price != null
              ? <><Eth size={12} /> {Number(listings[0].price).toFixed(4)}</>
              : floor != null ? <><Eth size={12} /> {Number(floor).toFixed(4)}</> : "\u2014"}
          </div>
        </div>
        {hasListings && sweepData.maxPrice != null && effectiveCount > 1 && (
          <div className="sweep-stat">
            <div className="sweep-stat-label">MOST EXPENSIVE</div>
            <div className="sweep-stat-value" style={{ color: "var(--text)" }}>
              <Eth size={12} /> {Number(sweepData.maxPrice).toFixed(4)}
            </div>
          </div>
        )}
        <div className="sweep-stat">
          <div className="sweep-stat-label">QUANTITY</div>
          <div className="sweep-stat-value" style={{ color: "var(--text)" }}>
            {effectiveCount} {collectionLabel}
          </div>
        </div>
        <div className="sweep-stat">
          <div className="sweep-stat-label">TOTAL ETH</div>
          <div className="sweep-stat-value" style={{ color: "var(--naka-blue)" }}>
            {sweepData.totalEth != null ? <><Eth size={12} /> {sweepData.totalEth.toFixed(4)}</> : "\u2014"}
          </div>
        </div>
        <div className="sweep-stat">
          <div className="sweep-stat-label">EST. GAS</div>
          <div className="sweep-stat-value" style={{ color: "var(--text-dim)", fontSize: 11 }}>
            ~{sweepData.gasEst.toFixed(4)} ETH
          </div>
        </div>
        <div className="sweep-stat">
          <div className="sweep-stat-label">DATA SOURCE</div>
          <div className="sweep-stat-value" style={{ color: "var(--green)", fontSize: 11 }}>
            {sweepData.source || "Unavailable"}
          </div>
        </div>
      </div>

      {!hasListings && (
        <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", textAlign: "center", margin: "8px 0" }}>
          No listings available — prices are floor estimates
        </div>
      )}

      <button
        className="btn-primary"
        style={{ display: "block", width: "100%", textAlign: "center", marginTop: 18, fontSize: 12 }}
        disabled={sweeping || (!hasListings && !wallet)}
        onClick={handleSweep}
      >
        {sweeping
          ? `Sweeping ${progress}/${effectiveCount}...`
          : !wallet
            ? `Connect & Sweep ${effectiveCount} ${collectionLabel}`
            : !hasListings
              ? "No listings to sweep"
              : `Sweep ${effectiveCount} ${collectionLabel} for ${sweepData.totalEth?.toFixed(4) || "?"} ETH`}
      </button>
    </div>
  );
}
