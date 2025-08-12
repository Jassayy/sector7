// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./GameToken.sol";

/**
 * @title TokenStore
 * @dev USDT to GT on-ramp contract
 */
contract TokenStore is Ownable, ReentrancyGuard {
    IERC20 public immutable usdt;
    GameToken public immutable gameToken;
    uint256 public immutable gtPerUsdt;
    
    event Purchase(address indexed buyer, uint256 usdtAmount, uint256 gtOut);
    event USDTWithdrawn(address indexed to, uint256 amount);
    
    constructor(
        address _usdt,
        address _gameToken,
        uint256 _gtPerUsdt
    ) Ownable(msg.sender) {
        require(_usdt != address(0), "Invalid USDT address");
        require(_gameToken != address(0), "Invalid GameToken address");
        require(_gtPerUsdt > 0, "Invalid conversion rate");
        
        usdt = IERC20(_usdt);
        gameToken = GameToken(_gameToken);
        gtPerUsdt = _gtPerUsdt;
    }
    
    /**
     * @dev Buy GT with USDT
     * @param usdtAmount Amount of USDT to spend (6 decimals)
     */
    function buy(uint256 usdtAmount) external nonReentrant {
        require(usdtAmount > 0, "Amount must be greater than 0");
        
        // Calculate GT output (USDT has 6 decimals, GT has 18 decimals)
        uint256 gtOut = (usdtAmount * gtPerUsdt) / 1e6;
        require(gtOut > 0, "Invalid GT output");
        
        // Transfer USDT from buyer to this contract
        require(
            usdt.transferFrom(msg.sender, address(this), usdtAmount),
            "USDT transfer failed"
        );
        
        // Mint GT to buyer
        gameToken.mint(msg.sender, gtOut);
        
        emit Purchase(msg.sender, usdtAmount, gtOut);
    }
    
    /**
     * @dev Withdraw USDT (owner only)
     */
    function withdrawUSDT(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be greater than 0");
        
        uint256 balance = usdt.balanceOf(address(this));
        require(amount <= balance, "Insufficient USDT balance");
        
        require(usdt.transfer(to, amount), "USDT transfer failed");
        emit USDTWithdrawn(to, amount);
    }
    
    /**
     * @dev Get USDT balance of this contract
     */
    function getUSDTBalance() external view returns (uint256) {
        return usdt.balanceOf(address(this));
    }
}
