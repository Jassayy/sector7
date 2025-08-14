const WebSocket = require("ws");
const TicTacToe = require("../games/tictactoe");
const Matchmaker = require("../matchmaking/matchmaker");
const { ethers } = require("ethers");

class GameServer {
     constructor(server, blockchainService) {
          this.wss = new WebSocket.Server({ server });
          this.matchmaker = new Matchmaker();
          this.activeGames = new Map(); // matchId -> game instance
          this.playerConnections = new Map(); // playerAddress -> WebSocket
          this.blockchainService = blockchainService;

          this.setupWebSocket();
          this.startCleanupTimer();
     }

     setupWebSocket() {
          this.wss.on("connection", (ws, req) => {
               console.log("New WebSocket connection established");

               ws.on("message", async (message) => {
                    try {
                         const data = JSON.parse(message);
                         await this.handleMessage(ws, data);
                    } catch (error) {
                         console.error(
                              "Error handling WebSocket message:",
                              error
                         );
                         this.sendError(ws, "Invalid message format");
                    }
               });

               ws.on("close", () => {
                    this.handleDisconnect(ws);
               });

               ws.on("error", (error) => {
                    console.error("WebSocket error:", error);
                    this.handleDisconnect(ws);
               });
          });
     }

     async handleMessage(ws, data) {
          const { type, payload } = data;

          switch (type) {
               case "connect_wallet":
                    await this.handleWalletConnection(ws, payload);
                    break;

               case "join_matchmaking":
                    await this.handleJoinMatchmaking(ws, payload);
                    break;

               case "stake_tokens":
                    await this.handleStakeTokens(ws, payload);
                    break;

               case "make_move":
                    await this.handleGameMove(ws, payload);
                    break;

               case "get_game_state":
                    await this.handleGetGameState(ws, payload);
                    break;

               case "leave_match":
                    await this.handleLeaveMatch(ws, payload);
                    break;

               default:
                    this.sendError(ws, "Unknown message type");
          }
     }

     async handleWalletConnection(ws, payload) {
          const { playerAddress } = payload;

          if (!playerAddress || !ethers.isAddress(playerAddress)) {
               this.sendError(ws, "Invalid wallet address");
               return;
          }

          // Store connection
          this.playerConnections.set(playerAddress, ws);
          ws.playerAddress = playerAddress;

          // Send confirmation
          this.sendMessage(ws, {
               type: "wallet_connected",
               payload: {
                    playerAddress,
                    message: "Wallet connected successfully",
               },
          });

          console.log(`Player ${playerAddress} connected`);
     }

     async handleJoinMatchmaking(ws, payload) {
          const { playerAddress, stake, gameType = "tictactoe" } = payload;

          if (!ws.playerAddress || ws.playerAddress !== playerAddress) {
               this.sendError(ws, "Wallet not connected");
               return;
          }

          if (!stake || stake <= 0) {
               this.sendError(ws, "Invalid stake amount");
               return;
          }

          // Add player to matchmaking
          const result = this.matchmaker.addPlayer(
               playerAddress,
               stake,
               gameType
          );

          if (result.matchCreated) {
               // Create game instance
               const game = new TicTacToe();
               game.initializeGame(
                    result.player1,
                    result.player2,
                    result.stake,
                    result.matchId
               );
               this.activeGames.set(result.matchId, game);

               // Notify both players
               this.notifyMatchCreated(result.matchId, result);
          } else {
               // Send waiting status
               this.sendMessage(ws, {
                    type: "matchmaking_status",
                    payload: {
                         status: "waiting",
                         message: result.message,
                         position: result.position,
                    },
               });
          }
     }

     async handleStakeTokens(ws, payload) {
          const { matchId, playerAddress } = payload;

          if (!ws.playerAddress || ws.playerAddress !== playerAddress) {
               this.sendError(ws, "Wallet not connected");
               return;
          }

          const match = this.matchmaker.getMatch(matchId);
          if (!match) {
               this.sendError(ws, "Match not found");
               return;
          }

          if (
               match.player1 !== playerAddress &&
               match.player2 !== playerAddress
          ) {
               this.sendError(ws, "Not a player in this match");
               return;
          }

          try {
               // Call blockchain to stake tokens
               const stakeResult = await this.blockchainService.stakeTokens(
                    matchId,
                    playerAddress,
                    match.stake
               );

               if (stakeResult.success) {
                    // Update match status
                    this.matchmaker.updateMatchStatus(matchId, "staked");

                    // Check if both players have staked
                    const game = this.activeGames.get(matchId);
                    if (game) {
                         // Notify both players that game is starting
                         this.notifyGameStarting(matchId);
                    }
               } else {
                    this.sendError(
                         ws,
                         "Staking failed: " + stakeResult.message
                    );
               }
          } catch (error) {
               console.error("Staking error:", error);
               this.sendError(ws, "Staking failed");
          }
     }

     async handleGameMove(ws, payload) {
          const { matchId, position, playerAddress } = payload;

          if (!ws.playerAddress || ws.playerAddress !== playerAddress) {
               this.sendError(ws, "Wallet not connected");
               return;
          }

          const game = this.activeGames.get(matchId);
          if (!game) {
               this.sendError(ws, "Game not found");
               return;
          }

          // Make the move
          const moveResult = game.makeMove(position, playerAddress);

          if (moveResult.success) {
               // Update match status
               this.matchmaker.updateMatchStatus(
                    matchId,
                    "playing",
                    game.getGameState()
               );

               // Notify both players of the move
               this.notifyGameUpdate(matchId, moveResult);

               // Check if game is finished
               if (moveResult.gameState === "finished") {
                    await this.handleGameEnd(matchId, moveResult);
               }
          } else {
               this.sendError(ws, moveResult.message);
          }
     }

     async handleGameEnd(matchId, gameResult) {
          const match = this.matchmaker.getMatch(matchId);
          const game = this.activeGames.get(matchId);

          if (!match || !game) return;

          try {
               if (gameResult.winner && gameResult.winner !== "draw") {
                    // Call blockchain to settle the game
                    const settleResult =
                         await this.blockchainService.settleGame(
                              matchId,
                              gameResult.winner
                         );

                    if (settleResult.success) {
                         // Notify winner
                         this.notifyGameEnd(matchId, {
                              winner: gameResult.winner,
                              payout: match.stake * 2,
                              transactionHash: settleResult.transactionHash,
                         });
                    }
               } else if (gameResult.winner === "draw") {
                    // Handle draw - refund stakes
                    const refundResult =
                         await this.blockchainService.refundStakes(matchId);

                    if (refundResult.success) {
                         this.notifyGameEnd(matchId, {
                              winner: "draw",
                              message: "Game ended in a draw. Stakes refunded.",
                              transactionHash: refundResult.transactionHash,
                         });
                    }
               }

               // Clean up
               setTimeout(() => {
                    this.activeGames.delete(matchId);
                    this.matchmaker.completeMatch(matchId);
               }, 10000); // Keep for 10 seconds for transaction viewing
          } catch (error) {
               console.error("Game settlement error:", error);
               this.notifyGameEnd(matchId, {
                    error: "Failed to settle game on blockchain",
               });
          }
     }

     async handleGetGameState(ws, payload) {
          const { matchId } = payload;

          const game = this.activeGames.get(matchId);
          if (!game) {
               this.sendError(ws, "Game not found");
               return;
          }

          this.sendMessage(ws, {
               type: "game_state",
               payload: game.getGameState(),
          });
     }

     async handleLeaveMatch(ws, payload) {
          const { playerAddress } = payload;

          if (!playerAddress) return;

          // Remove from matchmaking
          this.matchmaker.removePlayer(playerAddress);

          // Send confirmation
          this.sendMessage(ws, {
               type: "left_match",
               payload: {
                    message: "Left match successfully",
               },
          });
     }

     handleDisconnect(ws) {
          if (ws.playerAddress) {
               // Remove from matchmaking
               this.matchmaker.removePlayer(ws.playerAddress);

               // Remove connection
               this.playerConnections.delete(ws.playerAddress);

               console.log(`Player ${ws.playerAddress} disconnected`);
          }
     }

     notifyMatchCreated(matchId, matchData) {
          const player1Ws = this.playerConnections.get(matchData.player1);
          const player2Ws = this.playerConnections.get(matchData.player2);

          const notification = {
               type: "match_created",
               payload: {
                    matchId,
                    player1: matchData.player1,
                    player2: matchData.player2,
                    stake: matchData.stake,
                    gameType: matchData.gameType,
                    message: "Match created! Please stake your tokens to begin.",
               },
          };

          if (player1Ws) this.sendMessage(player1Ws, notification);
          if (player2Ws) this.sendMessage(player2Ws, notification);
     }

     notifyGameStarting(matchId) {
          const match = this.matchmaker.getMatch(matchId);
          if (!match) return;

          const player1Ws = this.playerConnections.get(match.player1);
          const player2Ws = this.playerConnections.get(match.player2);

          const notification = {
               type: "game_starting",
               payload: {
                    matchId,
                    message: "Both players have staked! Game is starting...",
                    gameType: match.gameType,
               },
          };

          if (player1Ws) this.sendMessage(player1Ws, notification);
          if (player2Ws) this.sendMessage(player2Ws, notification);
     }

     notifyGameUpdate(matchId, gameUpdate) {
          const match = this.matchmaker.getMatch(matchId);
          if (!match) return;

          const player1Ws = this.playerConnections.get(match.player1);
          const player2Ws = this.playerConnections.get(match.player2);

          const notification = {
               type: "game_update",
               payload: gameUpdate,
          };

          if (player1Ws) this.sendMessage(player1Ws, notification);
          if (player2Ws) this.sendMessage(player2Ws, notification);
     }

     notifyGameEnd(matchId, endData) {
          const match = this.matchmaker.getMatch(matchId);
          if (!match) return;

          const player1Ws = this.playerConnections.get(match.player1);
          const player2Ws = this.playerConnections.get(match.player2);

          const notification = {
               type: "game_end",
               payload: endData,
          };

          if (player1Ws) this.sendMessage(player1Ws, notification);
          if (player2Ws) this.sendMessage(player2Ws, notification);
     }

     sendMessage(ws, message) {
          if (ws.readyState === WebSocket.OPEN) {
               ws.send(JSON.stringify(message));
          }
     }

     sendError(ws, error) {
          this.sendMessage(ws, {
               type: "error",
               payload: { error },
          });
     }

     startCleanupTimer() {
          // Clean up expired sessions every 5 minutes
          setInterval(() => {
               this.matchmaker.cleanupExpiredSessions();
          }, 5 * 60 * 1000);
     }

     getStats() {
          return {
               connections: this.playerConnections.size,
               activeGames: this.activeGames.size,
               matchmaking: this.matchmaker.getStats(),
          };
     }
}

module.exports = GameServer;
