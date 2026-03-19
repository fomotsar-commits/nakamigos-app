import { create } from "zustand";

// ═══ localStorage helpers ═══
function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const useAppStore = create((set, get) => ({
  // ── UI State ──
  selected: null,
  setSelected: (nft) => set({ selected: nft }),

  toasts: [],
  addToast: (message, type = "info", opts = {}) => {
    const id = Date.now() + Math.random();
    const toast = { id, message, type, ...opts };
    set((s) => ({ toasts: [...s.toasts, toast] }));
    if (!opts.persistent) {
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500);
    }
    return id;
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  cartOpen: false,
  setCartOpen: (v) => set({ cartOpen: v }),

  theaterNft: null,
  setTheaterNft: (nft) => set({ theaterNft: nft }),

  profileAddress: null,
  setProfileAddress: (addr) => set({ profileAddress: addr }),

  walletModalOpen: false,
  setWalletModalOpen: (v) => set({ walletModalOpen: v }),

  showKeyboardHelp: false,
  setShowKeyboardHelp: (v) => set({ showKeyboardHelp: v }),

  shareNft: null,
  setShareNft: (nft) => set({ shareNft: nft }),

  bundleListingOpen: false,
  setBundleListingOpen: (v) => set({ bundleListingOpen: v }),

  auctionNft: null,
  setAuctionNft: (nft) => set({ auctionNft: nft }),

  // ── Favorites ──
  favorites: loadJSON("nakamigos_favorites", []),
  toggleFavorite: (tokenId) => {
    set((s) => {
      const removing = s.favorites.includes(tokenId);
      const next = removing
        ? s.favorites.filter((id) => id !== tokenId)
        : [...s.favorites, tokenId];
      saveJSON("nakamigos_favorites", next);
      return { favorites: next };
    });
  },
  setFavorites: (favs) => {
    saveJSON("nakamigos_favorites", favs);
    set({ favorites: favs });
  },
  isFavorite: (tokenId) => get().favorites.includes(tokenId),

  // ── Cart ──
  cart: loadJSON("nakamigos_cart", []),
  addToCart: (nft, listings = []) => {
    const s = get();
    if (s.cart.find((n) => n.id === nft.id)) return;
    const listing = listings.find((l) => String(l.tokenId) === String(nft.id));
    const enriched = listing
      ? { ...nft, price: nft.price ?? listing.price, orderHash: nft.orderHash || listing.orderHash || null, orderData: nft.orderData || listing.orderData || null, protocolAddress: nft.protocolAddress || listing.protocolAddress || null }
      : nft;
    const next = [...s.cart, enriched];
    saveJSON("nakamigos_cart", next);
    set({ cart: next });
    s.addToast(`Added #${nft.id} to cart`, "success");
  },
  removeFromCart: (id) => {
    set((s) => {
      const next = s.cart.filter((n) => n.id !== id);
      saveJSON("nakamigos_cart", next);
      return { cart: next };
    });
  },
  clearCart: () => {
    saveJSON("nakamigos_cart", []);
    set({ cart: [] });
  },
  refreshCart: (listings) => {
    set((s) => {
      const updated = s.cart.map((item) => {
        const current = listings.find((l) => String(l.tokenId) === String(item.id));
        if (!current) return item;
        return { ...item, price: current.price, orderHash: current.orderHash || item.orderHash };
      });
      saveJSON("nakamigos_cart", updated);
      return { cart: updated };
    });
    get().addToast("Cart prices refreshed", "success");
  },

  // ── Bulk Selection (My NFTs) ──
  bulkSelected: new Set(),
  toggleBulkSelect: (id) => set((s) => {
    const next = new Set(s.bulkSelected);
    if (next.has(id)) next.delete(id); else next.add(id);
    return { bulkSelected: next };
  }),
  clearBulkSelect: () => set({ bulkSelected: new Set() }),
  selectAllBulk: (ids) => set({ bulkSelected: new Set(ids) }),
}));

export default useAppStore;
