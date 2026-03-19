import { useState, useEffect } from "react";
import { Eth } from "./Icons";
import { fetchTraitOffers } from "../api-offers";

export default function TraitBidPanel({ traitKey, traitValue, matchCount, wallet, onConnect, addToast, onMakeOffer }) {
  const [traitOffers, setTraitOffers] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchTraitOffers().then((data) => {
      setTraitOffers(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const offerData = traitOffers?.[traitKey]?.[traitValue];
  const bestPrice = offerData?.price?.value
    ? parseFloat(offerData.price.value) / 1e18
    : null;
  const offerCount = offerData?.count || 0;

  return (
    <div style={{
      background: "rgba(111,168,220,0.03)", border: "1px solid rgba(111,168,220,0.08)",
      borderRadius: 10, padding: "14px 16px", marginBottom: 16,
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 10,
      }}>
        <div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--naka-blue)", letterSpacing: "0.08em" }}>
            TRAIT OFFERS
          </div>
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginTop: 2 }}>
            {matchCount} NFTs have this trait
          </div>
        </div>
        <button
          onClick={() => onMakeOffer({ key: traitKey, value: traitValue })}
          className="btn-primary"
          style={{ fontSize: 10, padding: "6px 14px" }}
        >
          {wallet ? "Bid on Trait" : "Connect & Bid"}
        </button>
      </div>

      {loading ? (
        <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)" }}>
          Loading trait offers...
        </div>
      ) : bestPrice ? (
        <div style={{
          display: "flex", gap: 16, alignItems: "center",
        }}>
          <div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>BEST OFFER</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 16, fontWeight: 600, color: "var(--gold)", marginTop: 2 }}>
              <Eth size={11} /> {bestPrice.toFixed(4)}
            </div>
          </div>
          <div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>TOTAL OFFERS</div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 14, color: "var(--text)", marginTop: 2 }}>
              {offerCount}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)" }}>
          No trait offers yet. Place the first bid!
        </div>
      )}
    </div>
  );
}
