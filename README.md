# Sector7 Gaming Platform 🎮

A complete blockchain gaming platform built with Solidity smart contracts, Node.js backend API, modern web frontend, and real-time leaderboard system.

## 🚀 Features

### Smart Contracts
- **GameToken (GT)**: ERC-20 token with 18 decimals, mintable only by TokenStore
- **TokenStore**: USDT to GT on-ramp with 1:1 conversion rate
- **PlayGame**: Match creation, staking, and result settlement with escrow functionality

### Backend API
- **Express.js** server with comprehensive endpoints
- **Blockchain integration** using ethers.js
- **Rate limiting** and security middleware
- **Real-time** smart contract interactions

### Frontend
- **Modern, responsive** design with CSS Grid and Flexbox
- **Tab-based navigation** for different platform features
- **Web3 wallet integration** (MetaMask support)
- **Real-time updates** and notifications

### Leaderboard System
- **SQLite database** for player statistics
- **Event listening** to blockchain events
- **Real-time updates** of player rankings
- **Comprehensive statistics** tracking

## 🏗️ Architecture

```
sector7/
├── contracts/          # Solidity smart contracts
├── api/               # Node.js backend API
├── web/               # Frontend HTML/CSS/JS
├── tools/             # Leaderboard and event listener
└── docs/              # Documentation
```

## 🛠️ Prerequisites

- **Node.js** >= 16.0.0
- **npm** >= 8.0.0
- **Hardhat** (for smart contract development)
- **MetaMask** or other Web3 wallet
- **Local blockchain** (Hardhat, Ganache) or testnet access

## 📦 Installation

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/sector7.git
cd sector7
```

### 2. Install All Dependencies
```bash
npm run install:all
```

### 3. Environment Setup
Create environment files for each component:

#### API Environment (`api/env.example` → `api/.env`)
```bash
# Server Configuration
PORT=3001
NODE_ENV=development

# Blockchain Configuration
RPC_URL=http://localhost:8545
PRIVATE_KEY=your_private_key_here

# Contract Addresses (replace with actual deployed addresses)
GAME_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000
TOKEN_STORE_ADDRESS=0x0000000000000000000000000000000000000000
PLAY_GAME_ADDRESS=0x0000000000000000000000000000000000000000
```

#### Tools Environment (`tools/.env`)
```bash
RPC_URL=http://localhost:8545
GAME_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000
TOKEN_STORE_ADDRESS=0x0000000000000000000000000000000000000000
PLAY_GAME_ADDRESS=0x0000000000000000000000000000000000000000
```

## 🚀 Quick Start

### 1. Compile Smart Contracts
```bash
npm run compile
```

### 2. Deploy to Local Network
```bash
# Start local Hardhat node
cd contracts
npm run node

# In another terminal, deploy contracts
npm run deploy:localhost
```

### 3. Update Environment Files
Copy the deployed contract addresses to your environment files.

### 4. Start All Services
```bash
# Development mode (with auto-reload)
npm run start:dev

# Production mode
npm run start:all
```

## 🎯 Usage

### Smart Contracts

#### GameToken
- **Minting**: Only TokenStore can mint new GT tokens
- **Transfer**: Standard ERC-20 transfer functionality
- **Decimals**: 18 decimal precision

#### TokenStore
- **USDT to GT**: Convert USDT to GT at 1:1 ratio
- **Security**: CEI pattern and reentrancy protection
- **Withdrawal**: Owner can withdraw accumulated USDT

#### PlayGame
- **Match Creation**: Create matches with two players and stake amount
- **Staking**: Players stake GT tokens to participate
- **Result Settlement**: Backend commits match results
- **Refunds**: Automatic refunds after 24-hour timeout

### API Endpoints

#### Purchase
- `GET /purchase` - Get purchase information and rates
- `POST /purchase` - Buy GT with USDT
- `GET /purchase/rates` - Get current conversion rates
- `GET /purchase/balance/:address` - Get GT balance for address

#### Matches
- `POST /match/start` - Create new match
- `POST /match/stake` - Stake GT for match
- `POST /match/result` - Commit match result
- `POST /match/refund` - Process refund
- `GET /match/status/:matchId` - Get match status

#### Balance
- `GET /balance` - Get general balance information
- `GET /balance/:address` - Get GT balance for address
- `GET /balance/token/info` - Get token information
- `GET /balance/store/info` - Get store information

### Frontend Features

#### Purchase Tab
- View current conversion rates
- Purchase GT with USDT
- Connect Web3 wallet
- Real-time GT calculation

#### Matches Tab
- Create new gaming matches
- Stake GT tokens
- Commit match results
- Process refunds
- Check match status

#### Balance Tab
- Check GT balances
- View platform information
- Network status
- Token details

#### Leaderboard Tab
- Top players by GT won
- Match statistics
- Recent events
- Player rankings

### Leaderboard System

#### Event Listening
- **Minted**: Track GT token minting
- **Purchase**: Track USDT to GT conversions
- **MatchCreated**: Track new match creation
- **Staked**: Track player staking
- **Settled**: Track match results
- **Refunded**: Track refunds

#### Database Tables
- **players**: Player statistics and rankings
- **events**: Blockchain event history
- **matches**: Match information and status

## 🧪 Testing

### Run Smart Contract Tests
```bash
npm test
```

### Test Coverage
```bash
cd contracts
npm run coverage
```

## 🌐 Deployment

### Local Development
```bash
npm run start:dev
```

### Testnet Deployment
```bash
# Deploy to Goerli
npm run deploy:goerli

# Deploy to Mumbai
npm run deploy:mumbai
```

### Mainnet Deployment
```bash
npm run deploy:mainnet
```

## 🔧 Configuration

### Network Configuration
Update `contracts/hardhat.config.js` with your network settings:

```javascript
networks: {
  goerli: {
    url: process.env.GOERLI_RPC_URL,
    accounts: [process.env.PRIVATE_KEY],
    chainId: 5,
  },
  mainnet: {
    url: process.env.MAINNET_RPC_URL,
    accounts: [process.env.PRIVATE_KEY],
    chainId: 1,
  }
}
```

### Frontend Configuration
Update `web/js/api.js` with your API endpoint:

```javascript
this.baseUrl = 'http://localhost:3001'; // Change to your API URL
```

## 📊 Monitoring

### Health Checks
- **API**: `http://localhost:3001/health`
- **Frontend**: `http://localhost:3000`
- **Leaderboard**: `http://localhost:3002/health`

### Logs
- **API**: Console logs with transaction details
- **Leaderboard**: Event processing logs
- **Frontend**: User interaction logs

## 🚨 Security Features

- **Reentrancy protection** in smart contracts
- **Access control** with OpenZeppelin Ownable
- **Input validation** on all endpoints
- **Rate limiting** to prevent abuse
- **CORS protection** for API endpoints
- **Helmet.js** security headers

## 🔄 Event Flow

1. **User purchases GT** → USDT transferred, GT minted
2. **Match created** → Players can stake GT
3. **Both players stake** → Match becomes active
4. **Result committed** → Winner receives 2x stake
5. **Timeout reached** → Automatic refunds available

## 📈 Performance

- **Smart contracts**: Optimized for gas efficiency
- **API**: Rate limiting and connection pooling
- **Frontend**: Lazy loading and efficient state management
- **Database**: Indexed queries for fast leaderboard updates

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/sector7/issues)
- **Documentation**: Check the `docs/` folder
- **Smart Contracts**: See `contracts/README.md`

## 🎉 Acknowledgments

- **OpenZeppelin** for secure smart contract libraries
- **Hardhat** for development framework
- **Ethers.js** for blockchain interaction
- **Express.js** for backend framework

---

**Built with ❤️ by the Sector7 Team**

*For questions or support, please open an issue on GitHub.*
