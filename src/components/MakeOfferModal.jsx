import { useState, useEffect, useCallback } from "react";
import { Eth } from "./Icons";
import { getProvider } from "../api";
import { getWethBalance, getEthBalance, formatEth } from "../lib/weth";
import { createItemOffer, createTraitOffer, createCollectionOffer } from "../api-offers";

const EXPIRATION_OPTIONS = [
  { label: "1 hour", hours: 1 },
  { label: "6 hours", hours: 6 },
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "30 days", hours: 720 },
];

export default function MakeOfferModal({ nft, trait, collection, onClose, wallet, onConnect, addToast }) {
  const [price, setPrice] = useState("");
  const [expiration, setExpiration] = useState(168);
  const [step, setStep] = useState("input"); // input | submitting | done
  const [stepLabel, setStepLabel] = useState("");
  const [wethBal, setWethBal] = useState(null);
  const [ethBal, setEthBal] = useState(null);

  const isTraitOffer = !!trait;
  const isCollectionOffer = !!collection;
  const title = isCollectionOffer
    ? "Collection Offer on Nakamigos"
    : isTraitOffer
      ? `Offer on ${trait.key}: ${trait.value}`
      : `Make Offer on #${nft?.id}`;

  const typeLabel = isCollectionOffer
    ? "COLLECTION OFFER"
    : isTraitOffer
      ? "TRAIT OFFER"
      : "MAKE OFFER";

  // Load balances
  useEffect(() => {
    if (!wallet) return;
    let cancelled = false;
    Promise.all([getWethBalance(wallet), getEthBalance(wallet)])
      .then(([w, e]) => {
        if (!cancelled) { setWethBal(w); setEthBal(e); }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [wallet]);

  const handleSubmit = useCallback(async () => {
    if (!wallet) { onConnect?.(); return; }
    const priceNum = parseFloat(price);
    if (!priceNum || priceNum <= 0) { addToast?.("Enter a valid price", "error"); return; }

    setStep("submitting");
    setStepLabel("Checking WETH balance...");

    let result;

    try {
      if (isCollectionOffer) {
        result = await createCollectionOffer({
          priceEth: priceNum,
          expirationHours: expiration,
        });
      } else if (isTraitOffer) {
        result = await createTraitOffer({
          traitType: trait.key,
          traitValue: trait.value,
          priceEth: priceNum,
          expirationHours: expiration,
        });
      } else {
        result = await createItemOffer({
          tokenId: nft.id,
          priceEth: priceNum,
          expirationHours: expiration,
        });
      }
    } catch (err) {
      setStep("input");
      addToast?.(err.message || "Offer failed", "error");
      return;
    }

    if (result.success) {
      setStep("done");
      if (isCollectionOffer) {
        addToast?.(`Collection offer placed: ${priceNum} WETH for any Nakamigos`, "success");
      } else if (isTraitOffer) {
        addToast?.(`Trait offer placed: ${priceNum} WETH for any ${trait.key}: ${trait.value}`, "success");
      } else {
        addToast?.(`Offer placed on #${nft.id} for ${priceNum} WETH`, "success");
      }
    } else if (result.error === "rejected") {
      setStep("input");
      addToast?.("Offer cancelled", "info");
    } else {
      setStep("input");
      addToast?.(result.message || "Offer failed", "error");
    }
  }, [wallet, onConnect, price, expiration, nft, trait, isTraitOffer, isCollectionOffer, addToast]);

  // Close on Escape — stopImmediatePropagation prevents parent modal from also closing
  useEffect(() => {
    const h = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const infoText = isCollectionOffer
    ? "This offer applies to ANY Nakamigos NFT. The first owner to accept will fulfill the order. Uses WETH."
    : isTraitOffer
      ? "This offer applies to ANY Nakamigos with this trait. The first owner to accept will fulfill the order."
      : "Offers use WETH (Wrapped ETH). If you don't have enough WETH, your ETH will be automatically wrapped.";

  return (
    <div className="modal-bg" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="offer-modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--card)", border: "1px solid var(--border)",
          borderRadius: 14, maxWidth: 420, width: "90%", margin: "auto",
          padding: "28px 24px", position: "relative",
        }}
      >
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: 12, right: 14, background: "none",
            border: "none", color: "var(--text-dim)", fontSize: 18, cursor: "pointer",
          }}
        >{"\u2715"}</button>

        <div style={{
          fontFamily: "var(--pixel)", fontSize: 10, color: "var(--naka-blue)",
          letterSpacing: "0.1em", marginBottom: 6,
        }}>
          {typeLabel}
        </div>
        <div style={{
          fontFamily: "var(--display)", fontSize: 18, fontWeight: 600,
          color: "var(--text)", marginBottom: 20,
        }}>
          {title}
        </div>

        {step === "done" ? (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>{"\u2705"}</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 16, color: "var(--green)", marginBottom: 8 }}>
              Offer Submitted!
            </div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
              Your offer is now live on OpenSea.
            </div>
            <button className="btn-primary" style={{ marginTop: 18, width: "100%" }} onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            {/* Balances */}
            {wallet && (
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18,
              }}>
                <div style={{
                  background: "rgba(111,168,220,0.04)", border: "1px solid rgba(111,168,220,0.1)",
                  borderRadius: 8, padding: "10px 12px",
                }}>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", letterSpacing: "0.06em" }}>ETH BALANCE</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 13, color: "var(--text)", marginTop: 4 }}>
                    {ethBal !== null ? formatEth(ethBal) : "..."}
                  </div>
                </div>
                <div style={{
                  background: "rgba(111,168,220,0.04)", border: "1px solid rgba(111,168,220,0.1)",
                  borderRadius: 8, padding: "10px 12px",
                }}>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", letterSpacing: "0.06em" }}>WETH BALANCE</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 13, color: "var(--text)", marginTop: 4 }}>
                    {wethBal !== null ? formatEth(wethBal) : "..."}
                  </div>
                </div>
              </div>
            )}

            {/* Price input */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                OFFER PRICE (WETH)
              </label>
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                background: "rgba(0,0,0,0.3)", border: "1px solid var(--border)",
                borderRadius: 8, padding: "10px 14px",
              }}>
                <Eth size={14} />
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder="0.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={step === "submitting"}
                  style={{
                    flex: 1, background: "transparent", border: "none", outline: "none",
                    fontFamily: "var(--mono)", fontSize: 16, color: "var(--text)",
                  }}
                />
                <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>WETH</span>
              </div>
              {price && wethBal !== null && parseFloat(price) > 0 && (
                <div style={{
                  fontFamily: "var(--mono)", fontSize: 10, marginTop: 6,
                  color: BigInt(Math.floor(parseFloat(price) * 1e18)) > wethBal
                    ? "var(--red, #e74c3c)"
                    : "var(--green)",
                }}>
                  {BigInt(Math.floor(parseFloat(price) * 1e18)) > wethBal
                    ? "ETH will be auto-wrapped to WETH during submission"
                    : "Sufficient WETH balance"
                  }
                </div>
              )}
            </div>

            {/* Expiration */}
            <div style={{ marginBottom: 20 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                EXPIRATION
              </label>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {EXPIRATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.hours}
                    onClick={() => setExpiration(opt.hours)}
                    disabled={step === "submitting"}
                    style={{
                      padding: "6px 12px", borderRadius: 6,
                      fontFamily: "var(--mono)", fontSize: 10,
                      border: expiration === opt.hours
                        ? "1px solid var(--naka-blue)"
                        : "1px solid var(--border)",
                      background: expiration === opt.hours
                        ? "rgba(111,168,220,0.1)"
                        : "rgba(0,0,0,0.2)",
                      color: expiration === opt.hours ? "var(--naka-blue)" : "var(--text-dim)",
                      cursor: step === "submitting" ? "wait" : "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Info about offers */}
            <div style={{
              fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)",
              marginBottom: 18, lineHeight: 1.6,
            }}>
              {infoText}
            </div>

            {/* Submit */}
            <button
              className="btn-primary"
              style={{ width: "100%", textAlign: "center", fontSize: 12 }}
              disabled={step === "submitting"}
              onClick={handleSubmit}
            >
              {step === "submitting"
                ? stepLabel || "Processing..."
                : !wallet
                  ? "Connect Wallet"
                  : price
                    ? `Place ${price} WETH ${isCollectionOffer ? "Collection " : ""}Offer`
                    : "Enter a Price"
              }
            </button>
          </>
        )}
      </div>
    </div>
  );
}
