// API Service for Sector7 Gaming Platform
class ApiService {
     constructor() {
          this.baseUrl = "http://localhost:3001"; // Change this to your API URL
          this.endpoints = {
               health: "/health",
               purchase: "/purchase",
               match: "/match",
               balance: "/balance",
               leaderboard: "/leaderboard",
          };
     }

     // Generic request method
     async request(endpoint, options = {}) {
          const url = `${this.baseUrl}${endpoint}`;

          const defaultOptions = {
               headers: {
                    "Content-Type": "application/json",
               },
               ...options,
          };

          try {
               const response = await fetch(url, defaultOptions);

               if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(
                         errorData.message ||
                              `HTTP error! status: ${response.status}`
                    );
               }

               return await response.json();
          } catch (error) {
               console.error(`API request failed for ${endpoint}:`, error);
               throw error;
          }
     }

     // Health check
     async healthCheck() {
          return this.request(this.endpoints.health);
     }

     // Purchase endpoints
     async getPurchaseInfo() {
          return this.request(this.endpoints.purchase);
     }

     async purchaseGT(usdtAmount, userAddress) {
          return this.request(this.endpoints.purchase, {
               method: "POST",
               body: JSON.stringify({ usdtAmount, userAddress }),
          });
     }

     async getPurchaseRates() {
          return this.request(`${this.endpoints.purchase}/rates`);
     }

     async getBalanceForAddress(address) {
          return this.request(`${this.endpoints.purchase}/balance/${address}`);
     }

     // Match endpoints
     async getMatchDetails(matchId) {
          return this.request(`${this.endpoints.match}?matchId=${matchId}`);
     }

     async createMatch(player1, player2, stake, matchId = null) {
          const data = { player1, player2, stake };
          if (matchId) data.matchId = matchId;

          return this.request(`${this.endpoints.match}/start`, {
               method: "POST",
               body: JSON.stringify(data),
          });
     }

     async stakeMatch(matchId, playerAddress) {
          return this.request(`${this.endpoints.match}/stake`, {
               method: "POST",
               body: JSON.stringify({ matchId, playerAddress }),
          });
     }

     async commitResult(matchId, winner) {
          return this.request(`${this.endpoints.match}/result`, {
               method: "POST",
               body: JSON.stringify({ matchId, winner }),
          });
     }

     async refundMatch(matchId) {
          return this.request(`${this.endpoints.match}/refund`, {
               method: "POST",
               body: JSON.stringify({ matchId }),
          });
     }

     async getMatchStatus(matchId) {
          return this.request(`${this.endpoints.match}/status/${matchId}`);
     }

     // Balance endpoints
     async getBalanceInfo() {
          return this.request(this.endpoints.balance);
     }

     async getBalanceForAddress(address) {
          return this.request(`${this.endpoints.balance}/${address}`);
     }

     async getTokenInfo() {
          return this.request(`${this.endpoints.balance}/token/info`);
     }

     async getStoreInfo() {
          return this.request(`${this.endpoints.balance}/store/info`);
     }

     async getNetworkInfo() {
          return this.request(`${this.endpoints.balance}/network/info`);
     }

     async getMultipleBalances(addresses) {
          return this.request(`${this.endpoints.balance}/multiple`, {
               method: "POST",
               body: JSON.stringify({ addresses }),
          });
     }

     // Leaderboard endpoints (if implemented)
     async getLeaderboard() {
          try {
               return this.request(this.endpoints.leaderboard);
          } catch (error) {
               // If leaderboard endpoint doesn't exist, return mock data
               return this.getMockLeaderboard();
          }
     }

     // Mock leaderboard data (fallback)
     getMockLeaderboard() {
          return {
               success: true,
               data: {
                    players: [
                         {
                              rank: 1,
                              address: "0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6",
                              shortAddress: "0x742d...8b6",
                              gtWon: "1250.50",
                              matchesPlayed: 15,
                              winRate: "80%",
                         },
                         {
                              rank: 2,
                              address: "0x8ba1f109551bD432803012645Hac136c772c3c7c",
                              shortAddress: "0x8ba1...c7c",
                              gtWon: "980.25",
                              matchesPlayed: 12,
                              winRate: "75%",
                         },
                         {
                              rank: 3,
                              address: "0x1234567890123456789012345678901234567890",
                              shortAddress: "0x1234...7890",
                              gtWon: "750.75",
                              matchesPlayed: 10,
                              winRate: "70%",
                         },
                         {
                              rank: 4,
                              address: "0xabcdef1234567890abcdef1234567890abcdef12",
                              shortAddress: "0xabcd...ef12",
                              gtWon: "620.30",
                              matchesPlayed: 8,
                              winRate: "75%",
                         },
                         {
                              rank: 5,
                              address: "0x9876543210987654321098765432109876543210",
                              shortAddress: "0x9876...3210",
                              gtWon: "450.80",
                              matchesPlayed: 6,
                              winRate: "83%",
                         },
                    ],
                    totalPlayers: 5,
                    lastUpdated: new Date().toISOString(),
               },
          };
     }

     // Utility methods
     formatAddress(address) {
          if (!address) return "";
          return `${address.slice(0, 6)}...${address.slice(-4)}`;
     }

     formatNumber(number, decimals = 6) {
          if (isNaN(number)) return "0";
          return parseFloat(number).toFixed(decimals);
     }

     validateAddress(address) {
          if (!address) return false;
          return /^0x[a-fA-F0-9]{40}$/.test(address);
     }

     // Error handling
     handleError(error, context = "") {
          console.error(`Error in ${context}:`, error);

          let message = "An unexpected error occurred";

          if (error.message) {
               message = error.message;
          } else if (typeof error === "string") {
               message = error;
          }

          return {
               success: false,
               error: message,
               context,
          };
     }

     // Success response wrapper
     createSuccessResponse(data, message = "Success") {
          return {
               success: true,
               message,
               data,
               timestamp: new Date().toISOString(),
          };
     }

     // Check if API is available
     async isApiAvailable() {
          try {
               const response = await this.healthCheck();
               return response.status === "OK";
          } catch (error) {
               console.warn("API health check failed:", error);
               return false;
          }
     }

     // Get API status
     async getApiStatus() {
          try {
               const health = await this.healthCheck();
               return {
                    available: true,
                    status: health.status,
                    service: health.service,
                    timestamp: health.timestamp,
               };
          } catch (error) {
               return {
                    available: false,
                    error: error.message,
                    timestamp: new Date().toISOString(),
               };
          }
     }
}

// Create global instance
window.apiService = new ApiService();

// Export for module systems
if (typeof module !== "undefined" && module.exports) {
     module.exports = ApiService;
}
