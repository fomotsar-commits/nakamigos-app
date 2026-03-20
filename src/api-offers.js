import { CONTRACT, COLLECTION_SLUG, WETH, SEAPORT_ADDRESS, OPENSEA_FEE_RECIPIENT, OPENSEA_FEE_BPS, PLATFORM_FEE_RECIPIENT, PLATFORM_FEE_BPS } from "./constants";
import { getProvider } from "./api";
import { getWethBalance, getWethAllowance, wrapEth, approveWeth } from "./lib/weth";

const OPENSEA_KEY = import.meta.env.VITE_OPENSEA_API_KEY || "";

function osHeaders() {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(OPENSEA_KEY ? { "x-api-key": OPENSEA_KEY } : {}),
  };
}

// ═══ FETCH OFFERS ═══

export async function fetchTokenOffers(tokenId) {
  try {
    const res = await fetch(
      `https://api.opensea.io/api/v2/orders/ethereum/seaport/offers?asset_contract_address=${CONTRACT}&token_ids=${tokenId}&order_by=eth_price&order_direction=desc`,
      { headers: osHeaders() },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();
    return (data.orders || []).map(normalizeOffer);
  } catch (err) {
    console.warn("Fetch token offers failed:", err.message);
    return [];
  }
}

export async function fetchBestOffer(tokenId) {
  try {
    const res = await fetch(
      `https://api.opensea.io/api/v2/offers/collection/${COLLECTION_SLUG}/nfts/${tokenId}/best`,
      { headers: osHeaders() },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();
    if (!data.price) return null;
    return {
      price: parseFloat(data.price.value) / 1e18,
      currency: data.price.currency,
      maker: data.protocol_data?.parameters?.offerer,
      orderHash: data.order_hash,
      expiry: data.protocol_data?.parameters?.endTime
        ? new Date(parseInt(data.protocol_data.parameters.endTime) * 1000)
        : null,
    };
  } catch (err) {
    console.warn("Fetch best offer failed:", err.message);
    return null;
  }
}

export async function fetchCollectionOffers() {
  try {
    const res = await fetch(
      `https://api.opensea.io/api/v2/offers/collection/${COLLECTION_SLUG}/all`,
      { headers: osHeaders() },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();
    return (data.offers || []).map(o => ({
      price: o.price?.value ? parseFloat(o.price.value) / 1e18 : null,
      currency: o.price?.currency,
      maker: o.protocol_data?.parameters?.offerer,
      orderHash: o.order_hash,
      quantity: o.protocol_data?.parameters?.offer?.[0]?.startAmount || "1",
      criteria: o.criteria,
    }));
  } catch (err) {
    console.warn("Fetch collection offers failed:", err.message);
    return [];
  }
}

export async function fetchTraitOffers() {
  try {
    const res = await fetch(
      `https://api.opensea.io/api/v2/offers/collection/${COLLECTION_SLUG}/traits`,
      { headers: osHeaders() },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();
    // Returns { traits: { "traitType": { "traitValue": { ... } } } }
    return data.traits || {};
  } catch (err) {
    console.warn("Fetch trait offers failed:", err.message);
    return {};
  }
}

function normalizeOffer(order) {
  const params = order.protocol_data?.parameters;
  const offer = params?.offer?.[0];
  const priceWei = offer?.startAmount || "0";
  return {
    price: Number(BigInt(priceWei) / BigInt(1e14)) / 1e4,
    priceWei,
    maker: params?.offerer,
    orderHash: order.order_hash,
    expiry: params?.endTime ? new Date(parseInt(params.endTime) * 1000) : null,
    protocolAddress: order.protocol_address,
  };
}

// ═══ CREATE OFFERS ═══

export async function createItemOffer({ tokenId, priceEth, expirationHours = 168 }) {
  const provider = getProvider();
  if (!provider) return { error: "no-wallet" };

  try {
    const { ethers } = await import("ethers");
    const browserProvider = new ethers.BrowserProvider(provider);
    const signer = await browserProvider.getSigner();
    const buyerAddress = await signer.getAddress();

    const priceWei = ethers.parseEther(String(priceEth));

    // Step 1: Check WETH balance and wrap if needed
    const wethBal = await getWethBalance(buyerAddress);
    if (wethBal < priceWei) {
      const ethBal = await browserProvider.getBalance(buyerAddress);
      const needed = priceWei - wethBal;
      if (ethBal < needed) {
        return { error: "insufficient", message: `Need ${ethers.formatEther(needed)} more ETH to wrap` };
      }
      // Wrap ETH -> WETH
      await wrapEth(needed);
    }

    // Step 2: Check WETH allowance for Seaport
    const allowance = await getWethAllowance(buyerAddress);
    if (allowance < priceWei) {
      await approveWeth(priceWei);
    }

    // Step 3: Build the offer order
    const now = Math.floor(Date.now() / 1000);
    const endTime = now + expirationHours * 3600;

    // Calculate fees
    const osFeeAmount = (priceWei * BigInt(OPENSEA_FEE_BPS)) / 10000n;
    const platformFeeAmount = (priceWei * BigInt(PLATFORM_FEE_BPS)) / 10000n;

    const consideration = [
      {
        itemType: 2, // ERC721
        token: CONTRACT,
        identifierOrCriteria: String(tokenId),
        startAmount: "1",
        endAmount: "1",
        recipient: buyerAddress,
      },
      {
        itemType: 1, // ERC20 (WETH) - OpenSea fee
        token: WETH,
        identifierOrCriteria: "0",
        startAmount: osFeeAmount.toString(),
        endAmount: osFeeAmount.toString(),
        recipient: OPENSEA_FEE_RECIPIENT,
      },
    ];

    // Add platform fee if recipient is set (non-zero address)
    if (PLATFORM_FEE_BPS > 0 && PLATFORM_FEE_RECIPIENT !== "0x0000000000000000000000000000000000000000") {
      consideration.push({
        itemType: 1, // ERC20 (WETH) - Platform fee
        token: WETH,
        identifierOrCriteria: "0",
        startAmount: platformFeeAmount.toString(),
        endAmount: platformFeeAmount.toString(),
        recipient: PLATFORM_FEE_RECIPIENT,
      });
    }

    const orderParameters = {
      offerer: buyerAddress,
      zone: "0x0000000000000000000000000000000000000000",
      offer: [{
        itemType: 1, // ERC20 (WETH)
        token: WETH,
        identifierOrCriteria: "0",
        startAmount: priceWei.toString(),
        endAmount: priceWei.toString(),
      }],
      consideration,
      orderType: 0, // FULL_OPEN
      startTime: String(now),
      endTime: String(endTime),
      zoneHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
      salt: ethers.hexlify(ethers.randomBytes(32)),
      conduitKey: "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000",
      totalOriginalConsiderationItems: consideration.length,
    };

    // Step 4: Get the counter from Seaport contract
    const seaportABI = ["function getCounter(address) view returns (uint256)"];
    const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, browserProvider);
    const counter = await seaport.getCounter(buyerAddress);

    // Step 5: Sign EIP-712
    const domain = {
      name: "Seaport",
      version: "1.5",
      chainId: 1,
      verifyingContract: SEAPORT_ADDRESS,
    };

    const types = {
      OrderComponents: [
        { name: "offerer", type: "address" },
        { name: "zone", type: "address" },
        { name: "offer", type: "OfferItem[]" },
        { name: "consideration", type: "ConsiderationItem[]" },
        { name: "orderType", type: "uint8" },
        { name: "startTime", type: "uint256" },
        { name: "endTime", type: "uint256" },
        { name: "zoneHash", type: "bytes32" },
        { name: "salt", type: "uint256" },
        { name: "conduitKey", type: "bytes32" },
        { name: "counter", type: "uint256" },
      ],
      OfferItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
      ],
      ConsiderationItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
        { name: "recipient", type: "address" },
      ],
    };

    const signData = { ...orderParameters, counter: counter.toString() };
    const signature = await signer.signTypedData(domain, types, signData);

    // Step 6: POST to OpenSea
    const postRes = await fetch(
      `https://api.opensea.io/api/v2/orders/ethereum/seaport/offers`,
      {
        method: "POST",
        headers: osHeaders(),
        body: JSON.stringify({
          parameters: { ...orderParameters, totalOriginalConsiderationItems: orderParameters.consideration.length },
          signature,
          protocol_address: SEAPORT_ADDRESS,
        }),
      },
    );

    if (!postRes.ok) {
      const errBody = await postRes.text();
      console.error("OpenSea offer POST failed:", postRes.status, errBody);
      return { error: "post-failed", message: `OpenSea rejected the offer (${postRes.status})` };
    }

    const result = await postRes.json();
    return { success: true, orderHash: result.order?.order_hash || result.order_hash };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Offer cancelled by user" };
    }
    console.error("Create offer error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to create offer" };
  }
}

// ═══ CREATE COLLECTION OFFER ═══

export async function createCollectionOffer({ priceEth, expirationHours = 168 }) {
  const provider = getProvider();
  if (!provider) return { error: "no-wallet" };

  try {
    const { ethers } = await import("ethers");
    const browserProvider = new ethers.BrowserProvider(provider);
    const signer = await browserProvider.getSigner();
    const buyerAddress = await signer.getAddress();
    const priceWei = ethers.parseEther(String(priceEth));

    // Step 1: WETH balance & approval
    const wethBal = await getWethBalance(buyerAddress);
    if (wethBal < priceWei) {
      const ethBal = await browserProvider.getBalance(buyerAddress);
      const needed = priceWei - wethBal;
      if (ethBal < needed) {
        return { error: "insufficient", message: `Need ${ethers.formatEther(needed)} more ETH to wrap` };
      }
      await wrapEth(needed);
    }

    const allowance = await getWethAllowance(buyerAddress);
    if (allowance < priceWei) {
      await approveWeth(priceWei);
    }

    // Step 2: Build offer via OpenSea (collection-wide, no trait)
    const buildRes = await fetch("https://api.opensea.io/api/v2/offers/build", {
      method: "POST",
      headers: osHeaders(),
      body: JSON.stringify({
        offerer: buyerAddress,
        quantity: 1,
        criteria: {
          collection: { slug: COLLECTION_SLUG },
        },
      }),
    });

    if (!buildRes.ok) {
      const errText = await buildRes.text();
      console.error("Build collection offer failed:", buildRes.status, errText);
      return { error: "build-failed", message: "Could not build collection offer" };
    }

    const buildData = await buildRes.json();
    const partial = buildData.partialParameters;

    // Step 3: Build order parameters
    const now = Math.floor(Date.now() / 1000);
    const endTime = now + expirationHours * 3600;

    const orderParameters = {
      offerer: buyerAddress,
      zone: partial.zone,
      offer: [{
        itemType: 1,
        token: WETH,
        identifierOrCriteria: "0",
        startAmount: priceWei.toString(),
        endAmount: priceWei.toString(),
      }],
      consideration: partial.consideration.map(c => ({
        ...c,
        startAmount: c.startAmount || "0",
        endAmount: c.endAmount || "0",
      })),
      orderType: partial.orderType || 2,
      startTime: String(now),
      endTime: String(endTime),
      zoneHash: partial.zoneHash,
      salt: ethers.hexlify(ethers.randomBytes(32)),
      conduitKey: partial.conduitKey || "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000",
      totalOriginalConsiderationItems: partial.consideration.length,
    };

    // Step 4: Get counter & sign EIP-712
    const seaportABI = ["function getCounter(address) view returns (uint256)"];
    const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, browserProvider);
    const counter = await seaport.getCounter(buyerAddress);

    const domain = {
      name: "Seaport",
      version: "1.5",
      chainId: 1,
      verifyingContract: SEAPORT_ADDRESS,
    };

    const types = {
      OrderComponents: [
        { name: "offerer", type: "address" },
        { name: "zone", type: "address" },
        { name: "offer", type: "OfferItem[]" },
        { name: "consideration", type: "ConsiderationItem[]" },
        { name: "orderType", type: "uint8" },
        { name: "startTime", type: "uint256" },
        { name: "endTime", type: "uint256" },
        { name: "zoneHash", type: "bytes32" },
        { name: "salt", type: "uint256" },
        { name: "conduitKey", type: "bytes32" },
        { name: "counter", type: "uint256" },
      ],
      OfferItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
      ],
      ConsiderationItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
        { name: "recipient", type: "address" },
      ],
    };

    const signData = { ...orderParameters, counter: counter.toString() };
    const signature = await signer.signTypedData(domain, types, signData);

    // Step 5: POST criteria offer (collection-wide)
    const postRes = await fetch("https://api.opensea.io/api/v2/criteria_offers", {
      method: "POST",
      headers: osHeaders(),
      body: JSON.stringify({
        parameters: orderParameters,
        signature,
        protocol_address: SEAPORT_ADDRESS,
        criteria: {
          collection: { slug: COLLECTION_SLUG },
        },
      }),
    });

    if (!postRes.ok) {
      const errBody = await postRes.text();
      console.error("OpenSea collection offer POST failed:", postRes.status, errBody);
      return { error: "post-failed", message: `OpenSea rejected the collection offer (${postRes.status})` };
    }

    return { success: true };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Offer cancelled by user" };
    }
    console.error("Create collection offer error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to create collection offer" };
  }
}

// ═══ CREATE TRAIT OFFER ═══

export async function createTraitOffer({ traitType, traitValue, priceEth, expirationHours = 168 }) {
  const provider = getProvider();
  if (!provider) return { error: "no-wallet" };

  try {
    const { ethers } = await import("ethers");
    const browserProvider = new ethers.BrowserProvider(provider);
    const signer = await browserProvider.getSigner();
    const buyerAddress = await signer.getAddress();
    const priceWei = ethers.parseEther(String(priceEth));

    // Step 1: WETH balance & approval (same as item offer)
    const wethBal = await getWethBalance(buyerAddress);
    if (wethBal < priceWei) {
      const ethBal = await browserProvider.getBalance(buyerAddress);
      const needed = priceWei - wethBal;
      if (ethBal < needed) {
        return { error: "insufficient", message: `Need ${ethers.formatEther(needed)} more ETH to wrap` };
      }
      await wrapEth(needed);
    }

    const allowance = await getWethAllowance(buyerAddress);
    if (allowance < priceWei) {
      await approveWeth(priceWei);
    }

    // Step 2: Call OpenSea's build_offer endpoint to get merkle tree & partial params
    const buildRes = await fetch("https://api.opensea.io/api/v2/offers/build", {
      method: "POST",
      headers: osHeaders(),
      body: JSON.stringify({
        offerer: buyerAddress,
        quantity: 1,
        criteria: {
          collection: { slug: COLLECTION_SLUG },
          trait: { type: traitType, value: traitValue },
        },
      }),
    });

    if (!buildRes.ok) {
      const errText = await buildRes.text();
      console.error("Build offer failed:", buildRes.status, errText);
      return { error: "build-failed", message: "Could not build trait offer" };
    }

    const buildData = await buildRes.json();
    const partial = buildData.partialParameters;

    // Step 3: Merge partial params with our offer
    const now = Math.floor(Date.now() / 1000);
    const endTime = now + expirationHours * 3600;

    const orderParameters = {
      offerer: buyerAddress,
      zone: partial.zone,
      offer: [{
        itemType: 1,
        token: WETH,
        identifierOrCriteria: "0",
        startAmount: priceWei.toString(),
        endAmount: priceWei.toString(),
      }],
      consideration: partial.consideration.map(c => ({
        ...c,
        startAmount: c.startAmount || "0",
        endAmount: c.endAmount || "0",
      })),
      orderType: partial.orderType || 2,
      startTime: String(now),
      endTime: String(endTime),
      zoneHash: partial.zoneHash,
      salt: ethers.hexlify(ethers.randomBytes(32)),
      conduitKey: partial.conduitKey || "0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000",
      totalOriginalConsiderationItems: partial.consideration.length,
    };

    // Step 4: Get counter & sign
    const seaportABI = ["function getCounter(address) view returns (uint256)"];
    const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, browserProvider);
    const counter = await seaport.getCounter(buyerAddress);

    const domain = {
      name: "Seaport",
      version: "1.5",
      chainId: 1,
      verifyingContract: SEAPORT_ADDRESS,
    };

    const types = {
      OrderComponents: [
        { name: "offerer", type: "address" },
        { name: "zone", type: "address" },
        { name: "offer", type: "OfferItem[]" },
        { name: "consideration", type: "ConsiderationItem[]" },
        { name: "orderType", type: "uint8" },
        { name: "startTime", type: "uint256" },
        { name: "endTime", type: "uint256" },
        { name: "zoneHash", type: "bytes32" },
        { name: "salt", type: "uint256" },
        { name: "conduitKey", type: "bytes32" },
        { name: "counter", type: "uint256" },
      ],
      OfferItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
      ],
      ConsiderationItem: [
        { name: "itemType", type: "uint8" },
        { name: "token", type: "address" },
        { name: "identifierOrCriteria", type: "uint256" },
        { name: "startAmount", type: "uint256" },
        { name: "endAmount", type: "uint256" },
        { name: "recipient", type: "address" },
      ],
    };

    const signData = { ...orderParameters, counter: counter.toString() };
    const signature = await signer.signTypedData(domain, types, signData);

    // Step 5: POST criteria offer
    const postRes = await fetch("https://api.opensea.io/api/v2/criteria_offers", {
      method: "POST",
      headers: osHeaders(),
      body: JSON.stringify({
        parameters: orderParameters,
        signature,
        protocol_address: SEAPORT_ADDRESS,
        criteria: {
          collection: { slug: COLLECTION_SLUG },
          trait: { type: traitType, value: traitValue },
        },
      }),
    });

    if (!postRes.ok) {
      const errBody = await postRes.text();
      console.error("OpenSea criteria offer POST failed:", postRes.status, errBody);
      return { error: "post-failed", message: `OpenSea rejected the trait offer (${postRes.status})` };
    }

    return { success: true };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Offer cancelled by user" };
    }
    console.error("Create trait offer error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to create trait offer" };
  }
}

// ═══ FETCH MY LISTINGS ═══

export async function fetchMyListings(wallet) {
  try {
    const res = await fetch(
      `https://api.opensea.io/api/v2/orders/ethereum/seaport/listings?maker=${wallet}&asset_contract_address=${CONTRACT}&order_by=created_date&order_direction=desc`,
      { headers: osHeaders() },
    );
    if (!res.ok) throw new Error(`OpenSea ${res.status}`);
    const data = await res.json();
    const now = Date.now() / 1000;
    return (data.orders || [])
      .filter(o => !o.cancelled && !o.finalized)
      .filter(o => {
        const endTime = o.protocol_data?.parameters?.endTime;
        return !endTime || parseInt(endTime) > now;
      })
      .map(o => {
        const params = o.protocol_data?.parameters;
        const offerItem = params?.offer?.[0];
        const tokenId = offerItem?.identifierOrCriteria;
        // Price is in the consideration (what seller receives + fees)
        const totalWei = (params?.consideration || []).reduce(
          (sum, c) => sum + BigInt(c.startAmount || "0"), 0n
        );
        return {
          orderHash: o.order_hash,
          tokenId,
          price: Number(totalWei / BigInt(1e14)) / 1e4,
          expiry: params?.endTime ? new Date(parseInt(params.endTime) * 1000) : null,
          protocolAddress: o.protocol_address,
          rawOrder: o,
        };
      });
  } catch (err) {
    console.warn("Fetch my listings failed:", err.message);
    return [];
  }
}

// ═══ CANCEL ORDER (listings or bids) ═══

export async function cancelOrder(order) {
  const provider = getProvider();
  if (!provider) return { error: "no-wallet" };

  try {
    const { ethers } = await import("ethers");
    const browserProvider = new ethers.BrowserProvider(provider);
    const signer = await browserProvider.getSigner();

    const seaportABI = [
      "function cancel(tuple(address offerer, address zone, tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount)[] offer, tuple(uint8 itemType, address token, uint256 identifierOrCriteria, uint256 startAmount, uint256 endAmount, address recipient)[] consideration, uint8 orderType, uint256 startTime, uint256 endTime, bytes32 zoneHash, uint256 salt, bytes32 conduitKey, uint256 totalOriginalConsiderationItems)[] orders) returns (bool)",
    ];
    const seaport = new ethers.Contract(SEAPORT_ADDRESS, seaportABI, signer);

    const params = order.rawOrder?.protocol_data?.parameters || order.protocol_data?.parameters;
    if (!params) return { error: "failed", message: "Missing order parameters" };

    const tx = await seaport.cancel([params]);
    await tx.wait();
    return { success: true, hash: tx.hash };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Transaction cancelled" };
    }
    console.error("Cancel order error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to cancel order" };
  }
}

// ═══ ACCEPT OFFER (for token owners) ═══

export async function acceptOffer(offer) {
  const provider = getProvider();
  if (!provider) return { error: "no-wallet" };

  try {
    const { ethers } = await import("ethers");
    const browserProvider = new ethers.BrowserProvider(provider);
    const signer = await browserProvider.getSigner();
    const sellerAddress = await signer.getAddress();

    // Get fulfillment data from OpenSea
    const res = await fetch("https://api.opensea.io/api/v2/offers/fulfillment_data", {
      method: "POST",
      headers: osHeaders(),
      body: JSON.stringify({
        offer: {
          hash: offer.orderHash,
          chain: "ethereum",
          protocol_address: offer.protocolAddress || SEAPORT_ADDRESS,
        },
        fulfiller: { address: sellerAddress },
      }),
    });

    if (!res.ok) {
      return { error: "failed", message: "Could not get fulfillment data" };
    }

    const data = await res.json();
    const txData = data.fulfillment_data?.transaction;
    if (!txData?.to) {
      return { error: "failed", message: "Invalid fulfillment data" };
    }

    // Validate the transaction target is a known Seaport contract
    const knownSeaportAddresses = new Set([
      "0x00000000000000adc04c56bf30ac9d3c0aaf14dc", // Seaport 1.5
      "0x0000000000000068f116a894984e2db1123eb395", // Seaport 1.6
    ]);
    if (!knownSeaportAddresses.has(txData.to.toLowerCase())) {
      return { error: "failed", message: "Unexpected transaction target — aborting for safety" };
    }

    // Encode calldata using ABI parameter names to avoid
    // depending on Object.values() insertion order from the API.
    function toPositional(val) {
      if (val === null || val === undefined) return val;
      if (typeof val === "string" || typeof val === "bigint" || typeof val === "number" || typeof val === "boolean") return val;
      if (Array.isArray(val)) return val.map(toPositional);
      if (typeof val === "object") return Object.values(val).map(toPositional);
      return val;
    }

    const iface = new ethers.Interface([`function ${txData.function}`]);
    const fnName = txData.function.split("(")[0];
    const fnFragment = iface.getFunction(fnName);

    let inputValues;
    if (fnFragment && fnFragment.inputs.every(p => p.name && p.name in txData.input_data)) {
      inputValues = fnFragment.inputs.map(p => toPositional(txData.input_data[p.name]));
    } else {
      inputValues = Object.values(txData.input_data).map(toPositional);
    }
    const encoded = iface.encodeFunctionData(fnName, inputValues);

    const tx = await signer.sendTransaction({
      to: txData.to,
      value: BigInt(txData.value || 0),
      data: encoded,
    });

    return { success: true, hash: tx.hash };
  } catch (err) {
    if (err.code === 4001 || err.code === "ACTION_REJECTED") {
      return { error: "rejected", message: "Transaction cancelled" };
    }
    console.error("Accept offer error:", err);
    return { error: "failed", message: err.shortMessage || err.message || "Failed to accept offer" };
  }
}
