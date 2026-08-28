// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title OnChainDeedLog
 * @notice Represents fractional real estate deed shares on the Avalanche C-Chain.
 * @dev Self-contained mintable ERC-20 contract with property-specific metadata.
 */
contract OnChainDeedLog {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    address public owner;

    // Property-specific metadata
    string public location;             // e.g., "Malindi" or "Watamu"
    uint256 public propertyValueUSD;   // Total valuation of property in USD
    uint256 public annualYieldPercentage; // Expected annual yield (e.g. 14 for 14.5%)
    string public deedMetadataHash;     // IPFS hash of property deed registry details

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event DeedMinted(address indexed to, uint256 value);

    modifier onlyOwner() {
        require(msg.sender == owner, "OnChainDeedLog: not owner");
        _;
    }

    constructor(
        string memory _name,
        string memory _symbol,
        string memory _location,
        uint256 _propertyValue,
        uint256 _annualYield,
        string memory _deedHash
    ) {
        name = _name;
        symbol = _symbol;
        location = _location;
        propertyValueUSD = _propertyValue;
        annualYieldPercentage = _annualYield;
        deedMetadataHash = _deedHash;
        owner = msg.sender;
    }

    /**
     * @notice Mint fractional deeds to investors
     * @param to Investor's wallet address
     * @param amount Amount of fractional shares to mint (18 decimals)
     */
    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "OnChainDeedLog: mint to zero address");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit DeedMinted(to, amount);
        emit Transfer(address(0), to, amount);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        require(to != address(0), "OnChainDeedLog: transfer to zero address");
        require(balanceOf[msg.sender] >= value, "OnChainDeedLog: insufficient balance");
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        emit Transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        require(to != address(0), "OnChainDeedLog: transfer to zero address");
        require(balanceOf[from] >= value, "OnChainDeedLog: insufficient balance");
        require(allowance[from][msg.sender] >= value, "OnChainDeedLog: insufficient allowance");
        balanceOf[from] -= value;
        balanceOf[to] += value;
        allowance[from][msg.sender] -= value;
        emit Transfer(from, to, value);
        return true;
    }
}
