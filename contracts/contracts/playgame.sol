// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./GameToken.sol";

/**
 * @title PlayGame
 * @dev Gaming contract for match creation, staking, and result settlement
 */
contract PlayGame is Ownable, ReentrancyGuard {
    IERC20 public immutable gameToken;
    
    enum MatchStatus { CREATED, STAKED, SETTLED, REFUNDED }
    
    struct Match {
        address player1;
        address player2;
        uint256 stake;
        MatchStatus status;
        uint256 startTime;
        bool player1Staked;
        bool player2Staked;
    }
    
    mapping(bytes32 => Match) public matches;
    uint256 public constant TIMEOUT_DURATION = 24 hours;
    
    event MatchCreated(bytes32 indexed matchId, address indexed player1, address indexed player2, uint256 stake);
    event Staked(bytes32 indexed matchId, address indexed player, uint256 amount);
    event Settled(bytes32 indexed matchId, address indexed winner, uint256 amount);
    event Refunded(bytes32 indexed matchId, address indexed player, uint256 amount);
    
    constructor(address _gameToken) Ownable(msg.sender) {
        require(_gameToken != address(0), "Invalid GameToken address");
        gameToken = IERC20(_gameToken);
    }
    
    /**
     * @dev Create a new match (owner/manager only)
     */
    function createMatch(
        bytes32 matchId,
        address player1,
        address player2,
        uint256 stake
    ) external onlyOwner {
        require(matchId != bytes32(0), "Invalid match ID");
        require(player1 != address(0) && player2 != address(0), "Invalid players");
        require(player1 != player2, "Players must be different");
        require(stake > 0, "Stake must be greater than 0");
        require(matches[matchId].player1 == address(0), "Match already exists");
        
        matches[matchId] = Match({
            player1: player1,
            player2: player2,
            stake: stake,
            status: MatchStatus.CREATED,
            startTime: 0,
            player1Staked: false,
            player2Staked: false
        });
        
        emit MatchCreated(matchId, player1, player2, stake);
    }
    
    /**
     * @dev Stake GT for a match
     */
    function stake(bytes32 matchId) external nonReentrant {
        Match storage matchData = matches[matchId];
        require(matchData.player1 != address(0), "Match does not exist");
        require(matchData.status == MatchStatus.CREATED, "Match not in staking phase");
        require(
            msg.sender == matchData.player1 || msg.sender == matchData.player2,
            "Not a player in this match"
        );
        
        if (msg.sender == matchData.player1) {
            require(!matchData.player1Staked, "Already staked");
            matchData.player1Staked = true;
        } else {
            require(!matchData.player2Staked, "Already staked");
            matchData.player2Staked = true;
        }
        
        // Transfer GT from player to this contract
        require(
            gameToken.transferFrom(msg.sender, address(this), matchData.stake),
            "GT transfer failed"
        );
        
        emit Staked(matchId, msg.sender, matchData.stake);
        
        // Check if both players have staked
        if (matchData.player1Staked && matchData.player2Staked) {
            matchData.status = MatchStatus.STAKED;
            matchData.startTime = block.timestamp;
        }
    }
    
    /**
     * @dev Commit match result (backend/operator only)
     */
    function commitResult(bytes32 matchId, address winner) external onlyOwner {
        Match storage matchData = matches[matchId];
        require(matchData.player1 != address(0), "Match does not exist");
        require(matchData.status == MatchStatus.STAKED, "Match not ready for settlement");
        require(
            winner == matchData.player1 || winner == matchData.player2,
            "Winner must be a player"
        );
        
        // Transfer 2x stake to winner
        uint256 payout = matchData.stake * 2;
        require(
            gameToken.transfer(winner, payout),
            "GT transfer failed"
        );
        
        matchData.status = MatchStatus.SETTLED;
        
        emit Settled(matchId, winner, payout);
    }
    
    /**
     * @dev Refund stakes after timeout
     */
    function refund(bytes32 matchId) external nonReentrant {
        Match storage matchData = matches[matchId];
        require(matchData.player1 != address(0), "Match does not exist");
        require(matchData.status == MatchStatus.STAKED, "Match not in staking phase");
        require(
            block.timestamp >= matchData.startTime + TIMEOUT_DURATION,
            "Timeout not reached"
        );
        
        matchData.status = MatchStatus.REFUNDED;
        
        // Refund player1 if staked
        if (matchData.player1Staked) {
            require(
                gameToken.transfer(matchData.player1, matchData.stake),
                "GT transfer failed"
            );
            emit Refunded(matchId, matchData.player1, matchData.stake);
        }
        
        // Refund player2 if staked
        if (matchData.player2Staked) {
            require(
                gameToken.transfer(matchData.player2, matchData.stake),
                "GT transfer failed"
            );
            emit Refunded(matchId, matchData.player2, matchData.stake);
        }
    }
    
    /**
     * @dev Get match details
     */
    function getMatch(bytes32 matchId) external view returns (
        address player1,
        address player2,
        uint256 stake,
        MatchStatus status,
        uint256 startTime,
        bool player1Staked,
        bool player2Staked
    ) {
        Match storage matchData = matches[matchId];
        return (
            matchData.player1,
            matchData.player2,
            matchData.stake,
            matchData.status,
            matchData.startTime,
            matchData.player1Staked,
            matchData.player2Staked
        );
    }
    
    /**
     * @dev Check if match can be refunded
     */
    function canRefund(bytes32 matchId) external view returns (bool) {
        Match storage matchData = matches[matchId];
        return (
            matchData.status == MatchStatus.STAKED &&
            block.timestamp >= matchData.startTime + TIMEOUT_DURATION
        );
    }
}
