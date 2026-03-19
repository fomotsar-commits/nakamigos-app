import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ShoppingCart from "../components/ShoppingCart";
import Listings from "../components/Listings";

// ═══ Mock modules ═══
vi.mock("../api", () => ({
  fulfillSeaportOrder: vi.fn(),
  getProvider: vi.fn(() => null),
  fetchTokensByIds: vi.fn(() => Promise.resolve([])),
  shortenAddress: (addr) => addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : "",
}));

vi.mock("../components/TransactionHistory", () => ({
  recordTransaction: vi.fn(),
}));

vi.mock("../components/SweepCalculator", () => ({
  default: () => <div data-testid="sweep-calculator">SweepCalculator</div>,
}));

vi.mock("../components/CollectionOffersPanel", () => ({
  default: () => <div data-testid="collection-offers">CollectionOffersPanel</div>,
}));

// ═══ Test data ═══
const mockNft = (id, price, hasOrder = true) => ({
  id: String(id),
  name: `Nakamigos #${id}`,
  image: `https://example.com/${id}.png`,
  imageLarge: `https://example.com/${id}-large.png`,
  attributes: [{ key: "Type", value: "Human" }],
  rank: id,
  price,
  orderHash: hasOrder ? `0xorder${id}` : null,
  orderData: hasOrder ? { mock: true } : null,
  protocolAddress: hasOrder ? "0xseaport" : null,
});

const mockListing = (id, price) => ({
  tokenId: String(id),
  price,
  marketplace: "OpenSea",
  maker: "0xseller",
  orderHash: `0xorder${id}`,
  orderData: { mock: true },
  protocolAddress: "0xseaport",
});

// ═══ ShoppingCart Tests ═══
describe("ShoppingCart", () => {
  const defaultProps = {
    cart: [],
    onRemove: vi.fn(),
    onClear: vi.fn(),
    onClose: vi.fn(),
    wallet: null,
    onConnect: vi.fn(),
    addToast: vi.fn(),
    isOpen: true,
    listings: [],
    onRefreshCart: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty cart state", () => {
    render(<ShoppingCart {...defaultProps} />);
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
  });

  it("renders cart items with prices", () => {
    const cart = [mockNft(100, 0.15), mockNft(200, 0.22)];
    render(<ShoppingCart {...defaultProps} cart={cart} />);
    expect(screen.getByText("Nakamigos #100")).toBeInTheDocument();
    expect(screen.getByText("Nakamigos #200")).toBeInTheDocument();
  });

  it("shows total price for items in cart", () => {
    const cart = [mockNft(100, 0.15), mockNft(200, 0.22)];
    render(<ShoppingCart {...defaultProps} cart={cart} />);
    // Total: 0.15 + 0.22 = 0.3700
    expect(screen.getByText("0.3700")).toBeInTheDocument();
  });

  it("shows item count badge", () => {
    const cart = [mockNft(1, 0.1), mockNft(2, 0.2), mockNft(3, 0.3)];
    render(<ShoppingCart {...defaultProps} cart={cart} />);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("calls onRemove when remove button is clicked", () => {
    const onRemove = vi.fn();
    const cart = [mockNft(100, 0.15)];
    render(<ShoppingCart {...defaultProps} cart={cart} onRemove={onRemove} />);

    const removeBtn = screen.getByLabelText("Remove Nakamigos #100 from cart");
    fireEvent.click(removeBtn);
    expect(onRemove).toHaveBeenCalledWith("100");
  });

  it("calls onClear when clear cart button is clicked", () => {
    const onClear = vi.fn();
    const cart = [mockNft(1, 0.1)];
    render(<ShoppingCart {...defaultProps} cart={cart} onClear={onClear} />);

    fireEvent.click(screen.getByText("CLEAR CART"));
    expect(onClear).toHaveBeenCalled();
  });

  it("prompts wallet connection when sweeping without wallet", () => {
    const onConnect = vi.fn();
    const cart = [mockNft(1, 0.1)];
    render(<ShoppingCart {...defaultProps} cart={cart} onConnect={onConnect} />);

    fireEvent.click(screen.getByText("CONNECT WALLET"));
    expect(onConnect).toHaveBeenCalled();
  });

  it("shows SWEEP ALL button when wallet is connected", () => {
    const cart = [mockNft(1, 0.1)];
    render(<ShoppingCart {...defaultProps} cart={cart} wallet="0xuser123" />);
    expect(screen.getByText("SWEEP ALL")).toBeInTheDocument();
  });

  it("shows confirmation step before purchasing", async () => {
    const cart = [mockNft(1, 0.1)];
    render(<ShoppingCart {...defaultProps} cart={cart} wallet="0xuser123" />);

    fireEvent.click(screen.getByText("SWEEP ALL"));
    await waitFor(() => {
      expect(screen.getByText("CONFIRM PURCHASE")).toBeInTheDocument();
    });
  });

  it("shows warning for items without order data", () => {
    const cart = [mockNft(1, 0.1, false)]; // no order hash
    render(<ShoppingCart {...defaultProps} cart={cart} wallet="0xuser123" />);
    expect(screen.getByText("NO ORDER")).toBeInTheDocument();
    expect(screen.getByText(/NOT PURCHASABLE/)).toBeInTheDocument();
  });

  it("detects stale prices and shows refresh button", () => {
    const cart = [mockNft(1, 0.1)];
    const listings = [mockListing(1, 0.15)]; // price changed from 0.1 to 0.15
    const onRefreshCart = vi.fn();
    render(<ShoppingCart {...defaultProps} cart={cart} listings={listings} onRefreshCart={onRefreshCart} />);

    expect(screen.getByText(/may have changed price/)).toBeInTheDocument();
    fireEvent.click(screen.getByText("REFRESH"));
    expect(onRefreshCart).toHaveBeenCalled();
  });

  it("closes on ESC key", () => {
    const onClose = vi.fn();
    render(<ShoppingCart {...defaultProps} onClose={onClose} />);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("cancels confirmation on ESC instead of closing", async () => {
    const onClose = vi.fn();
    const cart = [mockNft(1, 0.1)];
    render(<ShoppingCart {...defaultProps} cart={cart} wallet="0xuser123" onClose={onClose} />);

    // Enter confirmation mode
    fireEvent.click(screen.getByText("SWEEP ALL"));
    await waitFor(() => {
      expect(screen.getByText("CONFIRM PURCHASE")).toBeInTheDocument();
    });

    // ESC should cancel confirmation, not close cart
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText("CONFIRM PURCHASE")).not.toBeInTheDocument();
  });

  it("executes purchase on confirm", async () => {
    const { fulfillSeaportOrder } = await import("../api");
    fulfillSeaportOrder.mockResolvedValue({ success: true, hash: "0xtxhash123" });

    const onRemove = vi.fn();
    const addToast = vi.fn();
    const cart = [mockNft(1, 0.1)];

    render(
      <ShoppingCart
        {...defaultProps}
        cart={cart}
        wallet="0xuser123"
        onRemove={onRemove}
        addToast={addToast}
      />
    );

    // Click sweep, then confirm
    fireEvent.click(screen.getByText("SWEEP ALL"));
    await waitFor(() => {
      expect(screen.getByText("CONFIRM")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("CONFIRM"));

    await waitFor(() => {
      expect(fulfillSeaportOrder).toHaveBeenCalledWith(cart[0]);
      expect(onRemove).toHaveBeenCalledWith("1");
    });
  });

  it("handles purchase rejection gracefully", async () => {
    const { fulfillSeaportOrder } = await import("../api");
    fulfillSeaportOrder.mockResolvedValue({ error: "rejected", message: "Transaction rejected by user" });

    const addToast = vi.fn();
    const cart = [mockNft(1, 0.1), mockNft(2, 0.2)];

    render(
      <ShoppingCart
        {...defaultProps}
        cart={cart}
        wallet="0xuser123"
        addToast={addToast}
      />
    );

    fireEvent.click(screen.getByText("SWEEP ALL"));
    await waitFor(() => screen.getByText("CONFIRM"));
    fireEvent.click(screen.getByText("CONFIRM"));

    await waitFor(() => {
      expect(addToast).toHaveBeenCalledWith("Transaction cancelled by user", "info");
    });

    // Should stop after rejection — second item should NOT be attempted
    expect(fulfillSeaportOrder).toHaveBeenCalledTimes(1);
  });
});

// ═══ Listings Tests ═══
describe("Listings", () => {
  const defaultProps = {
    tokens: [],
    stats: { floor: 0.1, volume: 5000, owners: 5200, supply: 20000 },
    listings: [],
    listingsLoading: false,
    listingsError: null,
    listingsSource: null,
    activities: [],
    onPick: vi.fn(),
    wallet: null,
    onConnect: vi.fn(),
    addToast: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows floor price from stats", () => {
    render(<Listings {...defaultProps} />);
    expect(screen.getByText("FLOOR PRICE")).toBeInTheDocument();
    expect(screen.getByText("0.1000")).toBeInTheDocument();
  });

  it("shows loading skeleton when listings are loading", () => {
    render(<Listings {...defaultProps} listingsLoading={true} />);
    expect(screen.getByText(/fetching live listings/i)).toBeInTheDocument();
  });

  it("shows live indicator with real listings", () => {
    const listings = [mockListing(1, 0.12), mockListing(2, 0.15)];
    render(<Listings {...defaultProps} listings={listings} listingsSource="opensea" />);
    expect(screen.getByText(/LIVE/)).toBeInTheDocument();
    expect(screen.getAllByText(/OpenSea/).length).toBeGreaterThan(0);
  });

  it("renders listing cards with prices", () => {
    const listings = [mockListing(1, 0.12), mockListing(2, 0.15)];
    render(<Listings {...defaultProps} listings={listings} />);
    expect(screen.getByText("Nakamigos #1")).toBeInTheDocument();
    expect(screen.getByText("Nakamigos #2")).toBeInTheDocument();
  });

  it("shows buy button for listings with order data", () => {
    const listings = [mockListing(1, 0.12)];
    render(<Listings {...defaultProps} listings={listings} wallet="0xbuyer" />);
    expect(screen.getByText(/Buy 0\.1200 ETH/)).toBeInTheDocument();
  });

  it("shows OpenSea link for listings without order data", () => {
    const listings = [{
      tokenId: "1", price: 0.12, marketplace: "Blur",
      maker: "0xseller", orderHash: null, orderData: null, protocolAddress: null,
    }];
    render(<Listings {...defaultProps} listings={listings} />);
    expect(screen.getByText("Buy on OpenSea")).toBeInTheDocument();
  });

  it("prompts wallet connection for buy without wallet", async () => {
    const { fulfillSeaportOrder } = await import("../api");
    const onConnect = vi.fn();
    const listings = [mockListing(1, 0.12)];

    render(<Listings {...defaultProps} listings={listings} onConnect={onConnect} />);

    const buyBtn = screen.getByText(/Connect & Buy/);
    fireEvent.click(buyBtn);
    expect(onConnect).toHaveBeenCalled();
    expect(fulfillSeaportOrder).not.toHaveBeenCalled();
  });

  it("shows listed count and percentage", () => {
    const listings = Array.from({ length: 5 }, (_, i) => mockListing(i, 0.1 + i * 0.01));
    render(<Listings {...defaultProps} listings={listings} />);
    expect(screen.getByText("LISTED")).toBeInTheDocument();
  });

  it("shows owner count from stats", () => {
    render(<Listings {...defaultProps} />);
    expect(screen.getByText("OWNERS")).toBeInTheDocument();
    expect(screen.getByText("5,200")).toBeInTheDocument();
  });

  it("shows fallback message when no listings and not loading", () => {
    render(<Listings {...defaultProps} />);
    expect(screen.getByText(/listing data temporarily unavailable/i)).toBeInTheDocument();
  });

  it("shows recent sales as fallback when available", () => {
    const activities = [
      { type: "sale", token: { id: "500", name: "#500" }, price: 0.11, from: "0xseller", to: "0xbuyer", time: Date.now() - 60000, hash: "0x123" },
    ];
    render(<Listings {...defaultProps} activities={activities} />);
    expect(screen.getByText(/recent sales from the blockchain/i)).toBeInTheDocument();
  });

  it("calls onPick when a listing card is clicked", () => {
    const onPick = vi.fn();
    const listings = [mockListing(1, 0.12)];
    render(<Listings {...defaultProps} listings={listings} onPick={onPick} />);

    fireEvent.click(screen.getByText("Nakamigos #1"));
    expect(onPick).toHaveBeenCalled();
  });

  it("executes buy via Seaport when connected wallet clicks buy", async () => {
    const { fulfillSeaportOrder } = await import("../api");
    fulfillSeaportOrder.mockResolvedValue({ success: true, hash: "0xbuyhash" });

    const addToast = vi.fn();
    const listings = [mockListing(1, 0.12)];

    render(<Listings {...defaultProps} listings={listings} wallet="0xbuyer" addToast={addToast} />);

    const buyBtn = screen.getByText(/Buy 0\.1200 ETH/);
    fireEvent.click(buyBtn);

    await waitFor(() => {
      expect(fulfillSeaportOrder).toHaveBeenCalled();
      expect(addToast).toHaveBeenCalledWith(
        expect.stringContaining("Success"),
        "success"
      );
    });
  });

  it("shows error toast when purchase fails", async () => {
    const { fulfillSeaportOrder } = await import("../api");
    fulfillSeaportOrder.mockResolvedValue({ error: "insufficient", message: "Insufficient ETH balance" });

    const addToast = vi.fn();
    const listings = [mockListing(1, 0.12)];

    render(<Listings {...defaultProps} listings={listings} wallet="0xbuyer" addToast={addToast} />);

    fireEvent.click(screen.getByText(/Buy 0\.1200 ETH/));

    await waitFor(() => {
      expect(addToast).toHaveBeenCalledWith("Insufficient ETH balance", "error");
    });
  });
});
