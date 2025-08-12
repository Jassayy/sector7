const { ethers } = require("ethers");

// Contract ABIs (you'll need to compile and get the actual ABIs)
const GAME_TOKEN_ABI = [
     "function balanceOf(address owner) view returns (uint256)",
     "function totalSupply() view returns (uint256)",
     "function decimals() view returns (uint8)",
     "function symbol() view returns (string)",
     "function name() view returns (string)",
];

const TOKEN_STORE_ABI = [
     "function buy(uint256 usdtAmount)",
     "function getUSDTBalance() view returns (uint256)",
     "function usdt() view returns (address)",
     "function gameToken() view returns (address)",
     "function gtPerUsdt() view returns (uint256)",
];

const PLAY_GAME_ABI = [
     "function createMatch(bytes32 matchId, address player1, address player2, uint256 stake)",
     "function stake(bytes32 matchId)",
     "function commitResult(bytes32 matchId, address winner)",
     "function refund(bytes32 matchId)",
     "function getMatch(bytes32 matchId) view returns (address, address, uint256, uint8, uint256, bool, bool)",
     "function canRefund(bytes32 matchId) view returns (bool)",
];

class BlockchainService {
     constructor() {
          this.provider = null;
          this.wallet = null;
          this.gameToken = null;
          this.tokenStore = null;
          this.playGame = null;
          this.initialized = false;
     }

     async initialize() {
          try {
               // Initialize provider
               const rpcUrl = process.env.RPC_URL || "http://localhost:8545";
               this.provider = new ethers.JsonRpcProvider(rpcUrl);

               // Initialize wallet
               const privateKey = process.env.PRIVATE_KEY;
               if (!privateKey) {
                    throw new Error(
                         "PRIVATE_KEY environment variable is required"
                    );
               }
               this.wallet = new ethers.Wallet(privateKey, this.provider);

               // Initialize contracts
               const gameTokenAddress = process.env.GAME_TOKEN_ADDRESS;
               const tokenStoreAddress = process.env.TOKEN_STORE_ADDRESS;
               const playGameAddress = process.env.PLAY_GAME_ADDRESS;

               if (
                    !gameTokenAddress ||
                    !tokenStoreAddress ||
                    !playGameAddress
               ) {
                    throw new Error(
                         "Contract addresses not configured in environment variables"
                    );
               }

               this.gameToken = new ethers.Contract(
                    gameTokenAddress,
                    GAME_TOKEN_ABI,
                    this.wallet
               );
               this.tokenStore = new ethers.Contract(
                    tokenStoreAddress,
                    TOKEN_STORE_ABI,
                    this.wallet
               );
               this.playGame = new ethers.Contract(
                    playGameAddress,
                    PLAY_GAME_ABI,
                    this.wallet
               );

               this.initialized = true;
               console.log("✅ Blockchain service initialized successfully");
               console.log(`🔗 Connected to: ${rpcUrl}`);
               console.log(`👤 Wallet address: ${this.wallet.address}`);
          } catch (error) {
               console.error(
                    "❌ Failed to initialize blockchain service:",
                    error.message
               );
               throw error;
          }
     }

     // Check if service is initialized
     checkInitialized() {
          if (!this.initialized) {
               throw new Error(
                    "Blockchain service not initialized. Call initialize() first."
               );
          }
     }

     // Get wallet address
     getWalletAddress() {
          this.checkInitialized();
          return this.wallet.address;
     }

     // Get network info
     async getNetworkInfo() {
          this.checkInitialized();
          const network = await this.provider.getNetwork();
          const balance = await this.provider.getBalance(this.wallet.address);

          return {
               chainId: network.chainId,
               name: network.name,
               walletBalance: ethers.formatEther(balance),
          };
     }

     // Token operations
     async getGameTokenBalance(address) {
          this.checkInitialized();
          const balance = await this.gameToken.balanceOf(address);
          return ethers.formatEther(balance);
     }

     async getGameTokenInfo() {
          this.checkInitialized();
          const [name, symbol, decimals, totalSupply] = await Promise.all([
               this.gameToken.name(),
               this.gameToken.symbol(),
               this.gameToken.decimals(),
               this.gameToken.totalSupply(),
          ]);

          return {
               name,
               symbol,
               decimals: decimals.toString(),
               totalSupply: ethers.formatEther(totalSupply),
          };
     }

     // TokenStore operations
     async buyGT(usdtAmount) {
          this.checkInitialized();

          // Convert USDT amount to wei (6 decimals)
          const usdtAmountWei = ethers.parseUnits(usdtAmount.toString(), 6);

          console.log(`🔄 Buying GT with ${usdtAmount} USDT...`);

          const tx = await this.tokenStore.buy(usdtAmountWei);
          const receipt = await tx.wait();

          console.log(`✅ GT purchase successful! Transaction: ${tx.hash}`);

          return {
               transactionHash: tx.hash,
               blockNumber: receipt.blockNumber,
               gasUsed: receipt.gasUsed.toString(),
               usdtAmount: usdtAmount,
               usdtAmountWei: usdtAmountWei.toString(),
          };
     }

     async getTokenStoreInfo() {
          this.checkInitialized();
          const [usdtBalance, gtPerUsdt] = await Promise.all([
               this.tokenStore.getUSDTBalance(),
               this.tokenStore.gtPerUsdt(),
          ]);

          return {
               usdtBalance: ethers.formatUnits(usdtBalance, 6),
               gtPerUsdt: ethers.formatEther(gtPerUsdt),
          };
     }

     // PlayGame operations
     async createMatch(matchId, player1, player2, stake) {
          this.checkInitialized();

          // Convert stake to wei (18 decimals)
          const stakeWei = ethers.parseEther(stake.toString());

          console.log(`🎮 Creating match: ${matchId}`);
          console.log(`👥 Players: ${player1} vs ${player2}`);
          console.log(`💰 Stake: ${stake} GT`);

          const tx = await this.playGame.createMatch(
               matchId,
               player1,
               player2,
               stakeWei
          );
          const receipt = await tx.wait();

          console.log(`✅ Match created successfully! Transaction: ${tx.hash}`);

          return {
               transactionHash: tx.hash,
               blockNumber: receipt.blockNumber,
               gasUsed: receipt.gasUsed.toString(),
               matchId,
               player1,
               player2,
               stake: stake,
               stakeWei: stakeWei.toString(),
          };
     }

     async stakeMatch(matchId) {
          this.checkInitialized();

          // Get match details to determine stake amount
          const match = await this.playGame.getMatch(matchId);
          const stakeAmount = match[2]; // stake is the 3rd element

          console.log(`🎯 Staking for match: ${matchId}`);
          console.log(`💰 Stake amount: ${ethers.formatEther(stakeAmount)} GT`);

          const tx = await this.playGame.stake(matchId);
          const receipt = await tx.wait();

          console.log(`✅ Staking successful! Transaction: ${tx.hash}`);

          return {
               transactionHash: tx.hash,
               blockNumber: receipt.blockNumber,
               gasUsed: receipt.gasUsed.toString(),
               matchId,
               stakeAmount: ethers.formatEther(stakeAmount),
          };
     }

     async commitResult(matchId, winner) {
          this.checkInitialized();

          console.log(`🏆 Committing result for match: ${matchId}`);
          console.log(`👑 Winner: ${winner}`);

          const tx = await this.playGame.commitResult(matchId, winner);
          const receipt = await tx.wait();

          console.log(
               `✅ Result committed successfully! Transaction: ${tx.hash}`
          );

          return {
               transactionHash: tx.hash,
               blockNumber: receipt.blockNumber,
               gasUsed: receipt.gasUsed.toString(),
               matchId,
               winner,
          };
     }

     async refundMatch(matchId) {
          this.checkInitialized();

          console.log(`🔄 Processing refund for match: ${matchId}`);

          const tx = await this.playGame.refund(matchId);
          const receipt = await tx.wait();

          console.log(
               `✅ Refund processed successfully! Transaction: ${tx.hash}`
          );

          return {
               transactionHash: tx.hash,
               blockNumber: receipt.blockNumber,
               gasUsed: receipt.gasUsed.toString(),
               matchId,
          };
     }

     async getMatchDetails(matchId) {
          this.checkInitialized();

          const match = await this.playGame.getMatch(matchId);

          return {
               matchId,
               player1: match[0],
               player2: match[1],
               stake: ethers.formatEther(match[2]),
               status: this.getMatchStatusString(match[3]),
               startTime: match[4].toString(),
               player1Staked: match[5],
               player2Staked: match[6],
          };
     }

     async canRefundMatch(matchId) {
          this.checkInitialized();
          return await this.playGame.canRefund(matchId);
     }

     // Helper methods
     getMatchStatusString(status) {
          const statuses = ["CREATED", "STAKED", "SETTLED", "REFUNDED"];
          return statuses[status] || "UNKNOWN";
     }

     // Generate random match ID
     generateMatchId() {
          return ethers.randomBytes(32);
     }

     // Validate Ethereum address
     isValidAddress(address) {
          try {
               ethers.getAddress(address);
               return true;
          } catch {
               return false;
          }
     }

     // Format token amounts
     formatTokenAmount(amount, decimals = 18) {
          return ethers.formatUnits(amount, decimals);
     }

     parseTokenAmount(amount, decimals = 18) {
          return ethers.parseUnits(amount.toString(), decimals);
     }
}

module.exports = BlockchainService;
