// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./ToyWots.sol";

interface ITransferableToken {
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @title QuantumGuard AI: limited delegated token payments + PQ-gated administration.
/// @notice EDUCATIONAL PROTOTYPE ONLY. Not an ERC-4337 wallet, not audited,
///         and not end-to-end quantum resistant. Do not use with real assets.
contract QuantumGuardWallet {
    bytes32 public constant PAYMENT_DOMAIN = keccak256("QUANTUMGUARD_PAYMENT_V1");
    bytes32 public constant APPROVAL_DOMAIN = keccak256("QUANTUMGUARD_HIGH_RISK_APPROVAL_V1");
    bytes32 public constant POLICY_DOMAIN = keccak256("QUANTUMGUARD_POLICY_V1");
    bytes32 public constant RECOVERY_DOMAIN = keccak256("QUANTUMGUARD_RECOVERY_V1");

    address public owner;
    address public agent;
    ITransferableToken public immutable token;
    uint256 public maxPerPayment;
    uint256 public dailyBudget;
    bool public paused;
    mapping(address => bool) public approvedRecipient;

    uint256 public paymentNonce;
    uint256 public pqNonce;
    uint256 public activeDay;
    uint256 public spentToday;
    bytes32 public pqPublicKeyHash;
    uint256 private locked;

    event HumanApprovalVerified(address indexed owner, address indexed recipient, uint256 amount, uint256 nonce);
    event PaymentExecuted(address indexed recipient, uint256 amount, uint256 indexed nonce, bytes32 digest);
    event PolicyUpdated(address indexed recipient, bool approved, uint256 maxPerPayment,
        uint256 dailyBudget, bool paused, address indexed agent, uint256 pqNonce);
    event PQKeyAdvanced(uint256 indexed pqNonce, bytes32 nextPublicKeyHash);
    event OwnerRecovered(address indexed oldOwner, address indexed newOwner, uint256 pqNonce);

    modifier onlyOwner() {
        require(msg.sender == owner, "ONLY_OWNER");
        _;
    }
    modifier nonReentrant() {
        require(locked == 0, "REENTRANCY");
        locked = 1;
        _;
        locked = 0;
    }

    constructor(address initialOwner, address initialAgent, address tokenAddress,
        address firstRecipient, uint256 initialMax, uint256 initialDaily, bytes32 initialPQKey) {
        require(initialOwner != address(0) && initialAgent != address(0), "BAD_SIGNER");
        require(tokenAddress != address(0) && firstRecipient != address(0), "BAD_ADDRESS");
        require(initialMax > 0 && initialDaily >= initialMax, "BAD_LIMITS");
        require(initialPQKey != bytes32(0), "BAD_PQ_KEY");
        owner = initialOwner;
        agent = initialAgent;
        token = ITransferableToken(tokenAddress);
        approvedRecipient[firstRecipient] = true;
        maxPerPayment = initialMax;
        dailyBudget = initialDaily;
        activeDay = block.timestamp / 1 days;
        pqPublicKeyHash = initialPQKey;
    }

    function getPaymentDigest(address recipient, uint256 amount, uint256 nonce, uint256 deadline)
        public view returns (bytes32) {
        return keccak256(abi.encode(PAYMENT_DOMAIN, block.chainid, address(this),
            address(token), recipient, amount, nonce, deadline));
    }

    /// @notice Payments above half the current per-payment limit need an owner signature.
    /// @dev This is a deliberately simple educational risk policy, enforced onchain.
    function approvalThreshold() public view returns (uint256) {
        return maxPerPayment / 2;
    }

    function getApprovalDigest(address recipient, uint256 amount, uint256 nonce, uint256 deadline)
        public view returns (bytes32) {
        return keccak256(abi.encode(APPROVAL_DOMAIN, getPaymentDigest(recipient, amount, nonce, deadline), owner));
    }

    /// @notice A routine agent payment; high-risk amounts MUST use executePaymentWithApproval.
    function executePayment(address recipient, uint256 amount, uint256 nonce, uint256 deadline,
        bytes calldata agentSignature) external nonReentrant {
        _executePayment(recipient, amount, nonce, deadline, agentSignature, "");
    }

    /// @notice High-risk path. Owner signs the exact payment including nonce and deadline.
    ///         An agent cannot bypass this check by calling the routine entrypoint.
    function executePaymentWithApproval(address recipient, uint256 amount, uint256 nonce, uint256 deadline,
        bytes calldata agentSignature, bytes calldata ownerSignature) external nonReentrant {
        _executePayment(recipient, amount, nonce, deadline, agentSignature, ownerSignature);
    }

    function _executePayment(address recipient, uint256 amount, uint256 nonce, uint256 deadline,
        bytes calldata agentSignature, bytes memory ownerSignature) private {
        require(!paused, "PAUSED");
        require(approvedRecipient[recipient], "RECIPIENT_NOT_ALLOWED");
        require(amount > 0 && amount <= maxPerPayment, "OVER_PER_PAYMENT_LIMIT");
        require(block.timestamp <= deadline, "PAYMENT_EXPIRED");
        require(nonce == paymentNonce, "BAD_PAYMENT_NONCE");
        bytes32 digest = getPaymentDigest(recipient, amount, nonce, deadline);
        require(_recoverSigner(_personalDigest(digest), agentSignature) == agent,
            "BAD_AGENT_SIGNATURE");
        if (amount > approvalThreshold()) {
            bytes32 approvalDigest = getApprovalDigest(recipient, amount, nonce, deadline);
            require(_recoverSigner(_personalDigest(approvalDigest), ownerSignature) == owner,
                "HUMAN_APPROVAL_REQUIRED");
            emit HumanApprovalVerified(owner, recipient, amount, nonce);
        }
        uint256 today = block.timestamp / 1 days;
        if (today != activeDay) {
            activeDay = today;
            spentToday = 0;
        }
        require(spentToday + amount <= dailyBudget, "OVER_DAILY_BUDGET");
        spentToday += amount;
        paymentNonce += 1;
        (bool ok, bytes memory result) = address(token).call(
            abi.encodeWithSelector(ITransferableToken.transfer.selector, recipient, amount));
        require(ok && (result.length == 0 ||
            (result.length == 32 && abi.decode(result, (bool)))), "TOKEN_TRANSFER_FAILED");
        emit PaymentExecuted(recipient, amount, nonce, digest);
    }

    function getPolicyDigest(address recipient, bool approved, uint256 newMax,
        uint256 newDaily, bool newPaused, address newAgent, bytes32 nextPQKey)
        public view returns (bytes32) {
        return keccak256(abi.encode(POLICY_DOMAIN, block.chainid, address(this), recipient,
            approved, newMax, newDaily, newPaused, newAgent, pqNonce, nextPQKey));
    }

    /// @dev Owner ECDSA authority ALONE is insufficient; valid one-time PQ signature
    ///      is required for every privileged policy change. Rotates PQ key atomically.
    function updatePolicy(address recipient, bool approved, uint256 newMax,
        uint256 newDaily, bool newPaused, address newAgent, bytes32 nextPQKey,
        bytes calldata pqSignature) external onlyOwner {
        require(recipient != address(0) && newAgent != address(0), "BAD_ADDRESS");
        require(newMax > 0 && newDaily >= newMax, "BAD_LIMITS");
        bytes32 digest = getPolicyDigest(recipient, approved, newMax,
            newDaily, newPaused, newAgent, nextPQKey);
        _consumePQ(digest, nextPQKey, pqSignature);
        approvedRecipient[recipient] = approved;
        maxPerPayment = newMax;
        dailyBudget = newDaily;
        paused = newPaused;
        agent = newAgent;
        emit PolicyUpdated(recipient, approved, newMax, newDaily, newPaused, newAgent, pqNonce);
    }

    function getRecoveryDigest(address nextOwner, bytes32 nextPQKey) public view returns (bytes32) {
        return keccak256(abi.encode(RECOVERY_DOMAIN, block.chainid, address(this),
            nextOwner, pqNonce, nextPQKey));
    }

    /// @notice PQ-only owner recovery: valid PQ authorization works even if ECDSA owner key
    ///         is compromised or inaccessible. Any relayer may submit the PQ-signed message.
    function recoverOwner(address nextOwner, bytes32 nextPQKey, bytes calldata pqSignature) external {
        require(nextOwner != address(0), "BAD_ADDRESS");
        bytes32 digest = getRecoveryDigest(nextOwner, nextPQKey);
        _consumePQ(digest, nextPQKey, pqSignature);
        address prior = owner;
        owner = nextOwner;
        emit OwnerRecovered(prior, nextOwner, pqNonce);
    }

    function _consumePQ(bytes32 digest, bytes32 nextPQKey, bytes calldata pqSignature) private {
        require(nextPQKey != bytes32(0) && nextPQKey != pqPublicKeyHash, "BAD_NEXT_PQ_KEY");
        require(ToyWots.verify(digest, pqSignature, pqPublicKeyHash), "INVALID_PQ_SIGNATURE");
        pqPublicKeyHash = nextPQKey;
        pqNonce++;
        emit PQKeyAdvanced(pqNonce, nextPQKey);
    }

    function _personalDigest(bytes32 digest) private pure returns (bytes32) {
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest));
    }

    function _recoverSigner(bytes32 digest, bytes memory sig) private pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }
        if (v < 27) v += 27;
        // EIP-2: enforce low-s signatures, valid v values.
        if (v != 27 && v != 28) return address(0);
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) return address(0);
        return ecrecover(digest, v, r, s);
    }
}
