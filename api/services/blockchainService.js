const { ethers } = require("ethers");
const PlayGame = require("../../contracts/artifacts/contracts/playgame.sol/PlayGame.json");
const GameToken = require("../../contracts/artifacts/contracts/gametoken.sol/GameToken.json");
const TokenStore = require("../../contracts/artifacts/contracts/tokenstore.sol/TokenStore.json");

class BlockchainService {
     constructor() {
          this.provider = null;
          this.playGameContract = null;
          this.gameTokenContract = null;
          this.tokenStoreContract = null;
          this.ownerWallet = null;
          this.initialized = false;
     }

     async initialize(config) {
          try {
               // Initialize provider
               if (config.rpcUrl) {
                    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
               } else {
                    this.provider = ethers.getDefaultProvider(
                         config.network || "localhost"
                    );
               }

               // Initialize contracts
               this.playGameContract = new ethers.Contract(
                    config.playGameAddress,
                    PlayGame.abi,
                    this.provider
               );

               this.gameTokenContract = new ethers.Contract(
                    config.gameTokenAddress,
                    GameToken.abi,
                    this.provider
               );

               this.tokenStoreContract = new ethers.Contract(
                    config.tokenStoreAddress,
                    TokenStore.abi,
                    this.provider
               );

               // Initialize owner wallet for admin operations
               if (config.ownerPrivateKey) {
                    this.ownerWallet = new ethers.Wallet(
                         config.ownerPrivateKey,
                         this.provider
                    );

                    // Connect contracts to owner wallet for admin operations
                    this.playGameContract = this.playGameContract.connect(
                         this.ownerWallet
                    );
               }

               this.initialized = true;
               console.log("Blockchain service initialized successfully");

               return { success: true };
          } catch (error) {
               console.error("Failed to initialize blockchain service:", error);
               return { success: false, error: error.message };
          }
     }

     /**
      * Stake tokens for a match
      */
     async stakeTokens(matchId, playerAddress, stakeAmount) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               // First, create the match on the smart contract
               const createMatchTx = await this.playGameContract.createMatch(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId)),
                    playerAddress,
                    playerAddress, // Placeholder - will be updated when opponent joins
                    ethers.parseUnits(stakeAmount.toString(), 18)
               );

               await createMatchTx.wait();

               // Now stake the tokens
               const stakeTx = await this.playGameContract.stake(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId))
               );

               const receipt = await stakeTx.wait();

               return {
                    success: true,
                    transactionHash: receipt.hash,
                    message: "Tokens staked successfully",
               };
          } catch (error) {
               console.error("Staking error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Update match with opponent when match is created
      */
     async updateMatchOpponent(matchId, player1, player2, stakeAmount) {
          try {
               if (!this.initialized || !this.ownerWallet) {
                    throw new Error(
                         "Blockchain service not initialized or owner wallet not available"
                    );
               }

               // Update the match with the correct opponent
               const updateTx = await this.playGameContract.createMatch(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId)),
                    player1,
                    player2,
                    ethers.parseUnits(stakeAmount.toString(), 18)
               );

               await updateTx.wait();

               return {
                    success: true,
                    transactionHash: updateTx.hash,
                    message: "Match updated successfully",
               };
          } catch (error) {
               console.error("Match update error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Settle game and transfer winnings to winner
      */
     async settleGame(matchId, winnerAddress) {
          try {
               if (!this.initialized || !this.ownerWallet) {
                    throw new Error(
                         "Blockchain service not initialized or owner wallet not available"
                    );
               }

               const settleTx = await this.playGameContract.commitResult(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId)),
                    winnerAddress
               );

               const receipt = await settleTx.wait();

               return {
                    success: true,
                    transactionHash: receipt.hash,
                    message: "Game settled successfully",
                    winner: winnerAddress,
               };
          } catch (error) {
               console.error("Game settlement error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Refund stakes in case of draw or timeout
      */
     async refundStakes(matchId) {
          try {
               if (!this.initialized || !this.ownerWallet) {
                    throw new Error(
                         "Blockchain service not initialized or owner wallet not available"
                    );
               }

               const refundTx = await this.playGameContract.refund(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId))
               );

               const receipt = await refundTx.wait();

               return {
                    success: true,
                    transactionHash: receipt.hash,
                    message: "Stakes refunded successfully",
               };
          } catch (error) {
               console.error("Refund error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get match details from blockchain
      */
     async getMatchDetails(matchId) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const matchData = await this.playGameContract.getMatch(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId))
               );

               return {
                    success: true,
                    match: {
                         player1: matchData[0],
                         player2: matchData[1],
                         stake: ethers.formatUnits(matchData[2], 18),
                         status: matchData[3],
                         startTime: matchData[4].toString(),
                         player1Staked: matchData[5],
                         player2Staked: matchData[6],
                    },
               };
          } catch (error) {
               console.error("Get match details error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get player's GT balance
      */
     async getGTBalance(playerAddress) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const balance = await this.gameTokenContract.balanceOf(
                    playerAddress
               );
               return {
                    success: true,
                    balance: ethers.formatUnits(balance, 18),
               };
          } catch (error) {
               console.error("Get GT balance error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get player's USDT balance
      */
     async getUSDTBalance(playerAddress) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const balance = await this.tokenStoreContract.getUSDTBalance(
                    playerAddress
               );
               return {
                    success: true,
                    balance: ethers.formatUnits(balance, 6), // USDT has 6 decimals
               };
          } catch (error) {
               console.error("Get USDT balance error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Purchase GT tokens with USDT
      */
     async purchaseGT(playerAddress, usdtAmount) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const purchaseTx = await this.tokenStoreContract.purchaseGT(
                    ethers.parseUnits(usdtAmount.toString(), 6)
               );

               const receipt = await purchaseTx.wait();

               return {
                    success: true,
                    transactionHash: receipt.hash,
                    message: "GT tokens purchased successfully",
               };
          } catch (error) {
               console.error("Purchase GT error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get conversion rate from USDT to GT
      */
     async getConversionRate() {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const rate = await this.tokenStoreContract.getConversionRate();
               return {
                    success: true,
                    rate: ethers.formatUnits(rate, 18),
               };
          } catch (error) {
               console.error("Get conversion rate error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Check if a match can be refunded
      */
     async canRefund(matchId) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const canRefund = await this.playGameContract.canRefund(
                    ethers.keccak256(ethers.toUtf8Bytes(matchId))
               );

               return {
                    success: true,
                    canRefund,
               };
          } catch (error) {
               console.error("Check refund error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get transaction details from blockchain
      */
     async getTransactionDetails(txHash) {
          try {
               if (!this.initialized) {
                    throw new Error("Blockchain service not initialized");
               }

               const tx = await this.provider.getTransaction(txHash);
               const receipt = await this.provider.getTransactionReceipt(
                    txHash
               );

               return {
                    success: true,
                    transaction: {
                         hash: tx.hash,
                         from: tx.from,
                         to: tx.to,
                         value: ethers.formatEther(tx.value),
                         gasUsed: receipt.gasUsed.toString(),
                         gasPrice: ethers.formatUnits(tx.gasPrice, "gwei"),
                         status: receipt.status === 1 ? "success" : "failed",
                         blockNumber: receipt.blockNumber,
                    },
               };
          } catch (error) {
               console.error("Get transaction details error:", error);
               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     /**
      * Get explorer URL for a transaction
      */
     getExplorerUrl(txHash, network = "localhost") {
          const explorers = {
               localhost: `http://localhost:8545/tx/${txHash}`,
               goerli: `https://goerli.etherscan.io/tx/${txHash}`,
               sepolia: `https://sepolia.etherscan.io/tx/${txHash}`,
               mainnet: `https://etherscan.io/tx/${txHash}`,
          };

          return explorers[network] || explorers["localhost"];
     }
}

module.exports = BlockchainService;
