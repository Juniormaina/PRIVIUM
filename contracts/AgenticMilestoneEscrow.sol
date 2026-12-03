// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function balanceOf(address owner) external view returns (uint256);
}

/**
 * @title AgenticMilestoneEscrow (v2)
 * @notice One escrow per property. Holds stablecoin construction funds against an
 *         on-chain milestone schedule.
 *
 *         Release flow (no single key can move funds alone):
 *           1. Owner sets the schedule with `addMilestone(amount)`.
 *           2. The AI Auditor Agent calls `approveMilestone(id, proofHash)` after a
 *              verified audit. This starts a challenge window.
 *           3. During the window the guardian (a human) can `vetoMilestone(id, reason)`.
 *           4. After the window anyone can call `finalizeMilestone(id)`, which pays
 *              the developer 97% and the platform fee (3%) to the fee recipient.
 *
 *         A vetoed milestone can be reset to Pending by the owner for re-audit.
 *         Owner and guardian can pause; only the guardian can unpause.
 *
 *         Role changes that could redirect funds need two parties: the owner proposes a
 *         new agent or developer and the guardian confirms. Only the guardian can hand
 *         over the guardian role. So a leaked owner key alone cannot move escrow funds.
 */
contract AgenticMilestoneEscrow {
    enum Status {
        Pending,
        Approved,
        Vetoed,
        Released
    }

    struct Milestone {
        uint256 amount;
        Status status;
        uint64 approvedAt;
        string proofHash;
    }

    uint256 public constant PLATFORM_FEE_BPS = 300; // 3% of each release
    uint256 public constant BPS = 10000;
    uint256 public constant MAX_CHALLENGE_WINDOW = 30 days;

    address public owner;
    address public guardian;
    address public developer;
    address public agentAddress;
    address public feeRecipient;
    IERC20 public stablecoin;
    uint256 public challengeWindow;
    bool public paused;

    uint256 public totalDeposited;
    uint256 public totalReleased;
    uint256 public totalScheduled;

    Milestone[] private _milestones;
    /// @notice Developer address actually paid for each released milestone.
    mapping(uint256 => address) public paidTo;

    address public pendingAgent;
    address public pendingDeveloper;

    event FundsDeposited(address indexed depositor, uint256 amount);
    event MilestoneAdded(uint256 indexed id, uint256 amount);
    event MilestoneApproved(uint256 indexed id, string proofHash, uint256 finalizableAt);
    event MilestoneVetoed(uint256 indexed id, address indexed by, string reason);
    event MilestoneReset(uint256 indexed id);
    event MilestoneReleased(
        uint256 indexed id,
        address indexed developer,
        uint256 amount,
        uint256 fee,
        uint256 developerAmount,
        string proofHash
    );
    event AgentUpdated(address indexed oldAgent, address indexed newAgent);
    event DeveloperUpdated(address indexed oldDeveloper, address indexed newDeveloper);
    event GuardianUpdated(address indexed oldGuardian, address indexed newGuardian);
    event Paused(bool paused);
    event AgentProposed(address indexed agent);
    event DeveloperProposed(address indexed developer);

    modifier onlyOwner() {
        require(msg.sender == owner, "Escrow: not owner");
        _;
    }

    modifier onlyAgent() {
        require(msg.sender == agentAddress, "Escrow: not authorized agent");
        _;
    }

    modifier onlyGuardian() {
        require(msg.sender == guardian, "Escrow: not guardian");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Escrow: paused");
        _;
    }

    constructor(
        address _stablecoin,
        address _developer,
        address _agentAddress,
        address _guardian,
        uint256 _challengeWindow
    ) {
        require(_stablecoin != address(0) && _developer != address(0) && _agentAddress != address(0), "Escrow: zero address");
        require(_challengeWindow <= MAX_CHALLENGE_WINDOW, "Escrow: window too long");
        owner = msg.sender;
        feeRecipient = msg.sender;
        stablecoin = IERC20(_stablecoin);
        developer = _developer;
        agentAddress = _agentAddress;
        guardian = _guardian == address(0) ? msg.sender : _guardian;
        challengeWindow = _challengeWindow;
    }

    // ───────────── Admin ─────────────

    function proposeAgent(address _newAgent) external onlyOwner {
        require(_newAgent != address(0), "Escrow: invalid agent");
        pendingAgent = _newAgent;
        emit AgentProposed(_newAgent);
    }

    function confirmAgent() external onlyGuardian {
        require(pendingAgent != address(0), "Escrow: no pending agent");
        emit AgentUpdated(agentAddress, pendingAgent);
        agentAddress = pendingAgent;
        pendingAgent = address(0);
    }

    function proposeDeveloper(address _newDeveloper) external onlyOwner {
        require(_newDeveloper != address(0), "Escrow: invalid developer");
        pendingDeveloper = _newDeveloper;
        emit DeveloperProposed(_newDeveloper);
    }

    function confirmDeveloper() external onlyGuardian {
        require(pendingDeveloper != address(0), "Escrow: no pending developer");
        emit DeveloperUpdated(developer, pendingDeveloper);
        developer = pendingDeveloper;
        pendingDeveloper = address(0);
    }

    /// @notice Only the current guardian can hand over the guardian role.
    function transferGuardian(address _newGuardian) external onlyGuardian {
        require(_newGuardian != address(0), "Escrow: invalid guardian");
        emit GuardianUpdated(guardian, _newGuardian);
        guardian = _newGuardian;
    }

    function setFeeRecipient(address _recipient) external onlyOwner {
        require(_recipient != address(0), "Escrow: invalid recipient");
        feeRecipient = _recipient;
    }

    /// @notice Owner or guardian can pause; only the guardian can unpause.
    function setPaused(bool _paused) external {
        if (_paused) {
            require(msg.sender == guardian || msg.sender == owner, "Escrow: not guardian");
        } else {
            require(msg.sender == guardian, "Escrow: not guardian");
        }
        paused = _paused;
        emit Paused(_paused);
    }

    function addMilestone(uint256 amount) external onlyOwner returns (uint256 id) {
        require(amount > 0, "Escrow: amount must be positive");
        id = _milestones.length;
        _milestones.push(Milestone({amount: amount, status: Status.Pending, approvedAt: 0, proofHash: ""}));
        totalScheduled += amount;
        emit MilestoneAdded(id, amount);
    }

    // ───────────── Funding ─────────────

    function depositFunds(uint256 amount) external {
        require(amount > 0, "Escrow: amount must be positive");
        require(stablecoin.transferFrom(msg.sender, address(this), amount), "Escrow: deposit transfer failed");
        totalDeposited += amount;
        emit FundsDeposited(msg.sender, amount);
    }

    // ───────────── Release flow ─────────────

    function approveMilestone(uint256 id, string calldata proofHash) external onlyAgent whenNotPaused {
        Milestone storage m = _get(id);
        require(m.status == Status.Pending, "Escrow: not pending");
        require(bytes(proofHash).length > 0, "Escrow: proof required");
        require(_previousReleased(id), "Escrow: previous milestone open");
        m.status = Status.Approved;
        m.approvedAt = uint64(block.timestamp);
        m.proofHash = proofHash;
        emit MilestoneApproved(id, proofHash, block.timestamp + challengeWindow);
    }

    function vetoMilestone(uint256 id, string calldata reason) external onlyGuardian {
        Milestone storage m = _get(id);
        require(m.status == Status.Approved, "Escrow: not approved");
        require(block.timestamp < uint256(m.approvedAt) + challengeWindow || challengeWindow == 0, "Escrow: window closed");
        m.status = Status.Vetoed;
        emit MilestoneVetoed(id, msg.sender, reason);
    }

    function resetMilestone(uint256 id) external onlyOwner {
        Milestone storage m = _get(id);
        require(m.status == Status.Vetoed, "Escrow: not vetoed");
        m.status = Status.Pending;
        m.approvedAt = 0;
        m.proofHash = "";
        emit MilestoneReset(id);
    }

    function finalizeMilestone(uint256 id) external whenNotPaused {
        Milestone storage m = _get(id);
        require(m.status == Status.Approved, "Escrow: not approved");
        require(block.timestamp >= uint256(m.approvedAt) + challengeWindow, "Escrow: challenge window open");
        require(stablecoin.balanceOf(address(this)) >= m.amount, "Escrow: insufficient balance");

        m.status = Status.Released;
        paidTo[id] = developer;
        uint256 fee = (m.amount * PLATFORM_FEE_BPS) / BPS;
        uint256 developerAmount = m.amount - fee;
        totalReleased += m.amount;

        if (fee > 0) {
            require(stablecoin.transfer(feeRecipient, fee), "Escrow: fee transfer failed");
        }
        require(stablecoin.transfer(developer, developerAmount), "Escrow: developer transfer failed");

        emit MilestoneReleased(id, developer, m.amount, fee, developerAmount, m.proofHash);
    }

    // ───────────── Views ─────────────

    function milestoneCount() external view returns (uint256) {
        return _milestones.length;
    }

    function getMilestone(uint256 id)
        external
        view
        returns (uint256 amount, Status status, uint256 approvedAt, uint256 finalizableAt, string memory proofHash)
    {
        Milestone storage m = _get(id);
        uint256 at = uint256(m.approvedAt);
        return (m.amount, m.status, at, at == 0 ? 0 : at + challengeWindow, m.proofHash);
    }

    /// @notice First milestone that is not yet released, or milestoneCount() if all are done.
    function nextOpenMilestone() external view returns (uint256) {
        for (uint256 i = 0; i < _milestones.length; i++) {
            if (_milestones[i].status != Status.Released) return i;
        }
        return _milestones.length;
    }

    function _get(uint256 id) private view returns (Milestone storage) {
        require(id < _milestones.length, "Escrow: unknown milestone");
        return _milestones[id];
    }

    function _previousReleased(uint256 id) private view returns (bool) {
        return id == 0 || _milestones[id - 1].status == Status.Released;
    }
}
