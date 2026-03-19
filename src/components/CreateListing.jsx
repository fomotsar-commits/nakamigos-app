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
  { label: "30 days", hours: 720 },
  { label: "6 months", hours: 4320 },
];

const CONDUIT_KEY = "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000";
const CONDUIT_ADDRESS = "0x1E0049783F008A0085193E00003D00cd54003c71";

export default function CreateListing({ nft, onClose, wallet, onConnect, addToast }) {
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState(168);
  const [privateSale, setPrivateSale] = useState(false);
  const [buyerAddress, setBuyerAddress] = useState("");
  const [step, setStep] = useState("input"); // input | approving | signing | posting | done
  const [stepLabel, setStepLabel] = useState("");

  // Close on Escape
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const priceNum = parseFloat(price);
  const isValidPrice = priceNum > 0 && isFinite(priceNum);

  // Fee breakdown
  const osFeePercent = OPENSEA_FEE_BPS / 100;
  const osFeeEth = isValidPrice ? (priceNum * OPENSEA_FEE_BPS) / 10000 : 0;
  const platformFeePercent = PLATFORM_FEE_BPS / 100;
  const platformFeeEth = isValidPrice ? (priceNum * PLATFORM_FEE_BPS) / 10000 : 0;
  const hasPlatformFee = PLATFORM_FEE_BPS > 0 && PLATFORM_FEE_RECIPIENT !== "0x0000000000000000000000000000000000000000";
  const totalFeeEth = osFeeEth + (hasPlatformFee ? platformFeeEth : 0);
  const sellerReceives = isValidPrice ? priceNum - totalFeeEth : 0;

  const isSubmitting = step === "approving" || step === "signing" || step === "posting";

  const handleSubmit = useCallback(async () => {
    if (!wallet) { onConnect?.(); return; }
    if (!isValidPrice) { addToast?.("Enter a valid price", "error"); return; }
    if (privateSale && !buyerAddress) { addToast?.("Enter buyer address for private sale", "error"); return; }
    if (privateSale && buyerAddress) {
      const { ethers: _e } = await import("ethers");
      if (!_e.isAddress(buyerAddress)) {
        addToast?.("Invalid buyer wallet address", "error");
        return;
      }
      if (buyerAddress.toLowerCase() === wallet.toLowerCase()) {
        addToast?.("Buyer address cannot be your own wallet", "error");
        return;
      }
    }

    try {
      const { ethers } = await import("ethers");
      const provider = getProvider();
      if (!provider) { addToast?.("MetaMask not found", "error"); return; }

      const browserProvider = new ethers.BrowserProvider(provider);
      const signer = await browserProvider.getSigner();
      const sellerAddress = await signer.getAddress();
      const priceWei = ethers.parseEther(String(priceNum));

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

      const osFee = (priceWei * BigInt(OPENSEA_FEE_BPS)) / 10000n;
      const platFee = (priceWei * BigInt(PLATFORM_FEE_BPS)) / 10000n;
      const platFeeActive = PLATFORM_FEE_BPS > 0 && PLATFORM_FEE_RECIPIENT !== "0x0000000000000000000000000000000000000000";
      const sellerAmount = priceWei - osFee - (platFeeActive ? platFee : 0n);

      const consideration = [
        {
          itemType: 0, // ETH
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: sellerAmount.toString(),
          endAmount: sellerAmount.toString(),
          recipient: sellerAddress,
        },
        {
          itemType: 0, // ETH - OpenSea fee
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: osFee.toString(),
          endAmount: osFee.toString(),
          recipient: OPENSEA_FEE_RECIPIENT,
        },
      ];

      if (platFeeActive) {
        consideration.push({
          itemType: 0, // ETH - Platform fee
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: platFee.toString(),
          endAmount: platFee.toString(),
          recipient: PLATFORM_FEE_RECIPIENT,
        });
      }

      // If private sale, add zone restriction consideration for buyer
      if (privateSale && buyerAddress) {
        consideration.push({
          itemType: 0,
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: "0",
          endAmount: "0",
          recipient: buyerAddress,
        });
      }

      // OpenSea's SignedZone for Seaport v1.6 on mainnet
      const OPENSEA_SIGNED_ZONE = "0x000056f7000000ece9003ca63978907a00ffd100";

      const orderParameters = {
        offerer: sellerAddress,
        zone: privateSale ? OPENSEA_SIGNED_ZONE : "0x0000000000000000000000000000000000000000",
        offer: [{
          itemType: 2, // ERC721
          token: CONTRACT,
          identifierOrCriteria: String(nft.id),
          startAmount: "1",
          endAmount: "1",
        }],
        consideration,
        orderType: privateSale ? 2 : 0, // FULL_RESTRICTED for private, FULL_OPEN otherwise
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
      setStepLabel("Posting listing...");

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
        console.error("OpenSea listing POST failed:", postRes.status, errBody);
        addToast?.(`OpenSea rejected the listing (${postRes.status})`, "error");
        setStep("input");
        return;
      }

      setStep("done");
      setStepLabel("Listed!");
      addToast?.(`Listed #${nft.id} for ${priceNum} ETH`, "success");
    } catch (err) {
      if (err.code === 4001 || err.code === "ACTION_REJECTED") {
        setStep("input");
        addToast?.("Listing cancelled", "info");
        return;
      }
      console.error("Create listing error:", err);
      setStep("input");
      addToast?.(err.shortMessage || err.message || "Failed to create listing", "error");
    }
  }, [wallet, onConnect, price, priceNum, isValidPrice, duration, privateSale, buyerAddress, nft, addToast]);

  // Step indicator dots
  const steps = ["approving", "signing", "posting", "done"];
  const currentStepIndex = steps.indexOf(step);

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
          fontFamily: "var(--pixel)", fontSize: 10, color: "var(--naka-blue)",
          letterSpacing: "0.1em", marginBottom: 6,
        }}>
          INSTANT LISTING
        </div>

        {/* Title */}
        <div style={{
          fontFamily: "var(--display)", fontSize: 18, fontWeight: 600,
          color: "var(--text)", marginBottom: 16,
        }}>
          List #{nft?.id} for Sale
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
              Listed!
            </div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>
              #{nft?.id} is now listed for {priceNum} ETH on OpenSea.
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

            {/* ═══ PRICE INPUT ═══ */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                LISTING PRICE (ETH)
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
                  disabled={isSubmitting}
                  style={{
                    flex: 1, background: "transparent", border: "none", outline: "none",
                    fontFamily: "var(--mono)", fontSize: 16, color: "var(--text)",
                  }}
                />
                <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>ETH</span>
              </div>
            </div>

            {/* ═══ FEE BREAKDOWN ═══ */}
            {isValidPrice && (
              <div style={{
                background: "rgba(111,168,220,0.04)", border: "1px solid rgba(111,168,220,0.1)",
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
              </div>
            )}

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
                        ? "1px solid var(--naka-blue)"
                        : "1px solid var(--border)",
                      background: duration === opt.hours
                        ? "rgba(111,168,220,0.1)"
                        : "rgba(0,0,0,0.2)",
                      color: duration === opt.hours ? "var(--naka-blue)" : "var(--text-dim)",
                      cursor: isSubmitting ? "wait" : "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ═══ PRIVATE SALE TOGGLE ═══ */}
            <div style={{ marginBottom: 18 }}>
              <div
                onClick={() => { if (!isSubmitting) setPrivateSale(!privateSale); }}
                style={{
                  display: "flex", alignItems: "center", gap: 8, cursor: isSubmitting ? "wait" : "pointer",
                  fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                }}
              >
                <div style={{
                  width: 32, height: 18, borderRadius: 9,
                  background: privateSale ? "var(--naka-blue)" : "rgba(255,255,255,0.08)",
                  border: privateSale ? "1px solid var(--naka-blue)" : "1px solid var(--border)",
                  position: "relative", transition: "background 0.2s",
                }}>
                  <div style={{
                    width: 12, height: 12, borderRadius: "50%",
                    background: privateSale ? "#fff" : "var(--text-dim)",
                    position: "absolute", top: 2,
                    left: privateSale ? 17 : 2,
                    transition: "left 0.2s",
                  }} />
                </div>
                PRIVATE SALE
              </div>
              {privateSale && (
                <div style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    placeholder="Buyer wallet address (0x...)"
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    disabled={isSubmitting}
                    style={{
                      width: "100%", boxSizing: "border-box",
                      background: "rgba(0,0,0,0.3)", border: "1px solid var(--border)",
                      borderRadius: 8, padding: "10px 14px",
                      fontFamily: "var(--mono)", fontSize: 11, color: "var(--text)",
                      outline: "none",
                    }}
                  />
                </div>
              )}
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
                            ? "var(--naka-blue)"
                            : "var(--border)",
                        color: isComplete || isActive ? "#fff" : "var(--text-dim)",
                        border: isActive ? "2px solid var(--naka-blue)" : "none",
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
                color: "var(--naka-blue)", marginBottom: 16,
              }}>
                {stepLabel}
              </div>
            )}

            {/* ═══ SUBMIT BUTTON ═══ */}
            <button
              className="btn-primary"
              style={{ width: "100%", textAlign: "center", fontSize: 12 }}
              disabled={isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting
                ? stepLabel || "Processing..."
                : !wallet
                  ? "Connect Wallet"
                  : isValidPrice
                    ? `List for ${priceNum} ETH`
                    : "Enter a Price"
              }
            </button>
          </>
        )}
      </div>
    </div>
  );
}
