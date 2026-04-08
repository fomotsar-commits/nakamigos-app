// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title BNPLEscrow — Buy Now Pay Later for NFTs
 * @notice Pattern from Cyan.xyz and Gondi's NFT BNPL products.
 *         Buyer pays 25% down, NFT held in escrow, 3 monthly payments of 25%.
 *         If buyer misses a payment, seller can reclaim the NFT.
 *
 * AUDIT REQUIRED before mainnet deployment.
 */

interface IERC721 {
    function transferFrom(address from, address to, uint256 tokenId) external;
    function ownerOf(uint256 tokenId) external view returns (address);
}

contract BNPLEscrow {
    struct Loan {
        address buyer;
        address seller;
        address nftContract;
        uint256 tokenId;
        uint256 totalPrice;        // Total price in wei
        uint256 downPayment;       // 25% paid upfront
        uint256 installmentAmount; // 25% per installment
        uint256 installmentsPaid;  // 0-3
        uint256 nextPaymentDue;    // Unix timestamp
        uint256 paymentInterval;   // 30 days in seconds
        bool active;
        bool defaulted;
    }

    // ── State ──
    mapping(uint256 => Loan) public loans;
    uint256 public nextLoanId;
    address public immutable owner;
    uint256 public originationFeeBps = 100; // 1%
    address public feeRecipient;

    // ── Events ──
    event LoanCreated(uint256 indexed loanId, address indexed buyer, address indexed seller, address nftContract, uint256 tokenId, uint256 totalPrice);
    event InstallmentPaid(uint256 indexed loanId, uint256 installmentNumber, uint256 amount);
    event LoanCompleted(uint256 indexed loanId);
    event LoanDefaulted(uint256 indexed loanId);

    // ── Errors ──
    error Unauthorized();
    error LoanNotActive();
    error PaymentNotDue();
    error InsufficientPayment();
    error NotDefaulted();

    constructor(address _feeRecipient) {
        owner = msg.sender;
        feeRecipient = _feeRecipient;
    }

    /**
     * @notice Create a BNPL loan. Seller must have approved this contract.
     *         Buyer sends 25% down payment with this call.
     * @param nftContract The NFT contract address
     * @param tokenId The token ID to purchase
     * @param totalPrice Total price in wei
     * @param seller The current NFT owner
     */
    function createLoan(
        address nftContract,
        uint256 tokenId,
        uint256 totalPrice,
        address seller
    ) external payable {
        uint256 downPayment = totalPrice / 4;
        uint256 originationFee = (totalPrice * originationFeeBps) / 10000;

        if (msg.value < downPayment + originationFee) revert InsufficientPayment();

        // Transfer NFT to escrow
        IERC721(nftContract).transferFrom(seller, address(this), tokenId);

        // Pay seller the down payment (minus fee)
        payable(seller).transfer(downPayment);

        // Pay origination fee
        if (originationFee > 0) {
            payable(feeRecipient).transfer(originationFee);
        }

        uint256 loanId = nextLoanId++;
        loans[loanId] = Loan({
            buyer: msg.sender,
            seller: seller,
            nftContract: nftContract,
            tokenId: tokenId,
            totalPrice: totalPrice,
            downPayment: downPayment,
            installmentAmount: totalPrice / 4, // 3 remaining payments of 25%
            installmentsPaid: 0,
            nextPaymentDue: block.timestamp + 30 days,
            paymentInterval: 30 days,
            active: true,
            defaulted: false
        });

        emit LoanCreated(loanId, msg.sender, seller, nftContract, tokenId, totalPrice);
    }

    /**
     * @notice Pay the next installment on a loan.
     */
    function payInstallment(uint256 loanId) external payable {
        Loan storage loan = loans[loanId];
        if (!loan.active) revert LoanNotActive();
        if (msg.sender != loan.buyer) revert Unauthorized();
        if (msg.value < loan.installmentAmount) revert InsufficientPayment();

        loan.installmentsPaid++;

        // Pay seller
        payable(loan.seller).transfer(loan.installmentAmount);

        if (loan.installmentsPaid >= 3) {
            // All installments paid — transfer NFT to buyer
            IERC721(loan.nftContract).transferFrom(address(this), loan.buyer, loan.tokenId);
            loan.active = false;
            emit LoanCompleted(loanId);
        } else {
            // Schedule next payment
            loan.nextPaymentDue = block.timestamp + loan.paymentInterval;
            emit InstallmentPaid(loanId, loan.installmentsPaid, loan.installmentAmount);
        }
    }

    /**
     * @notice Reclaim NFT if buyer defaults (missed payment by 7+ days).
     */
    function reclaimOnDefault(uint256 loanId) external {
        Loan storage loan = loans[loanId];
        if (!loan.active) revert LoanNotActive();
        if (msg.sender != loan.seller) revert Unauthorized();
        if (block.timestamp < loan.nextPaymentDue + 7 days) revert NotDefaulted();

        // Return NFT to seller
        IERC721(loan.nftContract).transferFrom(address(this), loan.seller, loan.tokenId);
        loan.active = false;
        loan.defaulted = true;

        emit LoanDefaulted(loanId);
    }

    /**
     * @notice Get loan details.
     */
    function getLoan(uint256 loanId) external view returns (Loan memory) {
        return loans[loanId];
    }
}
