// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function balanceOf(address owner) external view returns (uint256);
}

/**
 * @title AgenticMilestoneEscrow
 * @notice Holds stablecoin construction funds and releases them to developers
 *         only when authorized by a verified AI Auditor Agent.
 */
contract AgenticMilestoneEscrow {
    address public owner;
    address public developer;
    address public agentAddress;
    IERC20 public stablecoin;

    // Fees configuration (basis points: 10000 = 100%)
    uint256 public constant TX_FEE_BPS = 150;      // 1.5% transaction fee
    uint256 public constant MGMT_FEE_BPS = 100;    // 1.0% management fee
    uint256 public constant ESCROW_FEE_BPS = 50;   // 0.5% escrow fee

    uint256 public totalDeposited;
    uint256 public totalReleased;

    event FundsDeposited(address indexed depositor, uint256 amount);
    event MilestoneReleased(
        uint256 amount,
        string proofHash,
        uint256 txFee,
        uint256 mgmtFee,
        uint256 escrowFee,
        uint256 developerAmount
    );
    event AgentUpdated(address indexed oldAgent, address indexed newAgent);
    event DeveloperUpdated(address indexed oldDeveloper, address indexed newDeveloper);

    modifier onlyOwner() {
        require(msg.sender == owner, "AgenticMilestoneEscrow: not owner");
        _;
    }

    modifier onlyAgent() {
        require(msg.sender == agentAddress, "AgenticMilestoneEscrow: not authorized AI Agent");
        _;
    }

    constructor(
        address _stablecoin,
        address _developer,
        address _agentAddress
    ) {
        owner = msg.sender;
        stablecoin = IERC20(_stablecoin);
        developer = _developer;
        agentAddress = _agentAddress;
    }

    function setAgent(address _newAgent) external onlyOwner {
        require(_newAgent != address(0), "AgenticMilestoneEscrow: invalid agent");
        emit AgentUpdated(agentAddress, _newAgent);
        agentAddress = _newAgent;
    }

    function setDeveloper(address _newDeveloper) external onlyOwner {
        require(_newDeveloper != address(0), "AgenticMilestoneEscrow: invalid developer");
        emit DeveloperUpdated(developer, _newDeveloper);
        developer = _newDeveloper;
    }

    /**
     * @notice Deposit funds into the escrow
     * @param amount Amount of stablecoin to deposit
     */
    function depositFunds(uint256 amount) external {
        require(amount > 0, "AgenticMilestoneEscrow: amount must be positive");
        require(stablecoin.transferFrom(msg.sender, address(this), amount), "AgenticMilestoneEscrow: deposit transfer failed");
        totalDeposited += amount;
        emit FundsDeposited(msg.sender, amount);
    }

    /**
     * @notice Release milestone funds to developer (only callable by the verified AI Agent)
     * @param amount Total amount to release
     * @param proofHash IPFS hash of compliance report / progress evaluation
     */
    function releaseMilestone(uint256 amount, string calldata proofHash) external onlyAgent {
        require(amount > 0, "AgenticMilestoneEscrow: release amount must be positive");
        require(stablecoin.balanceOf(address(this)) >= amount, "AgenticMilestoneEscrow: insufficient escrow balance");

        // Calculate fee breakdowns
        uint256 txFee = (amount * TX_FEE_BPS) / 10000;
        uint256 mgmtFee = (amount * MGMT_FEE_BPS) / 10000;
        uint256 escrowFee = (amount * ESCROW_FEE_BPS) / 10000;
        uint256 developerAmount = amount - txFee - mgmtFee - escrowFee;

        totalReleased += amount;

        // Distribute fees to owner
        if (txFee > 0) {
            require(stablecoin.transfer(owner, txFee), "AgenticMilestoneEscrow: fee payment failed");
        }
        if (mgmtFee > 0) {
            require(stablecoin.transfer(owner, mgmtFee), "AgenticMilestoneEscrow: management fee payment failed");
        }
        if (escrowFee > 0) {
            require(stablecoin.transfer(owner, escrowFee), "AgenticMilestoneEscrow: escrow fee payment failed");
        }

        // Pay developer
        require(stablecoin.transfer(developer, developerAmount), "AgenticMilestoneEscrow: developer payment failed");

        emit MilestoneReleased(amount, proofHash, txFee, mgmtFee, escrowFee, developerAmount);
    }
}
