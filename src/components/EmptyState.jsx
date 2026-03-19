const EMPTY_STATES = {
  favorites: {
    icon: "\u2661",
    title: "No favorites yet",
    subtitle: "Click the heart on any NFT to save it here",
    action: "Browse Gallery",
    tab: "gallery",
  },
  watchlist: {
    icon: "\uD83D\uDC41",
    title: "Watchlist is empty",
    subtitle: "Add NFTs to track price changes and get alerts",
    action: "Browse Gallery",
    tab: "gallery",
  },
  cart: {
    icon: "\uD83D\uDED2",
    title: "Cart is empty",
    subtitle: "Add listed NFTs to your cart for batch purchasing",
    action: "View Listings",
    tab: "listings",
  },
  search: {
    icon: "\uD83D\uDD0D",
    title: "No results found",
    subtitle: "Try a different search term or clear your filters",
  },
  filters: {
    icon: "\uD83D\uDD27",
    title: "No NFTs match these filters",
    subtitle: "Try removing some filters or adjusting the price range",
  },
  activity: {
    icon: "\uD83D\uDCCA",
    title: "No activity yet",
    subtitle: "Activity will appear here as trades happen",
  },
  bids: {
    icon: "\uD83D\uDCB0",
    title: "No active bids",
    subtitle: "Your open bids and offers will appear here",
  },
  trades: {
    icon: "\uD83E\uDD1D",
    title: "No trade offers",
    subtitle: "Create a trade to swap NFTs with other holders",
  },
  collection: {
    icon: "\uD83D\uDDBC",
    title: "No Nakamigos found",
    subtitle: "Connect your wallet to see your collection, or start browsing to find your first",
    action: "Browse Gallery",
    tab: "gallery",
  },
};

export default function EmptyState({ type, onAction, customTitle, customSubtitle }) {
  const config = EMPTY_STATES[type] || EMPTY_STATES.search;
  const title = customTitle || config.title;
  const subtitle = customSubtitle || config.subtitle;

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "60px 24px",
      textAlign: "center",
      minHeight: 280,
    }}>
      <div style={{
        fontSize: 48,
        marginBottom: 16,
        opacity: 0.3,
        filter: "grayscale(0.5)",
      }}>
        {config.icon}
      </div>
      <div style={{
        fontFamily: "var(--display)",
        fontSize: 16,
        color: "var(--text)",
        marginBottom: 8,
        fontWeight: 600,
      }}>
        {title}
      </div>
      <div style={{
        fontFamily: "var(--mono)",
        fontSize: 11,
        color: "var(--text-muted)",
        maxWidth: 320,
        lineHeight: 1.6,
        marginBottom: config.action ? 20 : 0,
      }}>
        {subtitle}
      </div>
      {config.action && onAction && (
        <button
          onClick={() => onAction(config.tab)}
          style={{
            fontFamily: "var(--pixel)",
            fontSize: 10,
            padding: "10px 24px",
            borderRadius: 10,
            border: "1px solid var(--naka-blue)",
            background: "rgba(111, 168, 220, 0.08)",
            color: "var(--naka-blue)",
            cursor: "pointer",
            letterSpacing: "0.04em",
            transition: "background 0.2s",
          }}
        >
          {config.action}
        </button>
      )}
    </div>
  );
}
