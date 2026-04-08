// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title LendingPool — Peer-to-Pool NFT-backed lending
 * @notice Pattern from BendDAO and Gondi's lending infrastructure.
 *         LPs deposit ETH. Borrowers deposit NFT as collateral.
 *         Borrow up to 50% of floor price. Interest: 10% APR base.
 *         Liquidation at 80% LTV. 10% of interest to protocol.
 *
 * AUDIT REQUIRED before mainnet deployment.
 */

interface IERC721 {
    function transferFrom(address from, address to, uint256 tokenId) external;
    function ownerOf(uint256 tokenId) external view returns (address);
}

contract LendingPool {
    struct LoanPosition {
        address borrower;
        address nftContract;
        uint256 tokenId;
        uint256 principal;          // Amount borrowed in wei
        uint256 interestRateBps;    // Annual rate in bps (1000 = 10%)
        uint256 startTime;
        uint256 lastAccrualTime;
        uint256 accruedInterest;
        bool active;
    }

    // ── State ──
    mapping(uint256 => LoanPosition) public positions;
    uint256 public nextPositionId;

    uint256 public totalDeposited;
    uint256 public totalBorrowed;
    mapping(address => uint256) public lpDeposits;

    address public immutable owner;
    address public feeRecipient;
    uint256 public baseRateBps = 1000;      // 10% APR
    uint256 public maxLtvBps = 5000;        // 50% max LTV
    uint256 public liquidationLtvBps = 8000; // 80% liquidation threshold
    uint256 public protocolFeeBps = 1000;   // 10% of interest to protocol

    // Floor price oracle (set by owner — in production use Chainlink/DIA)
    mapping(address => uint256) public floorPrices;

    // ── Events ──
    event Deposited(address indexed lp, uint256 amount);
    event Withdrawn(address indexed lp, uint256 amount);
    event Borrowed(uint256 indexed positionId, address indexed borrower, uint256 amount);
    event Repaid(uint256 indexed positionId, uint256 principal, uint256 interest);
    event Liquidated(uint256 indexed positionId, address indexed liquidator);
    event FloorPriceUpdated(address indexed nftContract, uint256 newFloor);

    error Unauthorized();
    error InsufficientLiquidity();
    error InsufficientCollateral();
    error PositionNotActive();
    error NotLiquidatable();
    error InvalidAmount();

    constructor(address _feeRecipient) {
        owner = msg.sender;
        feeRecipient = _feeRecipient;
    }

    // ═══ LP Functions ═══

    function deposit() external payable {
        if (msg.value == 0) revert InvalidAmount();
        lpDeposits[msg.sender] += msg.value;
        totalDeposited += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external {
        if (amount > lpDeposits[msg.sender]) revert InvalidAmount();
        uint256 available = totalDeposited - totalBorrowed;
        if (amount > available) revert InsufficientLiquidity();

        lpDeposits[msg.sender] -= amount;
        totalDeposited -= amount;
        payable(msg.sender).transfer(amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ═══ Borrower Functions ═══

    function borrow(address nftContract, uint256 tokenId, uint256 amount) external {
        uint256 floor = floorPrices[nftContract];
        if (floor == 0) revert InsufficientCollateral();

        uint256 maxBorrow = (floor * maxLtvBps) / 10000;
        if (amount > maxBorrow) revert InsufficientCollateral();
        if (amount > totalDeposited - totalBorrowed) revert InsufficientLiquidity();

        // Transfer NFT as collateral
        IERC721(nftContract).transferFrom(msg.sender, address(this), tokenId);

        uint256 posId = nextPositionId++;
        positions[posId] = LoanPosition({
            borrower: msg.sender,
            nftContract: nftContract,
            tokenId: tokenId,
            principal: amount,
            interestRateBps: baseRateBps,
            startTime: block.timestamp,
            lastAccrualTime: block.timestamp,
            accruedInterest: 0,
            active: true
        });

        totalBorrowed += amount;
        payable(msg.sender).transfer(amount);
        emit Borrowed(posId, msg.sender, amount);
    }

    function repay(uint256 positionId) external payable {
        LoanPosition storage pos = positions[positionId];
        if (!pos.active) revert PositionNotActive();
        if (msg.sender != pos.borrower) revert Unauthorized();

        _accrueInterest(positionId);

        uint256 totalOwed = pos.principal + pos.accruedInterest;
        if (msg.value < totalOwed) revert InvalidAmount();

        // Protocol fee on interest
        uint256 protocolFee = (pos.accruedInterest * protocolFeeBps) / 10000;
        uint256 lpReturn = pos.principal + pos.accruedInterest - protocolFee;

        totalBorrowed -= pos.principal;
        pos.active = false;

        // Return NFT
        IERC721(pos.nftContract).transferFrom(address(this), pos.borrower, pos.tokenId);

        // Distribute funds
        totalDeposited += pos.accruedInterest - protocolFee; // Interest goes to LP pool
        if (protocolFee > 0) payable(feeRecipient).transfer(protocolFee);

        // Refund excess
        uint256 excess = msg.value - totalOwed;
        if (excess > 0) payable(msg.sender).transfer(excess);

        emit Repaid(positionId, pos.principal, pos.accruedInterest);
    }

    // ═══ Liquidation ═══

    function liquidate(uint256 positionId) external {
        LoanPosition storage pos = positions[positionId];
        if (!pos.active) revert PositionNotActive();

        _accrueInterest(positionId);

        uint256 floor = floorPrices[pos.nftContract];
        uint256 totalOwed = pos.principal + pos.accruedInterest;
        uint256 currentLtv = floor > 0 ? (totalOwed * 10000) / floor : 10001;

        if (currentLtv < liquidationLtvBps) revert NotLiquidatable();

        pos.active = false;
        totalBorrowed -= pos.principal;

        // Transfer NFT to liquidator
        IERC721(pos.nftContract).transferFrom(address(this), msg.sender, pos.tokenId);

        emit Liquidated(positionId, msg.sender);
    }

    // ═══ Internal ═══

    function _accrueInterest(uint256 positionId) internal {
        LoanPosition storage pos = positions[positionId];
        uint256 elapsed = block.timestamp - pos.lastAccrualTime;
        uint256 newInterest = (pos.principal * pos.interestRateBps * elapsed) / (10000 * 365 days);
        pos.accruedInterest += newInterest;
        pos.lastAccrualTime = block.timestamp;
    }

    // ═══ Admin ═══

    function setFloorPrice(address nftContract, uint256 price) external {
        if (msg.sender != owner) revert Unauthorized();
        floorPrices[nftContract] = price;
        emit FloorPriceUpdated(nftContract, price);
    }

    function getPosition(uint256 positionId) external view returns (LoanPosition memory) {
        return positions[positionId];
    }

    function availableLiquidity() external view returns (uint256) {
        return totalDeposited - totalBorrowed;
    }

    function utilizationRate() external view returns (uint256) {
        if (totalDeposited == 0) return 0;
        return (totalBorrowed * 10000) / totalDeposited; // bps
    }

    receive() external payable {
        lpDeposits[msg.sender] += msg.value;
        totalDeposited += msg.value;
        emit Deposited(msg.sender, msg.value);
    }
}
