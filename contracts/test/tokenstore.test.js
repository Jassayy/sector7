const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TokenStore", function () {
     let GameToken, TokenStore, MockUSDT;
     let gameToken, tokenStore, mockUSDT;
     let owner, user1, user2;

     beforeEach(async function () {
          [owner, user1, user2] = await ethers.getSigners();

          GameToken = await ethers.getContractFactory("GameToken");
          TokenStore = await ethers.getContractFactory("TokenStore");
          MockUSDT = await ethers.getContractFactory("MockUSDT");

          gameToken = await GameToken.deploy();
          await gameToken.deployed();

          mockUSDT = await MockUSDT.deploy();
          await mockUSDT.deployed();

          // 1 USDT = 1 GT (1e18)
          const gtPerUsdt = ethers.utils.parseEther("1");

          tokenStore = await TokenStore.deploy(
               mockUSDT.address,
               gameToken.address,
               gtPerUsdt
          );
          await tokenStore.deployed();

          // Set TokenStore as minter
          await gameToken.setTokenStore(tokenStore.address);

          // Give users some USDT for testing
          await mockUSDT.mint(user1.address, 1000 * 10 ** 6); // 1000 USDT
          await mockUSDT.mint(user2.address, 1000 * 10 ** 6); // 1000 USDT
     });

     describe("Deployment", function () {
          it("Should set correct addresses and conversion rate", async function () {
               expect(await tokenStore.usdt()).to.equal(mockUSDT.address);
               expect(await tokenStore.gameToken()).to.equal(gameToken.address);
               expect(await tokenStore.gtPerUsdt()).to.equal(
                    ethers.utils.parseEther("1")
               );
          });

          it("Should set correct owner", async function () {
               expect(await tokenStore.owner()).to.equal(owner.address);
          });
     });

     describe("Buying GT with USDT", function () {
          it("Should allow users to buy GT with USDT", async function () {
               const usdtAmount = 100 * 10 ** 6; // 100 USDT
               const expectedGT = ethers.utils.parseEther("100"); // 100 GT

               // Approve TokenStore to spend USDT
               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);

               // Buy GT
               await tokenStore.connect(user1).buy(usdtAmount);

               // Check balances
               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    expectedGT
               );
               expect(await mockUSDT.balanceOf(tokenStore.address)).to.equal(
                    usdtAmount
               );
          });

          it("Should calculate correct GT output", async function () {
               const usdtAmount = 50 * 10 ** 6; // 50 USDT
               const expectedGT = ethers.utils.parseEther("50"); // 50 GT

               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);
               await tokenStore.connect(user1).buy(usdtAmount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    expectedGT
               );
          });

          it("Should not allow buying with zero amount", async function () {
               await expect(
                    tokenStore.connect(user1).buy(0)
               ).to.be.revertedWith("Amount must be greater than 0");
          });

          it("Should not allow buying without USDT approval", async function () {
               const usdtAmount = 100 * 10 ** 6;
               await expect(
                    tokenStore.connect(user1).buy(usdtAmount)
               ).to.be.revertedWith("USDT transfer failed");
          });

          it("Should emit Purchase event", async function () {
               const usdtAmount = 100 * 10 ** 6;
               const expectedGT = ethers.utils.parseEther("100");

               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);

               await expect(tokenStore.connect(user1).buy(usdtAmount))
                    .to.emit(tokenStore, "Purchase")
                    .withArgs(user1.address, usdtAmount, expectedGT);
          });
     });

     describe("USDT Withdrawal", function () {
          beforeEach(async function () {
               // Buy some GT to accumulate USDT in TokenStore
               const usdtAmount = 100 * 10 ** 6;
               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);
               await tokenStore.connect(user1).buy(usdtAmount);
          });

          it("Should allow owner to withdraw USDT", async function () {
               const withdrawAmount = 50 * 10 ** 6;
               const initialBalance = await mockUSDT.balanceOf(owner.address);

               await tokenStore.withdrawUSDT(owner.address, withdrawAmount);

               expect(await mockUSDT.balanceOf(owner.address)).to.equal(
                    initialBalance.add(withdrawAmount)
               );
          });

          it("Should not allow non-owner to withdraw USDT", async function () {
               const withdrawAmount = 50 * 10 ** 6;

               await expect(
                    tokenStore
                         .connect(user1)
                         .withdrawUSDT(user1.address, withdrawAmount)
               ).to.be.revertedWith("Ownable: caller is not the owner");
          });

          it("Should not allow withdrawing more than available", async function () {
               const withdrawAmount = 200 * 10 ** 6; // More than available

               await expect(
                    tokenStore.withdrawUSDT(owner.address, withdrawAmount)
               ).to.be.revertedWith("Insufficient USDT balance");
          });

          it("Should not allow withdrawing to zero address", async function () {
               const withdrawAmount = 50 * 10 ** 6;

               await expect(
                    tokenStore.withdrawUSDT(
                         ethers.constants.AddressZero,
                         withdrawAmount
                    )
               ).to.be.revertedWith("Invalid recipient");
          });

          it("Should emit USDTWithdrawn event", async function () {
               const withdrawAmount = 50 * 10 ** 6;

               await expect(
                    tokenStore.withdrawUSDT(owner.address, withdrawAmount)
               )
                    .to.emit(tokenStore, "USDTWithdrawn")
                    .withArgs(owner.address, withdrawAmount);
          });
     });

     describe("Edge Cases", function () {
          it("Should handle very small USDT amounts", async function () {
               const usdtAmount = 1; // 0.000001 USDT
               const expectedGT = ethers.utils.parseEther("0.000001"); // 0.000001 GT

               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);
               await tokenStore.connect(user1).buy(usdtAmount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    expectedGT
               );
          });

          it("Should handle large USDT amounts", async function () {
               const usdtAmount = 1000000 * 10 ** 6; // 1M USDT
               const expectedGT = ethers.utils.parseEther("1000000"); // 1M GT

               // Mint more USDT to user1
               await mockUSDT.mint(user1.address, usdtAmount);

               await mockUSDT
                    .connect(user1)
                    .approve(tokenStore.address, usdtAmount);
               await tokenStore.connect(user1).buy(usdtAmount);

               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    expectedGT
               );
          });
     });
});
