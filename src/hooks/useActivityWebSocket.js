import { useState, useEffect, useRef, useCallback } from "react";
import { CONTRACT } from "../constants";

const ALCHEMY_KEY = import.meta.env.VITE_ALCHEMY_API_KEY || "demo";
const WS_URL = `wss://eth-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`;

// ERC-721 Transfer event topic: Transfer(address,address,uint256)
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

// Post-merge block timestamp estimation
const MERGE_BLOCK = 15537393;
const MERGE_TIME = 1663224162000;
function blockToTimestamp(blockHex) {
  if (!blockHex) return Date.now();
  const blockNumber = parseInt(blockHex, 16);
  return MERGE_TIME + (blockNumber - MERGE_BLOCK) * 12060;
}

function shortenAddr(addr) {
  if (!addr) return null;
  // Remove zero-padding from 32-byte log topic to get 20-byte address
  const clean = "0x" + addr.slice(-40);
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

function parseTransferLog(log) {
  const from = log.topics?.[1];
  const to = log.topics?.[2];
  const tokenIdHex = log.topics?.[3];

  if (!tokenIdHex) return null;

  const tokenId = String(parseInt(tokenIdHex, 16));

  return {
    type: "transfer",
    token: {
      id: tokenId,
      name: `#${tokenId}`,
    },
    price: null,
    from: shortenAddr(from),
    to: shortenAddr(to),
    time: blockToTimestamp(log.blockNumber),
    marketplace: null,
    hash: log.transactionHash,
    _live: true,
  };
}

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 15000, 30000];

export default function useActivityWebSocket() {
  const [liveActivities, setLiveActivities] = useState([]);
  const [isWebSocketConnected, setIsWebSocketConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const subIdRef = useRef(null);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;

    // Don't attempt WebSocket with demo key — it won't support subscriptions
    if (ALCHEMY_KEY === "demo") {
      console.info("useActivityWebSocket: Skipping WebSocket (demo API key)");
      return;
    }

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) {
          ws.close();
          return;
        }

        reconnectAttemptRef.current = 0;

        // Subscribe to Transfer events on the Nakamigos contract
        const subscribeMsg = {
          jsonrpc: "2.0",
          id: 1,
          method: "eth_subscribe",
          params: [
            "logs",
            {
              address: CONTRACT,
              topics: [TRANSFER_TOPIC],
            },
          ],
        };

        ws.send(JSON.stringify(subscribeMsg));
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;

        try {
          const data = JSON.parse(event.data);

          // Handle subscription confirmation
          if (data.id === 1 && data.result) {
            subIdRef.current = data.result;
            setIsWebSocketConnected(true);
            console.info("useActivityWebSocket: Subscribed, id:", data.result);
            return;
          }

          // Handle subscription error
          if (data.id === 1 && data.error) {
            console.warn("useActivityWebSocket: Subscription failed:", data.error.message);
            setIsWebSocketConnected(false);
            ws.close();
            return;
          }

          // Handle incoming log events
          if (data.method === "eth_subscription" && data.params?.result) {
            const log = data.params.result;
            const activity = parseTransferLog(log);
            if (activity) {
              setLiveActivities((prev) => {
                // Deduplicate by tx hash + token id
                const key = `${activity.hash}-${activity.token.id}`;
                if (prev.some((a) => `${a.hash}-${a.token.id}` === key)) {
                  return prev;
                }
                // Prepend new activity, cap at 100 items
                return [activity, ...prev].slice(0, 100);
              });
            }
          }
        } catch (err) {
          console.warn("useActivityWebSocket: Failed to parse message:", err);
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        subIdRef.current = null;
        if (mountedRef.current) {
          setIsWebSocketConnected(false);
          scheduleReconnect();
        }
      };

      ws.onerror = (err) => {
        console.warn("useActivityWebSocket: Connection error:", err);
        // onclose will fire after this, triggering reconnect
      };
    } catch (err) {
      console.warn("useActivityWebSocket: Failed to create WebSocket:", err);
      scheduleReconnect();
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current) return;

    const attempt = reconnectAttemptRef.current;
    const delay = RECONNECT_DELAYS[Math.min(attempt, RECONNECT_DELAYS.length - 1)];
    reconnectAttemptRef.current = attempt + 1;

    console.info(`useActivityWebSocket: Reconnecting in ${delay}ms (attempt ${attempt + 1})`);

    reconnectTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        connect();
      }
    }, delay);
  }, [connect]);

  useEffect(() => {
    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  return { liveActivities, isWebSocketConnected };
}
