const crypto = require("crypto");

class Matchmaker {
     constructor() {
          this.waitingPlayers = new Map(); // stake -> [players]
          this.activeMatches = new Map(); // matchId -> matchData
          this.playerSessions = new Map(); // playerAddress -> sessionData
          this.matchCounter = 0;
     }

     /**
      * Add a player to the matchmaking queue
      * @param {string} playerAddress - Player's wallet address
      * @param {number} stake - Amount of GT to stake
      * @param {string} gameType - Type of game (e.g., 'tictactoe')
      * @returns {Object} Matchmaking result
      */
     addPlayer(playerAddress, stake, gameType = "tictactoe") {
          // Remove player from any existing sessions
          this.removePlayer(playerAddress);

          const playerData = {
               address: playerAddress,
               stake: stake,
               gameType: gameType,
               timestamp: Date.now(),
               status: "waiting",
          };

          // Check if there's a waiting player with the same stake
          if (!this.waitingPlayers.has(stake)) {
               this.waitingPlayers.set(stake, []);
          }

          const waitingList = this.waitingPlayers.get(stake);

          // Add player to waiting list
          waitingList.push(playerData);
          this.playerSessions.set(playerAddress, playerData);

          // Check if we can create a match
          if (waitingList.length >= 2) {
               const player1 = waitingList.shift();
               const player2 = waitingList.shift();

               // Remove both players from waiting list
               this.waitingPlayers.set(stake, waitingList);

               // Create match
               const match = this.createMatch(player1, player2);

               return {
                    success: true,
                    matchCreated: true,
                    matchId: match.matchId,
                    player1: player1.address,
                    player2: player2.address,
                    stake: stake,
                    gameType: gameType,
               };
          }

          return {
               success: true,
               matchCreated: false,
               message: "Waiting for opponent...",
               position: waitingList.length,
          };
     }

     /**
      * Create a new match between two players
      */
     createMatch(player1, player2) {
          const matchId = this.generateMatchId();
          const matchData = {
               matchId: matchId,
               player1: player1.address,
               player2: player2.address,
               stake: player1.stake,
               gameType: player1.gameType,
               status: "created",
               createdAt: Date.now(),
               gameState: null,
          };

          this.activeMatches.set(matchId, matchData);

          // Update player sessions
          this.playerSessions.get(player1.address).status = "matched";
          this.playerSessions.get(player1.address).matchId = matchId;
          this.playerSessions.get(player2.address).status = "matched";
          this.playerSessions.get(player2.address).matchId = matchId;

          console.log(
               `Match created: ${matchId} - ${player1.address} vs ${player2.address}`
          );

          return matchData;
     }
     /**
      * Remove a player from matchmaking
      */
     removePlayer(playerAddress) {
          const session = this.playerSessions.get(playerAddress);
          if (!session) return;

          // Remove from waiting list if waiting
          if (session.status === "waiting") {
               const waitingList = this.waitingPlayers.get(session.stake);
               if (waitingList) {
                    const index = waitingList.findIndex(
                         (p) => p.address === playerAddress
                    );
                    if (index !== -1) {
                         waitingList.splice(index, 1);
                    }
               }
          }

          // Remove from player sessions
          this.playerSessions.delete(playerAddress);
     }

     /**
      * Get match information
      */
     getMatch(matchId) {
          return this.activeMatches.get(matchId);
     }

     /**
      * Get player's current session
      */
     getPlayerSession(playerAddress) {
          return this.playerSessions.get(playerAddress);
     }

     /**
      * Update match status
      */
     updateMatchStatus(matchId, status, gameState = null) {
          const match = this.activeMatches.get(matchId);
          if (match) {
               match.status = status;
               if (gameState) {
                    match.gameState = gameState;
               }
               match.updatedAt = Date.now();
          }
     }

     /**
      * Complete a match and clean up
      */
     completeMatch(matchId) {
          const match = this.activeMatches.get(matchId);
          if (match) {
               // Update player sessions
               if (this.playerSessions.has(match.player1)) {
                    this.playerSessions.delete(match.player1);
               }
               if (this.playerSessions.has(match.player2)) {
                    this.playerSessions.delete(match.player2);
               }

               // Remove from active matches
               this.activeMatches.delete(matchId);

               console.log(`Match completed: ${matchId}`);
          }
     }

     /**
      * Get waiting players count for a specific stake
      */
     getWaitingCount(stake) {
          const waitingList = this.waitingPlayers.get(stake);
          return waitingList ? waitingList.length : 0;
     }

     /**
      * Get all active matches
      */
     getActiveMatches() {
          return Array.from(this.activeMatches.values());
     }

     /**
      * Get matchmaking statistics
      */
     getStats() {
          const totalWaiting = Array.from(this.waitingPlayers.values()).reduce(
               (sum, list) => sum + list.length,
               0
          );

          return {
               totalWaiting,
               activeMatches: this.activeMatches.size,
               totalSessions: this.playerSessions.size,
               waitingByStake: Object.fromEntries(
                    Array.from(this.waitingPlayers.entries()).map(
                         ([stake, list]) => [stake, list.length]
                    )
               ),
          };
     }

     /**
      * Generate unique match ID
      */
     generateMatchId() {
          this.matchCounter++;
          const timestamp = Date.now();
          const random = crypto.randomBytes(8).toString("hex");
          return `match_${timestamp}_${random}_${this.matchCounter}`;
     }

     /**
      * Clean up expired sessions (players who haven't responded)
      */
     cleanupExpiredSessions(timeoutMs = 5 * 60 * 1000) {
          // 5 minutes
          const now = Date.now();
          const expiredPlayers = [];

          for (const [address, session] of this.playerSessions) {
               if (
                    session.status === "waiting" &&
                    now - session.timestamp > timeoutMs
               ) {
                    expiredPlayers.push(address);
               }
          }

          expiredPlayers.forEach((address) => {
               this.removePlayer(address);
          });

          if (expiredPlayers.length > 0) {
               console.log(
                    `Cleaned up ${expiredPlayers.length} expired sessions`
               );
          }
     }
}

module.exports = Matchmaker;
