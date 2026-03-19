import { useState, useEffect } from "react";
import { Eth } from "./Icons";
import { shortenAddress } from "../api";

function Ticker({ activities }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!activities.length) return;
    const iv = setInterval(() => setIdx((p) => (p + 1) % activities.length), 3500);
    return () => clearInterval(iv);
  }, [activities.length]);

  if (!activities.length) return null;
  const a = activities[idx % activities.length];

  const colors = { sale: "#4ade80", ask: "#fbbf24", bid: "#818cf8", transfer: "var(--text-dim)", mint: "#c8a850" };
  const labels = { sale: "sold for", ask: "listed at", bid: "bid", transfer: "transferred", mint: "minted" };

  const text = a.price
    ? `${a.token?.name} ${labels[a.type] || a.type} ${a.price} ETH`
    : `${a.token?.name} ${labels[a.type] || a.type}`;

  return (
    <div className="ticker">
      <div className="live-dot" />
      <span className="ticker-text" style={{ color: colors[a.type] || "#888" }}>{text}</span>
      <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginLeft: "auto", flexShrink: 0 }}>
        {formatTimeAgo(a.time)}
      </span>
    </div>
  );
}

function formatTimeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 0) return "now";
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

// Stale data indicator — shows "Updated Xm ago" next to the API badge
function StaleIndicator({ lastRefresh }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(iv);
  }, []);

  if (!lastRefresh) return null;
  const ago = Math.floor((Date.now() - lastRefresh) / 1000);
  if (ago < 30) return null; // Don't show if very recent

  return (
    <span style={{
      fontFamily: "var(--mono)",
      fontSize: 8,
      color: ago > 180 ? "var(--yellow)" : "var(--text-muted)",
      letterSpacing: "0.02em",
    }}>
      {ago < 60 ? `${ago}s ago` : `${Math.floor(ago / 60)}m ago`}
    </span>
  );
}

const THEME_ICONS = {
  midnight: "\u{1F319}",
  sovereign: "\u{1F451}",
};

const NAV_ITEMS = [
  ["gallery", "Gallery"],
  ["sniper", "\u{1F3AF} Sniper"],
  ["listings", "Floor"],
  ["traits", "Traits"],
  ["analytics", "Analytics"],
  ["activity", "Activity"],
  ["favorites", "Favorites"],
  ["trade", "Trade"],
  ["watchlist", "Watchlist"],
  ["bids", "Bids"],
  ["alerts", "Alerts"],
  ["chat", "Chat"],
  ["collection", "My NFTs"],
  ["portfolio", "Portfolio"],
  ["history", "History"],
  ["whales", "Whales"],
  ["about", "About"],
];

const headerBtnStyle = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid var(--border)",
  borderRadius: 8,
  background: "var(--surface-glass)",
  backdropFilter: "var(--glass-blur)",
  color: "var(--text)",
  cursor: "pointer",
  transition: "border-color 0.2s, background 0.2s",
};

const themeToggleStyle = {
  ...headerBtnStyle,
  width: 34,
  height: 34,
  fontSize: 16,
  padding: 0,
};

const cartBtnStyle = {
  ...headerBtnStyle,
  width: 38,
  height: 34,
  fontSize: 16,
  padding: "0 6px",
  gap: 2,
};

const cartBadgeStyle = {
  position: "absolute",
  top: -5,
  right: -5,
  minWidth: 16,
  height: 16,
  borderRadius: 8,
  background: "var(--naka-blue)",
  color: "#fff",
  fontFamily: "var(--mono)",
  fontSize: 9,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 4px",
  lineHeight: 1,
  boxShadow: "0 0 6px var(--naka-blue)",
};

export default function Header({
  tab,
  setTab,
  wallet,
  setWallet,
  onConnect,
  activities,
  isLive,
  cartCount,
  onCartToggle,
  themeName,
  onCycleTheme,
  walletName,
  lastRefresh,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleConnect = () => {
    if (wallet) {
      // Disconnect
      setWallet();
      return;
    }
    onConnect();
  };

  const handleNav = (k) => {
    setTab(k);
    setMobileOpen(false);
  };

  const themeIcon = THEME_ICONS[themeName] || THEME_ICONS.midnight;

  return (
    <header className="header" role="banner">
      <div className="header-inner">
        <div className="header-logo" onClick={() => handleNav("gallery")} style={{ cursor: "pointer", gap: 14 }}>
          <img
            src="/splash/skeleton.png"
            alt="N"
            className="header-logo-icon"
            style={{ objectFit: "cover", imageRendering: "pixelated" }}
          />
          <div>
            <span style={{ fontFamily: "var(--pixel)", fontSize: 10, color: "var(--naka-blue)", letterSpacing: "0.04em" }}>
              NAKAMIGOS
            </span>
            <span className="header-badge" style={{ fontFamily: "var(--pixel)", fontSize: 6 }}>THE GALLERY</span>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav className="nav-tabs desktop-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(([k, v]) => (
            <button key={k} onClick={() => handleNav(k)} className={`nav-tab ${tab === k ? "active" : ""}`}>
              {v}
            </button>
          ))}
        </nav>

        {/* Mobile hamburger */}
        <button className="hamburger" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Menu" aria-expanded={mobileOpen}>
          <span className={`hamburger-line ${mobileOpen ? "open" : ""}`} />
          <span className={`hamburger-line ${mobileOpen ? "open" : ""}`} />
          <span className={`hamburger-line ${mobileOpen ? "open" : ""}`} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              className={`api-badge ${isLive ? "live" : "demo"}`}
              title={isLive ? "Connected to live APIs" : "Using demo/fallback data — some features may be limited"}
              role="status"
            >
              <span className="live-dot" style={{ width: 4, height: 4, background: isLive ? undefined : "var(--text-muted, #888)" }} />
              {isLive ? "LIVE" : "DEMO"}
            </span>
            <StaleIndicator lastRefresh={lastRefresh} />
          </div>
          <Ticker activities={activities} />

          {/* Theme Toggle */}
          <button
            onClick={onCycleTheme}
            title={themeName || "midnight"}
            style={themeToggleStyle}
            aria-label="Cycle theme"
          >
            {themeIcon}
          </button>

          {/* Cart Button */}
          <button
            onClick={onCartToggle}
            style={cartBtnStyle}
            aria-label="Shopping cart"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 01-8 0" />
            </svg>
            {cartCount > 0 && (
              <span style={cartBadgeStyle}>
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>

          <button
            onClick={handleConnect}
            className={`wallet-btn ${wallet ? "connected" : "disconnected"}`}
            title={wallet ? `${walletName || "Wallet"} \u00b7 Click to disconnect` : "Connect wallet"}
            aria-label={wallet ? `Disconnect ${walletName || "wallet"}` : "Connect wallet"}
          >
            {wallet ? (
              <>
                {walletName && (
                  <span style={{ fontSize: 8, opacity: 0.6, marginRight: 4 }}>{walletName}</span>
                )}
                {shortenAddress(wallet)}
              </>
            ) : (
              "Connect Wallet"
            )}
          </button>
        </div>
      </div>

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.map(([k, v]) => (
            <button key={k} onClick={() => handleNav(k)} className={`mobile-nav-item ${tab === k ? "active" : ""}`}>
              {v}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
