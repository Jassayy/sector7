# 🎮 Tic-Tac-Toe Game Demo

This is a demo of the Tic-Tac-Toe game that integrates with the Sector7 blockchain gaming platform.

## 🚀 Quick Start

### Option 1: Simple HTTP Server (Recommended for testing)

1. **Navigate to the game-ui directory:**

     ```bash
     cd game-ui
     ```

2. **Start a simple HTTP server:**

     **Using Python 3:**

     ```bash
     python3 -m http.server 8080
     ```

     **Using Python 2:**

     ```bash
     python -m http.server 8080
     ```

     **Using Node.js:**

     ```bash
     npx http-server -p 8080
     ```

3. **Open your browser in private mode and go to:**
     ```
     http://localhost:8080/demo.html
     ```

### Option 2: Install Dependencies and Use Live Server

1. **Install dependencies:**

     ```bash
     cd game-ui
     npm install
     ```

2. **Start with live reload:**

     ```bash
     npm run dev
     ```

3. **Open your browser and go to:**
     ```
     http://localhost:8080/demo.html
     ```

## 🎯 How to Play the Demo

1. **Connect Wallet:**

     - Enter any wallet address (e.g., `0x1234567890123456789012345678901234567890`)
     - Click "Connect Wallet"

2. **Join Matchmaking:**

     - Enter your stake amount (e.g., 10 GT)
     - Click "Join Matchmaking"
     - Wait for opponent (simulated)

3. **Stake Tokens:**

     - Once matched, click "Stake Tokens"
     - Game will start automatically

4. **Play the Game:**
     - Click on any empty cell to make your move
     - Opponent moves are simulated automatically
     - Game continues until someone wins or it's a draw

## 🔧 Demo Features

-    **Mock WebSocket:** Simulates real-time game communication
-    **Auto-matchmaking:** Automatically finds opponents
-    **Simulated gameplay:** Opponent moves are generated automatically
-    **Full game flow:** From matchmaking to game completion
-    **Responsive UI:** Works on desktop and mobile

## 📁 File Structure

```
game-ui/
├── demo.html          # Demo HTML file (open this in browser)
├── tictactoe.js      # Game UI logic
├── tictactoe.css     # Game styles
├── package.json      # Dependencies and scripts
└── README.md         # This file
```

## 🎨 Customization

-    **Change stake amounts:** Modify the default value in `demo.html`
-    **Adjust game speed:** Change the timeout values in the MockWebSocket class
-    **Modify styling:** Edit `tictactoe.css` to change colors, fonts, etc.

## 🚨 Important Notes

-    This is a **demo version** that simulates blockchain interactions
-    No real tokens are staked or transferred
-    WebSocket communication is mocked for demonstration purposes
-    The game automatically simulates an opponent for testing

## 🔗 Integration with Full System

When you're ready to integrate with the full blockchain system:

1. Replace the MockWebSocket with real WebSocket connection
2. Connect to your actual API server
3. Use real wallet addresses and blockchain transactions
4. Deploy the smart contracts and update contract addresses

## 🐛 Troubleshooting

**Game not loading?**

-    Check browser console for JavaScript errors
-    Ensure all files are in the same directory
-    Try a different browser

**Server won't start?**

-    Check if port 8080 is already in use
-    Try a different port: `python3 -m http.server 8081`
-    Ensure you're in the correct directory

**Styling issues?**

-    Check if CSS file is loading properly
-    Verify font imports are working
-    Clear browser cache

## 📞 Support

If you encounter issues, check:

1. Browser console for error messages
2. File paths and directory structure
3. Server status and port availability

Happy gaming! 🎮✨
