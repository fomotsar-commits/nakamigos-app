import { useState, useEffect, useMemo } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";

const STORAGE_KEY = "nakamigos_tx_history";

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function formatTimeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 0) return "just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function recordTransaction({ type, nft, price, hash, wallet }) {
  const history = loadHistory();
  history.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    tokenId: nft?.id,
    name: nft?.name || `#${nft?.id}`,
    image: nft?.image,
    price,
    hash,
    wallet,
    timestamp: Date.now(),
  });
  // Keep last 50 transactions
  const trimmed = history.slice(0, 50);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch { /* quota */ }
}

export default function TransactionHistory({ wallet }) {
  const [history, setHistory] = useState(loadHistory);

  // Refresh when tab gets focus (catches updates from other components)
  useEffect(() => {
    const onFocus = () => setHistory(loadHistory());
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const walletHistory = useMemo(() => {
    if (!wallet) return [];
    return history.filter(tx => tx.wallet?.toLowerCase() === wallet.toLowerCase());
  }, [history, wallet]);

  if (!wallet) {
    return (
      <div style={{ padding: "60px 20px", textAlign: "center", color: "var(--text-dim)", fontFamily: "var(--mono)", fontSize: 13 }}>
        Connect wallet to view transaction history
      </div>
    );
  }

  if (walletHistory.length === 0) {
    return (
      <div style={{ padding: "60px 20px", textAlign: "center", color: "var(--text-dim)", fontFamily: "var(--mono)", fontSize: 13 }}>
        No transactions yet. Purchases made through the cart will appear here.
      </div>
    );
  }

  const typeColors = { buy: "#4ade80", offer: "#818cf8", bid: "#fbbf24" };
  const typeLabels = { buy: "Purchase", offer: "Offer", bid: "Bid" };

  return (
    <section style={{ maxWidth: 800, margin: "0 auto", padding: "20px 16px" }}>
      <h2 style={{
        fontFamily: "var(--display)", fontSize: 18, fontWeight: 700,
        color: "var(--text)", letterSpacing: "-0.01em", marginBottom: 20,
      }}>
        Transaction History
      </h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {walletHistory.map(tx => (
          <div key={tx.id} style={{
            display: "flex", alignItems: "center", gap: 12,
            padding: "12px 16px", borderRadius: 10,
            background: "var(--border)", border: "1px solid var(--border)",
          }}>
            <div style={{ width: 44, height: 44, borderRadius: 8, overflow: "hidden", flexShrink: 0, border: "1px solid var(--border)" }}>
              {tx.image ? (
                <img src={tx.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} loading="lazy" />
              ) : (
                <div style={{ width: "100%", height: "100%", background: "var(--surface)", display: "grid", placeItems: "center", fontFamily: "var(--pixel)", fontSize: 8, color: "var(--text-dim)" }}>N</div>
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "var(--display)", fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                {tx.name}
              </div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: typeColors[tx.type] || "var(--text-dim)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  {typeLabels[tx.type] || tx.type}
                </span>
                <span>{formatTimeAgo(tx.timestamp)}</span>
              </div>
            </div>
            {tx.price != null && (
              <div style={{ fontFamily: "var(--mono)", fontSize: 13, fontWeight: 700, color: "var(--gold, #d4a843)", display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                <Eth />{tx.price}
              </div>
            )}
            {tx.hash && /^0x[a-fA-F0-9]{64}$/.test(tx.hash) && (
              <a
                href={`https://etherscan.io/tx/${tx.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--naka-blue)", textDecoration: "none", flexShrink: 0 }}
                title="View on Etherscan"
              >
                TX &#8599;
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
