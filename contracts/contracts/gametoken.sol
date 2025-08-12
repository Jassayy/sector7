// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GameToken
 * @dev ERC-20 token for the gaming platform
 * Only TokenStore can mint new tokens
 */
contract GameToken is ERC20, Ownable {
    address public tokenStore;
    
    event Minted(address indexed to, uint256 amount);
    
    constructor() ERC20("GameToken", "GT") Ownable(msg.sender) {}
    
    /**
     * @dev Set the TokenStore address (only owner can call)
     */
    function setTokenStore(address _tokenStore) external onlyOwner {
        require(_tokenStore != address(0), "Invalid address");
        tokenStore = _tokenStore;
    }
    
    /**
     * @dev Mint new tokens (only TokenStore can call)
     */
    function mint(address to, uint256 amount) external {
        require(msg.sender == tokenStore, "Only TokenStore can mint");
        require(to != address(0), "Cannot mint to zero address");
        
        _mint(to, amount);
        emit Minted(to, amount);
    }
    
    /**
     * @dev Override decimals to 18
     */
    function decimals() public view virtual override returns (uint8) {
        return 18;
    }
}
