const { ethers } = require("hardhat");

async function main() {
     const [deployer] = await ethers.getSigners();

     console.log("Deploying contracts with the account:", deployer.address);
     console.log("Account balance:", (await deployer.getBalance()).toString());

     // Deploy GameToken first
     console.log("\nDeploying GameToken...");
     const GameToken = await ethers.getContractFactory("GameToken");
     const gameToken = await GameToken.deploy();
     await gameToken.deployed();
     console.log("GameToken deployed to:", gameToken.address);

     // Deploy TokenStore with GameToken address
     console.log("\nDeploying TokenStore...");
     const TokenStore = await ethers.getContractFactory("TokenStore");

     // For testing, we'll use a mock USDT address (you'll need to replace this with real USDT address)
     const mockUSDT = "0x0000000000000000000000000000000000000000"; // Replace with actual USDT address
     const gtPerUsdt = ethers.utils.parseEther("1"); // 1 USDT = 1 GT

     const tokenStore = await TokenStore.deploy(
          mockUSDT,
          gameToken.address,
          gtPerUsdt
     );
     await tokenStore.deployed();
     console.log("TokenStore deployed to:", tokenStore.address);

     // Deploy PlayGame with GameToken address
     console.log("\nDeploying PlayGame...");
     const PlayGame = await ethers.getContractFactory("PlayGame");
     const playGame = await PlayGame.deploy(gameToken.address);
     await playGame.deployed();
     console.log("PlayGame deployed to:", playGame.address);

     // Set TokenStore as the minter for GameToken
     console.log("\nSetting up GameToken permissions...");
     await gameToken.setTokenStore(tokenStore.address);
     console.log("TokenStore set as minter for GameToken");

     // Save deployment addresses
     const deploymentInfo = {
          network: network.name,
          deployer: deployer.address,
          contracts: {
               GameToken: gameToken.address,
               TokenStore: tokenStore.address,
               PlayGame: playGame.address,
          },
          constructorArgs: {
               TokenStore: {
                    usdt: mockUSDT,
                    gameToken: gameToken.address,
                    gtPerUsdt: gtPerUsdt.toString(),
               },
               PlayGame: {
                    gameToken: gameToken.address,
               },
          },
          timestamp: new Date().toISOString(),
     };

     console.log("\nDeployment completed successfully!");
     console.log("\nContract addresses:");
     console.log("GameToken:", gameToken.address);
     console.log("TokenStore:", tokenStore.address);
     console.log("PlayGame:", playGame.address);

     // Save deployment info to file
     const fs = require("fs");
     const deploymentPath = `./deployments/${network.name}.json`;

     // Ensure deployments directory exists
     if (!fs.existsSync("./deployments")) {
          fs.mkdirSync("./deployments");
     }

     fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
     console.log(`\nDeployment info saved to: ${deploymentPath}`);

     // Verify contracts on Etherscan (if not localhost)
     if (network.name !== "localhost" && network.name !== "hardhat") {
          console.log("\nWaiting for block confirmations...");
          await gameToken.deployTransaction.wait(6);
          await tokenStore.deployTransaction.wait(6);
          await playGame.deployTransaction.wait(6);

          console.log("\nVerifying contracts on Etherscan...");
          try {
               await hre.run("verify:verify", {
                    address: gameToken.address,
                    constructorArguments: [],
               });
          } catch (error) {
               console.log("GameToken verification failed:", error.message);
          }

          try {
               await hre.run("verify:verify", {
                    address: tokenStore.address,
                    constructorArguments: [
                         mockUSDT,
                         gameToken.address,
                         gtPerUsdt,
                    ],
               });
          } catch (error) {
               console.log("TokenStore verification failed:", error.message);
          }

          try {
               await hre.run("verify:verify", {
                    address: playGame.address,
                    constructorArguments: [gameToken.address],
               });
          } catch (error) {
               console.log("PlayGame verification failed:", error.message);
          }
     }
}

main()
     .then(() => process.exit(0))
     .catch((error) => {
          console.error(error);
          process.exit(1);
     });
