import { useState, useCallback, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./App.css";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import { WalletProvider, useWallet } from "./contexts/WalletContext";
import Background from "./components/Background";
import Header from "./components/Header";
import Hero from "./components/Hero";
import Gallery from "./components/Gallery";
import Modal from "./components/Modal";
import Toast from "./components/Toast";
import NftMarquee from "./components/NftMarquee";
import SplashScreen from "./components/SplashScreen";
import ShoppingCart from "./components/ShoppingCart";
import PageTransition from "./components/PageTransition";
import PriceAlertPanel, { usePriceAlerts } from "./components/PriceAlerts";
import ErrorBoundary from "./components/ErrorBoundary";
import NotFound from "./components/NotFound";
import MobileNav from "./components/MobileNav";
import useNfts from "./hooks/useNfts";
import useCollection from "./hooks/useCollection";
import useListings from "./hooks/useListings";
import useSound from "./hooks/useSound";
import useHolderStatus from "./hooks/useHolderStatus.jsx";
import { syncFavorites, addFavoriteRemote, removeFavoriteRemote } from "./lib/userdata";

// Lazy-loaded tab components (code-split to reduce initial bundle)
const About = lazy(() => import("./components/About"));
const Analytics = lazy(() => import("./components/Analytics"));
const MyCollection = lazy(() => import("./components/MyCollection"));
const Listings = lazy(() => import("./components/Listings"));
const TraitExplorer = lazy(() => import("./components/TraitExplorer"));
const ActivityFeed = lazy(() => import("./components/ActivityFeed"));
const Favorites = lazy(() => import("./components/Favorites"));
const NftCompare = lazy(() => import("./components/NftCompare"));
const Watchlist = lazy(() => import("./components/Watchlist"));
const BidManager = lazy(() => import("./components/BidManager"));
const WhaleIntelligence = lazy(() => import("./components/WhaleIntelligence"));
const CommunityChat = lazy(() => import("./components/CommunityChat"));
const TransactionHistory = lazy(() => import("./components/TransactionHistory"));
const RaritySniper = lazy(() => import("./components/RaritySniper"));
const TheaterMode = lazy(() => import("./components/TheaterMode"));
const OnChainProfile = lazy(() => import("./components/OnChainProfile"));
const WalletModal = lazy(() => import("./components/WalletModal"));
const ShareCard = lazy(() => import("./components/ShareCard"));
const KeyboardHelp = lazy(() => import("./components/KeyboardHelp"));
const Onboarding = lazy(() => import("./components/Onboarding"));
const EditProfile = lazy(() => import("./components/EditProfile"));
const NftOfTheWeek = lazy(() => import("./components/NftOfTheWeek"));
const BundleListing = lazy(() => import("./components/BundleListing"));
const CreateAuction = lazy(() => import("./components/CreateAuction"));
const PortfolioTracker = lazy(() => import("./components/PortfolioTracker"));

// ═══ Rich Skeleton Fallbacks (replaces plain "Loading...") ═══
function LazyFallback() {
  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 16px" }}>
      <div style={{ display: "flex", gap: 12, marginBottom: 20, alignItems: "center" }}>
        <div className="skeleton" style={{ width: 200, height: 38, borderRadius: 10 }} />
        <div className="skeleton" style={{ width: 140, height: 38, borderRadius: 10 }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton-card card-reveal" style={{ animationDelay: `${i * 40}ms`, borderRadius: 12, overflow: "hidden" }}>
            <div className="skeleton skeleton-image" style={{ height: 200 }} />
            <div className="skeleton-info" style={{ padding: 12 }}>
              <div className="skeleton skeleton-line" style={{ width: "70%" }} />
              <div className="skeleton skeleton-line short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══ Favorites (localStorage) ═══
function loadFavorites() {
  try { return JSON.parse(localStorage.getItem("nakamigos_favorites") || "[]"); } catch { return []; }
}
function saveFavorites(ids) {
  try { localStorage.setItem("nakamigos_favorites", JSON.stringify(ids)); } catch { /* quota exceeded */ }
}

// ═══ Cart (localStorage) ═══
function loadCart() {
  try { return JSON.parse(localStorage.getItem("nakamigos_cart") || "[]"); } catch { return []; }
}
function saveCart(items) {
  try { localStorage.setItem("nakamigos_cart", JSON.stringify(items)); } catch { /* quota exceeded */ }
}

// ═══ Route-based tab mapping (now includes portfolio + deep links) ═══
const VALID_TABS = ["gallery", "whales", "about", "analytics", "collection", "listings", "traits", "activity", "favorites", "trade", "watchlist", "bids", "alerts", "chat", "history", "sniper", "portfolio"];

function pathToTab(pathname) {
  const segments = pathname.replace(/^\//, "").split("/");
  const segment = segments[0] || "gallery";
  if (segment === "" || segment === "gallery") return "gallery";
  // Deep link: /nft/:id
  if (segment === "nft") return "gallery";
  return VALID_TABS.includes(segment) ? segment : "404";
}

function extractDeepLinkTokenId(pathname) {
  const match = pathname.match(/^\/nft\/(\d+)/);
  if (!match) return null;
  const id = parseInt(match[1], 10);
  // Validate token ID is within the collection range (0-19999)
  return id >= 0 && id < 20000 ? String(id) : null;
}

// Tab index for keyboard shortcuts
const TAB_KEYS = {
  "1": "gallery",
  "2": "listings",
  "3": "traits",
  "4": "analytics",
  "5": "activity",
  "6": "favorites",
  "7": "trade",
  "8": "watchlist",
  "9": "whales",
  "0": "about",
};

// ═══ Register Service Worker ═══
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

function AppInner() {
  const { theme: themeName, cycleTheme } = useTheme();
  const { address: wallet, disconnect, walletName } = useWallet();
  const location = useLocation();
  const navigate = useNavigate();

  const tab = useMemo(() => pathToTab(location.pathname), [location.pathname]);

  const [splashDone, setSplashDone] = useState(false);
  const [selected, setSelected] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [showTop, setShowTop] = useState(false);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [cart, setCart] = useState(loadCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [theaterNft, setTheaterNft] = useState(null);
  const [profileAddress, setProfileAddress] = useState(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [shareNft, setShareNft] = useState(null);
  const [bundleListingOpen, setBundleListingOpen] = useState(false);
  const [auctionNft, setAuctionNft] = useState(null);
  const focusIndexRef = useRef(-1);

  const { play, muted, toggleMute } = useSound();
  const { stats, activities, isLive, isWebSocketConnected } = useCollection();
  const nfts = useNfts();
  const { listings, listingsLoading, listingsError, listingsSource, refreshListings, lastRefresh } = useListings();
  const { tier: holderTier, count: holderCount } = useHolderStatus(wallet);
  const [showOnboarding, setShowOnboarding] = useState(() => !localStorage.getItem("nakamigos_onboarded"));

  // ═══ Deep link: /nft/:id — auto-open modal ═══
  useEffect(() => {
    const tokenId = extractDeepLinkTokenId(location.pathname);
    if (!tokenId) return;
    // Find token in loaded data
    const token = nfts.allTokens.find((t) => String(t.id) === tokenId);
    if (token) {
      setSelected(token);
    } else if (nfts.allTokens.length > 0) {
      // Token not loaded yet — create a minimal stub
      setSelected({ id: tokenId, name: `Nakamigos #${tokenId}`, attributes: [], image: null });
    }
  }, [location.pathname, nfts.allTokens]);

  // Scroll listener
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleTabChange = useCallback((newTab) => {
    navigate(`/${newTab === "gallery" ? "" : newTab}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
    play("click");
    focusIndexRef.current = -1;
  }, [navigate, play]);

  // ═══ Keyboard shortcuts (power-user mode) ═══
  useEffect(() => {
    const getCards = () => Array.from(document.querySelectorAll(".nft-card"));
    const scrollToCard = (card) => {
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.classList.add("keyboard-focus");
      getCards().forEach(c => { if (c !== card) c.classList.remove("keyboard-focus"); });
    };

    const handleKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (TAB_KEYS[e.key]) {
        e.preventDefault();
        handleTabChange(TAB_KEYS[e.key]);
        return;
      }

      const key = e.key.toLowerCase();

      if (key === "j" || key === "k") {
        e.preventDefault();
        const cards = getCards();
        if (!cards.length) return;
        if (key === "j") {
          focusIndexRef.current = Math.min(focusIndexRef.current + 1, cards.length - 1);
        } else {
          focusIndexRef.current = Math.max(focusIndexRef.current - 1, 0);
        }
        scrollToCard(cards[focusIndexRef.current]);
        play("click");
        return;
      }

      if (e.key === "Enter") {
        const cards = getCards();
        const card = cards[focusIndexRef.current];
        if (card) {
          e.preventDefault();
          card.closest(".card-reveal")?.click();
          play("click");
        }
        return;
      }

      switch (key) {
        case "g": handleTabChange("gallery"); break;
        case "s":
        case "/":
          e.preventDefault();
          document.querySelector(".search-input")?.focus();
          break;
        case "m":
          toggleMute();
          break;
        case "?":
          e.preventDefault();
          setShowKeyboardHelp(prev => !prev);
          break;
        case "escape":
          if (showKeyboardHelp) {
            setShowKeyboardHelp(false);
          } else {
            setSelected(null);
            if (location.pathname.startsWith("/nft/")) navigate("/", { replace: true });
            getCards().forEach(c => c.classList.remove("keyboard-focus"));
            focusIndexRef.current = -1;
          }
          break;
        default: break;
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleTabChange, play, toggleMute, showKeyboardHelp, location.pathname, navigate]);

  // ═══ Toast system — supports undo actions ═══
  const addToast = useCallback((message, type = "info", opts = {}) => {
    const id = Date.now() + Math.random();
    const createdAt = Date.now();
    setToasts((prev) => {
      // Deduplicate: if same message exists in last 500ms, skip
      if (prev.some((t) => t.message === message && createdAt - t.createdAt < 500)) return prev;
      return [...prev, { id, message, type, createdAt, ...opts }];
    });
    if (!opts.persistent) {
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
    }
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleConnect = useCallback(() => {
    setWalletModalOpen(true);
  }, []);

  const handleDisconnect = useCallback(() => {
    disconnect();
    addToast("Wallet disconnected", "info");
  }, [disconnect, addToast]);

  const toggleFavorite = useCallback((tokenId) => {
    setFavorites((prev) => {
      const removing = prev.includes(tokenId);
      const next = removing
        ? prev.filter((id) => id !== tokenId)
        : [...prev, tokenId];
      saveFavorites(next);
      if (wallet) {
        if (removing) removeFavoriteRemote(wallet, tokenId);
        else addFavoriteRemote(wallet, tokenId);
      }
      return next;
    });
    play("favorite");
  }, [play, wallet]);

  // Sync favorites from Supabase on wallet connect
  useEffect(() => {
    if (!wallet) return;
    syncFavorites(wallet, favorites).then((merged) => {
      setFavorites(merged);
      saveFavorites(merged);
    });
  }, [wallet]); // eslint-disable-line react-hooks/exhaustive-deps

  const isFavorite = useCallback((tokenId) => favorites.includes(tokenId), [favorites]);

  // ═══ Cart functions ═══
  const addToCart = useCallback((nft) => {
    setCart(prev => {
      if (prev.find(n => n.id === nft.id)) return prev;
      const listing = listings.find(l => String(l.tokenId) === String(nft.id));
      const enriched = listing
        ? {
            ...nft,
            price: nft.price ?? listing.price,
            orderHash: nft.orderHash || listing.orderHash || null,
            orderData: nft.orderData || listing.orderData || null,
            protocolAddress: nft.protocolAddress || listing.protocolAddress || null,
          }
        : nft;
      const next = [...prev, enriched];
      saveCart(next);
      addToast(`Added #${nft.id} to cart`, "success");
      play("cart");
      return next;
    });
  }, [addToast, listings, play]);

  const removeFromCart = useCallback((id) => {
    setCart(prev => {
      const removed = prev.find((n) => n.id === id);
      const next = prev.filter(n => n.id !== id);
      saveCart(next);
      // Undo toast
      if (removed) {
        addToast(`Removed #${id} from cart`, "info", {
          undoAction: () => {
            setCart((p) => {
              const restored = [...p, removed];
              saveCart(restored);
              return restored;
            });
          },
        });
      }
      return next;
    });
  }, [addToast]);

  const clearCart = useCallback(() => {
    setCart([]);
    saveCart([]);
  }, []);

  const refreshCart = useCallback(() => {
    setCart(prev => {
      const updated = prev.map(item => {
        const currentListing = listings.find(l => String(l.tokenId) === String(item.id));
        if (!currentListing) return item;
        return { ...item, price: currentListing.price, orderHash: currentListing.orderHash || item.orderHash };
      });
      saveCart(updated);
      return updated;
    });
    addToast("Cart prices refreshed", "success");
  }, [listings, addToast]);

  // ═══ Price Alerts background monitoring ═══
  usePriceAlerts(nfts.allTokens, addToast);

  // ═══ Splash screen ═══
  if (!splashDone) {
    return <SplashScreen onComplete={() => setSplashDone(true)} />;
  }

  // ═══ Tab content renderer ═══
  const renderTab = () => {
    switch (tab) {
      case "gallery":
        return (
          <>
            <Hero stats={stats} tokens={nfts.allTokens} onPick={setSelected} />
            <NftMarquee tokens={nfts.allTokens} onPick={setSelected} />
            <Gallery
              tokens={nfts.tokens}
              allTokens={nfts.allTokens}
              loading={nfts.loading}
              error={nfts.error}
              hasMore={nfts.hasMore}
              onLoadMore={nfts.loadMore}
              onFilter={nfts.changeFilter}
              onPick={setSelected}
              traitFilters={nfts.traitFilters}
              activeFilters={nfts.activeFilters}
              sortBy={nfts.sortBy}
              onSort={nfts.setSortBy}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              cart={cart}
              onAddToCart={addToCart}
              listings={listings}
            />
          </>
        );
      case "listings":
        return (
          <Listings
            tokens={nfts.allTokens} stats={stats} listings={listings}
            listingsLoading={listingsLoading} listingsError={listingsError}
            listingsSource={listingsSource} activities={activities}
            onPick={setSelected} wallet={wallet} onConnect={handleConnect} addToast={addToast}
            onAddToCart={addToCart} cart={cart}
          />
        );
      case "traits":
        return <TraitExplorer tokens={nfts.allTokens} listings={listings} onPick={setSelected} wallet={wallet} onConnect={handleConnect} addToast={addToast} />;
      case "analytics":
        return <Analytics tokens={nfts.allTokens} stats={stats} activities={activities} />;
      case "activity":
        return <ActivityFeed activities={activities} isLive={isLive} isWebSocketConnected={isWebSocketConnected} addToast={addToast} />;
      case "favorites":
        return <Favorites tokens={nfts.allTokens} favorites={favorites} onPick={setSelected} onToggleFavorite={toggleFavorite} />;
      case "trade":
        return <NftCompare tokens={nfts.allTokens} onPick={setSelected} wallet={wallet} onConnect={handleConnect} addToast={addToast} />;
      case "watchlist":
        return <Watchlist tokens={nfts.allTokens} onPick={setSelected} addToast={addToast} />;
      case "collection":
        return <MyCollection wallet={wallet} onPick={setSelected} onConnect={handleConnect} addToast={addToast} />;
      case "whales":
        return <WhaleIntelligence onViewProfile={setProfileAddress} />;
      case "about":
        return <About stats={stats} />;
      case "bids":
        return <BidManager wallet={wallet} onConnect={handleConnect} addToast={addToast} onPick={setSelected} tokens={nfts.allTokens} />;
      case "alerts":
        return <PriceAlertPanel tokens={nfts.allTokens} addToast={addToast} />;
      case "chat":
        return <CommunityChat wallet={wallet} onConnect={handleConnect} addToast={addToast} holderTier={holderTier} />;
      case "history":
        return <TransactionHistory wallet={wallet} />;
      case "portfolio":
        return <PortfolioTracker wallet={wallet} onConnect={handleConnect} onPick={setSelected} addToast={addToast} stats={stats} />;
      case "sniper":
        return (
          <RaritySniper
            tokens={nfts.allTokens}
            listings={listings}
            onPick={setSelected}
            addToast={addToast}
            onAddToCart={addToCart}
            wallet={wallet}
            onConnect={handleConnect}
          />
        );
      default:
        return <NotFound onGoHome={() => handleTabChange("gallery")} />;
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "transparent", color: "var(--text)", fontFamily: "var(--display)", position: "relative", paddingBottom: 60 }}>
      <a href="#main-content" className="skip-nav">Skip to main content</a>
      <Background />

      <Header
        tab={tab}
        setTab={handleTabChange}
        wallet={wallet}
        setWallet={handleDisconnect}
        onConnect={handleConnect}
        activities={activities}
        isLive={isLive || nfts.isLive}
        cartCount={cart.length}
        onCartToggle={() => setCartOpen(!cartOpen)}
        themeName={themeName}
        onCycleTheme={cycleTheme}
        walletName={walletName}
        lastRefresh={lastRefresh}
      />

      <main id="main-content" role="main">
      <ErrorBoundary title="Tab error" onReset={() => handleTabChange("gallery")}>
      <Suspense fallback={<LazyFallback />}>
      <PageTransition tabKey={tab}>
        {renderTab()}
      </PageTransition>
      </Suspense>
      </ErrorBoundary>
      </main>

      <ErrorBoundary title="Modal error" onReset={() => setSelected(null)}>
      <Modal
        nft={selected}
        onClose={() => {
          setSelected(null);
          // Clear deep link URL when closing modal
          if (location.pathname.startsWith("/nft/")) navigate("/", { replace: true });
        }}
        isFavorite={selected ? isFavorite(selected.id) : false}
        onToggleFavorite={toggleFavorite}
        wallet={wallet}
        onConnect={handleConnect}
        addToast={addToast}
        onTheater={() => setTheaterNft(selected)}
        onShare={() => setShareNft(selected)}
        onViewProfile={setProfileAddress}
        floorPrice={stats?.floor}
        allTokens={nfts.allTokens}
      />
      </ErrorBoundary>

      <ShoppingCart
        cart={cart}
        onRemove={removeFromCart}
        onClear={clearCart}
        onClose={() => setCartOpen(false)}
        wallet={wallet}
        onConnect={handleConnect}
        addToast={addToast}
        isOpen={cartOpen}
        listings={listings}
        onRefreshCart={refreshCart}
      />

      {theaterNft && (
        <Suspense fallback={null}>
          <TheaterMode
            nft={theaterNft}
            onClose={() => setTheaterNft(null)}
            isFavorite={isFavorite(theaterNft.id)}
            onToggleFavorite={toggleFavorite}
          />
        </Suspense>
      )}

      {profileAddress && (
        <Suspense fallback={null}>
          <OnChainProfile
            address={profileAddress}
            onClose={() => setProfileAddress(null)}
            onPick={setSelected}
          />
        </Suspense>
      )}

      {walletModalOpen && (
        <Suspense fallback={null}>
          <WalletModal
            onClose={() => setWalletModalOpen(false)}
            addToast={addToast}
          />
        </Suspense>
      )}

      {shareNft && (
        <Suspense fallback={null}>
          <ShareCard nft={shareNft} onClose={() => setShareNft(null)} />
        </Suspense>
      )}

      {showKeyboardHelp && (
        <Suspense fallback={null}>
          <KeyboardHelp onClose={() => setShowKeyboardHelp(false)} />
        </Suspense>
      )}

      {showOnboarding && (
        <Suspense fallback={null}>
          <Onboarding onComplete={() => setShowOnboarding(false)} />
        </Suspense>
      )}

      {bundleListingOpen && (
        <Suspense fallback={null}>
          <BundleListing
            nfts={nfts.allTokens?.filter(t => t.owner?.toLowerCase() === wallet?.toLowerCase()) || []}
            wallet={wallet}
            onClose={() => setBundleListingOpen(false)}
            addToast={addToast}
            onConnect={handleConnect}
          />
        </Suspense>
      )}

      {auctionNft && (
        <Suspense fallback={null}>
          <CreateAuction
            nft={auctionNft}
            wallet={wallet}
            onClose={() => setAuctionNft(null)}
            addToast={addToast}
            onConnect={handleConnect}
          />
        </Suspense>
      )}

      <Toast toasts={toasts} onRemove={removeToast} />

      {/* Mobile Bottom Navigation */}
      <MobileNav tab={tab} onTabChange={handleTabChange} />

      {/* Sound toggle + keyboard help hint */}
      <div className="desktop-controls" style={{ position: "fixed", bottom: 16, left: 16, zIndex: 100, display: "flex", gap: 8 }}>
        <button
          onClick={toggleMute}
          style={{
            width: 32, height: 32, borderRadius: 8,
            background: "var(--surface-glass)", border: "1px solid var(--border)",
            backdropFilter: "var(--glass-blur)", color: "var(--text-muted)",
            cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center",
          }}
          title={muted ? "Unmute sounds" : "Mute sounds"}
          aria-label={muted ? "Unmute sounds" : "Mute sounds"}
        >
          {muted ? "\uD83D\uDD07" : "\uD83D\uDD0A"}
        </button>
        <button
          onClick={() => setShowKeyboardHelp(true)}
          style={{
            height: 32, borderRadius: 8, padding: "0 10px",
            background: "var(--surface-glass)", border: "1px solid var(--border)",
            backdropFilter: "var(--glass-blur)", color: "var(--text-muted)",
            cursor: "pointer", fontFamily: "var(--mono)", fontSize: 10,
            display: "flex", alignItems: "center", gap: 4,
          }}
          title="Keyboard shortcuts"
          aria-label="Keyboard shortcuts"
        >
          <span style={{ background: "rgba(255,255,255,0.08)", borderRadius: 4, padding: "1px 5px", fontSize: 11 }}>?</span>
          <span>Keys</span>
        </button>
      </div>

      <button
        className={`back-to-top ${showTop ? "visible" : ""}`}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Back to top"
      >
        {"\u2191"}
      </button>

      <footer className="footer-full pixel-border-top">
        <div className="footer-inner">
          <div className="footer-brand">
            <img src="/splash/skeleton.png" alt="N" className="header-logo-icon" style={{ width: 28, height: 28, objectFit: "cover", imageRendering: "pixelated" }} />
            <div>
              <div style={{ fontFamily: "var(--pixel)", fontSize: 9, color: "var(--naka-blue)", letterSpacing: "0.04em" }}>NAKAMIGOS</div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>The Gallery</div>
            </div>
          </div>
          <div className="footer-links">
            {[
              ["OpenSea", "https://opensea.io/collection/nakamigos/"],
              ["Blur", "https://blur.io/eth/collection/nakamigos"],
              ["Etherscan", "https://etherscan.io/address/0xd774557b647330c91bf44cfeab205095f7e6c367"],
              ["Twitter", "https://x.com/Nakamigos"],
              ["HiFo Labs", "https://www.hifolabs.com"],
            ].map(([label, url]) => (
              <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label}</a>
            ))}
          </div>
          <div className="footer-meta">
            <span style={{ fontFamily: "var(--pixel)", fontSize: 7, color: "var(--text-muted)", letterSpacing: "0.06em" }}>ERC-721 {"\u00b7"} ETHEREUM {"\u00b7"} 20,000 SUPPLY</span>
            <span>Created by HiFo Labs {"\u00b7"} Gallery by Nakamigos Community</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <ThemeProvider>
        <AppInner />
      </ThemeProvider>
    </WalletProvider>
  );
}
