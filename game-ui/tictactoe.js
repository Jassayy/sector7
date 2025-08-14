class TicTacToeUI {
     constructor(container, websocket, playerAddress) {
          this.container = container;
          this.websocket = websocket;
          this.playerAddress = playerAddress;
          this.currentMatch = null;
          this.gameBoard = null;
          this.isMyTurn = false;
          this.mySymbol = null;

          this.init();
     }

     init() {
          this.render();
          this.setupEventListeners();
     }

     render() {
          this.container.innerHTML = `
            <div class="game-container">
                <div class="game-header">
                    <h2>Tic-Tac-Toe</h2>
                    <div class="game-status" id="game-status">Waiting for players...</div>
                </div>
                
                <div class="matchmaking-section" id="matchmaking-section">
                    <h3>Join Match</h3>
                    <div class="stake-input">
                        <label for="stake-amount">Stake Amount (GT):</label>
                        <input type="number" id="stake-amount" min="1" value="10" step="1">
                        <button id="join-match-btn" class="btn btn-primary">Join Matchmaking</button>
                    </div>
                    <div class="waiting-status" id="waiting-status" style="display: none;">
                        <div class="spinner"></div>
                        <p>Waiting for opponent...</p>
                        <button id="cancel-match-btn" class="btn btn-secondary">Cancel</button>
                    </div>
                </div>

                <div class="game-section" id="game-section" style="display: none;">
                    <div class="game-info">
                        <div class="player-info">
                            <span class="player-label">Player 1 (X):</span>
                            <span class="player-address" id="player1-address">-</span>
                        </div>
                        <div class="player-info">
                            <span class="player-label">Player 2 (O):</span>
                            <span class="player-address" id="player2-address">-</span>
                        </div>
                        <div class="stake-info">
                            <span class="stake-label">Stake:</span>
                            <span class="stake-amount" id="stake-display">-</span> GT
                        </div>
                        <div class="turn-info" id="turn-info">-</div>
                    </div>
                    
                    <div class="game-board" id="game-board">
                        <div class="board-row">
                            <div class="board-cell" data-position="0"></div>
                            <div class="board-cell" data-position="1"></div>
                            <div class="board-cell" data-position="2"></div>
                        </div>
                        <div class="board-row">
                            <div class="board-cell" data-position="3"></div>
                            <div class="board-cell" data-position="4"></div>
                            <div class="board-cell" data-position="5"></div>
                        </div>
                        <div class="board-row">
                            <div class="board-cell" data-position="6"></div>
                            <div class="board-cell" data-position="7"></div>
                            <div class="board-cell" data-position="8"></div>
                        </div>
                    </div>
                    
                    <div class="game-actions">
                        <button id="stake-btn" class="btn btn-primary" style="display: none;">Stake Tokens</button>
                        <button id="leave-match-btn" class="btn btn-secondary">Leave Match</button>
                    </div>
                </div>

                <div class="game-result" id="game-result" style="display: none;">
                    <h3 id="result-title">Game Result</h3>
                    <div id="result-message"></div>
                    <div id="transaction-info" style="display: none;">
                        <p>Transaction Hash: <a id="tx-hash-link" href="#" target="_blank">-</a></p>
                    </div>
                    <button id="play-again-btn" class="btn btn-primary">Play Again</button>
                </div>
            </div>
        `;

          this.gameBoard = this.container.querySelector("#game-board");
     }

     setupEventListeners() {
          // Join matchmaking
          const joinBtn = this.container.querySelector("#join-match-btn");
          joinBtn.addEventListener("click", () => this.joinMatchmaking());

          // Cancel matchmaking
          const cancelBtn = this.container.querySelector("#cancel-match-btn");
          cancelBtn.addEventListener("click", () => this.cancelMatchmaking());

          // Stake tokens
          const stakeBtn = this.container.querySelector("#stake-btn");
          stakeBtn.addEventListener("click", () => this.stakeTokens());

          // Leave match
          const leaveBtn = this.container.querySelector("#leave-match-btn");
          leaveBtn.addEventListener("click", () => this.leaveMatch());

          // Play again
          const playAgainBtn = this.container.querySelector("#play-again-btn");
          playAgainBtn.addEventListener("click", () => this.playAgain());

          // Game board clicks
          this.gameBoard.addEventListener("click", (e) => {
               if (e.target.classList.contains("board-cell")) {
                    this.handleCellClick(e.target);
               }
          });
     }

     async joinMatchmaking() {
          const stakeAmount = parseInt(
               this.container.querySelector("#stake-amount").value
          );

          if (!stakeAmount || stakeAmount <= 0) {
               this.showError("Please enter a valid stake amount");
               return;
          }

          // Send join matchmaking message
          this.websocket.send(
               JSON.stringify({
                    type: "join_matchmaking",
                    payload: {
                         playerAddress: this.playerAddress,
                         stake: stakeAmount,
                         gameType: "tictactoe",
                    },
               })
          );

          // Show waiting status
          this.showWaitingStatus();
     }

     cancelMatchmaking() {
          this.websocket.send(
               JSON.stringify({
                    type: "leave_match",
                    payload: {
                         playerAddress: this.playerAddress,
                    },
               })
          );

          this.hideWaitingStatus();
     }

     async stakeTokens() {
          if (!this.currentMatch) return;

          this.websocket.send(
               JSON.stringify({
                    type: "stake_tokens",
                    payload: {
                         matchId: this.currentMatch.matchId,
                         playerAddress: this.playerAddress,
                    },
               })
          );

          // Disable stake button
          const stakeBtn = this.container.querySelector("#stake-btn");
          stakeBtn.disabled = true;
          stakeBtn.textContent = "Staking...";
     }

     leaveMatch() {
          if (this.currentMatch) {
               this.websocket.send(
                    JSON.stringify({
                         type: "leave_match",
                         payload: {
                              playerAddress: this.playerAddress,
                         },
                    })
               );
          }

          this.resetGame();
     }

     playAgain() {
          this.resetGame();
          this.showMatchmaking();
     }

     handleCellClick(cell) {
          if (!this.isMyTurn || !this.currentMatch) {
               console.log("Cannot make move:", {
                    isMyTurn: this.isMyTurn,
                    hasMatch: !!this.currentMatch,
               });
               return;
          }

          const position = parseInt(cell.dataset.position);
          console.log(
               "Making move at position:",
               position,
               "for player:",
               this.playerAddress
          );

          this.websocket.send(
               JSON.stringify({
                    type: "make_move",
                    payload: {
                         matchId: this.currentMatch.matchId,
                         position: position,
                         playerAddress: this.playerAddress,
                    },
               })
          );
     }

     // WebSocket message handlers
     handleWalletConnected(data) {
          console.log("Wallet connected:", data);
     }

     handleMatchmakingStatus(data) {
          if (data.status === "waiting") {
               this.updateWaitingStatus(data.position);
          }
     }

     handleMatchCreated(data) {
          this.currentMatch = data;
          this.mySymbol = data.player1 === this.playerAddress ? "X" : "O";

          this.showGame();
          this.updateGameInfo();
          this.showStakeButton();
     }

     handleGameStarting(data) {
          this.updateGameStatus("Game starting...");
          this.hideStakeButton();

          // Initialize the game board and set first player
          this.updateTurnInfo("X"); // X always goes first
          this.isMyTurn = this.mySymbol === "X";
     }

     handleGameUpdate(data) {
          // Update the board with the new state
          if (data.board) {
               this.updateBoard(data.board);
          }

          // Update turn information
          if (data.currentPlayer) {
               this.updateTurnInfo(data.currentPlayer);
          }

          // Check if game is finished
          if (data.gameState === "finished") {
               this.handleGameEnd(data);
          }
     }

     handleGameEnd(data) {
          this.updateGameStatus("Game finished");

          // Determine the winner for display
          let winner = data.winner;
          let payout = 0;
          let message = "";

          if (data.winner === this.playerAddress) {
               winner = this.playerAddress;
               payout = this.currentMatch ? this.currentMatch.stake * 2 : 0;
               message = `Congratulations! You won ${payout} GT!`;
          } else if (data.winner === "draw") {
               winner = "draw";
               message = "The game ended in a draw. Stakes refunded.";
          } else if (data.winner === "opponent") {
               winner = "opponent";
               message = "Better luck next time!";
          }

          this.showGameResult({
               winner: winner,
               payout: payout,
               message: message,
               transactionHash:
                    data.transactionHash || "demo_transaction_" + Date.now(),
          });
     }

     // UI update methods
     showWaitingStatus() {
          this.container.querySelector("#waiting-status").style.display =
               "block";
          this.container.querySelector("#join-match-btn").disabled = true;
     }

     hideWaitingStatus() {
          this.container.querySelector("#waiting-status").style.display =
               "none";
          this.container.querySelector("#join-match-btn").disabled = false;
     }

     updateWaitingStatus(position) {
          const status = this.container.querySelector("#waiting-status p");
          status.textContent = `Waiting for opponent... (Position: ${position})`;
     }

     showGame() {
          this.container.querySelector("#matchmaking-section").style.display =
               "none";
          this.container.querySelector("#game-section").style.display = "block";
          this.container.querySelector("#game-result").style.display = "none";
     }

     showMatchmaking() {
          this.container.querySelector("#matchmaking-section").style.display =
               "block";
          this.container.querySelector("#game-section").style.display = "none";
          this.container.querySelector("#game-result").style.display = "none";
     }

     updateGameInfo() {
          if (!this.currentMatch) return;

          this.container.querySelector("#player1-address").textContent =
               this.currentMatch.player1;
          this.container.querySelector("#player2-address").textContent =
               this.currentMatch.player2;
          this.container.querySelector("#stake-display").textContent =
               this.currentMatch.stake;
     }

     updateGameStatus(status) {
          this.container.querySelector("#game-status").textContent = status;
     }

     updateTurnInfo(currentPlayer) {
          const turnInfo = this.container.querySelector("#turn-info");

          // Check if it's the current player's turn
          if (currentPlayer === this.mySymbol) {
               turnInfo.textContent = "Your turn!";
               turnInfo.className = "turn-info your-turn";
               this.isMyTurn = true;
          } else {
               turnInfo.textContent = "Opponent's turn";
               turnInfo.className = "turn-info opponent-turn";
               this.isMyTurn = false;
          }
     }

     updateBoard(board) {
          if (!board || !Array.isArray(board)) {
               console.log("Invalid board data:", board);
               return;
          }

          console.log("Updating board with:", board);

          board.forEach((cell, index) => {
               const cellElement = this.container.querySelector(
                    `[data-position="${index}"]`
               );
               if (cellElement) {
                    cellElement.textContent = cell || "";
                    cellElement.className = `board-cell ${
                         cell ? "filled" : ""
                    }`;
                    console.log(`Updated cell ${index}:`, cell);
               } else {
                    console.log(`Cell element not found for position ${index}`);
               }
          });
     }

     showStakeButton() {
          const stakeBtn = this.container.querySelector("#stake-btn");
          stakeBtn.style.display = "inline-block";
          stakeBtn.disabled = false;
          stakeBtn.textContent = "Stake Tokens";
     }

     hideStakeButton() {
          this.container.querySelector("#stake-btn").style.display = "none";
     }

     showGameResult(data) {
          const resultSection = this.container.querySelector("#game-result");
          const resultTitle = this.container.querySelector("#result-title");
          const resultMessage = this.container.querySelector("#result-message");
          const transactionInfo =
               this.container.querySelector("#transaction-info");
          const txHashLink = this.container.querySelector("#tx-hash-link");

          if (data.winner === this.playerAddress) {
               resultTitle.textContent = "🎉 You Won!";
               resultMessage.textContent =
                    data.message ||
                    `Congratulations! You won ${data.payout} GT!`;
          } else if (data.winner === "draw") {
               resultTitle.textContent = "🤝 Game Draw";
               resultMessage.textContent =
                    data.message ||
                    "The game ended in a draw. Stakes refunded.";
          } else if (data.winner === "opponent") {
               resultTitle.textContent = "😔 Game Over";
               resultMessage.textContent =
                    data.message || "Better luck next time!";
          } else {
               resultTitle.textContent = "🎮 Game Result";
               resultMessage.textContent = data.message || "Game completed!";
          }

          if (data.transactionHash) {
               transactionInfo.style.display = "block";
               txHashLink.href = `https://etherscan.io/tx/${data.transactionHash}`;
               txHashLink.textContent = data.transactionHash;
          }

          resultSection.style.display = "block";
          this.container.querySelector("#game-section").style.display = "none";
     }

     resetGame() {
          this.currentMatch = null;
          this.isMyTurn = false;
          this.mySymbol = null;

          // Clear board
          this.container.querySelectorAll(".board-cell").forEach((cell) => {
               cell.textContent = "";
               cell.className = "board-cell";
          });

          // Reset UI
          this.updateGameStatus("Waiting for players...");
          this.updateTurnInfo("-");
          this.hideWaitingStatus();
          this.showMatchmaking();
     }

     showError(message) {
          // Simple error display - you can enhance this
          alert(message);
     }

     // Public method to handle WebSocket messages
     handleWebSocketMessage(message) {
          const { type, payload } = message;

          switch (type) {
               case "wallet_connected":
                    this.handleWalletConnected(payload);
                    break;
               case "matchmaking_status":
                    this.handleMatchmakingStatus(payload);
                    break;
               case "match_created":
                    this.handleMatchCreated(payload);
                    break;
               case "game_starting":
                    this.handleGameStarting(payload);
                    break;
               case "game_update":
                    this.handleGameUpdate(payload);
                    break;
               case "game_end":
                    this.handleGameEnd(payload);
                    break;
               case "error":
                    this.showError(payload.error);
                    break;
          }
     }

     // Method to get current board state for demo purposes
     getCurrentBoard() {
          const board = [];
          for (let i = 0; i < 9; i++) {
               const cellElement = this.container.querySelector(
                    `[data-position="${i}"]`
               );
               if (cellElement) {
                    board[i] = cellElement.textContent || "";
               } else {
                    board[i] = "";
               }
          }
          return board;
     }
}

module.exports = TicTacToeUI;
