class TicTacToe {
     constructor() {
          this.board = Array(9).fill("");
          this.currentPlayer = "X";
          this.gameState = "waiting"; // waiting, playing, finished
          this.winner = null;
          this.player1 = null;
          this.player2 = null;
          this.stake = 0;
          this.matchId = null;
          this.gameHistory = [];
     }

     initializeGame(player1, player2, stake, matchId) {
          this.player1 = player1;
          this.player2 = player2;
          this.stake = stake;
          this.matchId = matchId;
          this.gameState = "playing";
          this.currentPlayer = "X";
          this.board = Array(9).fill("");
          this.winner = null;
          this.gameHistory = [];

          console.log(
               `Game initiated: ${player1} vs ${player2}, Stake: ${stake}`
          );
     }

     makeMove(position, player) {
          if (this.gameState !== "playing") {
               return {
                    success: false,
                    message: "Game is not in playing state",
               };
          }

          if (position < 0 || position > 8) {
               //invalid position
               return {
                    success: false,
                    message: "Invalid position",
               };
          }

          if (this.board[position] !== "") {
               return {
                    success: false,
                    message: "Position taken already",
               };
          }

          //validate the player turn
          const expectedPlayer =
               this.currentPlayer == "X" ? this.player1 : this.player2;

          if (player !== expectedPlayer) {
               return { success: false, message: "Not your turn" };
          }

          //make the move
          this.board[position] = this.currentPlayer;
          //push the game in gameHistory array
          this.gameHistory.push({
               player: player,
               position: position,
               symbol: this.currentPlayer,
               timestamp: Date.now(),
          });

          //check for winner
          if (this.checkWinner()) {
               this.gameState = "finished";
               this.winner = player;

               return {
                    success: true,
                    message: "Move successful",
                    gameState: this.gameState,
                    winner: this.winner,
                    board: this.board,
               };
          }

          //check for draw
          if (this.board.every((cell) => cell !== "")) {
               this.gameState = "finished";
               this.winner = "draw";

               return {
                    success: true,
                    message: "Move successful - Game is a draw",
                    gameState: this.gameState,
                    winner: this.winner,
                    board: this.board,
               };
          }

          //switch player
          this.currentPlayer = this.currentPlayer === "X" ? "O" : "X";

          return {
               success: true,
               message: "Move successful",
               gameState: this.gameState,
               currentPlayer: this.currentPlayer,
               board: this.board,
          };
     }

     checkWinner() {
          const winPatterns = [
               [0, 1, 2],
               [3, 4, 5],
               [6, 7, 8], // Rows
               [0, 3, 6],
               [1, 4, 7],
               [2, 5, 8], // Columns
               [0, 4, 8],
               [2, 4, 6], // Diagonals
          ];

          for (let pattern of winPatterns) {
               const [a, b, c] = pattern;
               if (
                    this.board[a] &&
                    this.board[a] === this.board[b] &&
                    this.board[a] === this.board[c]
               ) {
                    return true;
               }
          }
          return false;
     }

     getGameState() {
          return {
               board: this.board,
               currentPlayer: this.currentPlayer,
               gameState: this.gameState,
               winner: this.winner,
               player1: this.player1,
               player2: this.player2,
               stake: this.stake,
               matchId: this.matchId,
               gameHistory: this.gameHistory,
          };
     }

     resetGame() {
          this.board = Array(9).fill("");
          this.currentPlayer = "X";
          this.gameState = "waiting";
          this.winner = null;
          this.gameHistory = [];
     }

     isValidMove(position) {
          return position >= 0 && position < 9 && this.board[position] === "";
     }

     getAvailableMoves() {
          return this.board
               .map((cell, index) => ({ cell, index }))
               .filter(({ cell }) => cell === "")
               .map(({ index }) => index);
     }
}

module.exports = TicTacToe;
