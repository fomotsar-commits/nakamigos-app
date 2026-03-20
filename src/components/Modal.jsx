import { useEffect, useState, lazy, Suspense } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";
import OfferPanel from "./OfferPanel";
import MakeOfferModal from "./MakeOfferModal";
import ErrorBoundary from "./ErrorBoundary";
import { CONTRACT, OPENSEA_ITEM, ETHERSCAN_TOKEN } from "../constants";
import { copyToClipboard, fulfillSeaportOrder, fetchTokenSalesHistory } from "../api";

const ComparableSales = lazy(() => import("./ComparableSales").catch(() => ({ default: () => null })));

function FairValueBadge({ nft, floorPrice }) {
  if (!nft?.rank || !floorPrice || floorPrice <= 0) return null;
  const supply = 20000;
  // Rarity multiplier: log-based scale capped at 5x floor to avoid absurd estimates
  const percentile = 1 - (nft.rank - 1) / supply; // 0..1, higher = rarer
  const multiplier = 1 + Math.log1p(percentile * 9) / Math.log(10) * 1.5; // ~1x to ~2.5x
  const fairValue = Math.min(floorPrice * multiplier, floorPrice * 5);
  const label = nft.price
    ? nft.price < fairValue * 0.85 ? "UNDERVALUED" : nft.price > fairValue * 1.15 ? "OVERVALUED" : "FAIR"
    : null;
  const color = label === "UNDERVALUED" ? "#4ade80" : label === "OVERVALUED" ? "#f87171" : "#fbbf24";

  return (
    <div style={{
      fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
      marginTop: 8, display: "flex", alignItems: "center", gap: 8,
    }}>
      <span>Est. Fair Value: {fairValue.toFixed(4)} ETH</span>
      {label && (
        <span style={{
          fontSize: 8, fontWeight: 700, color, background: `${color}15`,
          border: `1px solid ${color}30`, borderRadius: 3, padding: "1px 6px",
          letterSpacing: "0.06em",
        }}>{label}</span>
      )}
    </div>
  );
}

function PriceHistoryChart({ tokenId }) {
  const [sales, setSales] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchTokenSalesHistory(tokenId).then((data) => {
      if (!cancelled) setSales(data);
    });
    return () => { cancelled = true; };
  }, [tokenId]);

  if (!sales) return null;
  if (sales.length === 0) return (
    <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginTop: 8 }}>
      No sales history for this token
    </div>
  );

  const prices = sales.map(s => s.price);
  const maxP = Math.max(...prices);
  const minP = Math.min(...prices);
  const range = maxP - minP || 1;
  const w = 280, h = 80, pad = 4;

  const points = sales.map((s, i) => {
    const x = pad + (i / Math.max(sales.length - 1, 1)) * (w - pad * 2);
    const y = pad + (1 - (s.price - minP) / range) * (h - pad * 2);
    return `${x},${y}`;
  }).join(" ");

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", letterSpacing: "0.08em", marginBottom: 8 }}>
        PRICE HISTORY ({sales.length} sale{sales.length !== 1 ? "s" : ""})
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block", opacity: 0.8 }}>
        <polyline
          fill="none"
          stroke="#c8a850"
          strokeWidth="1.5"
          points={points}
        />
        {sales.map((s, i) => {
          const x = pad + (i / Math.max(sales.length - 1, 1)) * (w - pad * 2);
          const y = pad + (1 - (s.price - minP) / range) * (h - pad * 2);
          return <circle key={i} cx={x} cy={y} r="2.5" fill="#c8a850" opacity="0.7" />;
        })}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 4 }}>
        <span>{minP.toFixed(4)} ETH</span>
        <span>Avg: {(prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(4)} ETH</span>
        <span>{maxP.toFixed(4)} ETH</span>
      </div>
    </div>
  );
}

export default function Modal({ nft, onClose, onTheater, onShare, isFavorite, onToggleFavorite, wallet, onConnect, addToast, onViewProfile, floorPrice, allTokens }) {
  const [copied, setCopied] = useState(null);
  const [buying, setBuying] = useState(false);
  const [showOfferModal, setShowOfferModal] = useState(false);

  useEffect(() => {
    if (!nft) return;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [nft, onClose]);

  if (!nft) return null;

  const openSeaUrl = OPENSEA_ITEM(nft.id);

  const handleCopy = async (text, label) => {
    await copyToClipboard(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="modal-bg modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="NFT Detail">
      <div className="modal-content modal-enter" onClick={(e) => e.stopPropagation()}>
        {/* Image Side */}
        <div className="modal-image-side">
          <div className="modal-image-wrap">
            <NftImage nft={nft} large style={{ width: "100%", display: "block" }} />
          </div>
          {nft.rank && nft.rank <= 5000 && (
            <div className="modal-rank-badge">
              RANK #{nft.rank}
            </div>
          )}
          <button
            className={`modal-fav-btn ${isFavorite ? "active" : ""}`}
            onClick={() => onToggleFavorite(nft.id)}
            title={isFavorite ? "Remove from favorites" : "Add to favorites"}
            aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={isFavorite}
          >
            {isFavorite ? "\u2665" : "\u2661"}
          </button>
        </div>

        {/* Details Side */}
        <div className="modal-details">
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <h2 style={{ fontFamily: "var(--display)", fontSize: 26, fontWeight: 700, color: "#fff", letterSpacing: "-0.03em" }}>
                {nft.name}
              </h2>
              <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginTop: 6, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span
                  onClick={() => handleCopy(nft.id, "id")}
                  className="copyable"
                  title="Copy Token ID"
                >
                  Token #{nft.id} {copied === "id" ? "\u2713" : ""}
                </span>
                <span>{"\u00b7"} ERC-721</span>
                {nft.owner && (
                  <>
                    <span
                      onClick={() => handleCopy(nft.owner, "owner")}
                      className="copyable"
                      title="Copy owner address"
                    >
                      {"\u00b7"} {nft.owner.slice(0, 6)}...{nft.owner.slice(-4)} {copied === "owner" ? "\u2713" : ""}
                    </span>
                    {onViewProfile && (
                      <span
                        onClick={() => onViewProfile(nft.owner)}
                        className="copyable"
                        title="View on-chain profile"
                        style={{ color: "var(--naka-blue)" }}
                      >
                        {"\u00b7"} Profile
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {onShare && (
                <button
                  className="modal-close"
                  onClick={onShare}
                  title="Share Card"
                  aria-label="Generate shareable card"
                  style={{ fontSize: 14 }}
                >
                  {"\u{1F4E4}"}
                </button>
              )}
              {onTheater && (
                <button
                  className="modal-close"
                  onClick={onTheater}
                  title="Theater Mode"
                  aria-label="Open theater mode"
                  style={{ fontSize: 16 }}
                >
                  ⛶
                </button>
              )}
              <button
                className="modal-close"
                onClick={() => handleCopy(`${window.location.origin}/nft/${nft.id}`, "share")}
                title="Copy link"
                aria-label="Copy shareable link"
              >
                {copied === "share" ? "\u2713" : "\u{1F517}"}
              </button>
              <button className="modal-close" onClick={onClose} aria-label="Close modal">{"\u2715"}</button>
            </div>
          </div>

          {/* Price */}
          {nft.price && (
            <div className="price-box">
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", letterSpacing: "0.08em", marginBottom: 10 }}>
                CURRENT PRICE
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: "var(--display)", fontSize: 34, fontWeight: 700, color: "#fff" }}>
                  <Eth size={20} />{nft.price}
                </span>
              </div>
              {nft.lastSale && (
                <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-muted)", marginTop: 8 }}>
                  Last sale: {nft.lastSale} ETH
                </div>
              )}
            </div>
          )}

          {/* Fair Value Estimate */}
          <FairValueBadge nft={nft} floorPrice={floorPrice} />

          {/* Price History Chart */}
          <PriceHistoryChart tokenId={nft.id} />

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: 10 }}>
            {nft.orderHash && nft.price ? (
              <button
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={buying}
                aria-label="Buy this NFT"
                onClick={async () => {
                  if (!wallet) { onConnect?.(); return; }
                  setBuying(true);
                  try {
                    addToast?.(`Purchasing Nakamigos #${nft.id}...`, "info");
                    const result = await fulfillSeaportOrder(nft);
                    if (result.success) {
                      addToast?.(`Success! Bought #${nft.id}`, "success");
                      onClose();
                    } else if (result.error === "rejected") {
                      addToast?.("Transaction cancelled", "info");
                    } else if (result.error === "insufficient") {
                      addToast?.("Insufficient ETH balance", "error");
                    } else {
                      addToast?.(result.message || "Purchase failed", "error");
                    }
                  } catch {
                    addToast?.("Purchase failed — please try again", "error");
                  } finally {
                    setBuying(false);
                  }
                }}
              >
                {buying ? "Confirming..." : !wallet ? "Connect Wallet to Buy" : `Buy for ${nft.price.toFixed(4)} ETH`}
              </button>
            ) : (
              <button className="btn-primary" style={{ flex: 1 }} aria-label="Buy this NFT" onClick={() => window.open(openSeaUrl, "_blank", "noopener,noreferrer")}>
                Buy on OpenSea
              </button>
            )}
          </div>

          {/* Offers on this token */}
          <OfferPanel
            tokenId={nft.id}
            wallet={wallet}
            addToast={addToast}
            onMakeOffer={() => setShowOfferModal(true)}
            ownerAddress={nft?.owner}
          />

          {/* Comparable Sales */}
          {allTokens && allTokens.length > 0 && (
            <ErrorBoundary title="">
              <Suspense fallback={null}>
                <ComparableSales nft={nft} allTokens={allTokens} />
              </Suspense>
            </ErrorBoundary>
          )}

          {/* Traits */}
          {nft.attributes && nft.attributes.length > 0 && (
            <div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", letterSpacing: "0.08em", marginBottom: 10 }}>
                TRAITS ({nft.attributes.length})
              </div>
              <div className="traits-grid">
                {nft.attributes.map((attr, i) => (
                  <div key={attr.key || i} className="trait-cell">
                    <div className="trait-key">{attr.key}</div>
                    <div className="trait-value">{attr.value}</div>
                    {attr.count && (
                      <div className="trait-rarity">{attr.count.toLocaleString()} have this</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="meta-grid">
            {[
              ["TOKEN ID", `#${nft.id}`],
              ["CHAIN", "Ethereum"],
              ["STANDARD", "ERC-721"],
              ["CONTRACT", "0xd774...6c367"],
              ["CREATOR", "HiFo Labs"],
              ["SUPPLY", "20,000"],
            ].map(([k, v]) => (
              <div
                key={k}
                className={`meta-cell ${k === "CONTRACT" ? "copyable" : ""}`}
                onClick={k === "CONTRACT" ? () => handleCopy(CONTRACT, "contract") : undefined}
                title={k === "CONTRACT" ? "Copy full address" : undefined}
              >
                <div className="meta-label">{k} {k === "CONTRACT" && copied === "contract" ? "\u2713" : ""}</div>
                <div className="meta-value">{v}</div>
              </div>
            ))}
          </div>

          {/* External Links */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[
              ["OpenSea", openSeaUrl],
              ["Etherscan", ETHERSCAN_TOKEN(nft.id)],
            ].map(([label, url]) => (
              <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="ext-link">
                {label} {"\u2197"}
              </a>
            ))}
          </div>
        </div>
      </div>

      {showOfferModal && (
        <MakeOfferModal
          nft={nft}
          onClose={() => setShowOfferModal(false)}
          wallet={wallet}
          onConnect={onConnect}
          addToast={addToast}
        />
      )}
    </div>
  );
}
