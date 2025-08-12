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

// GET /balance - Get general balance information
router.get("/", async (req, res) => {
     try {
          await initializeService();

          const networkInfo = await blockchainService.getNetworkInfo();
          const gameTokenInfo = await blockchainService.getGameTokenInfo();
          const tokenStoreInfo = await blockchainService.getTokenStoreInfo();

          res.json({
               success: true,
               data: {
                    network: {
                         chainId: networkInfo.chainId,
                         name: networkInfo.name,
                         walletBalance: networkInfo.walletBalance,
                    },
                    gameToken: {
                         name: gameTokenInfo.name,
                         symbol: gameTokenInfo.symbol,
                         decimals: gameTokenInfo.decimals,
                         totalSupply: gameTokenInfo.totalSupply,
                    },
                    tokenStore: {
                         usdtBalance: tokenStoreInfo.usdtBalance,
                         gtPerUsdt: tokenStoreInfo.gtPerUsdt,
                         conversionRate: `1 USDT = ${tokenStoreInfo.gtPerUsdt} GT`,
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting balance info:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get balance information",
               message: error.message,
          });
     }
});

// GET /balance/:address - Get GT balance for a specific address
router.get("/:address", async (req, res) => {
     try {
          await initializeService();

          const { address } = req.params;

          if (!blockchainService.isValidAddress(address)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid Ethereum address",
                    message: "Please provide a valid Ethereum address",
               });
          }

          const balance = await blockchainService.getGameTokenBalance(address);
          const tokenInfo = await blockchainService.getGameTokenInfo();

          res.json({
               success: true,
               data: {
                    address: address,
                    balance: balance,
                    balanceFormatted: `${parseFloat(balance).toFixed(6)} GT`,
                    token: {
                         symbol: tokenInfo.symbol,
                         name: tokenInfo.name,
                         decimals: tokenInfo.decimals,
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting balance for address:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get balance",
               message: error.message,
          });
     }
});

// GET /balance/token/info - Get detailed token information
router.get("/token/info", async (req, res) => {
     try {
          await initializeService();

          const tokenInfo = await blockchainService.getGameTokenInfo();

          res.json({
               success: true,
               data: {
                    token: {
                         name: tokenInfo.name,
                         symbol: tokenInfo.symbol,
                         decimals: tokenInfo.decimals,
                         totalSupply: tokenInfo.totalSupply,
                         totalSupplyFormatted: `${parseFloat(
                              tokenInfo.totalSupply
                         ).toLocaleString()} GT`,
                    },
                    metadata: {
                         type: "ERC-20",
                         standard: "EIP-20",
                         description:
                              "GameToken (GT) for the Sector7 gaming platform",
                         website: "https://sector7.com",
                         features: [
                              "Gaming platform utility token",
                              "Staking for matches",
                              "Rewards and payouts",
                              "18 decimal precision",
                         ],
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting token info:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get token information",
               message: error.message,
          });
     }
});

// GET /balance/store/info - Get token store information
router.get("/store/info", async (req, res) => {
     try {
          await initializeService();

          const tokenStoreInfo = await blockchainService.getTokenStoreInfo();

          res.json({
               success: true,
               data: {
                    tokenStore: {
                         usdtBalance: tokenStoreInfo.usdtBalance,
                         usdtBalanceFormatted: `${parseFloat(
                              tokenStoreInfo.usdtBalance
                         ).toFixed(2)} USDT`,
                         gtPerUsdt: tokenStoreInfo.gtPerUsdt,
                         conversionRate: `1 USDT = ${tokenStoreInfo.gtPerUsdt} GT`,
                         reverseRate: `1 GT = ${(
                              1 / parseFloat(tokenStoreInfo.gtPerUsdt)
                         ).toFixed(6)} USDT`,
                    },
                    trading: {
                         status: "Active",
                         type: "USDT to GT On-ramp",
                         minimumAmount: "0.000001 USDT",
                         maximumAmount: "No limit",
                         fees: "No additional fees",
                         processingTime: "Instant (1 block confirmation)",
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting store info:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get store information",
               message: error.message,
          });
     }
});

// GET /balance/network/info - Get network information
router.get("/network/info", async (req, res) => {
     try {
          await initializeService();

          const networkInfo = await blockchainService.getNetworkInfo();

          res.json({
               success: true,
               data: {
                    network: {
                         chainId: networkInfo.chainId,
                         name: networkInfo.name,
                         walletAddress: blockchainService.getWalletAddress(),
                         walletBalance: networkInfo.walletBalance,
                         walletBalanceFormatted: `${parseFloat(
                              networkInfo.walletBalance
                         ).toFixed(6)} ETH`,
                    },
                    connection: {
                         status: "Connected",
                         provider:
                              process.env.RPC_URL || "http://localhost:8545",
                         lastUpdate: new Date().toISOString(),
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting network info:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get network information",
               message: error.message,
          });
     }
});

// GET /balance/multiple - Get balances for multiple addresses
router.post("/multiple", async (req, res) => {
     try {
          await initializeService();

          const { addresses } = req.body;

          if (!addresses || !Array.isArray(addresses)) {
               return res.status(400).json({
                    success: false,
                    error: "Invalid input",
                    message: "Please provide an array of addresses",
               });
          }

          if (addresses.length > 100) {
               return res.status(400).json({
                    success: false,
                    error: "Too many addresses",
                    message: "Maximum 100 addresses allowed per request",
               });
          }

          const balancePromises = addresses.map(async (address) => {
               try {
                    if (!blockchainService.isValidAddress(address)) {
                         return {
                              address: address,
                              valid: false,
                              error: "Invalid Ethereum address",
                         };
                    }

                    const balance = await blockchainService.getGameTokenBalance(
                         address
                    );
                    return {
                         address: address,
                         valid: true,
                         balance: balance,
                         balanceFormatted: `${parseFloat(balance).toFixed(
                              6
                         )} GT`,
                    };
               } catch (error) {
                    return {
                         address: address,
                         valid: false,
                         error: error.message,
                    };
               }
          });

          const results = await Promise.all(balancePromises);

          const validResults = results.filter((r) => r.valid);
          const invalidResults = results.filter((r) => !r.valid);

          res.json({
               success: true,
               data: {
                    totalAddresses: addresses.length,
                    validAddresses: validResults.length,
                    invalidAddresses: invalidResults.length,
                    balances: validResults,
                    errors: invalidResults,
                    summary: {
                         totalGT: validResults
                              .reduce(
                                   (sum, r) => sum + parseFloat(r.balance),
                                   0
                              )
                              .toFixed(6),
                         averageGT:
                              validResults.length > 0
                                   ? (
                                          validResults.reduce(
                                               (sum, r) =>
                                                    sum + parseFloat(r.balance),
                                               0
                                          ) / validResults.length
                                     ).toFixed(6)
                                   : 0,
                    },
                    timestamp: new Date().toISOString(),
               },
          });
     } catch (error) {
          console.error("Error getting multiple balances:", error);
          res.status(500).json({
               success: false,
               error: "Failed to get multiple balances",
               message: error.message,
          });
     }
});

module.exports = router;
