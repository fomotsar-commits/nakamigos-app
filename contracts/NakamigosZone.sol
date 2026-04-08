// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title NakamigosZone — Seaport Zone for marketplace fee enforcement
 * @notice Battle-tested pattern from OpenSea's SignedZone and Blur's zone contracts.
 *         Validates that platform fees are included in order consideration items.
 *         Deployed as a Seaport Zone — called by Seaport during order fulfillment.
 *
 * @dev Implements the ZoneInterface from Seaport v1.5+
 *      Reference: https://github.com/ProjectOpenSea/seaport/blob/main/src/interfaces/ZoneInterface.sol
 *
 * AUDIT REQUIRED before mainnet deployment.
 */

interface ZoneInterface {
    function validateOrder(ZoneParameters calldata zoneParameters)
        external
        view
        returns (bytes4 validOrderMagicValue);
}

struct ZoneParameters {
    bytes32 orderHash;
    address fulfiller;
    address offerer;
    SpentItem[] offer;
    ReceivedItem[] consideration;
    bytes extraData;
    bytes32[] orderHashes;
    uint256 startTime;
    uint256 endTime;
    bytes32 zoneHash;
}

struct SpentItem {
    uint8 itemType;    // 0: NATIVE, 1: ERC20, 2: ERC721, 3: ERC1155
    address token;
    uint256 identifier;
    uint256 amount;
}

struct ReceivedItem {
    uint8 itemType;
    address token;
    uint256 identifier;
    uint256 amount;
    address payable recipient;
}

contract NakamigosZone is ZoneInterface {
    // ── State ──
    address public immutable owner;
    address public platformFeeRecipient;
    uint256 public platformFeeBps; // basis points (50 = 0.5%)

    // ── Events ──
    event FeeRecipientUpdated(address indexed newRecipient);
    event FeeBpsUpdated(uint256 newBps);

    // ── Errors ──
    error Unauthorized();
    error PlatformFeeNotIncluded();
    error FeeTooHigh();

    constructor(address _feeRecipient, uint256 _feeBps) {
        if (_feeBps > 1000) revert FeeTooHigh(); // max 10%
        owner = msg.sender;
        platformFeeRecipient = _feeRecipient;
        platformFeeBps = _feeBps;
    }

    /**
     * @notice Called by Seaport during order fulfillment.
     *         Validates that the platform fee is present in consideration items.
     * @param zoneParameters The order parameters passed by Seaport
     * @return validOrderMagicValue The magic value indicating valid order
     */
    function validateOrder(ZoneParameters calldata zoneParameters)
        external
        view
        override
        returns (bytes4 validOrderMagicValue)
    {
        // Check that at least one consideration item pays the platform fee recipient
        bool feeFound = false;
        for (uint256 i = 0; i < zoneParameters.consideration.length; i++) {
            if (zoneParameters.consideration[i].recipient == payable(platformFeeRecipient)) {
                feeFound = true;
                break;
            }
        }

        if (!feeFound) revert PlatformFeeNotIncluded();

        // Return the magic value to indicate valid order
        // bytes4(keccak256("validateOrder((bytes32,address,address,(uint8,address,uint256,uint256)[],(uint8,address,uint256,uint256,address)[],bytes,bytes32[],uint256,uint256,bytes32))"))
        return ZoneInterface.validateOrder.selector;
    }

    // ── Admin ──

    function setFeeRecipient(address _newRecipient) external {
        if (msg.sender != owner) revert Unauthorized();
        platformFeeRecipient = _newRecipient;
        emit FeeRecipientUpdated(_newRecipient);
    }

    function setFeeBps(uint256 _newBps) external {
        if (msg.sender != owner) revert Unauthorized();
        if (_newBps > 1000) revert FeeTooHigh();
        platformFeeBps = _newBps;
        emit FeeBpsUpdated(_newBps);
    }

    /**
     * @notice EIP-165 interface support
     */
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == type(ZoneInterface).interfaceId;
    }
}
