// Wallet Integration for Sector7 Gaming Platform
class WalletService {
     constructor() {
          this.provider = null;
          this.signer = null;
          this.address = null;
          this.chainId = null;
          this.isConnected = false;
          this.listeners = [];

          this.init();
     }

     async init() {
          // Check if Web3 is available
          if (typeof window.ethereum !== "undefined") {
               this.provider = window.ethereum;
               this.setupEventListeners();
               await this.checkConnection();
          } else {
               console.warn(
                    "No Web3 provider detected. Please install MetaMask or another wallet."
               );
          }
     }

     setupEventListeners() {
          if (!this.provider) return;

          // Listen for account changes
          this.provider.on("accountsChanged", (accounts) => {
               if (accounts.length === 0) {
                    this.disconnect();
               } else {
                    this.address = accounts[0];
                    this.notifyListeners("accountsChanged", accounts[0]);
               }
          });

          // Listen for chain changes
          this.provider.on("chainChanged", (chainId) => {
               this.chainId = chainId;
               this.notifyListeners("chainChanged", chainId);
          });

          // Listen for disconnect
          this.provider.on("disconnect", () => {
               this.disconnect();
          });
     }

     async checkConnection() {
          try {
               if (this.provider && this.provider.selectedAddress) {
                    this.address = this.provider.selectedAddress;
                    this.chainId = await this.provider.request({
                         method: "eth_chainId",
                    });
                    this.isConnected = true;
                    this.notifyListeners("connected", this.address);
                    return true;
               }
          } catch (error) {
               console.warn("Failed to check connection:", error);
          }
          return false;
     }

     async connect() {
          try {
               if (!this.provider) {
                    throw new Error(
                         "No Web3 provider available. Please install MetaMask."
                    );
               }

               // Request account access
               const accounts = await this.provider.request({
                    method: "eth_requestAccounts",
               });

               if (accounts.length === 0) {
                    throw new Error("No accounts found");
               }

               this.address = accounts[0];
               this.chainId = await this.provider.request({
                    method: "eth_chainId",
               });
               this.isConnected = true;

               this.notifyListeners("connected", this.address);
               return {
                    success: true,
                    address: this.address,
                    chainId: this.chainId,
               };
          } catch (error) {
               console.error("Failed to connect wallet:", error);
               this.notifyListeners("error", error.message);

               return {
                    success: false,
                    error: error.message,
               };
          }
     }

     async disconnect() {
          this.address = null;
          this.chainId = null;
          this.isConnected = false;
          this.notifyListeners("disconnected");
     }

     async switchNetwork(chainId) {
          try {
               if (!this.provider) {
                    throw new Error("No Web3 provider available");
               }

               await this.provider.request({
                    method: "wallet_switchEthereumChain",
                    params: [{ chainId: chainId }],
               });

               return { success: true };
          } catch (error) {
               console.error("Failed to switch network:", error);
               return { success: false, error: error.message };
          }
     }

     async addNetwork(networkConfig) {
          try {
               if (!this.provider) {
                    throw new Error("No Web3 provider available");
               }

               await this.provider.request({
                    method: "wallet_addEthereumChain",
                    params: [networkConfig],
               });

               return { success: true };
          } catch (error) {
               console.error("Failed to add network:", error);
               return { success: false, error: error.message };
          }
     }

     async signMessage(message) {
          try {
               if (!this.isConnected || !this.address) {
                    throw new Error("Wallet not connected");
               }

               const signature = await this.provider.request({
                    method: "personal_sign",
                    params: [message, this.address],
               });

               return { success: true, signature };
          } catch (error) {
               console.error("Failed to sign message:", error);
               return { success: false, error: error.message };
          }
     }

     async sendTransaction(transaction) {
          try {
               if (!this.isConnected || !this.address) {
                    throw new Error("Wallet not connected");
               }

               const txHash = await this.provider.request({
                    method: "eth_sendTransaction",
                    params: [transaction],
               });

               return { success: true, txHash };
          } catch (error) {
               console.error("Failed to send transaction:", error);
               return { success: false, error: error.message };
          }
     }

     async getBalance(address = null) {
          try {
               if (!this.provider) {
                    throw new Error("No Web3 provider available");
               }

               const targetAddress = address || this.address;
               if (!targetAddress) {
                    throw new Error("No address provided");
               }

               const balance = await this.provider.request({
                    method: "eth_getBalance",
                    params: [targetAddress, "latest"],
               });

               return { success: true, balance: balance };
          } catch (error) {
               console.error("Failed to get balance:", error);
               return { success: false, error: error.message };
          }
     }

     async getGasPrice() {
          try {
               if (!this.provider) {
                    throw new Error("No Web3 provider available");
               }

               const gasPrice = await this.provider.request({
                    method: "eth_gasPrice",
               });

               return { success: true, gasPrice: gasPrice };
          } catch (error) {
               console.error("Failed to get gas price:", error);
               return { success: false, error: error.message };
          }
     }

     async estimateGas(transaction) {
          try {
               if (!this.provider) {
                    throw new Error("No Web3 provider available");
               }

               const gasEstimate = await this.provider.request({
                    method: "eth_estimateGas",
                    params: [transaction],
               });

               return { success: true, gasEstimate: gasEstimate };
          } catch (error) {
               console.error("Failed to estimate gas:", error);
               return { success: false, error: error.message };
          }
     }

     // Event listener system
     addListener(event, callback) {
          this.listeners.push({ event, callback });
     }

     removeListener(event, callback) {
          this.listeners = this.listeners.filter(
               (listener) =>
                    !(
                         listener.event === event &&
                         listener.callback === callback
                    )
          );
     }

     notifyListeners(event, data) {
          this.listeners.forEach((listener) => {
               if (listener.event === event) {
                    listener.callback(data);
               }
          });
     }

     // Utility methods
     formatAddress(address) {
          if (!address) return "";
          return `${address.slice(0, 6)}...${address.slice(-4)}`;
     }

     formatBalance(balance, decimals = 18) {
          if (!balance) return "0";
          const wei = parseInt(balance, 16);
          const eth = wei / Math.pow(10, decimals);
          return eth.toFixed(6);
     }

     validateAddress(address) {
          if (!address) return false;
          return /^0x[a-fA-F0-9]{40}$/.test(address);
     }

     getNetworkName(chainId) {
          const networks = {
               "0x1": "Ethereum Mainnet",
               "0x5": "Goerli Testnet",
               "0x89": "Polygon Mainnet",
               "0x13881": "Mumbai Testnet",
               "0xa": "Optimism",
               "0xa4b1": "Arbitrum One",
               "0x539": "Localhost 8545",
               "0x7a69": "Hardhat Network",
          };
          return networks[chainId] || `Chain ID: ${chainId}`;
     }

     // Get current connection status
     getStatus() {
          return {
               isConnected: this.isConnected,
               address: this.address,
               chainId: this.chainId,
               networkName: this.getNetworkName(this.chainId),
               provider: this.provider ? "Available" : "Not Available",
          };
     }

     // Check if wallet supports specific features
     async checkCapabilities() {
          const capabilities = {
               personalSign: false,
               ethSign: false,
               ethSignTypedData: false,
               ethSignTypedDataV4: false,
               walletSwitchEthereumChain: false,
               walletAddEthereumChain: false,
          };

          try {
               if (this.provider) {
                    // Check personal_sign
                    try {
                         await this.provider.request({
                              method: "personal_sign",
                         });
                         capabilities.personalSign = true;
                    } catch (e) {}

                    // Check eth_sign
                    try {
                         await this.provider.request({ method: "eth_sign" });
                         capabilities.ethSign = true;
                    } catch (e) {}

                    // Check eth_signTypedData
                    try {
                         await this.provider.request({
                              method: "eth_signTypedData",
                         });
                         capabilities.ethSignTypedData = true;
                    } catch (e) {}

                    // Check eth_signTypedData_v4
                    try {
                         await this.provider.request({
                              method: "eth_signTypedData_v4",
                         });
                         capabilities.ethSignTypedDataV4 = true;
                    } catch (e) {}

                    // Check wallet_switchEthereumChain
                    try {
                         await this.provider.request({
                              method: "wallet_switchEthereumChain",
                         });
                         capabilities.walletSwitchEthereumChain = true;
                    } catch (e) {}

                    // Check wallet_addEthereumChain
                    try {
                         await this.provider.request({
                              method: "wallet_addEthereumChain",
                         });
                         capabilities.walletAddEthereumChain = true;
                    } catch (e) {}
               }
          } catch (error) {
               console.warn("Failed to check wallet capabilities:", error);
          }

          return capabilities;
     }
}

// Create global instance
window.walletService = new WalletService();

// Export for module systems
if (typeof module !== "undefined" && module.exports) {
     module.exports = WalletService;
}
