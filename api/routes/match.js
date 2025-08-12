const express = require("express");
const router = express.Router();
const BlockchainService = require("../utils/blockchain");

const blockchainService = new BlockchainService();

// Initialize blockchain service when route is first accessed
let initialized = false;
const initializeService = async () => {
     if (!initialized) {
          try {
               await blockchainService.initialize();
               initialized = true;
          } catch (error) {
               console.error("Failed to initialize blockchain service:", error);
          }
     }
};

// GET /match - Get match information
router.get("/", async (req, res) => {
     try {
          await initializeService();

          const { matchId } = req.query;

          if (!matchId) {
               return res.status(400).json({
                    success: false,
                    error: "Match ID is required",
                    message: "Please provide a matchId query parameter",
               });
          }

          const matchDetails = await blockchainService.getMatchDetails(matchId);

          res.json({
               success: true,
               data: matchDetails,
          });
     } catch (error) {
          console.error("Error getting match details:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get match details",
               message: error.message,
          });
     }
});

// POST /match/start - Create a new match and coordinate staking
router.post("/start", async (req, res) => {
     try {
          await initializeService();

          const { player1, player2, stake, matchId } = req.body;

          // Validate input
          if (!player1 || !player2 || !stake) {
               return res.status(400).json({
                    success: false,
                    error: "Missing required fields",
                    required: ["player1", "player2", "stake"],
               });
          }

          if (
               !blockchainService.isValidAddress(player1) ||
               !blockchainService.isValidAddress(player2)
          ) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid player addresses",
                    message: "Please provide valid Ethereum addresses for both players",
               });
          }

          if (player1 === player2) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid match setup",
                    message: "Player 1 and Player 2 must be different addresses",
               });
          }

          if (isNaN(stake) || parseFloat(stake) <= 0) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid stake amount",
                    message: "Stake amount must be a positive number",
               });
          }

          // Generate match ID if not provided
          const finalMatchId = matchId || blockchainService.generateMatchId();

          console.log(`🎮 Creating new match:`);
          console.log(`   Match ID: ${finalMatchId}`);
          console.log(`   Player 1: ${player1}`);
          console.log(`   Player 2: ${player2}`);
          console.log(`   Stake: ${stake} GT`);

          // Create the match
          const result = await blockchainService.createMatch(
               finalMatchId,
               player1,
               player2,
               stake
          );

          res.json({
               success: true,
               message: "Match created successfully!",
               data: {
                    matchId: finalMatchId,
                    player1: player1,
                    player2: player2,
                    stake: stake,
                    status: "CREATED",
                    transaction: {
                         hash: result.transactionHash,
                         blockNumber: result.blockNumber,
                         gasUsed: result.gasUsed,
                    },
                    nextSteps: [
                         "Both players need to approve GT spending for the PlayGame contract",
                         "Players can then call the stake function to participate",
                         "Match will be ready when both players have staked",
                    ],
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error creating match:", error);

          if (error.message.includes("Match already exists")) {
               return res.status(400).json({
                    success: false,
                    error: "Match already exists",
                    message: "A match with this ID already exists",
               });
          }

          res.status(500).json({
               success: false,
               error: "Failed to create match",
               message: error.message,
          });
     }
});

// POST /match/stake - Stake GT for a match
router.post("/stake", async (req, res) => {
     try {
          await initializeService();

          const { matchId, playerAddress } = req.body;

          // Validate input
          if (!matchId || !playerAddress) {
               return res.status(400).json({
                    success: false,
                    error: "Missing required fields",
                    required: ["matchId", "playerAddress"],
               });
          }

          if (!blockchainService.isValidAddress(playerAddress)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid player address",
                    message: "Please provide a valid Ethereum address",
               });
          }

          console.log(`🎯 Processing stake for match: ${matchId}`);
          console.log(`   Player: ${playerAddress}`);

          // Get match details first
          const matchDetails = await blockchainService.getMatchDetails(matchId);

          // Verify the player is part of this match
          if (
               matchDetails.player1 !== playerAddress &&
               matchDetails.player2 !== playerAddress
          ) {
               return res.status(400).json({
                    success: false,
                    error: "Not a player in this match",
                    message: "The provided address is not a player in this match",
               });
          }

          // Check if already staked
          if (
               (matchDetails.player1 === playerAddress &&
                    matchDetails.player1Staked) ||
               (matchDetails.player2 === playerAddress &&
                    matchDetails.player2Staked)
          ) {
               return res.status(400).json({
                    success: false,
                    error: "Already staked",
                    message: "This player has already staked for this match",
               });
          }

          // Execute the stake
          const result = await blockchainService.stakeMatch(matchId);

          // Get updated match details
          const updatedMatch = await blockchainService.getMatchDetails(matchId);

          res.json({
               success: true,
               message: "Staking successful!",
               data: {
                    matchId: matchId,
                    player: playerAddress,
                    stakeAmount: result.stakeAmount,
                    matchStatus: updatedMatch.status,
                    transaction: {
                         hash: result.transactionHash,
                         blockNumber: result.blockNumber,
                         gasUsed: result.gasUsed,
                    },
                    matchDetails: updatedMatch,
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error processing stake:", error);

          if (error.message.includes("Not a player in this match")) {
               return res.status(400).json({
                    success: false,
                    error: "Not a player in this match",
                    message: "The provided address is not a player in this match",
               });
          }

          if (error.message.includes("Already staked")) {
               return res.status(400).json({
                    success: false,
                    error: "Already staked",
                    message: "This player has already staked for this match",
               });
          }

          res.status(500).json({
               success: false,
               error: "Staking failed",
               message: error.message,
          });
     }
});

// POST /match/result - Commit match result
router.post("/result", async (req, res) => {
     try {
          await initializeService();

          const { matchId, winner } = req.body;

          // Validate input
          if (!matchId || !winner) {
               return res.status(400).json({
                    success: false,
                    error: "Missing required fields",
                    required: ["matchId", "winner"],
               });
          }

          if (!blockchainService.isValidAddress(winner)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid winner address",
                    message: "Please provide a valid Ethereum address for the winner",
               });
          }

          console.log(`🏆 Committing result for match: ${matchId}`);
          console.log(`   Winner: ${winner}`);

          // Get match details first
          const matchDetails = await blockchainService.getMatchDetails(matchId);

          // Verify the winner is part of this match
          if (
               matchDetails.player1 !== winner &&
               matchDetails.player2 !== winner
          ) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid winner",
                    message: "The winner must be one of the players in this match",
               });
          }

          // Check if match is ready for settlement
          if (matchDetails.status !== "STAKED") {
               return res.status(400).json({
                    success: false,
                    error: "Match not ready for settlement",
                    message: `Match status is ${matchDetails.status}. Both players must stake first.`,
               });
          }

          // Execute the result commitment
          const result = await blockchainService.commitResult(matchId, winner);

          // Get updated match details
          const updatedMatch = await blockchainService.getMatchDetails(matchId);

          res.json({
               success: true,
               message: "Result committed successfully!",
               data: {
                    matchId: matchId,
                    winner: winner,
                    matchStatus: updatedMatch.status,
                    transaction: {
                         hash: result.transactionHash,
                         blockNumber: result.blockNumber,
                         gasUsed: result.gasUsed,
                    },
                    matchDetails: updatedMatch,
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error committing result:", error);

          if (error.message.includes("Match not ready for settlement")) {
               return res.status(400).json({
                    success: false,
                    error: "Match not ready for settlement",
                    message: "Both players must stake before a result can be committed",
               });
          }

          if (error.message.includes("Winner must be a player")) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid winner",
                    message: "The winner must be one of the players in this match",
               });
          }

          res.status(500).json({
               success: false,
               error: "Failed to commit result",
               message: error.message,
          });
     }
});

// POST /match/refund - Process refund for a match
router.post("/refund", async (req, res) => {
     try {
          await initializeService();

          const { matchId } = req.body;

          if (!matchId) {
               return res.status(400).json({
                    success: false,
                    error: "Match ID is required",
                    message: "Please provide a matchId",
               });
          }

          console.log(`🔄 Processing refund for match: ${matchId}`);

          // Check if match can be refunded
          const canRefund = await blockchainService.canRefundMatch(matchId);

          if (!canRefund) {
               return res.status(400).json({
                    success: false,
                    error: "Refund not available",
                    message: "Match cannot be refunded yet. Must be staked and 24 hours must have passed.",
               });
          }

          // Execute the refund
          const result = await blockchainService.refundMatch(matchId);

          // Get updated match details
          const updatedMatch = await blockchainService.getMatchDetails(matchId);

          res.json({
               success: true,
               message: "Refund processed successfully!",
               data: {
                    matchId: matchId,
                    matchStatus: updatedMatch.status,
                    transaction: {
                         hash: result.transactionHash,
                         blockNumber: result.blockNumber,
                         gasUsed: result.gasUsed,
                    },
                    matchDetails: updatedMatch,
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error processing refund:", error);

          if (error.message.includes("Timeout not reached")) {
               return res.status(400).json({
                    success: false,
                    error: "Timeout not reached",
                    message: "24 hours must pass after both players stake before a refund is available",
               });
          }

          res.status(500).json({
               success: false,
               error: "Failed to process refund",
               message: error.message,
          });
     }
});

// GET /match/status/:matchId - Get detailed match status
router.get("/status/:matchId", async (req, res) => {
     try {
          await initializeService();

          const { matchId } = req.params;

          const matchDetails = await blockchainService.getMatchDetails(matchId);
          const canRefund = await blockchainService.canRefundMatch(matchId);

          res.json({
               success: true,
               data: {
                    ...matchDetails,
                    canRefund: canRefund,
                    refundAvailable: canRefund,
                    nextActions: getNextActions(matchDetails, canRefund),
               },
          });
     } catch (error) {
          console.error("Error getting match status:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get match status",
               message: error.message,
          });
     }
});

// Helper function to determine next actions
function getNextActions(matchDetails, canRefund) {
     const actions = [];

     switch (matchDetails.status) {
          case "CREATED":
               if (!matchDetails.player1Staked) {
                    actions.push(
                         `Player 1 (${matchDetails.player1}) needs to stake ${matchDetails.stake} GT`
                    );
               }
               if (!matchDetails.player2Staked) {
                    actions.push(
                         `Player 2 (${matchDetails.player2}) needs to stake ${matchDetails.stake} GT`
                    );
               }
               break;

          case "STAKED":
               if (canRefund) {
                    actions.push(
                         "Match can be refunded (24 hours have passed)"
                    );
               } else {
                    actions.push("Match is ready for result settlement");
                    actions.push("Backend can commit the winner");
               }
               break;

          case "SETTLED":
               actions.push("Match completed - winner has been paid");
               break;

          case "REFUNDED":
               actions.push(
                    "Match refunded - players have received their stakes back"
               );
               break;
     }

     return actions;
}

module.exports = router;
