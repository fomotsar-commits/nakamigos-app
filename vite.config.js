/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
  server: {
    port: 8742,
    strictPort: true,
    open: true,
    proxy: {
      // Dev proxy: Vercel serverless functions don't run in vite dev,
      // so we intercept /api/* and forward directly to the real APIs.
      // In production, Vercel handles these routes as serverless functions.
      '/api/alchemy': {
        target: 'https://eth-mainnet.g.alchemy.com',
        changeOrigin: true,
        rewrite: (path) => {
          const url = new URL(path, 'http://localhost');
          const endpoint = url.searchParams.get('endpoint') || '';
          const params = new URLSearchParams(url.searchParams);
          params.delete('endpoint');
          const key = env.VITE_ALCHEMY_API_KEY || 'demo';
          const qs = params.toString();
          return `/nft/v3/${key}/${endpoint}${qs ? '?' + qs : ''}`;
        },
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            proxyReq.setHeader('Accept', 'application/json');
            // Fix: Vite proxy loses Content-Length on POST with rewrite.
            // Re-write body for POST requests.
            if (req.method === 'POST' && req.body) {
              const bodyData = JSON.stringify(req.body);
              proxyReq.setHeader('Content-Type', 'application/json');
              proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
              proxyReq.write(bodyData);
            }
          });
        },
      },
      '/api/eth-block': {
        target: 'https://eth-mainnet.g.alchemy.com',
        changeOrigin: true,
        rewrite: () => {
          const key = env.VITE_ALCHEMY_API_KEY || 'demo';
          return `/v2/${key}`;
        },
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            const body = JSON.stringify({
              jsonrpc: '2.0',
              method: 'eth_blockNumber',
              params: [],
              id: 1,
            });
            proxyReq.method = 'POST';
            proxyReq.setHeader('Content-Type', 'application/json');
            proxyReq.setHeader('Content-Length', Buffer.byteLength(body));
            proxyReq.write(body);
          });
        },
      },
      // Dev-only: return WS config so the WebSocket hook can connect
      '/api/ws-config': {
        target: 'http://localhost:8742',
        selfHandleResponse: true,
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes, req, res) => {
            const key = env.VITE_ALCHEMY_API_KEY || 'demo';
            const body = key === 'demo'
              ? JSON.stringify({ wsUrl: null, message: 'WebSocket not available with demo key' })
              : JSON.stringify({ wsUrl: `wss://eth-mainnet.g.alchemy.com/v2/${key}` });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(body);
          });
        },
      },
      '/api/opensea': {
        target: 'https://api.opensea.io',
        changeOrigin: true,
        rewrite: (path) => {
          const url = new URL(path, 'http://localhost');
          const apiPath = url.searchParams.get('path') || '';
          const params = new URLSearchParams(url.searchParams);
          params.delete('path');
          const qs = params.toString();
          return `/api/v2/${apiPath}${qs ? '?' + qs : ''}`;
        },
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            const key = env.VITE_OPENSEA_API_KEY;
            if (key) proxyReq.setHeader('x-api-key', key);
            proxyReq.setHeader('Accept', 'application/json');
          });
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: 'hidden',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // ── Vendor: React core (needed on every page) ──
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) {
            return 'vendor-react';
          }
          // ── Vendor: TanStack query + virtual (needed early) ──
          if (/node_modules\/@tanstack\/(react-query|react-virtual|query-core|virtual-core)\//.test(id)) {
            return 'vendor-query';
          }
          // ── Vendor: Framer Motion ──
          if (/node_modules\/framer-motion\//.test(id)) {
            return 'vendor-motion';
          }
          // ── Vendor: WalletConnect + Reown (huge, loaded only when wallet modal opens) ──
          if (/node_modules\/(@walletconnect|@reown|porto)\//.test(id)) {
            return 'vendor-walletconnect';
          }
          // ── Vendor: Coinbase wallet SDK ──
          if (/node_modules\/@coinbase\//.test(id)) {
            return 'vendor-coinbase';
          }
          // ── Vendor: MetaMask SDK (merge with web3 to avoid circular dep) ──
          if (/node_modules\/@metamask\//.test(id)) {
            return 'vendor-web3';
          }
          // ── Vendor: Core web3 (viem, wagmi, ethers, metamask) ──
          if (/node_modules\/(ethers|viem|wagmi|@wagmi|abitype|ox)\//
              .test(id) && !/node_modules\/(@walletconnect|@coinbase|@reown|porto|@base-org)\/node_modules\//.test(id)) {
            return 'vendor-web3';
          }
          // ── Vendor: Supabase ──
          if (/node_modules\/@supabase\//.test(id)) {
            return 'vendor-supabase';
          }
        },
      },
    },
  },
  esbuild: {
    drop: ['debugger'],
    pure: ['console.log', 'console.debug'],
  },
};
})
