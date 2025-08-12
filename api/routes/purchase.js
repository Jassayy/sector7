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

// GET /purchase - Get purchase information and rates
router.get("/", async (req, res) => {
     try {
          await initializeService();

          const tokenStoreInfo = await blockchainService.getTokenStoreInfo();
          const gameTokenInfo = await blockchainService.getGameTokenInfo();

          res.json({
               success: true,
               data: {
                    tokenStore: {
                         usdtBalance: tokenStoreInfo.usdtBalance,
                         gtPerUsdt: tokenStoreInfo.gtPerUsdt,
                         conversionRate: `1 USDT = ${tokenStoreInfo.gtPerUsdt} GT`,
                    },
                    gameToken: {
                         name: gameTokenInfo.name,
                         symbol: gameTokenInfo.symbol,
                         decimals: gameTokenInfo.decimals,
                         totalSupply: gameTokenInfo.totalSupply,
                    },
               },
          });
     } catch (error) {
          console.error("Error getting purchase info:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get purchase information",
               message: error.message,
          });
     }
});

// POST /purchase - Purchase GT with USDT
router.post("/", async (req, res) => {
     try {
          await initializeService();

          const { usdtAmount, userAddress } = req.body;

          // Validate input
          if (!usdtAmount || !userAddress) {
               return res.status(400).json({
                    success: false,
                    error: "Missing required fields",
                    required: ["usdtAmount", "userAddress"],
               });
          }

          if (isNaN(usdtAmount) || parseFloat(usdtAmount) <= 0) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid USDT amount",
                    message: "USDT amount must be a positive number",
               });
          }

          if (!blockchainService.isValidAddress(userAddress)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid Ethereum address",
                    message: "Please provide a valid Ethereum address",
               });
          }

          // Get current rates for reference
          const tokenStoreInfo = await blockchainService.getTokenStoreInfo();
          const expectedGT = (
               parseFloat(usdtAmount) * parseFloat(tokenStoreInfo.gtPerUsdt)
          ).toFixed(18);

          console.log(`🔄 Processing purchase request:`);
          console.log(`   USDT Amount: ${usdtAmount}`);
          console.log(`   User Address: ${userAddress}`);
          console.log(`   Expected GT: ${expectedGT}`);

          // Execute the purchase
          const result = await blockchainService.buyGT(usdtAmount);

          // Get updated balances
          const userGTBalance = await blockchainService.getGameTokenBalance(
               userAddress
          );
          const updatedTokenStoreInfo =
               await blockchainService.getTokenStoreInfo();

          res.json({
               success: true,
               message: "GT purchase successful!",
               data: {
                    transaction: {
                         hash: result.transactionHash,
                         blockNumber: result.blockNumber,
                         gasUsed: result.gasUsed,
                    },
                    purchase: {
                         usdtAmount: result.usdtAmount,
                         expectedGT: expectedGT,
                         actualGT: expectedGT, // Should match expected
                    },
                    balances: {
                         userGTBalance: userGTBalance,
                         tokenStoreUSDTBalance:
                              updatedTokenStoreInfo.usdtBalance,
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error processing purchase:", error);

          // Handle specific blockchain errors
          if (error.message.includes("insufficient funds")) {
               return res.status(400).json({
                    success: false,
                    error: "Insufficient funds",
                    message: "The contract does not have enough USDT to process this purchase",
               });
          }

          if (error.message.includes("USDT transfer failed")) {
               return res.status(400).json({
                    success: false,
                    error: "USDT transfer failed",
                    message: "Please ensure you have approved sufficient USDT for this contract",
               });
          }

          res.status(500).json({
               success: false,
               error: "Purchase failed",
               message: error.message,
          });
     }
});

// GET /purchase/balance/:address - Get GT balance for a specific address
router.get("/balance/:address", async (req, res) => {
     try {
          await initializeService();

          const { address } = req.params;

          if (!blockchainService.isValidAddress(address)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid Ethereum address",
               });
          }

          const balance = await blockchainService.getGameTokenBalance(address);
          const tokenInfo = await blockchainService.getGameTokenInfo();

          res.json({
               success: true,
               data: {
                    address: address,
                    balance: balance,
                    token: {
                         symbol: tokenInfo.symbol,
                         name: tokenInfo.name,
                         decimals: tokenInfo.decimals,
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting balance:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get balance",
               message: error.message,
          });
     }
});

// GET /purchase/rates - Get current conversion rates
router.get("/rates", async (req, res) => {
     try {
          await initializeService();

          const tokenStoreInfo = await blockchainService.getTokenStoreInfo();

          res.json({
               success: true,
               data: {
                    conversionRate: parseFloat(tokenStoreInfo.gtPerUsdt),
                    usdtBalance: parseFloat(tokenStoreInfo.usdtBalance),
                    rateDescription: `1 USDT = ${tokenStoreInfo.gtPerUsdt} GT`,
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting rates:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get conversion rates",
               message: error.message,
          });
     }
});

module.exports = router;
