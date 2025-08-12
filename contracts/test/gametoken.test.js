const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("GameToken", function () {
     let GameToken, TokenStore;
     let gameToken, tokenStore;
     let owner, user1, user2;

     beforeEach(async function () {
          [owner, user1, user2] = await ethers.getSigners();

          GameToken = await ethers.getContractFactory("GameToken");
          TokenStore = await ethers.getContractFactory("TokenStore");

          gameToken = await GameToken.deploy();
          await gameToken.deployed();

          // Deploy a mock USDT contract for testing
          const MockUSDT = await ethers.getContractFactory("MockUSDT");
          const mockUSDT = await MockUSDT.deploy();
          await mockUSDT.deployed();

          tokenStore = await TokenStore.deploy(
               mockUSDT.address,
               gameToken.address,
               ethers.utils.parseEther("1")
          );
          await tokenStore.deployed();

          // Set TokenStore as minter
          await gameToken.setTokenStore(tokenStore.address);
     });

     describe("Deployment", function () {
          it("Should set the correct owner", async function () {
               expect(await gameToken.owner()).to.equal(owner.address);
          });

          it("Should have correct name and symbol", async function () {
               expect(await gameToken.name()).to.equal("GameToken");
               expect(await gameToken.symbol()).to.equal("GT");
          });

          it("Should have 18 decimals", async function () {
               expect(await gameToken.decimals()).to.equal(18);
          });

          it("Should have zero initial supply", async function () {
               expect(await gameToken.totalSupply()).to.equal(0);
          });
     });

     describe("TokenStore Setup", function () {
          it("Should allow owner to set TokenStore", async function () {
               await gameToken.setTokenStore(user1.address);
               expect(await gameToken.tokenStore()).to.equal(user1.address);
          });

          it("Should not allow non-owner to set TokenStore", async function () {
               await expect(
                    gameToken.connect(user1).setTokenStore(user2.address)
               ).to.be.revertedWith("Ownable: caller is not the owner");
          });

          it("Should not allow setting zero address as TokenStore", async function () {
               await expect(
                    gameToken.setTokenStore(ethers.constants.AddressZero)
               ).to.be.revertedWith("Invalid address");
          });
     });

     describe("Minting", function () {
          it("Should allow TokenStore to mint tokens", async function () {
               const amount = ethers.utils.parseEther("100");
               await gameToken.connect(tokenStore).mint(user1.address, amount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    amount
               );
               expect(await gameToken.totalSupply()).to.equal(amount);
          });

          it("Should not allow non-TokenStore to mint tokens", async function () {
               const amount = ethers.utils.parseEther("100");
               await expect(
                    gameToken.connect(user1).mint(user2.address, amount)
               ).to.be.revertedWith("Only TokenStore can mint");
          });

          it("Should not allow minting to zero address", async function () {
               const amount = ethers.utils.parseEther("100");
               await expect(
                    gameToken
                         .connect(tokenStore)
                         .mint(ethers.constants.AddressZero, amount)
               ).to.be.revertedWith("Cannot mint to zero address");
          });

          it("Should emit Minted event", async function () {
               const amount = ethers.utils.parseEther("100");
               await expect(
                    gameToken.connect(tokenStore).mint(user1.address, amount)
               )
                    .to.emit(gameToken, "Minted")
                    .withArgs(user1.address, amount);
          });
     });

     describe("ERC20 Functionality", function () {
          beforeEach(async function () {
               // Mint some tokens to user1 for testing
               await gameToken
                    .connect(tokenStore)
                    .mint(user1.address, ethers.utils.parseEther("1000"));
          });

          it("Should allow transfers between users", async function () {
               const amount = ethers.utils.parseEther("100");
               await gameToken.connect(user1).transfer(user2.address, amount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    ethers.utils.parseEther("900")
               );
               expect(await gameToken.balanceOf(user2.address)).to.equal(
                    amount
               );
          });

          it("Should allow approved transfers", async function () {
               const amount = ethers.utils.parseEther("100");
               await gameToken.connect(user1).approve(user2.address, amount);
               await gameToken
                    .connect(user2)
                    .transferFrom(user1.address, user2.address, amount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    ethers.utils.parseEther("900")
               );
               expect(await gameToken.balanceOf(user2.address)).to.equal(
                    amount
               );
          });
     });
});

// Mock USDT contract for testing
contract("MockUSDT", function () {
     // This is just a placeholder - in real tests you'd use a proper mock
});
