/**
 * Native Orderbook Client SDK — interact with our own order storage.
 * Creates Seaport-compatible signed orders at 0.5% fee (vs OpenSea's 2.5%).
 * Pattern from Blur's native orderbook and Reservoir's open protocol.
 *
 * Orders are standard Seaport v1.5 orders that can be fulfilled by
 * calling Seaport.fulfillOrder() directly — no marketplace dependency.
 */

import { SEAPORT_ADDRESS, SEAPORT_DOMAIN, SEAPORT_ORDER_TYPES, CONDUIT_KEY, CONDUIT_ADDRESS, PLATFORM_FEE_RECIPIENT, PLATFORM_FEE_BPS } from "../constants";
import { getProvider } from "../api";

const ORDERBOOK_API = "/api/orderbook";

// ═══ CREATE NATIVE LISTING ═══
// List an NFT on our orderbook at 0.5% fee (vs OpenSea 2.5%)

export async function createNativeListing({ contract, tokenId, priceEth, expirationHours = 168 }) {
  const ethProvider = getProvider();
  if (!ethProvider) return { error: "no-wallet", message: "No wallet found" };

  try {
    const { ethers } = await import("ethers");
    const provider = new ethers.BrowserProvider(ethProvider);
    const signer = await provider.getSigner();
    const sellerAddress = await signer.getAddress();

    // Check NFT approval for Seaport conduit (battle-tested pattern from OpenSea/Blur)
    const nftContract = new ethers.Contract(contract, [
      "function isApprovedForAll(address,address) view returns (bool)",
      "function setApprovalForAll(address,bool)",
    ], signer);

    const isApproved = await nftContract.isApprovedForAll(sellerAddress, CONDUIT_ADDRESS);
    if (!isApproved) {
      const approveTx = await nftContract.setApprovalForAll(CONDUIT_ADDRESS, true);
      await approveTx.wait();
    }

    const priceWei = ethers.parseEther(String(priceEth));
    const now = Math.floor(Date.now() / 1000);
    const endTime = now + expirationHours * 3600;

    // Platform fee: 0.5% of price
    const platformFee = (priceWei * BigInt(PLATFORM_FEE_BPS)) / 10000n;
    const sellerReceives = priceWei - platformFee;

    const orderParameters = {
      offerer: sellerAddress,
      zone: "0x0000000000000000000000000000000000000000", // No zone initially — add after audit
      offer: [{
        itemType: 2, // ERC721
        token: contract,
        identifierOrCriteria: String(tokenId),
        startAmount: "1",
        endAmount: "1",
      }],
      consideration: [
        {
          itemType: 0, // NATIVE ETH
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: sellerReceives.toString(),
          endAmount: sellerReceives.toString(),
          recipient: sellerAddress,
        },
        {
          itemType: 0,
          token: "0x0000000000000000000000000000000000000000",
          identifierOrCriteria: "0",
          startAmount: platformFee.toString(),
          endAmount: platformFee.toString(),
          recipient: PLATFORM_FEE_RECIPIENT,
        },
      ],
      orderType: 0, // FULL_OPEN
      startTime: String(now),
      endTime: String(endTime),
      zoneHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
      salt: ethers.hexlify(ethers.randomBytes(32)),
      conduitKey: CONDUIT_KEY,
      totalOriginalConsiderationItems: 2,
    };

    // Get counter from Seaport
    const seaport = new ethers.Contract(SEAPORT_ADDRESS, [
      "function getCounter(address) view returns (uint256)",
    ], provider);
    const counter = await seaport.getCounter(sellerAddress);

    // Sign EIP-712 (Seaport order signature for on-chain fulfillment)
    const signData = { ...orderParameters, counter: counter.toString() };
    const seaportSignature = await signer.signTypedData(SEAPORT_DOMAIN, SEAPORT_ORDER_TYPES, signData);

    // Sign auth message to prove wallet ownership to the orderbook API
    const authSignature = await signer.signMessage(`Create order for ${sellerAddress.toLowerCase()}`);

    // Submit to our orderbook
    const createController = new AbortController();
    const createTimeout = setTimeout(() => createController.abort(), 30000);
    let res;
    try {
      res = await fetch(ORDERBOOK_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: createController.signal,
        body: JSON.stringify({
          action: "create",
          order: {
            parameters: orderParameters,
            signature: authSignature,
            seaportSignature,
            protocol_address: SEAPORT_ADDRESS,
          },
        }),
      });
      clearTimeout(createTimeout);
    } catch (fetchErr) {
      clearTimeout(createTimeout);
      if (fetchErr.name === "AbortError") return { error: "timeout", message: "Order submission timed out" };
      throw fetchErr;
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { error: "post-failed", message: err.error || "Failed to submit order" };
    }

    let result;
    try { result = await res.json(); } catch { return { error: "post-failed", message: "Invalid response from orderbook" }; }
    return { success: true, orderHash: result.orderHash };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Listing cancelled by user" };
    }
    console.error("Native listing error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to create listing" };
  }
}
