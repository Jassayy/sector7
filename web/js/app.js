// Main Application for Sector7 Gaming Platform
class Sector7App {
     constructor() {
          this.currentTab = "purchase";
          this.notifications = [];
          this.init();
     }

     async init() {
          this.setupEventListeners();
          this.setupWalletListeners();
          await this.loadInitialData();
          this.showNotification(
               "Welcome to Sector7 Gaming Platform!",
               "success"
          );
     }

     setupEventListeners() {
          // Tab navigation
          document.querySelectorAll(".nav-btn").forEach((btn) => {
               btn.addEventListener("click", (e) => {
                    this.switchTab(e.target.dataset.tab);
               });
          });

          // Purchase form
          const purchaseForm = document.getElementById("purchase-form");
          if (purchaseForm) {
               purchaseForm.addEventListener("submit", (e) => {
                    e.preventDefault();
                    this.handlePurchase();
               });
          }

          // USDT amount input for real-time GT calculation
          const usdtInput = document.getElementById("usdt-amount");
          if (usdtInput) {
               usdtInput.addEventListener("input", (e) => {
                    this.updateExpectedGT(e.target.value);
               });
          }

          // Connect wallet button
          const connectWalletBtn = document.getElementById("connect-wallet");
          if (connectWalletBtn) {
               connectWalletBtn.addEventListener("click", () => {
                    this.connectWallet();
               });
          }

          // Refresh rates button
          const refreshRatesBtn = document.getElementById("refresh-rates");
          if (refreshRatesBtn) {
               refreshRatesBtn.addEventListener("click", () => {
                    this.loadPurchaseInfo();
               });
          }

          // Create match form
          const createMatchForm = document.getElementById("create-match-form");
          if (createMatchForm) {
               createMatchForm.addEventListener("submit", (e) => {
                    e.preventDefault();
                    this.handleCreateMatch();
               });
          }

          // Match actions
          const stakeBtn = document.getElementById("stake-btn");
          if (stakeBtn) {
               stakeBtn.addEventListener("click", () => {
                    this.handleStake();
               });
          }

          const commitResultBtn = document.getElementById("commit-result-btn");
          if (commitResultBtn) {
               commitResultBtn.addEventListener("click", () => {
                    this.handleCommitResult();
               });
          }

          const refundBtn = document.getElementById("refund-btn");
          if (refundBtn) {
               refundBtn.addEventListener("click", () => {
                    this.handleRefund();
               });
          }

          const checkStatusBtn = document.getElementById("check-status-btn");
          if (checkStatusBtn) {
               checkStatusBtn.addEventListener("click", () => {
                    this.handleCheckStatus();
               });
          }

          // Balance form
          const balanceForm = document.getElementById("balance-form");
          if (balanceForm) {
               balanceForm.addEventListener("submit", (e) => {
                    e.preventDefault();
                    this.handleCheckBalance();
               });
          }

          // Refresh info button
          const refreshInfoBtn = document.getElementById("refresh-info-btn");
          if (refreshInfoBtn) {
               refreshInfoBtn.addEventListener("click", () => {
                    this.loadPlatformInfo();
               });
          }

          // Leaderboard refresh button
          const refreshLeaderboardBtn = document.getElementById(
               "refresh-leaderboard-btn"
          );
          if (refreshLeaderboardBtn) {
               refreshLeaderboardBtn.addEventListener("click", () => {
                    this.loadLeaderboard();
               });
          }
     }

     setupWalletListeners() {
          if (window.walletService) {
               window.walletService.addListener("connected", (address) => {
                    this.updateWalletStatus(true, address);
                    this.fillAddressInputs(address);
               });

               window.walletService.addListener("disconnected", () => {
                    this.updateWalletStatus(false);
               });

               window.walletService.addListener(
                    "accountsChanged",
                    (address) => {
                         this.updateWalletStatus(true, address);
                         this.fillAddressInputs(address);
                    }
               );
          }
     }

     async loadInitialData() {
          try {
               // Load purchase info
               await this.loadPurchaseInfo();

               // Load platform info
               await this.loadPlatformInfo();

               // Load leaderboard
               await this.loadLeaderboard();
          } catch (error) {
               console.error("Failed to load initial data:", error);
               this.showNotification("Failed to load initial data", "error");
          }
     }

     // Tab Management
     switchTab(tabName) {
          // Hide all tabs
          document.querySelectorAll(".tab-content").forEach((tab) => {
               tab.classList.remove("active");
          });

          // Remove active class from all nav buttons
          document.querySelectorAll(".nav-btn").forEach((btn) => {
               btn.classList.remove("active");
          });

          // Show selected tab
          const selectedTab = document.getElementById(`${tabName}-tab`);
          if (selectedTab) {
               selectedTab.classList.add("active");
          }

          // Activate selected nav button
          const selectedBtn = document.querySelector(`[data-tab="${tabName}"]`);
          if (selectedBtn) {
               selectedBtn.classList.add("active");
          }

          this.currentTab = tabName;
     }

     // Purchase Tab Functions
     async loadPurchaseInfo() {
          try {
               this.showLoading(true);
               const response = await window.apiService.getPurchaseInfo();

               if (response.success) {
                    const { tokenStore, gameToken } = response.data;

                    document.getElementById("conversion-rate").textContent =
                         tokenStore.conversionRate;
                    document.getElementById(
                         "usdt-balance"
                    ).textContent = `${tokenStore.usdtBalance} USDT`;
               }
          } catch (error) {
               console.error("Failed to load purchase info:", error);
               this.showNotification(
                    "Failed to load purchase information",
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     updateExpectedGT(usdtAmount) {
          const expectedGTElement = document.getElementById("expected-gt");
          if (!expectedGTElement) return;

          if (!usdtAmount || isNaN(usdtAmount) || parseFloat(usdtAmount) <= 0) {
               expectedGTElement.textContent = "Enter USDT amount";
               expectedGTElement.className = "expected-amount";
               return;
          }

          // Get current conversion rate
          const conversionRateElement =
               document.getElementById("conversion-rate");
          if (
               conversionRateElement &&
               conversionRateElement.textContent !== "Loading..."
          ) {
               const rate = parseFloat(
                    conversionRateElement.textContent
                         .split("=")[1]
                         .trim()
                         .split(" ")[0]
               );
               const expectedGT = (parseFloat(usdtAmount) * rate).toFixed(6);
               expectedGTElement.textContent = `${expectedGT} GT`;
               expectedGTElement.className = "expected-amount";
          }
     }

     async handlePurchase() {
          try {
               const usdtAmount = document.getElementById("usdt-amount").value;
               const userAddress =
                    document.getElementById("user-address").value;

               if (!usdtAmount || !userAddress) {
                    this.showNotification(
                         "Please fill in all required fields",
                         "error"
                    );
                    return;
               }

               if (!window.apiService.validateAddress(userAddress)) {
                    this.showNotification(
                         "Please enter a valid Ethereum address",
                         "error"
                    );
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.purchaseGT(
                    usdtAmount,
                    userAddress
               );

               if (response.success) {
                    this.showNotification("GT purchase successful!", "success");
                    this.loadPurchaseInfo(); // Refresh rates
                    document.getElementById("purchase-form").reset();
                    document.getElementById("expected-gt").textContent =
                         "Enter USDT amount";
               } else {
                    this.showNotification(
                         response.error || "Purchase failed",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Purchase failed:", error);
               this.showNotification(
                    "Purchase failed: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     // Match Tab Functions
     async handleCreateMatch() {
          try {
               const matchId = document.getElementById("match-id").value;
               const player1 = document.getElementById("player1").value;
               const player2 = document.getElementById("player2").value;
               const stake = document.getElementById("stake-amount").value;

               if (!player1 || !player2 || !stake) {
                    this.showNotification(
                         "Please fill in all required fields",
                         "error"
                    );
                    return;
               }

               if (
                    !window.apiService.validateAddress(player1) ||
                    !window.apiService.validateAddress(player2)
               ) {
                    this.showNotification(
                         "Please enter valid Ethereum addresses",
                         "error"
                    );
                    return;
               }

               if (player1 === player2) {
                    this.showNotification(
                         "Player 1 and Player 2 must be different",
                         "error"
                    );
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.createMatch(
                    player1,
                    player2,
                    stake,
                    matchId
               );

               if (response.success) {
                    this.showNotification(
                         "Match created successfully!",
                         "success"
                    );
                    document.getElementById("create-match-form").reset();
               } else {
                    this.showNotification(
                         response.error || "Failed to create match",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Failed to create match:", error);
               this.showNotification(
                    "Failed to create match: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     async handleStake() {
          try {
               const matchId = document.getElementById("action-match-id").value;
               const playerAddress =
                    document.getElementById("player-address").value;

               if (!matchId || !playerAddress) {
                    this.showNotification(
                         "Please fill in all required fields",
                         "error"
                    );
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.stakeMatch(
                    matchId,
                    playerAddress
               );

               if (response.success) {
                    this.showNotification("Staking successful!", "success");
               } else {
                    this.showNotification(
                         response.error || "Staking failed",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Staking failed:", error);
               this.showNotification(
                    "Staking failed: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     async handleCommitResult() {
          try {
               const matchId = document.getElementById("action-match-id").value;
               const winner = document.getElementById("winner-address").value;

               if (!matchId || !winner) {
                    this.showNotification(
                         "Please fill in all required fields",
                         "error"
                    );
                    return;
               }

               if (!window.apiService.validateAddress(winner)) {
                    this.showNotification(
                         "Please enter a valid winner address",
                         "error"
                    );
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.commitResult(
                    matchId,
                    winner
               );

               if (response.success) {
                    this.showNotification(
                         "Result committed successfully!",
                         "success"
                    );
               } else {
                    this.showNotification(
                         response.error || "Failed to commit result",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Failed to commit result:", error);
               this.showNotification(
                    "Failed to commit result: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     async handleRefund() {
          try {
               const matchId = document.getElementById("action-match-id").value;

               if (!matchId) {
                    this.showNotification("Please enter a match ID", "error");
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.refundMatch(matchId);

               if (response.success) {
                    this.showNotification(
                         "Refund processed successfully!",
                         "success"
                    );
               } else {
                    this.showNotification(
                         response.error || "Refund failed",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Refund failed:", error);
               this.showNotification(
                    "Refund failed: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     async handleCheckStatus() {
          try {
               const matchId = document.getElementById("action-match-id").value;

               if (!matchId) {
                    this.showNotification("Please enter a match ID", "error");
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.getMatchStatus(matchId);

               if (response.success) {
                    this.displayMatchStatus(response.data);
               } else {
                    this.showNotification(
                         response.error || "Failed to get match status",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Failed to get match status:", error);
               this.showNotification(
                    "Failed to get match status: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     displayMatchStatus(matchData) {
          const statusElement = document.getElementById("match-status");
          if (!statusElement) return;

          const statusHtml = `
            <div class="match-details">
                <h4>Match Details</h4>
                <div class="detail-item">
                    <strong>Match ID:</strong> ${window.apiService.formatAddress(
                         matchData.matchId
                    )}
                </div>
                <div class="detail-item">
                    <strong>Player 1:</strong> ${window.apiService.formatAddress(
                         matchData.player1
                    )}
                </div>
                <div class="detail-item">
                    <strong>Player 2:</strong> ${window.apiService.formatAddress(
                         matchData.player2
                    )}
                </div>
                <div class="detail-item">
                    <strong>Stake:</strong> ${matchData.stake} GT
                </div>
                <div class="detail-item">
                    <strong>Status:</strong> <span class="status-${matchData.status.toLowerCase()}">${
               matchData.status
          }</span>
                </div>
                <div class="detail-item">
                    <strong>Player 1 Staked:</strong> ${
                         matchData.player1Staked ? "Yes" : "No"
                    }
                </div>
                <div class="detail-item">
                    <strong>Player 2 Staked:</strong> ${
                         matchData.player2Staked ? "Yes" : "No"
                    }
                </div>
                ${
                     matchData.nextActions && matchData.nextActions.length > 0
                          ? `
                    <div class="detail-item">
                        <strong>Next Actions:</strong>
                        <ul>
                            ${matchData.nextActions
                                 .map((action) => `<li>${action}</li>`)
                                 .join("")}
                        </ul>
                    </div>
                `
                          : ""
                }
            </div>
        `;

          statusElement.innerHTML = statusHtml;
     }

     // Balance Tab Functions
     async handleCheckBalance() {
          try {
               const address = document.getElementById("balance-address").value;

               if (!address) {
                    this.showNotification("Please enter an address", "error");
                    return;
               }

               if (!window.apiService.validateAddress(address)) {
                    this.showNotification(
                         "Please enter a valid Ethereum address",
                         "error"
                    );
                    return;
               }

               this.showLoading(true);
               const response = await window.apiService.getBalanceForAddress(
                    address
               );

               if (response.success) {
                    this.displayBalanceResult(response.data);
               } else {
                    this.showNotification(
                         response.error || "Failed to get balance",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Failed to get balance:", error);
               this.showNotification(
                    "Failed to get balance: " + error.message,
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     displayBalanceResult(balanceData) {
          const resultElement = document.getElementById("balance-result");
          if (!resultElement) return;

          const resultHtml = `
            <div class="balance-details">
                <h4>Balance Information</h4>
                <div class="detail-item">
                    <strong>Address:</strong> ${window.apiService.formatAddress(
                         balanceData.address
                    )}
                </div>
                <div class="detail-item">
                    <strong>GT Balance:</strong> ${balanceData.balanceFormatted}
                </div>
                <div class="detail-item">
                    <strong>Token:</strong> ${balanceData.token.symbol} (${
               balanceData.token.name
          })
                </div>
                <div class="detail-item">
                    <strong>Decimals:</strong> ${balanceData.token.decimals}
                </div>
            </div>
        `;

          resultElement.innerHTML = resultHtml;
     }

     async loadPlatformInfo() {
          try {
               this.showLoading(true);
               const [balanceInfo, tokenInfo, storeInfo, networkInfo] =
                    await Promise.all([
                         window.apiService.getBalanceInfo(),
                         window.apiService.getTokenInfo(),
                         window.apiService.getStoreInfo(),
                         window.apiService.getNetworkInfo(),
                    ]);

               if (balanceInfo.success) {
                    document.getElementById("network-name").textContent =
                         balanceInfo.data.network.name;
                    document.getElementById("total-supply").textContent =
                         balanceInfo.data.gameToken.totalSupply;
                    document.getElementById("store-usdt").textContent =
                         balanceInfo.data.tokenStore.usdtBalance;
               }
          } catch (error) {
               console.error("Failed to load platform info:", error);
               this.showNotification(
                    "Failed to load platform information",
                    "error"
               );
          } finally {
               this.showLoading(false);
          }
     }

     // Leaderboard Tab Functions
     async loadLeaderboard() {
          try {
               this.showLoading(true);
               const response = await window.apiService.getLeaderboard();

               if (response.success) {
                    this.displayLeaderboard(response.data);
               } else {
                    this.showNotification(
                         "Failed to load leaderboard",
                         "error"
                    );
               }
          } catch (error) {
               console.error("Failed to load leaderboard:", error);
               this.showNotification("Failed to load leaderboard", "error");
          } finally {
               this.showLoading(false);
          }
     }

     displayLeaderboard(data) {
          const leaderboardElement = document.getElementById(
               "leaderboard-content"
          );
          const eventsElement = document.getElementById("recent-events");

          if (!leaderboardElement || !eventsElement) return;

          // Display leaderboard
          if (data.players && data.players.length > 0) {
               const leaderboardHtml = `
                <div class="leaderboard-table">
                    <div class="leaderboard-header">
                        <div class="rank">Rank</div>
                        <div class="player">Player</div>
                        <div class="gt-won">GT Won</div>
                        <div class="matches">Matches</div>
                        <div class="win-rate">Win Rate</div>
                    </div>
                    ${data.players
                         .map(
                              (player) => `
                        <div class="leaderboard-row">
                            <div class="rank">${player.rank}</div>
                            <div class="player">${player.shortAddress}</div>
                            <div class="gt-won">${player.gtWon}</div>
                            <div class="matches">${player.matchesPlayed}</div>
                            <div class="win-rate">${player.winRate}</div>
                        </div>
                    `
                         )
                         .join("")}
                </div>
                <div class="leaderboard-footer">
                    <p>Total Players: ${data.totalPlayers}</p>
                    <p>Last Updated: ${new Date(
                         data.lastUpdated
                    ).toLocaleString()}</p>
                </div>
            `;
               leaderboardElement.innerHTML = leaderboardHtml;
          } else {
               leaderboardElement.innerHTML =
                    "<p>No leaderboard data available</p>";
          }

          // Display recent events (mock data for now)
          const eventsHtml = `
            <div class="recent-events-list">
                <div class="event-item">
                    <div class="event-icon">🏆</div>
                    <div class="event-details">
                        <div class="event-title">Match Result Committed</div>
                        <div class="event-desc">Winner: 0x742d...8b6</div>
                        <div class="event-time">2 minutes ago</div>
                    </div>
                </div>
                <div class="event-item">
                    <div class="event-icon">🎮</div>
                    <div class="event-details">
                        <div class="event-title">New Match Created</div>
                        <div class="event-desc">Stake: 100 GT</div>
                        <div class="event-time">5 minutes ago</div>
                    </div>
                </div>
                <div class="event-item">
                    <div class="event-icon">💰</div>
                    <div class="event-details">
                        <div class="event-title">GT Purchase</div>
                        <div class="event-desc">50 USDT → 50 GT</div>
                        <div class="event-time">10 minutes ago</div>
                    </div>
                </div>
            </div>
        `;
          eventsElement.innerHTML = eventsHtml;
     }

     // Wallet Functions
     async connectWallet() {
          try {
               if (!window.walletService) {
                    this.showNotification(
                         "Wallet service not available",
                         "error"
                    );
                    return;
               }

               const result = await window.walletService.connect();

               if (result.success) {
                    this.showNotification(
                         "Wallet connected successfully!",
                         "success"
                    );
               } else {
                    this.showNotification(
                         "Failed to connect wallet: " + result.error,
                         "error"
                    );
               }
          } catch (error) {
               console.error("Wallet connection failed:", error);
               this.showNotification(
                    "Wallet connection failed: " + error.message,
                    "error"
               );
          }
     }

     updateWalletStatus(connected, address = null) {
          const statusElement = document.getElementById("wallet-status");
          if (!statusElement) return;

          if (connected && address) {
               statusElement.className = "wallet-status connected";
               statusElement.innerHTML = `
                <i class="fas fa-wallet"></i>
                ${window.apiService.formatAddress(address)}
            `;
          } else {
               statusElement.className = "wallet-status disconnected";
               statusElement.innerHTML = `
                <i class="fas fa-wallet"></i>
                Not Connected
            `;
          }
     }

     fillAddressInputs(address) {
          // Fill all address inputs with the connected wallet address
          const addressInputs = document.querySelectorAll(
               'input[placeholder*="0x"]'
          );
          addressInputs.forEach((input) => {
               if (!input.value) {
                    input.value = address;
               }
          });
     }

     // Utility Functions
     showLoading(show) {
          const overlay = document.getElementById("loading-overlay");
          if (overlay) {
               overlay.classList.toggle("hidden", !show);
          }
     }

     showNotification(message, type = "info", duration = 5000) {
          const notification = {
               id: Date.now(),
               message,
               type,
               timestamp: new Date(),
          };

          this.notifications.push(notification);
          this.displayNotification(notification);

          // Auto-remove notification after duration
          setTimeout(() => {
               this.removeNotification(notification.id);
          }, duration);
     }

     displayNotification(notification) {
          const container = document.getElementById("notifications");
          if (!container) return;

          const notificationElement = document.createElement("div");
          notificationElement.className = `notification ${notification.type}`;
          notificationElement.id = `notification-${notification.id}`;

          notificationElement.innerHTML = `
            <h4>${
                 notification.type.charAt(0).toUpperCase() +
                 notification.type.slice(1)
            }</h4>
            <p>${notification.message}</p>
        `;

          container.appendChild(notificationElement);

          // Add click to dismiss
          notificationElement.addEventListener("click", () => {
               this.removeNotification(notification.id);
          });
     }

     removeNotification(id) {
          const notificationElement = document.getElementById(
               `notification-${id}`
          );
          if (notificationElement) {
               notificationElement.remove();
          }
          this.notifications = this.notifications.filter((n) => n.id !== id);
     }

     // Error handling
     handleError(error, context = "") {
          console.error(`Error in ${context}:`, error);
          this.showNotification(`Error: ${error.message || error}`, "error");
     }
}

// Initialize app when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
     window.sector7App = new Sector7App();
});

// Export for module systems
if (typeof module !== "undefined" && module.exports) {
     module.exports = Sector7App;
}
