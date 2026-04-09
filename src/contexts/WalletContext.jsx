import { createContext, useContext, useMemo, useCallback } from "react";
import { WagmiProvider, useAccount, useConnect, useDisconnect, useSwitchChain, createConfig, http } from "wagmi";
import { mainnet } from "wagmi/chains";
import { metaMask, walletConnect, coinbaseWallet, injected } from "wagmi/connectors";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// ═══ Wagmi Configuration ═══
// Get a free project ID at https://cloud.reown.com (formerly cloud.walletconnect.com)
const WALLETCONNECT_PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "";
const HAS_WC_PROJECT_ID = !!WALLETCONNECT_PROJECT_ID;

const connectorList = [
  metaMask({ shimDisconnect: true }),
  injected({
    target: {
      id: "phantom",
      name: "Phantom",
      provider: (win) => win?.phantom?.ethereum,
    },
  }),
  injected({
    target: {
      id: "rainbow",
      name: "Rainbow",
      provider: (win) => win?.rainbow?.ethereum,
    },
  }),
  coinbaseWallet({ appName: "NFT Gallery" }),
];

// Only add WalletConnect + Rainbow when a real project ID is configured
if (HAS_WC_PROJECT_ID) {
  connectorList.push(
    walletConnect({ projectId: WALLETCONNECT_PROJECT_ID, showQrModal: true }),
  );
}

const config = createConfig({
  chains: [mainnet],
  connectors: connectorList,
  transports: {
    [mainnet.id]: http(),
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,        // 5 minutes default
      gcTime: 30 * 60_000,          // 30 minutes before garbage collection
      retry: 3,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
      refetchOnWindowFocus: false,   // Critical for NFT apps — prevents disruptive refetches
    },
  },
});

// ═══ Wallet Contexts (split for granular re-renders) ═══
const WalletContext = createContext(undefined);
const WalletStateContext = createContext(undefined);
const WalletActionsContext = createContext(undefined);
const WalletUIContext = createContext(undefined);

// ═══ Wrong Network Banner ═══
function WrongNetworkBanner({ onSwitch, switching }) {
  return (
    <div
      role="alert"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10400,
        background: "linear-gradient(135deg, #dc2626, #b91c1c)",
        color: "#fff",
        padding: "12px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        fontFamily: "var(--display, system-ui)",
        fontSize: 14,
        fontWeight: 600,
        boxShadow: "0 4px 20px rgba(220,38,38,0.4)",
      }}
    >
      <span style={{ fontSize: 18 }}>&#9888;</span>
      <span>Wrong network detected. This app requires Ethereum Mainnet.</span>
      <button
        onClick={onSwitch}
        disabled={switching}
        style={{
          background: "#fff",
          color: "#dc2626",
          border: "none",
          borderRadius: 6,
          padding: "6px 16px",
          fontWeight: 700,
          fontSize: 12,
          cursor: switching ? "not-allowed" : "pointer",
          opacity: switching ? 0.7 : 1,
          fontFamily: "var(--mono, monospace)",
        }}
      >
        {switching ? "Switching..." : "Switch to Mainnet"}
      </button>
    </div>
  );
}

function WalletInner({ children }) {
  const { address, isConnected, connector: activeConnector, chain } = useAccount();
  const { connect, connectors, isPending, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const walletName = activeConnector?.name || null;
  const isWrongNetwork = isConnected && chain?.id !== mainnet.id;

  const handleSwitchChain = useCallback(() => {
    switchChain({ chainId: mainnet.id });
  }, [switchChain]);

  const connectWallet = useCallback(
    (connectorId) => {
      if (connectorId) {
        const c = connectors.find((cn) => cn.id === connectorId || cn.name === connectorId);
        if (c) {
          connect({ connector: c });
          return;
        }
      }
      // Default: try injected first
      const inj = connectors.find((c) => c.id === "injected");
      if (inj) {
        connect({ connector: inj });
      } else if (connectors.length > 0) {
        connect({ connector: connectors[0] });
      }
    },
    [connect, connectors]
  );

  const availableConnectors = useMemo(
    () =>
      connectors.map((c) => ({
        id: c.id,
        name: c.name,
        icon: c.icon,
      })),
    [connectors]
  );

  // ── Split context values ──

  const stateValue = useMemo(
    () => ({
      address: address || null,
      isConnected,
      walletName,
      isWrongNetwork,
    }),
    [address, isConnected, walletName, isWrongNetwork]
  );

  const actionsValue = useMemo(
    () => ({
      connectWallet,
      disconnect,
      switchChain: handleSwitchChain,
    }),
    [connectWallet, disconnect, handleSwitchChain]
  );

  const uiValue = useMemo(
    () => ({
      isPending,
      connectError: connectError?.message || null,
      availableConnectors,
      isSwitching,
    }),
    [isPending, connectError, availableConnectors, isSwitching]
  );

  // Legacy combined value for backward-compat useWallet()
  const value = useMemo(
    () => ({ ...stateValue, ...actionsValue, ...uiValue }),
    [stateValue, actionsValue, uiValue]
  );

  return (
    <WalletContext.Provider value={value}>
      <WalletStateContext.Provider value={stateValue}>
        <WalletActionsContext.Provider value={actionsValue}>
          <WalletUIContext.Provider value={uiValue}>
            {isWrongNetwork && (
              <WrongNetworkBanner onSwitch={handleSwitchChain} switching={isSwitching} />
            )}
            {children}
          </WalletUIContext.Provider>
        </WalletActionsContext.Provider>
      </WalletStateContext.Provider>
    </WalletContext.Provider>
  );
}

export function WalletProvider({ children }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <WalletInner>{children}</WalletInner>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

// ═══ Granular hooks (prefer these for performance) ═══

export function useWalletState() {
  const ctx = useContext(WalletStateContext);
  if (!ctx) throw new Error("useWalletState must be used within a WalletProvider");
  return ctx;
}

export function useWalletActions() {
  const ctx = useContext(WalletActionsContext);
  if (!ctx) throw new Error("useWalletActions must be used within a WalletProvider");
  return ctx;
}

export function useWalletUI() {
  const ctx = useContext(WalletUIContext);
  if (!ctx) throw new Error("useWalletUI must be used within a WalletProvider");
  return ctx;
}

// ═══ Legacy combined hook (backward compatible) ═══

export function useWallet() {
  return { ...useWalletState(), ...useWalletActions(), ...useWalletUI() };
}

// Re-export wagmi config for use in api.js
export { config, HAS_WC_PROJECT_ID };
