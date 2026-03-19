import { useState, useEffect, useCallback, useMemo } from "react";
import NftImage from "./NftImage";
import { Eth } from "./Icons";
import { fetchWalletNfts, getProvider, shortenAddress } from "../api";
import { CONTRACT, WETH, SEAPORT_ADDRESS } from "../constants";
import { createTradeOffer, getIncomingTrades, updateTradeStatus } from "../lib/userdata";

const CONDUIT_KEY = "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000";
const CONDUIT_ADDRESS = "0x1E0049783F008A0085193E00003D00cd54003c71";

const cardStyle = {
  background: "var(--surface-glass)",
  backdropFilter: "var(--glass-blur)",
  border: "1px solid var(--border)",
  borderRadius: 16,
  padding: 20,
  display: "flex",
  flexDirection: "column",
  gap: 12,
  minHeight: 340,
};

const searchInputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "rgba(255,255,255,0.04)",
  color: "var(--text)",
  fontFamily: "var(--mono)",
  fontSize: 12,
  outline: "none",
  boxSizing: "border-box",
};

const ethInputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid var(--border)",
  background: "rgba(255,255,255,0.04)",
  color: "var(--text)",
  fontFamily: "var(--mono)",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};

const resultItemStyle = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "8px 10px",
  borderRadius: 8,
  cursor: "pointer",
  transition: "background 0.15s",
};

const tradeButtonStyle = {
  padding: "14px 32px",
  borderRadius: 12,
  border: "none",
  background: "var(--gold)",
  color: "#000",
  fontFamily: "var(--pixel)",
  fontSize: 10,
  letterSpacing: "0.06em",
  cursor: "pointer",
  fontWeight: 700,
  transition: "opacity 0.2s, transform 0.15s",
};

const incomingCardStyle = {
  background: "var(--surface-glass)",
  backdropFilter: "var(--glass-blur)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  padding: 16,
  display: "flex",
  alignItems: "center",
  gap: 16,
  flexWrap: "wrap",
};

function NftSlot({ nft, label, searchValue, onSearchChange, searchResults, onSelect, onClear, placeholder }) {
  if (nft) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
        <div style={{ position: "relative", width: "100%", maxWidth: 200, cursor: "pointer" }} onClick={onClear}>
          <NftImage
            nft={nft}
            large
            style={{ width: "100%", aspectRatio: "1", objectFit: "cover", imageRendering: "pixelated", borderRadius: 12 }}
          />
          <div style={{
            position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: "50%",
            background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 12, lineHeight: 1,
          }}>
            x
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "var(--display)", fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{nft.name}</div>
          {nft.rank && (
            <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--gold)", marginTop: 4 }}>Rank #{nft.rank}</div>
          )}
          {nft.owner && (
            <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)", marginTop: 2 }}>
              Owner: {shortenAddress(nft.owner)}
            </div>
          )}
        </div>
        {nft.attributes && nft.attributes.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", maxWidth: 220 }}>
            {nft.attributes.slice(0, 6).map((a) => (
              <span key={a.key} style={{
                fontFamily: "var(--mono)", fontSize: 9, padding: "3px 7px", borderRadius: 6,
                background: "rgba(255,255,255,0.06)", color: "var(--text-dim)", border: "1px solid var(--border)",
              }}>
                {a.key}: {a.value}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input
        style={searchInputStyle}
        placeholder={placeholder || "Search by name or ID..."}
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        autoComplete="off"
      />
      {searchResults.length > 0 && (
        <div style={{
          maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2,
          background: "rgba(0,0,0,0.2)", borderRadius: 10, padding: 6,
        }}>
          {searchResults.map((n) => (
            <div
              key={n.id}
              style={resultItemStyle}
              onClick={() => onSelect(n)}
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <NftImage nft={n} style={{ width: 36, height: 36, borderRadius: 6, objectFit: "cover", imageRendering: "pixelated" }} />
              <span style={{ fontFamily: "var(--display)", fontSize: 13, color: "var(--text)" }}>{n.name}</span>
              {n.rank && <span style={{ marginLeft: "auto", color: "var(--gold)", fontFamily: "var(--mono)", fontSize: 10 }}>#{n.rank}</span>}
            </div>
          ))}
        </div>
      )}
      {!searchValue && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          height: 120, opacity: 0.15, fontSize: 40,
        }}>
          +
        </div>
      )}
    </div>
  );
}

export default function NftCompare({ tokens, onPick, wallet, onConnect, addToast }) {
  // Left panel (your NFT)
  const [yourNft, setYourNft] = useState(null);
  const [yourSearch, setYourSearch] = useState("");
  const [yourEth, setYourEth] = useState("");
  const [ownedNfts, setOwnedNfts] = useState([]);
  const [loadingOwned, setLoadingOwned] = useState(false);

  // Right panel (their NFT)
  const [theirNft, setTheirNft] = useState(null);
  const [theirSearch, setTheirSearch] = useState("");
  const [theirEth, setTheirEth] = useState("");

  // Trade state
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState("");

  // Incoming trades
  const [incomingTrades, setIncomingTrades] = useState([]);
  const [loadingTrades, setLoadingTrades] = useState(false);

  // Fetch owned NFTs when wallet changes
  useEffect(() => {
    if (!wallet) {
      setOwnedNfts([]);
      return;
    }
    let cancelled = false;
    setLoadingOwned(true);
    fetchWalletNfts(wallet).then(({ tokens: owned }) => {
      if (!cancelled) {
        // Enrich with rarity data from full collection
        const enriched = owned.map((o) => {
          const full = tokens.find((t) => String(t.id) === String(o.id));
          return full ? { ...o, rank: full.rank, rarityScore: full.rarityScore, attributes: full.attributes || o.attributes } : o;
        });
        setOwnedNfts(enriched);
        setLoadingOwned(false);
      }
    });
    return () => { cancelled = true; };
  }, [wallet, tokens]);

  // Fetch incoming trades
  const refreshTrades = useCallback(async () => {
    if (!wallet) { setIncomingTrades([]); return; }
    setLoadingTrades(true);
    try {
      const trades = await getIncomingTrades(wallet);
      setIncomingTrades(trades);
    } catch { /* silent */ }
    setLoadingTrades(false);
  }, [wallet]);

  useEffect(() => { refreshTrades(); }, [refreshTrades]);

  // Search: your NFTs (owned only)
  const yourResults = useMemo(() => {
    if (!yourSearch || yourSearch.length < 1) return [];
    const lower = yourSearch.toLowerCase();
    return ownedNfts
      .filter((t) => t.name.toLowerCase().includes(lower) || String(t.id).includes(yourSearch))
      .slice(0, 8);
  }, [ownedNfts, yourSearch]);

  // Search: their NFTs (any token in collection)
  const theirResults = useMemo(() => {
    if (!theirSearch || theirSearch.length < 1) return [];
    const lower = theirSearch.toLowerCase();
    return tokens
      .filter((t) => t.name.toLowerCase().includes(lower) || String(t.id).includes(theirSearch))
      .slice(0, 8);
  }, [tokens, theirSearch]);

  const canSubmit = wallet && yourNft && theirNft && !submitting;

  // Send trade offer via Seaport
  const handleSendTrade = useCallback(async () => {
    if (!wallet) { onConnect?.(); return; }
    if (!yourNft || !theirNft) { addToast?.("Select both NFTs", "error"); return; }
    if (!theirNft.owner) { addToast?.("Target NFT owner unknown", "error"); return; }

    const toWallet = theirNft.owner;
    if (toWallet.toLowerCase() === wallet.toLowerCase()) {
      addToast?.("You already own this NFT", "error");
      return;
    }

    setSubmitting(true);

    try {
      const { ethers } = await import("ethers");
      const provider = getProvider();
      if (!provider) { addToast?.("MetaMask not found", "error"); setSubmitting(false); return; }

      const browserProvider = new ethers.BrowserProvider(provider);
      const signer = await browserProvider.getSigner();
      const offererAddress = await signer.getAddress();

      // Step 1: Approve NFT for Seaport conduit
      setStep("Approving NFT...");
      const erc721ABI = [
        "function isApprovedForAll(address owner, address operator) view returns (bool)",
        "function setApprovalForAll(address operator, bool approved)",
      ];
      const nftContract = new ethers.Contract(CONTRACT, erc721ABI, signer);
      const isApproved = await nftContract.isApprovedForAll(offererAddress, CONDUIT_ADDRESS);
      if (!isApproved) {
        const approveTx = await nftContract.setApprovalForAll(CONDUIT_ADDRESS, true);
        await approveTx.wait();
      }

      // Handle WETH wrapping/approval if ETH sweetener is offered
      const ethOfferedNum = parseFloat(yourEth) || 0;
      const ethRequestedNum = parseFloat(theirEth) || 0;
      let offerEthWei = 0n;
      let requestEthWei = 0n;

      if (ethOfferedNum > 0) {
        offerEthWei = ethers.parseEther(String(ethOfferedNum));

        // Import WETH helpers
        const { getWethBalance, getWethAllowance, wrapEth, approveWeth } = await import("../lib/weth");

        setStep("Wrapping ETH...");
        const wethBal = await getWethBalance(offererAddress);
        if (wethBal < offerEthWei) {
          const ethBal = await browserProvider.getBalance(offererAddress);
          const needed = offerEthWei - wethBal;
          if (ethBal < needed) {
            addToast?.("Insufficient ETH to wrap", "error");
            setSubmitting(false);
            setStep("");
            return;
          }
          await wrapEth(needed);
        }

        setStep("Approving WETH...");
        const allowance = await getWethAllowance(offererAddress);
        if (allowance < offerEthWei) {
          await approveWeth(offerEthWei);
        }
      }

      if (ethRequestedNum > 0) {
        requestEthWei = ethers.parseEther(String(ethRequestedNum));
      }

      // Step 2: Build Seaport order
      setStep("Signing order...");
      const now = Math.floor(Date.now() / 1000);
      const endTime = now + 7 * 24 * 3600; // 7 days

      // Offer: user's NFT + optional WETH
      const offer = [
        {
          itemType: 2, // ERC721
          token: CONTRACT,
          identifierOrCriteria: String(yourNft.id),
          startAmount: "1",
          endAmount: "1",
        },
      ];

      if (offerEthWei > 0n) {
        offer.push({
          itemType: 1, // ERC20 (WETH)
          token: WETH,
          identifierOrCriteria: "0",
          startAmount: offerEthWei.toString(),
          endAmount: offerEthWei.toString(),
        });
      }

      // Consideration: their NFT (to offerer) + optional WETH (to offerer)
      const consideration = [
        {
          itemType: 2, // ERC721
          token: CONTRACT,
          identifierOrCriteria: String(theirNft.id),
          startAmount: "1",
          endAmount: "1",
          recipient: offererAddress,
        },
      ];

      if (requestEthWei > 0n) {
        consideration.push({
          itemType: 1, // ERC20 (WETH)
          token: WETH,
          identifierOrCriteria: "0",
          startAmount: requestEthWei.toString(),
          endAmount: requestEthWei.toString(),
          recipient: offererAddress,
        });
      }

      // Add zone restriction consideration for the target wallet (private sale pattern)
      consideration.push({
        itemType: 0,
        token: "0x0000000000000000000000000000000000000000",
        identifierOrCriteria: "0",
        startAmount: "0",
        endAmount: "0",
        recipient: toWallet,
      });

      const OPENSEA_SIGNED_ZONE = "0x000056f7000000ece9003ca63978907a00ffd100";

      const orderParameters = {
        offerer: offererAddress,
        zone: OPENSEA_SIGNED_ZONE,
        offer,
        consideration,
        orderType: 2, // FULL_RESTRICTED (private)
        startTime: String(now),
        endTime: String(endTime),
        zoneHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
        salt: ethers.hexlify(ethers.randomBytes(32)),
        conduitKey: CONDUIT_KEY,
        totalOriginalConsiderationItems: consideration.length,
      };

      // Step 3: Get counter
      const seaportABI = ["function getCounter(address) view returns (uint256)"];
      const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, browserProvider);
      const counter = await seaport.getCounter(offererAddress);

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

      // Step 5: Store in Supabase for discovery
      setStep("Storing trade...");
      await createTradeOffer(wallet, {
        fromTokenId: String(yourNft.id),
        toTokenId: String(theirNft.id),
        toWallet,
        ethOffered: ethOfferedNum,
        ethRequested: ethRequestedNum,
        orderData: orderParameters,
        signature,
      });

      addToast?.(`Trade offer sent: #${yourNft.id} for #${theirNft.id}`, "success");
      setYourNft(null);
      setTheirNft(null);
      setYourEth("");
      setTheirEth("");
      setYourSearch("");
      setTheirSearch("");
      refreshTrades();
    } catch (err) {
      if (err.code === 4001 || err.code === "ACTION_REJECTED") {
        addToast?.("Trade cancelled", "info");
      } else {
        console.error("Trade error:", err);
        addToast?.(err.shortMessage || err.message || "Trade failed", "error");
      }
    }
    setSubmitting(false);
    setStep("");
  }, [wallet, onConnect, yourNft, theirNft, yourEth, theirEth, addToast, refreshTrades]);

  // Handle accept/decline on incoming trades
  const handleTradeAction = useCallback(async (tradeId, action) => {
    try {
      await updateTradeStatus(tradeId, action);
      addToast?.(`Trade ${action}`, action === "accepted" ? "success" : "info");
      refreshTrades();
    } catch (err) {
      addToast?.("Failed to update trade", "error");
    }
  }, [addToast, refreshTrades]);

  // Find token data from tokens array
  const findToken = useCallback((tokenId) => {
    return tokens.find((t) => String(t.id) === String(tokenId)) || null;
  }, [tokens]);

  return (
    <section style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px" }}>
      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <div style={{ fontFamily: "var(--pixel)", fontSize: 12, color: "var(--gold)", letterSpacing: "0.08em", marginBottom: 8 }}>
          P2P TRADE
        </div>
        <div style={{ fontFamily: "var(--display)", fontSize: 14, color: "var(--text-dim)", maxWidth: 500, margin: "0 auto" }}>
          Swap Nakamigos directly with other holders. Select your NFT, pick the one you want, and send a trade offer.
        </div>
      </div>

      {/* Two-panel layout */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 16, alignItems: "start", marginBottom: 32 }}>
        {/* Left: YOUR NFT */}
        <div style={cardStyle}>
          <div style={{ fontFamily: "var(--pixel)", fontSize: 9, color: "var(--naka-blue)", letterSpacing: "0.06em", textAlign: "center" }}>
            YOUR NFT
          </div>
          {!wallet ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "24px 0" }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", textAlign: "center" }}>
                Connect wallet to see your NFTs
              </div>
              <button
                onClick={onConnect}
                style={{
                  padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border)",
                  background: "var(--surface-glass)", color: "var(--text)", fontFamily: "var(--pixel)",
                  fontSize: 9, cursor: "pointer", letterSpacing: "0.04em",
                }}
              >
                CONNECT WALLET
              </button>
            </div>
          ) : loadingOwned ? (
            <div style={{ textAlign: "center", padding: "24px 0", fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
              Loading your NFTs...
            </div>
          ) : ownedNfts.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
              No Nakamigos found in your wallet
            </div>
          ) : (
            <NftSlot
              nft={yourNft}
              searchValue={yourSearch}
              onSearchChange={setYourSearch}
              searchResults={yourResults}
              onSelect={(n) => { setYourNft(n); setYourSearch(""); }}
              onClear={() => setYourNft(null)}
              placeholder="Search your NFTs..."
            />
          )}

          {/* ETH sweetener */}
          <div style={{ marginTop: "auto" }}>
            <div style={{ fontFamily: "var(--pixel)", fontSize: 8, color: "var(--text-dim)", marginBottom: 6, letterSpacing: "0.04em" }}>
              ADD ETH (OPTIONAL)
            </div>
            <div style={{ position: "relative" }}>
              <input
                style={ethInputStyle}
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={yourEth}
                onChange={(e) => setYourEth(e.target.value)}
              />
              <span style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", pointerEvents: "none",
              }}>
                <Eth size={10} /> ETH
              </span>
            </div>
          </div>
        </div>

        {/* Center: Arrow + Button */}
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          gap: 16, paddingTop: 60, minWidth: 60,
        }}>
          <div style={{ fontSize: 28, color: "var(--gold)", opacity: 0.6 }}>
            &#8596;
          </div>
          <button
            disabled={!canSubmit}
            onClick={handleSendTrade}
            style={{
              ...tradeButtonStyle,
              opacity: canSubmit ? 1 : 0.35,
              cursor: canSubmit ? "pointer" : "not-allowed",
            }}
          >
            {submitting ? step || "SENDING..." : "SEND TRADE"}
          </button>
        </div>

        {/* Right: THEIR NFT */}
        <div style={cardStyle}>
          <div style={{ fontFamily: "var(--pixel)", fontSize: 9, color: "var(--gold)", letterSpacing: "0.06em", textAlign: "center" }}>
            THEIR NFT
          </div>
          <NftSlot
            nft={theirNft}
            searchValue={theirSearch}
            onSearchChange={setTheirSearch}
            searchResults={theirResults}
            onSelect={(n) => { setTheirNft(n); setTheirSearch(""); }}
            onClear={() => setTheirNft(null)}
            placeholder="Search any Nakamigo..."
          />

          {/* ETH request */}
          <div style={{ marginTop: "auto" }}>
            <div style={{ fontFamily: "var(--pixel)", fontSize: 8, color: "var(--text-dim)", marginBottom: 6, letterSpacing: "0.04em" }}>
              REQUEST ETH (OPTIONAL)
            </div>
            <div style={{ position: "relative" }}>
              <input
                style={ethInputStyle}
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={theirEth}
                onChange={(e) => setTheirEth(e.target.value)}
              />
              <span style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", pointerEvents: "none",
              }}>
                <Eth size={10} /> ETH
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Incoming Trades */}
      <div style={{
        background: "var(--surface-glass)", backdropFilter: "var(--glass-blur)",
        border: "1px solid var(--border)", borderRadius: 16, padding: 24,
      }}>
        <div style={{
          fontFamily: "var(--pixel)", fontSize: 10, color: "var(--gold)", letterSpacing: "0.06em", marginBottom: 16,
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <span>INCOMING TRADES</span>
          <button
            onClick={refreshTrades}
            style={{
              padding: "4px 12px", borderRadius: 8, border: "1px solid var(--border)",
              background: "transparent", color: "var(--text-dim)", fontFamily: "var(--mono)",
              fontSize: 10, cursor: "pointer",
            }}
          >
            Refresh
          </button>
        </div>

        {!wallet ? (
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", textAlign: "center", padding: "16px 0" }}>
            Connect wallet to see incoming trades
          </div>
        ) : loadingTrades ? (
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", textAlign: "center", padding: "16px 0" }}>
            Loading trades...
          </div>
        ) : incomingTrades.length === 0 ? (
          <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)", textAlign: "center", padding: "16px 0" }}>
            No pending trade offers
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {incomingTrades.map((trade) => {
              const fromToken = findToken(trade.fromTokenId || trade.from_token_id);
              const toToken = findToken(trade.toTokenId || trade.to_token_id);
              const fromW = trade.fromWallet || trade.from_wallet;
              const ethOff = trade.ethOffered ?? trade.eth_offered ?? 0;
              const ethReq = trade.ethRequested ?? trade.eth_requested ?? 0;
              const tradeId = trade.id;

              return (
                <div key={tradeId} style={incomingCardStyle}>
                  {/* Their offered NFT */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 0" }}>
                    {fromToken ? (
                      <NftImage nft={fromToken} style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover", imageRendering: "pixelated" }} />
                    ) : (
                      <div style={{ width: 48, height: 48, borderRadius: 8, background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>
                        #{trade.fromTokenId || trade.from_token_id}
                      </div>
                    )}
                    <div>
                      <div style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text)" }}>
                        {fromToken?.name || `#${trade.fromTokenId || trade.from_token_id}`}
                      </div>
                      <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)" }}>
                        from {shortenAddress(fromW)}
                      </div>
                      {ethOff > 0 && (
                        <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--naka-blue)", marginTop: 2 }}>
                          +<Eth size={9} /> {ethOff} ETH
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Arrow */}
                  <div style={{ fontFamily: "var(--pixel)", fontSize: 14, color: "var(--gold)", padding: "0 8px" }}>
                    &#8594;
                  </div>

                  {/* Your NFT they want */}
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 0" }}>
                    {toToken ? (
                      <NftImage nft={toToken} style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover", imageRendering: "pixelated" }} />
                    ) : (
                      <div style={{ width: 48, height: 48, borderRadius: 8, background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)" }}>
                        #{trade.toTokenId || trade.to_token_id}
                      </div>
                    )}
                    <div>
                      <div style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text)" }}>
                        {toToken?.name || `#${trade.toTokenId || trade.to_token_id}`}
                      </div>
                      {ethReq > 0 && (
                        <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--gold)", marginTop: 2 }}>
                          +<Eth size={9} /> {ethReq} ETH requested
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button
                      onClick={() => handleTradeAction(tradeId, "accepted")}
                      style={{
                        padding: "8px 16px", borderRadius: 8, border: "none",
                        background: "var(--gold)", color: "#000", fontFamily: "var(--pixel)",
                        fontSize: 8, cursor: "pointer", letterSpacing: "0.04em", fontWeight: 700,
                      }}
                    >
                      ACCEPT
                    </button>
                    <button
                      onClick={() => handleTradeAction(tradeId, "declined")}
                      style={{
                        padding: "8px 16px", borderRadius: 8, border: "1px solid var(--border)",
                        background: "transparent", color: "var(--text-dim)", fontFamily: "var(--pixel)",
                        fontSize: 8, cursor: "pointer", letterSpacing: "0.04em",
                      }}
                    >
                      DECLINE
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
