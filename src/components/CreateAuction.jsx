import { useState, useEffect, useCallback } from "react";
import { Eth } from "./Icons";
import { getProvider } from "../api";
import { CONTRACT, SEAPORT_ADDRESS, OPENSEA_FEE_RECIPIENT, OPENSEA_FEE_BPS, PLATFORM_FEE_RECIPIENT, PLATFORM_FEE_BPS } from "../constants";

const OPENSEA_KEY = import.meta.env.VITE_OPENSEA_API_KEY || "";

function osHeaders() {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(OPENSEA_KEY ? { "x-api-key": OPENSEA_KEY } : {}),
  };
}

const DURATION_OPTIONS = [
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
];

const CONDUIT_KEY = "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000";
const CONDUIT_ADDRESS = "0x1E0049783F008A0085193E00003D00cd54003c71";

export default function CreateAuction({ nft, onClose, wallet, onConnect, addToast }) {
  const [startingPrice, setStartingPrice] = useState("");
  const [showReserve, setShowReserve] = useState(false);
  const [reservePrice, setReservePrice] = useState("");
  const [duration, setDuration] = useState(168);
  const [step, setStep] = useState("input"); // input | approving | signing | posting | done
  const [stepLabel, setStepLabel] = useState("");

  // Close on Escape
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const startNum = parseFloat(startingPrice);
  const reserveNum = parseFloat(reservePrice);
  const isValidStart = startNum > 0 && isFinite(startNum);
  const isValidReserve = !showReserve || (reserveNum >= startNum && isFinite(reserveNum));
  const isValid = isValidStart && isValidReserve;

  // The effective listing price is reserve (if set) or starting price
  const listingPrice = showReserve && reserveNum > 0 ? reserveNum : startNum;

  // Fee breakdown (based on listing price)
  const osFeePercent = OPENSEA_FEE_BPS / 100;
  const osFeeEth = isValidStart ? (listingPrice * OPENSEA_FEE_BPS) / 10000 : 0;
  const platformFeePercent = PLATFORM_FEE_BPS / 100;
  const platformFeeEth = isValidStart ? (listingPrice * PLATFORM_FEE_BPS) / 10000 : 0;
  const hasPlatformFee = PLATFORM_FEE_BPS > 0 && PLATFORM_FEE_RECIPIENT !== "0x0000000000000000000000000000000000000000";
  const totalFeeEth = osFeeEth + (hasPlatformFee ? platformFeeEth : 0);
  const sellerReceives = isValidStart ? listingPrice - totalFeeEth : 0;

  const isSubmitting = step === "approving" || step === "signing" || step === "posting";

  const handleSubmit = useCallback(async () => {
    if (!wallet) { onConnect?.(); return; }
    if (!isValidStart) { addToast?.("Enter a valid starting price", "error"); return; }
    if (showReserve && reserveNum > 0 && reserveNum < startNum) {
      addToast?.("Reserve price must be >= starting price", "error");
      return;
    }

    try {
      const { ethers } = await import("ethers");
      const provider = getProvider();
      if (!provider) { addToast?.("MetaMask not found", "error"); return; }

      const browserProvider = new ethers.BrowserProvider(provider);
      const signer = await browserProvider.getSigner();
      const sellerAddress = await signer.getAddress();

      // Use reserve as the listing start amount, starting price as end amount (descending dutch auction)
      const effectiveReserve = showReserve && reserveNum > 0 ? reserveNum : startNum;
      const reserveWei = ethers.parseEther(String(effectiveReserve));
      const startWei = ethers.parseEther(String(startNum));

      // Step 1: Check NFT approval for Seaport conduit
      setStep("approving");
      setStepLabel("Approving NFT...");

      const erc721ABI = [
        "function isApprovedForAll(address owner, address operator) view returns (bool)",
        "function setApprovalForAll(address operator, bool approved)",
      ];
      const nftContract = new ethers.Contract(CONTRACT, erc721ABI, signer);
      const isApproved = await nftContract.isApprovedForAll(sellerAddress, CONDUIT_ADDRESS);

      if (!isApproved) {
        const approveTx = await nftContract.setApprovalForAll(CONDUIT_ADDRESS, true);
        await approveTx.wait();
      }

      // Step 2: Build Seaport order
      setStep("signing");
      setStepLabel("Signing order...");

      const now = Math.floor(Date.now() / 1000);
      const endTime = now + duration * 3600;

      // Fees computed on the reserve (start) amount
      const osFeeReserve = (reserveWei * BigInt(OPENSEA_FEE_BPS)) / 10000n;
      const platFeeReserve = (reserveWei * BigInt(PLATFORM_FEE_BPS)) / 10000n;
      const platFeeActive = PLATFORM_FEE_BPS > 0 && PLATFORM_FEE_RECIPIENT !== "0x0000000000000000000000000000000000000000";
      const sellerAmountReserve = reserveWei - osFeeReserve - (platFeeActive ? platFeeReserve : 0n);

      // Fees computed on the starting (end) amount
      const osFeeStart = (startWei * BigInt(OPENSEA_FEE_BPS)) / 10000n;
      const platFeeStart = (startWei * BigInt(PLATFORM_FEE_BPS)) / 10000n;
      const sellerAmountStart = startWei - osFeeStart - (platFeeActive ? platFeeStart : 0n);

      const consideration = [
        {
          itemType: 0, // ETH
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: sellerAmountReserve.toString(),
          endAmount: sellerAmountStart.toString(),
          recipient: sellerAddress,
        },
        {
          itemType: 0, // ETH - OpenSea fee
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: osFeeReserve.toString(),
          endAmount: osFeeStart.toString(),
          recipient: OPENSEA_FEE_RECIPIENT,
        },
      ];

      if (platFeeActive) {
        consideration.push({
          itemType: 0, // ETH - Platform fee
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: platFeeReserve.toString(),
          endAmount: platFeeStart.toString(),
          recipient: PLATFORM_FEE_RECIPIENT,
        });
      }

      const orderParameters = {
        offerer: sellerAddress,
        zone: "0x0000000000000000000000000000000000000000",
        offer: [{
          itemType: 2, // ERC721
          token: CONTRACT,
          identifierOrCriteria: String(nft.id),
          startAmount: "1",
          endAmount: "1",
        }],
        consideration,
        orderType: 0, // FULL_OPEN
        startTime: String(now),
        endTime: String(endTime),
        zoneHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
        salt: ethers.hexlify(ethers.randomBytes(32)),
        conduitKey: CONDUIT_KEY,
        totalOriginalConsiderationItems: consideration.length,
      };

      // Step 3: Get counter from Seaport contract
      const seaportABI = ["function getCounter(address) view returns (uint256)"];
      const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, browserProvider);
      const counter = await seaport.getCounter(sellerAddress);

      // Step 4: Sign EIP-712
      const domain = {
        name: "Seaport",
        version: "1.6",
        chainId: 1,
        verifyingContract: SEAPORT_ADDRESS,
      };

      const types = {
        OrderComponents: [
          { name: "offerer", type: "address" },
          { name: "zone", type: "address" },
          { name: "offer", type: "OfferItem[]" },
          { name: "consideration", type: "ConsiderationItem[]" },
          { name: "orderType", type: "uint8" },
          { name: "startTime", type: "uint256" },
          { name: "endTime", type: "uint256" },
          { name: "zoneHash", type: "bytes32" },
          { name: "salt", type: "uint256" },
          { name: "conduitKey", type: "bytes32" },
          { name: "counter", type: "uint256" },
        ],
        OfferItem: [
          { name: "itemType", type: "uint8" },
          { name: "token", type: "address" },
          { name: "identifierOrCriteria", type: "uint256" },
          { name: "startAmount", type: "uint256" },
          { name: "endAmount", type: "uint256" },
        ],
        ConsiderationItem: [
          { name: "itemType", type: "uint8" },
          { name: "token", type: "address" },
          { name: "identifierOrCriteria", type: "uint256" },
          { name: "startAmount", type: "uint256" },
          { name: "endAmount", type: "uint256" },
          { name: "recipient", type: "address" },
        ],
      };

      const signData = { ...orderParameters, counter: counter.toString() };
      const signature = await signer.signTypedData(domain, types, signData);

      // Step 5: POST to OpenSea
      setStep("posting");
      setStepLabel("Posting auction...");

      const postRes = await fetch(
        `https://api.opensea.io/api/v2/orders/ethereum/seaport/listings`,
        {
          method: "POST",
          headers: osHeaders(),
          body: JSON.stringify({
            parameters: {
              ...orderParameters,
              totalOriginalConsiderationItems: orderParameters.consideration.length,
            },
            signature,
            protocol_address: SEAPORT_ADDRESS,
          }),
        },
      );

      if (!postRes.ok) {
        const errBody = await postRes.text();
        console.error("OpenSea auction POST failed:", postRes.status, errBody);
        addToast?.(`OpenSea rejected the auction (${postRes.status})`, "error");
        setStep("input");
        return;
      }

      setStep("done");
      setStepLabel("Auction created!");
      addToast?.(`Auction created for #${nft.id} starting at ${startNum} ETH`, "success");
    } catch (err) {
      if (err.code === 4001 || err.code === "ACTION_REJECTED") {
        setStep("input");
        addToast?.("Auction cancelled", "info");
        return;
      }
      console.error("Create auction error:", err);
      setStep("input");
      addToast?.(err.shortMessage || err.message || "Failed to create auction", "error");
    }
  }, [wallet, onConnect, startingPrice, startNum, reservePrice, reserveNum, showReserve, isValidStart, duration, nft, addToast]);

  // Step indicator dots
  const steps = ["approving", "signing", "posting", "done"];
  const currentStepIndex = steps.indexOf(step);

  const durationLabel = DURATION_OPTIONS.find((o) => o.hours === duration)?.label || `${duration}h`;

  return (
    <div className="modal-bg" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--card)", border: "1px solid var(--border)",
          borderRadius: 14, maxWidth: 420, width: "90%", margin: "auto",
          padding: "28px 24px", position: "relative",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: 12, right: 14, background: "none",
            border: "none", color: "var(--text-dim)", fontSize: 18, cursor: "pointer",
          }}
        >{"\u2715"}</button>

        {/* Type label */}
        <div style={{
          fontFamily: "var(--pixel)", fontSize: 10, color: "var(--gold, #c8a850)",
          letterSpacing: "0.1em", marginBottom: 6,
        }}>
          ENGLISH AUCTION
        </div>

        {/* Title */}
        <div style={{
          fontFamily: "var(--display)", fontSize: 18, fontWeight: 600,
          color: "var(--text)", marginBottom: 16,
        }}>
          Auction #{nft?.id}
        </div>

        {step === "done" ? (
          /* ═══ SUCCESS STATE ═══ */
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{
              width: 56, height: 56, borderRadius: "50%",
              background: "rgba(46,204,113,0.12)", border: "2px solid var(--green)",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 16px",
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div style={{ fontFamily: "var(--display)", fontSize: 16, color: "var(--green)", marginBottom: 8 }}>
              Auction Created!
            </div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>
              #{nft?.id} is now up for auction on OpenSea.
            </div>
            <div style={{
              background: "rgba(0,0,0,0.2)", borderRadius: 8, padding: "10px 12px",
              marginTop: 12, marginBottom: 4, border: "1px solid var(--border)",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Starting price</span>
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text)" }}>{startNum} ETH</span>
              </div>
              {showReserve && reserveNum > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Reserve price</span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text)" }}>{reserveNum} ETH</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Duration</span>
                <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text)" }}>{durationLabel}</span>
              </div>
            </div>
            <button className="btn-primary" style={{ marginTop: 18, width: "100%" }} onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            {/* ═══ NFT PREVIEW ═══ */}
            <div style={{
              display: "flex", alignItems: "center", gap: 14, marginBottom: 20,
              background: "rgba(0,0,0,0.2)", borderRadius: 10, padding: 12,
              border: "1px solid var(--border)",
            }}>
              {nft?.image && (
                <img
                  src={nft.image}
                  alt={nft.name || `#${nft.id}`}
                  style={{ width: 64, height: 64, borderRadius: 8, objectFit: "cover" }}
                />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--display)", fontSize: 14, color: "var(--text)", fontWeight: 600 }}>
                  {nft?.name || `Nakamigos #${nft?.id}`}
                </div>
                {nft?.rank && (
                  <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", marginTop: 3 }}>
                    Rank #{nft.rank}
                  </div>
                )}
              </div>
            </div>

            {/* ═══ STARTING PRICE INPUT ═══ */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                STARTING PRICE (ETH)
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
                  value={startingPrice}
                  onChange={(e) => setStartingPrice(e.target.value)}
                  disabled={isSubmitting}
                  style={{
                    flex: 1, background: "transparent", border: "none", outline: "none",
                    fontFamily: "var(--mono)", fontSize: 16, color: "var(--text)",
                  }}
                />
                <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>ETH</span>
              </div>
            </div>

            {/* ═══ RESERVE PRICE TOGGLE + INPUT ═══ */}
            <div style={{ marginBottom: 16 }}>
              <div
                onClick={() => { if (!isSubmitting) setShowReserve(!showReserve); }}
                style={{
                  display: "flex", alignItems: "center", gap: 8, cursor: isSubmitting ? "wait" : "pointer",
                  fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                  marginBottom: showReserve ? 8 : 0,
                }}
              >
                <div style={{
                  width: 32, height: 18, borderRadius: 9,
                  background: showReserve ? "var(--gold, #c8a850)" : "rgba(255,255,255,0.08)",
                  border: showReserve ? "1px solid var(--gold, #c8a850)" : "1px solid var(--border)",
                  position: "relative", transition: "background 0.2s",
                }}>
                  <div style={{
                    width: 12, height: 12, borderRadius: "50%",
                    background: showReserve ? "#fff" : "var(--text-dim)",
                    position: "absolute", top: 2,
                    left: showReserve ? 17 : 2,
                    transition: "left 0.2s",
                  }} />
                </div>
                RESERVE PRICE (OPTIONAL)
              </div>
              {showReserve && (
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
                    value={reservePrice}
                    onChange={(e) => setReservePrice(e.target.value)}
                    disabled={isSubmitting}
                    style={{
                      flex: 1, background: "transparent", border: "none", outline: "none",
                      fontFamily: "var(--mono)", fontSize: 16, color: "var(--text)",
                    }}
                  />
                  <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>ETH</span>
                </div>
              )}
              {showReserve && isValidStart && reserveNum > 0 && reserveNum < startNum && (
                <div style={{
                  fontFamily: "var(--mono)", fontSize: 10, color: "#e74c3c",
                  marginTop: 4,
                }}>
                  Reserve must be &gt;= starting price
                </div>
              )}
            </div>

            {/* ═══ DURATION SELECTOR ═══ */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                DURATION
              </label>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.hours}
                    onClick={() => setDuration(opt.hours)}
                    disabled={isSubmitting}
                    style={{
                      padding: "6px 12px", borderRadius: 6,
                      fontFamily: "var(--mono)", fontSize: 10,
                      border: duration === opt.hours
                        ? "1px solid var(--gold, #c8a850)"
                        : "1px solid var(--border)",
                      background: duration === opt.hours
                        ? "rgba(200,168,80,0.1)"
                        : "rgba(0,0,0,0.2)",
                      color: duration === opt.hours ? "var(--gold, #c8a850)" : "var(--text-dim)",
                      cursor: isSubmitting ? "wait" : "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ═══ FEE BREAKDOWN ═══ */}
            {isValidStart && (
              <div style={{
                background: "rgba(200,168,80,0.04)", border: "1px solid rgba(200,168,80,0.1)",
                borderRadius: 8, padding: "10px 12px", marginBottom: 16,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>OpenSea fee ({osFeePercent}%)</span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>-{osFeeEth.toFixed(4)} ETH</span>
                </div>
                {hasPlatformFee && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>Platform fee ({platformFeePercent}%)</span>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>-{platformFeeEth.toFixed(4)} ETH</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--green)" }}>You receive</span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--green)", fontWeight: 600 }}>{sellerReceives.toFixed(4)} ETH</span>
                </div>
                {showReserve && reserveNum > 0 && reserveNum !== startNum && (
                  <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 4 }}>
                    * Fees shown for {showReserve && reserveNum > 0 ? "reserve" : "starting"} price
                  </div>
                )}
              </div>
            )}

            {/* ═══ HOW AUCTIONS WORK ═══ */}
            <div style={{
              background: "rgba(0,0,0,0.15)", border: "1px solid var(--border)",
              borderRadius: 8, padding: "10px 12px", marginBottom: 18,
            }}>
              <div style={{
                fontFamily: "var(--pixel)", fontSize: 9, color: "var(--gold, #c8a850)",
                letterSpacing: "0.08em", marginBottom: 6,
              }}>
                HOW AUCTIONS WORK
              </div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", lineHeight: 1.5 }}>
                Your NFT is listed as a Seaport order. Bidders place offers in WETH.
                When the auction period ends, you can accept the highest offer to complete the sale.
                {showReserve && " The reserve price is the minimum you're willing to accept."}
                {" "}Fees are deducted at settlement.
              </div>
            </div>

            {/* ═══ STEP INDICATORS ═══ */}
            {isSubmitting && (
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                gap: 8, marginBottom: 16,
              }}>
                {steps.slice(0, -1).map((s, i) => {
                  const isActive = i === currentStepIndex;
                  const isComplete = i < currentStepIndex;
                  return (
                    <div key={s} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{
                        width: 22, height: 22, borderRadius: "50%",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 10, fontFamily: "var(--mono)",
                        background: isComplete
                          ? "var(--green)"
                          : isActive
                            ? "var(--gold, #c8a850)"
                            : "var(--border)",
                        color: isComplete || isActive ? "#fff" : "var(--text-dim)",
                        border: isActive ? "2px solid var(--gold, #c8a850)" : "none",
                      }}>
                        {isComplete ? "\u2713" : i + 1}
                      </div>
                      {i < steps.length - 2 && (
                        <div style={{
                          width: 20, height: 1,
                          background: isComplete ? "var(--green)" : "var(--border)",
                        }} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {isSubmitting && (
              <div style={{
                textAlign: "center", fontFamily: "var(--mono)", fontSize: 11,
                color: "var(--gold, #c8a850)", marginBottom: 16,
              }}>
                {stepLabel}
              </div>
            )}

            {/* ═══ SUBMIT BUTTON ═══ */}
            <button
              className="btn-primary"
              style={{ width: "100%", textAlign: "center", fontSize: 12 }}
              disabled={isSubmitting || (isValidStart && !isValidReserve)}
              onClick={handleSubmit}
            >
              {isSubmitting
                ? stepLabel || "Processing..."
                : !wallet
                  ? "Connect Wallet"
                  : isValid
                    ? `Create Auction for ${startNum} ETH`
                    : "Enter a Starting Price"
              }
            </button>
          </>
        )}
      </div>
    </div>
  );
}
