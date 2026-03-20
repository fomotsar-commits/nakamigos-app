import { useState, useEffect, useCallback } from "react";
import { Eth } from "./Icons";
import { fetchTokenOffers, fetchBestOffer, acceptOffer } from "../api-offers";

export default function OfferPanel({ tokenId, wallet, addToast, onMakeOffer, ownerAddress }) {
  const [offers, setOffers] = useState([]);
  const [bestOffer, setBestOffer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(null);

  useEffect(() => {
    if (!tokenId) return;
    setLoading(true);
    Promise.all([
      fetchTokenOffers(tokenId),
      fetchBestOffer(tokenId),
    ]).then(([allOffers, best]) => {
      setOffers(allOffers);
      setBestOffer(best);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [tokenId]);

  const handleAccept = useCallback(async (offer) => {
    if (!wallet) return;
    setAccepting(offer.orderHash);
    try {
      addToast?.("Accepting offer...", "info");
      const result = await acceptOffer(offer);
      if (result.success) {
        addToast?.(`Offer accepted! tx: ${result.hash.slice(0, 10)}...`, "success");
      } else if (result.error === "rejected") {
        addToast?.("Transaction cancelled", "info");
      } else {
        addToast?.(result.message || "Failed to accept offer", "error");
      }
    } catch {
      addToast?.("Failed to accept offer — please try again", "error");
    } finally {
      setAccepting(null);
    }
  }, [wallet, addToast]);

  const timeLeft = (expiry) => {
    if (!expiry) return "";
    const diff = expiry.getTime() - Date.now();
    if (diff <= 0) return "Expired";
    const hours = Math.floor(diff / 3600000);
    if (hours >= 24) return `${Math.floor(hours / 24)}d left`;
    if (hours > 0) return `${hours}h left`;
    return `${Math.floor(diff / 60000)}m left`;
  };

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 10,
      }}>
        <div style={{
          fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
          letterSpacing: "0.08em",
        }}>
          OFFERS
        </div>
        <button
          onClick={onMakeOffer}
          style={{
            fontFamily: "var(--mono)", fontSize: 10, color: "var(--naka-blue)",
            background: "rgba(111,168,220,0.08)", border: "1px solid rgba(111,168,220,0.15)",
            borderRadius: 6, padding: "4px 10px", cursor: "pointer",
          }}
        >
          + Make Offer
        </button>
      </div>

      {/* Best offer highlight */}
      {bestOffer && (
        <div style={{
          background: "rgba(74,222,128,0.04)", border: "1px solid rgba(74,222,128,0.12)",
          borderRadius: 8, padding: "10px 14px", marginBottom: 10,
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--green)", letterSpacing: "0.06em" }}>
              BEST OFFER
            </div>
            <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 600, color: "var(--text)", marginTop: 2 }}>
              <Eth size={12} /> {bestOffer.price.toFixed(4)}
            </div>
          </div>
          {wallet && ownerAddress?.toLowerCase() === wallet?.toLowerCase() && bestOffer.maker?.toLowerCase() !== wallet?.toLowerCase() && (
            <button
              className="btn-primary"
              style={{ fontSize: 10, padding: "6px 14px" }}
              disabled={accepting === bestOffer.orderHash}
              onClick={() => handleAccept(bestOffer)}
            >
              {accepting === bestOffer.orderHash ? "Accepting..." : "Accept"}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-muted)", padding: "8px 0" }}>
          Loading offers...
        </div>
      ) : offers.length === 0 && !bestOffer ? (
        <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-muted)", padding: "8px 0" }}>
          No offers yet. Be the first!
        </div>
      ) : (
        <div style={{ maxHeight: 200, overflowY: "auto" }}>
          {offers.filter(o => !o.expiry || o.expiry.getTime() > Date.now()).map((offer, i) => (
            <div
              key={offer.orderHash || i}
              style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "8px 10px", borderBottom: "1px solid var(--border)",
              }}
            >
              <div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text)" }}>
                  <Eth size={10} /> {offer.price.toFixed(4)}
                </div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>
                  {offer.maker ? `${offer.maker.slice(0, 6)}...${offer.maker.slice(-4)}` : ""}
                  {offer.expiry ? ` \u00b7 ${timeLeft(offer.expiry)}` : ""}
                </div>
              </div>
              {wallet && ownerAddress?.toLowerCase() === wallet?.toLowerCase() && offer.maker?.toLowerCase() !== wallet?.toLowerCase() && (
                <button
                  style={{
                    fontFamily: "var(--mono)", fontSize: 9, color: "var(--green)",
                    background: "rgba(74,222,128,0.06)", border: "1px solid rgba(74,222,128,0.12)",
                    borderRadius: 4, padding: "3px 8px", cursor: "pointer",
                  }}
                  disabled={accepting === offer.orderHash}
                  onClick={() => handleAccept(offer)}
                >
                  {accepting === offer.orderHash ? "..." : "Accept"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
