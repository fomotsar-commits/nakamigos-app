import { useState, useEffect, useCallback, useMemo } from "react";
import { fetchWalletNfts, shortenAddress } from "../api";
import { fetchMyListings, cancelOrder } from "../api-offers";
import { Eth } from "./Icons";
import Card from "./Card";
import Skeleton from "./Skeleton";

function timeLeft(expiry) {
  if (!expiry) return "";
  const diff = (expiry instanceof Date ? expiry : new Date(expiry)).getTime() - Date.now();
  if (diff <= 0) return "Expired";
  const hours = Math.floor(diff / 3600000);
  if (hours >= 24) return `${Math.floor(hours / 24)}d left`;
  if (hours > 0) return `${hours}h left`;
  return `${Math.floor(diff / 60000)}m left`;
}

export default function MyCollection({ wallet, onPick, onConnect, addToast }) {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [listings, setListings] = useState([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [cancelling, setCancelling] = useState(null);

  // Map of tokenId -> listing
  const listingMap = useMemo(() => {
    const map = new Map();
    for (const l of listings) map.set(String(l.tokenId), l);
    return map;
  }, [listings]);

  useEffect(() => {
    if (!wallet) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    fetchWalletNfts(wallet).then((data) => {
      if (!mounted) return;
      setTokens(data.tokens);
      setTotalCount(data.totalCount);
      setLoading(false);
    }).catch((err) => {
      if (!mounted) return;
      console.warn("MyCollection fetch error:", err.message);
      setError("Failed to load your collection. Please try again.");
      setLoading(false);
    });

    // Fetch active listings for this wallet
    setLoadingListings(true);
    fetchMyListings(wallet).then((data) => {
      if (!mounted) return;
      setListings(data);
      setLoadingListings(false);
    }).catch(() => {
      if (!mounted) return;
      setLoadingListings(false);
    });

    return () => { mounted = false; };
  }, [wallet]);

  const handleCancelListing = useCallback(async (listing) => {
    setCancelling(listing.orderHash);
    addToast?.("Cancelling listing...", "info");

    const result = await cancelOrder(listing);

    if (result.success) {
      addToast?.(`Listing cancelled! tx: ${result.hash.slice(0, 10)}...`, "success");
      setListings((prev) => prev.filter((l) => l.orderHash !== listing.orderHash));
    } else if (result.error === "rejected") {
      addToast?.("Transaction cancelled", "info");
    } else {
      addToast?.(result.message || "Failed to cancel listing", "error");
    }
    setCancelling(null);
  }, [addToast]);

  if (!wallet) {
    return (
      <section className="my-collection-section">
        <div className="my-collection-empty">
          <div className="my-collection-empty-icon">N</div>
          <h2>Connect Your Wallet</h2>
          <p>Connect your wallet to view your Nakamigos collection.</p>
          <button className="btn-primary" onClick={onConnect} style={{ marginTop: 16, padding: "12px 32px" }}>
            Connect Wallet
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="my-collection-section">
      <div className="my-collection-header">
        <div>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: 28, fontWeight: 600, color: "var(--text)" }}>
            My Collection
          </h2>
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
            {shortenAddress(wallet)} {"\u00b7"} {totalCount} Nakamigos owned
            {listings.length > 0 && (
              <span style={{ color: "var(--naka-gold, #d4a843)", marginLeft: 8 }}>
                {"\u00b7"} {listings.length} listed
              </span>
            )}
          </div>
        </div>
        {totalCount > 0 && (
          <div className="my-collection-value">
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", letterSpacing: "0.08em" }}>COLLECTION</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 20, fontWeight: 700, color: "#c8a850" }}>
              {totalCount} <span style={{ fontSize: 12, fontWeight: 400, color: "var(--text-dim)" }}>NFTs</span>
            </div>
          </div>
        )}
      </div>

      {/* Active Listings Banner */}
      {listings.length > 0 && (
        <div style={{
          margin: "0 32px 16px", padding: "14px 18px",
          background: "rgba(212,168,67,0.06)", border: "1px solid rgba(212,168,67,0.15)",
          borderRadius: 10,
        }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--naka-gold, #d4a843)", letterSpacing: "0.06em", marginBottom: 10 }}>
            ACTIVE LISTINGS
          </div>
          {listings.map((listing) => {
            const token = tokens.find(t => String(t.id) === String(listing.tokenId));
            return (
              <div key={listing.orderHash} style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "8px 0",
                borderBottom: "1px solid rgba(212,168,67,0.08)",
              }}>
                <div style={{ fontFamily: "var(--display)", fontSize: 13, color: "var(--text)", flex: 1 }}>
                  {token?.name || `#${listing.tokenId}`}
                </div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text)", display: "flex", alignItems: "center", gap: 3 }}>
                  <Eth size={10} /> {listing.price.toFixed(4)}
                </div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>
                  {timeLeft(listing.expiry)}
                </div>
                <button
                  onClick={() => handleCancelListing(listing)}
                  disabled={cancelling === listing.orderHash}
                  style={{
                    fontFamily: "var(--mono)", fontSize: 9, color: "#f87171",
                    background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.15)",
                    borderRadius: 5, padding: "5px 12px", cursor: "pointer", whiteSpace: "nowrap",
                  }}
                >
                  {cancelling === listing.orderHash ? "..." : "Cancel"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div className="error-banner" style={{ margin: "0 32px 16px" }}>
          <span>{error}</span>
          <button onClick={() => { setError(null); setLoading(true); fetchWalletNfts(wallet).then((data) => { setTokens(data.tokens); setTotalCount(data.totalCount); setLoading(false); }).catch(() => { setError("Failed to load. Please try again."); setLoading(false); }); }}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="gallery-grid gallery" style={{ padding: "0 32px 40px" }}>
          <Skeleton count={8} view="gallery" />
        </div>
      ) : tokens.length === 0 ? (
        <div className="my-collection-empty" style={{ paddingTop: 40 }}>
          <div className="my-collection-empty-icon">0</div>
          <h3 style={{ fontFamily: "var(--display)", fontSize: 16, color: "var(--text-dim)", fontWeight: 500 }}>
            No Nakamigos Found
          </h3>
          <p style={{ fontFamily: "var(--display)", fontSize: 13, color: "var(--text-dim)", marginTop: 8 }}>
            This wallet doesn't hold any Nakamigos NFTs.
          </p>
          <a
            href="https://opensea.io/collection/nakamigos"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
            style={{ marginTop: 16, padding: "10px 24px", display: "inline-block", textDecoration: "none" }}
          >
            Browse on OpenSea
          </a>
        </div>
      ) : (
        <div className="gallery-grid gallery" style={{ padding: "0 32px 40px" }}>
          {tokens.map((nft, i) => (
            <Card
              key={nft.id}
              nft={nft}
              idx={i}
              onPick={onPick}
              view="gallery"
              listingPrice={listingMap.get(String(nft.id))?.price}
            />
          ))}
        </div>
      )}
    </section>
  );
}
