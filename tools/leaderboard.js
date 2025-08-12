const express = require("express");
const { ethers } = require("ethers");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

class Sector7Leaderboard {
     constructor() {
          this.app = express();
          this.provider = null;
          this.db = null;
          this.contracts = {};
          this.isListening = false;

          this.setupMiddleware();
          this.setupRoutes();
          this.initDatabase();
          this.initBlockchain();
     }

     setupMiddleware() {
          this.app.use(helmet());
          this.app.use(cors());
          this.app.use(express.json());
     }

     setupRoutes() {
          // Health check
          this.app.get("/health", (req, res) => {
               res.json({
                    status: "OK",
                    timestamp: new Date().toISOString(),
                    service: "Sector7 Leaderboard",
                    isListening: this.isListening,
               });
          });

          // Get leaderboard
          this.app.get("/leaderboard", async (req, res) => {
               try {
                    const limit = parseInt(req.query.limit) || 10;
                    const leaderboard = await this.getLeaderboard(limit);
                    res.json({
                         success: true,
                         data: leaderboard,
                         timestamp: new Date().toISOString(),
                    });
               } catch (error) {
                    console.error("Error getting leaderboard:", error);
                    res.status(500).json({
                         success: false,
                         error: "Failed to get leaderboard",
                         message: error.message,
                    });
               }
          });

          // Get player stats
          this.app.get("/player/:address", async (req, res) => {
               try {
                    const { address } = req.params;
                    const stats = await this.getPlayerStats(address);

                    if (stats) {
                         res.json({
                              success: true,
                              data: stats,
                              timestamp: new Date().toISOString(),
                         });
                    } else {
                         res.status(404).json({
                              success: false,
                              error: "Player not found",
                         });
                    }
               } catch (error) {
                    console.error("Error getting player stats:", error);
                    res.status(500).json({
                         success: false,
                         error: "Failed to get player stats",
                         message: error.message,
                    });
               }
          });

          // Get recent events
          this.app.get("/events", async (req, res) => {
               try {
                    const limit = parseInt(req.query.limit) || 20;
                    const events = await this.getRecentEvents(limit);
                    res.json({
                         success: true,
                         data: events,
                         timestamp: new Date().toISOString(),
                    });
               } catch (error) {
                    console.error("Error getting events:", error);
                    res.status(500).json({
                         success: false,
                         error: "Failed to get events",
                         message: error.message,
                    });
               }
          });

          // Get platform stats
          this.app.get("/stats", async (req, res) => {
               try {
                    const stats = await this.getPlatformStats();
                    res.json({
                         success: true,
                         data: stats,
                         timestamp: new Date().toISOString(),
                    });
               } catch (error) {
                    console.error("Error getting platform stats:", error);
                    res.status(500).json({
                         success: false,
                         error: "Failed to get platform stats",
                         message: error.message,
                    });
               }
          });

          // Manual event processing
          this.app.post("/process-events", async (req, res) => {
               try {
                    const { fromBlock, toBlock } = req.body;
                    const result = await this.processEvents(fromBlock, toBlock);
                    res.json({
                         success: true,
                         data: result,
                         timestamp: new Date().toISOString(),
                    });
               } catch (error) {
                    console.error("Error processing events:", error);
                    res.status(500).json({
                         success: false,
                         error: "Failed to process events",
                         message: error.message,
                    });
               }
          });
     }

     async initDatabase() {
          return new Promise((resolve, reject) => {
               this.db = new sqlite3.Database("./leaderboard.db", (err) => {
                    if (err) {
                         console.error("Error opening database:", err);
                         reject(err);
                         return;
                    }
                    console.log("✅ Connected to SQLite database");
                    this.createTables().then(resolve).catch(reject);
               });
          });
     }

     async createTables() {
          const createTablesSQL = `
            CREATE TABLE IF NOT EXISTS players (
                address TEXT PRIMARY KEY,
                total_gt_won REAL DEFAULT 0,
                matches_played INTEGER DEFAULT 0,
                matches_won INTEGER DEFAULT 0,
                matches_lost INTEGER DEFAULT 0,
                total_staked REAL DEFAULT 0,
                last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                contract_address TEXT NOT NULL,
                block_number INTEGER NOT NULL,
                transaction_hash TEXT NOT NULL,
                player_address TEXT,
                match_id TEXT,
                amount REAL,
                winner_address TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                processed BOOLEAN DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS matches (
                match_id TEXT PRIMARY KEY,
                player1 TEXT NOT NULL,
                player2 TEXT NOT NULL,
                stake REAL NOT NULL,
                status TEXT DEFAULT 'CREATED',
                winner TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                settled_at DATETIME,
                total_pot REAL DEFAULT 0
            );

            CREATE INDEX IF NOT EXISTS idx_events_block ON events(block_number);
            CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
            CREATE INDEX IF NOT EXISTS idx_events_player ON events(player_address);
            CREATE INDEX IF NOT EXISTS idx_players_gt_won ON players(total_gt_won DESC);
        `;

          return new Promise((resolve, reject) => {
               this.db.exec(createTablesSQL, (err) => {
                    if (err) {
                         console.error("Error creating tables:", err);
                         reject(err);
                         return;
                    }
                    console.log("✅ Database tables created/verified");
                    resolve();
               });
          });
     }

     async initBlockchain() {
          try {
               const rpcUrl = process.env.RPC_URL || "http://localhost:8545";
               this.provider = new ethers.JsonRpcProvider(rpcUrl);

               // Contract addresses from environment
               const gameTokenAddress = process.env.GAME_TOKEN_ADDRESS;
               const tokenStoreAddress = process.env.TOKEN_STORE_ADDRESS;
               const playGameAddress = process.env.PLAY_GAME_ADDRESS;

               if (
                    !gameTokenAddress ||
                    !tokenStoreAddress ||
                    !playGameAddress
               ) {
                    console.warn(
                         "⚠️ Contract addresses not configured. Event listening will be limited."
                    );
                    return;
               }

               // Contract ABIs (minimal for event listening)
               const eventABIs = {
                    GameToken: [
                         "event Minted(address indexed to, uint256 amount)",
                    ],
                    TokenStore: [
                         "event Purchase(address indexed buyer, uint256 usdtAmount, uint256 gtOut)",
                    ],
                    PlayGame: [
                         "event MatchCreated(bytes32 indexed matchId, address indexed player1, address indexed player2, uint256 stake)",
                         "event Staked(bytes32 indexed matchId, address indexed player, uint256 amount)",
                         "event Settled(bytes32 indexed matchId, address indexed winner, uint256 amount)",
                         "event Refunded(bytes32 indexed matchId, address indexed player, uint256 amount)",
                    ],
               };

               // Initialize contracts
               this.contracts.GameToken = new ethers.Contract(
                    gameTokenAddress,
                    eventABIs.GameToken,
                    this.provider
               );
               this.contracts.TokenStore = new ethers.Contract(
                    tokenStoreAddress,
                    eventABIs.TokenStore,
                    this.provider
               );
               this.contracts.PlayGame = new ethers.Contract(
                    playGameAddress,
                    eventABIs.PlayGame,
                    this.provider
               );

               console.log("✅ Blockchain contracts initialized");

               // Start event listening
               await this.startEventListening();
          } catch (error) {
               console.error("❌ Failed to initialize blockchain:", error);
          }
     }

     async startEventListening() {
          if (this.isListening) return;

          try {
               console.log("🎧 Starting event listening...");

               // Listen to GameToken events
               if (this.contracts.GameToken) {
                    this.contracts.GameToken.on(
                         "Minted",
                         async (to, amount, event) => {
                              await this.handleMintedEvent(to, amount, event);
                         }
                    );
               }

               // Listen to TokenStore events
               if (this.contracts.TokenStore) {
                    this.contracts.TokenStore.on(
                         "Purchase",
                         async (buyer, usdtAmount, gtOut, event) => {
                              await this.handlePurchaseEvent(
                                   buyer,
                                   usdtAmount,
                                   gtOut,
                                   event
                              );
                         }
                    );
               }

               // Listen to PlayGame events
               if (this.contracts.PlayGame) {
                    this.contracts.PlayGame.on(
                         "MatchCreated",
                         async (matchId, player1, player2, stake, event) => {
                              await this.handleMatchCreatedEvent(
                                   matchId,
                                   player1,
                                   player2,
                                   stake,
                                   event
                              );
                         }
                    );

                    this.contracts.PlayGame.on(
                         "Staked",
                         async (matchId, player, amount, event) => {
                              await this.handleStakedEvent(
                                   matchId,
                                   player,
                                   amount,
                                   event
                              );
                         }
                    );

                    this.contracts.PlayGame.on(
                         "Settled",
                         async (matchId, winner, amount, event) => {
                              await this.handleSettledEvent(
                                   matchId,
                                   winner,
                                   amount,
                                   event
                              );
                         }
                    );

                    this.contracts.PlayGame.on(
                         "Refunded",
                         async (matchId, player, amount, event) => {
                              await this.handleRefundedEvent(
                                   matchId,
                                   player,
                                   amount,
                                   event
                              );
                         }
                    );
               }

               this.isListening = true;
               console.log("✅ Event listening started successfully");
          } catch (error) {
               console.error("❌ Failed to start event listening:", error);
          }
     }

     // Event Handlers
     async handleMintedEvent(to, amount, event) {
          try {
               const gtAmount = ethers.formatEther(amount);
               console.log(`🎯 Minted ${gtAmount} GT to ${to}`);

               await this.recordEvent(
                    "Minted",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    to,
                    null,
                    gtAmount
               );
          } catch (error) {
               console.error("Error handling Minted event:", error);
          }
     }

     async handlePurchaseEvent(buyer, usdtAmount, gtOut, event) {
          try {
               const usdt = ethers.formatUnits(usdtAmount, 6);
               const gt = ethers.formatEther(gtOut);
               console.log(
                    `💰 Purchase: ${buyer} bought ${gt} GT for ${usdt} USDT`
               );

               await this.recordEvent(
                    "Purchase",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    buyer,
                    null,
                    gt
               );
          } catch (error) {
               console.error("Error handling Purchase event:", error);
          }
     }

     async handleMatchCreatedEvent(matchId, player1, player2, stake, event) {
          try {
               const stakeAmount = ethers.formatEther(stake);
               console.log(
                    `🎮 Match Created: ${matchId} - ${player1} vs ${player2} - Stake: ${stakeAmount} GT`
               );

               await this.recordEvent(
                    "MatchCreated",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    null,
                    matchId,
                    stakeAmount
               );
               await this.recordMatch(matchId, player1, player2, stakeAmount);
          } catch (error) {
               console.error("Error handling MatchCreated event:", error);
          }
     }

     async handleStakedEvent(matchId, player, amount, event) {
          try {
               const stakeAmount = ethers.formatEther(amount);
               console.log(
                    `🎯 Staked: ${player} staked ${stakeAmount} GT for match ${matchId}`
               );

               await this.recordEvent(
                    "Staked",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    player,
                    matchId,
                    stakeAmount
               );
               await this.updatePlayerStats(player, "stake", stakeAmount);
          } catch (error) {
               console.error("Error handling Staked event:", error);
          }
     }

     async handleSettledEvent(matchId, winner, amount, event) {
          try {
               const winAmount = ethers.formatEther(amount);
               console.log(
                    `🏆 Settled: ${winner} won ${winAmount} GT in match ${matchId}`
               );

               await this.recordEvent(
                    "Settled",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    winner,
                    matchId,
                    winAmount
               );
               await this.updatePlayerStats(winner, "win", winAmount);
               await this.updateMatchStatus(matchId, "SETTLED", winner);
          } catch (error) {
               console.error("Error handling Settled event:", error);
          }
     }

     async handleRefundedEvent(matchId, player, amount, event) {
          try {
               const refundAmount = ethers.formatEther(amount);
               console.log(
                    `🔄 Refunded: ${player} refunded ${refundAmount} GT from match ${matchId}`
               );

               await this.recordEvent(
                    "Refunded",
                    event.address,
                    event.blockNumber,
                    event.transactionHash,
                    player,
                    matchId,
                    refundAmount
               );
               await this.updatePlayerStats(player, "refund", refundAmount);
          } catch (error) {
               console.error("Error handling Refunded event:", error);
          }
     }

     // Database Operations
     async recordEvent(
          eventType,
          contractAddress,
          blockNumber,
          transactionHash,
          playerAddress,
          matchId,
          amount
     ) {
          return new Promise((resolve, reject) => {
               const sql = `
                INSERT INTO events (event_type, contract_address, block_number, transaction_hash, player_address, match_id, amount)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `;

               this.db.run(
                    sql,
                    [
                         eventType,
                         contractAddress,
                         blockNumber,
                         transactionHash,
                         playerAddress,
                         matchId,
                         amount,
                    ],
                    function (err) {
                         if (err) {
                              console.error("Error recording event:", err);
                              reject(err);
                         } else {
                              resolve(this.lastID);
                         }
                    }
               );
          });
     }

     async recordMatch(matchId, player1, player2, stake) {
          return new Promise((resolve, reject) => {
               const sql = `
                INSERT OR REPLACE INTO matches (match_id, player1, player2, stake, total_pot)
                VALUES (?, ?, ?, ?, ?)
            `;

               const totalPot = parseFloat(stake) * 2; // Both players stake the same amount

               this.db.run(
                    sql,
                    [matchId, player1, player2, stake, totalPot],
                    function (err) {
                         if (err) {
                              console.error("Error recording match:", err);
                              reject(err);
                         } else {
                              resolve(this.lastID);
                         }
                    }
               );
          });
     }

     async updateMatchStatus(matchId, status, winner = null) {
          return new Promise((resolve, reject) => {
               let sql, params;

               if (winner) {
                    sql = `UPDATE matches SET status = ?, winner = ?, settled_at = CURRENT_TIMESTAMP WHERE match_id = ?`;
                    params = [status, winner, matchId];
               } else {
                    sql = `UPDATE matches SET status = ? WHERE match_id = ?`;
                    params = [status, matchId];
               }

               this.db.run(sql, params, function (err) {
                    if (err) {
                         console.error("Error updating match status:", err);
                         reject(err);
                    } else {
                         resolve(this.changes);
                    }
               });
          });
     }

     async updatePlayerStats(address, action, amount) {
          return new Promise((resolve, reject) => {
               // First, ensure player exists
               const insertSql = `
                INSERT OR IGNORE INTO players (address, total_gt_won, matches_played, matches_won, matches_lost, total_staked)
                VALUES (?, 0, 0, 0, 0, 0)
            `;

               this.db.run(insertSql, [address], (err) => {
                    if (err) {
                         console.error("Error ensuring player exists:", err);
                         reject(err);
                         return;
                    }

                    // Update stats based on action
                    let updateSql, params;

                    switch (action) {
                         case "stake":
                              updateSql = `UPDATE players SET total_staked = total_staked + ?, last_updated = CURRENT_TIMESTAMP WHERE address = ?`;
                              params = [amount, address];
                              break;
                         case "win":
                              updateSql = `UPDATE players SET total_gt_won = total_gt_won + ?, matches_won = matches_won + 1, matches_played = matches_played + 1, last_updated = CURRENT_TIMESTAMP WHERE address = ?`;
                              params = [amount, address];
                              break;
                         case "refund":
                              updateSql = `UPDATE players SET total_staked = total_staked - ?, last_updated = CURRENT_TIMESTAMP WHERE address = ?`;
                              params = [amount, address];
                              break;
                         default:
                              resolve();
                              return;
                    }

                    this.db.run(updateSql, params, function (err) {
                         if (err) {
                              console.error(
                                   "Error updating player stats:",
                                   err
                              );
                              reject(err);
                         } else {
                              resolve(this.changes);
                         }
                    });
               });
          });
     }

     // Query Methods
     async getLeaderboard(limit = 10) {
          return new Promise((resolve, reject) => {
               const sql = `
                SELECT address, total_gt_won, matches_played, matches_won, matches_lost, total_staked,
                       CASE 
                           WHEN matches_played > 0 THEN ROUND((CAST(matches_won AS REAL) / matches_played) * 100, 1)
                           ELSE 0 
                       END as win_rate
                FROM players 
                WHERE total_gt_won > 0
                ORDER BY total_gt_won DESC 
                LIMIT ?
            `;

               this.db.all(sql, [limit], (err, rows) => {
                    if (err) {
                         console.error("Error getting leaderboard:", err);
                         reject(err);
                    } else {
                         const players = rows.map((row, index) => ({
                              rank: index + 1,
                              address: row.address,
                              shortAddress: `${row.address.slice(
                                   0,
                                   6
                              )}...${row.address.slice(-4)}`,
                              gtWon: parseFloat(row.total_gt_won).toFixed(2),
                              matchesPlayed: row.matches_played,
                              matchesWon: row.matches_won,
                              matchesLost: row.matches_lost,
                              winRate: `${row.win_rate}%`,
                              totalStaked: parseFloat(row.total_staked).toFixed(
                                   2
                              ),
                         }));

                         resolve({
                              players,
                              totalPlayers: players.length,
                              lastUpdated: new Date().toISOString(),
                         });
                    }
               });
          });
     }

     async getPlayerStats(address) {
          return new Promise((resolve, reject) => {
               const sql = `
                SELECT address, total_gt_won, matches_played, matches_won, matches_lost, total_staked,
                       CASE 
                           WHEN matches_played > 0 THEN ROUND((CAST(matches_won AS REAL) / matches_played) * 100, 1)
                           ELSE 0 
                       END as win_rate,
                       last_updated
                FROM players 
                WHERE address = ?
            `;

               this.db.get(sql, [address], (err, row) => {
                    if (err) {
                         console.error("Error getting player stats:", err);
                         reject(err);
                    } else if (row) {
                         resolve({
                              address: row.address,
                              shortAddress: `${row.address.slice(
                                   0,
                                   6
                              )}...${row.address.slice(-4)}`,
                              totalGTWon: parseFloat(row.total_gt_won).toFixed(
                                   2
                              ),
                              matchesPlayed: row.matches_played,
                              matchesWon: row.matches_won,
                              matchesLost: row.matches_lost,
                              winRate: `${row.win_rate}%`,
                              totalStaked: parseFloat(row.total_staked).toFixed(
                                   2
                              ),
                              lastUpdated: row.last_updated,
                         });
                    } else {
                         resolve(null);
                    }
               });
          });
     }

     async getRecentEvents(limit = 20) {
          return new Promise((resolve, reject) => {
               const sql = `
                SELECT event_type, player_address, match_id, amount, block_number, transaction_hash, timestamp
                FROM events 
                ORDER BY timestamp DESC 
                LIMIT ?
            `;

               this.db.all(sql, [limit], (err, rows) => {
                    if (err) {
                         console.error("Error getting recent events:", err);
                         reject(err);
                    } else {
                         const events = rows.map((row) => ({
                              type: row.event_type,
                              player: row.player_address
                                   ? `${row.player_address.slice(
                                          0,
                                          6
                                     )}...${row.player_address.slice(-4)}`
                                   : null,
                              matchId: row.match_id
                                   ? `${row.match_id.slice(0, 8)}...`
                                   : null,
                              amount: row.amount
                                   ? parseFloat(row.amount).toFixed(2)
                                   : null,
                              blockNumber: row.block_number,
                              transactionHash: row.transaction_hash,
                              timestamp: row.timestamp,
                         }));

                         resolve(events);
                    }
               });
          });
     }

     async getPlatformStats() {
          return new Promise((resolve, reject) => {
               const sql = `
                SELECT 
                    COUNT(DISTINCT address) as total_players,
                    SUM(total_gt_won) as total_gt_won,
                    SUM(matches_played) as total_matches,
                    SUM(total_staked) as total_staked
                FROM players
            `;

               this.db.get(sql, [], (err, row) => {
                    if (err) {
                         console.error("Error getting platform stats:", err);
                         reject(err);
                    } else {
                         resolve({
                              totalPlayers: row.total_players || 0,
                              totalGTWon: parseFloat(
                                   row.total_gt_won || 0
                              ).toFixed(2),
                              totalMatches: row.total_matches || 0,
                              totalStaked: parseFloat(
                                   row.total_staked || 0
                              ).toFixed(2),
                              averageGTWon:
                                   row.total_players > 0
                                        ? (
                                               parseFloat(
                                                    row.total_gt_won || 0
                                               ) / row.total_players
                                          ).toFixed(2)
                                        : "0.00",
                         });
                    }
               });
          });
     }

     async processEvents(fromBlock, toBlock) {
          try {
               console.log(
                    `🔄 Processing events from block ${fromBlock} to ${toBlock}`
               );

               // This would typically involve querying the blockchain for events
               // For now, we'll just return a success message
               return {
                    message: "Event processing initiated",
                    fromBlock,
                    toBlock,
                    processed: true,
               };
          } catch (error) {
               console.error("Error processing events:", error);
               throw error;
          }
     }

     // Start the server
     start(port = 3002) {
          this.app.listen(port, () => {
               console.log(`🚀 Sector7 Leaderboard running on port ${port}`);
               console.log(`📊 Health check: http://localhost:${port}/health`);
               console.log(
                    `🏆 Leaderboard: http://localhost:${port}/leaderboard`
               );
          });
     }
}

// Start the application
if (require.main === module) {
     const leaderboard = new Sector7Leaderboard();
     leaderboard.start();
}

module.exports = Sector7Leaderboard;
