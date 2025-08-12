const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("PlayGame", function () {
     let GameToken, PlayGame;
     let gameToken, playGame;
     let owner, user1, user2, user3;

     beforeEach(async function () {
          [owner, user1, user2, user3] = await ethers.getSigners();

          GameToken = await ethers.getContractFactory("GameToken");
          PlayGame = await ethers.getContractFactory("PlayGame");

          gameToken = await GameToken.deploy();
          await gameToken.deployed();

          playGame = await PlayGame.deploy(gameToken.address);
          await playGame.deployed();

          // Mint some GT to users for testing
          await gameToken.mint(user1.address, ethers.utils.parseEther("1000"));
          await gameToken.mint(user2.address, ethers.utils.parseEther("1000"));
          await gameToken.mint(user3.address, ethers.utils.parseEther("1000"));
     });

     describe("Deployment", function () {
          it("Should set correct GameToken address", async function () {
               expect(await playGame.gameToken()).to.equal(gameToken.address);
          });

          it("Should set correct owner", async function () {
               expect(await playGame.owner()).to.equal(owner.address);
          });
     });

     describe("Match Creation", function () {
          it("Should allow owner to create match", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );

               const match = await playGame.getMatch(matchId);
               expect(match.player1).to.equal(user1.address);
               expect(match.player2).to.equal(user2.address);
               expect(match.stake).to.equal(stake);
               expect(match.status).to.equal(0); // CREATED
          });

          it("Should not allow non-owner to create match", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await expect(
                    playGame
                         .connect(user1)
                         .createMatch(
                              matchId,
                              user1.address,
                              user2.address,
                              stake
                         )
               ).to.be.revertedWith("Ownable: caller is not the owner");
          });

          it("Should not allow creating match with zero address players", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await expect(
                    playGame.createMatch(
                         matchId,
                         ethers.constants.AddressZero,
                         user2.address,
                         stake
                    )
               ).to.be.revertedWith("Invalid players");
          });

          it("Should not allow creating match with same player", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await expect(
                    playGame.createMatch(
                         matchId,
                         user1.address,
                         user1.address,
                         stake
                    )
               ).to.be.revertedWith("Players must be different");
          });

          it("Should not allow creating match with zero stake", async function () {
               const matchId = ethers.utils.id("match1");

               await expect(
                    playGame.createMatch(
                         matchId,
                         user1.address,
                         user2.address,
                         0
                    )
               ).to.be.revertedWith("Stake must be greater than 0");
          });

          it("Should not allow creating duplicate match", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );

               await expect(
                    playGame.createMatch(
                         matchId,
                         user1.address,
                         user2.address,
                         stake
                    )
               ).to.be.revertedWith("Match already exists");
          });

          it("Should emit MatchCreated event", async function () {
               const matchId = ethers.utils.id("match1");
               const stake = ethers.utils.parseEther("100");

               await expect(
                    playGame.createMatch(
                         matchId,
                         user1.address,
                         user2.address,
                         stake
                    )
               )
                    .to.emit(playGame, "MatchCreated")
                    .withArgs(matchId, user1.address, user2.address, stake);
          });
     });

     describe("Staking", function () {
          let matchId, stake;

          beforeEach(async function () {
               matchId = ethers.utils.id("match1");
               stake = ethers.utils.parseEther("100");
               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );
          });

          it("Should allow player1 to stake", async function () {
               await gameToken.connect(user1).approve(playGame.address, stake);
               await playGame.connect(user1).stake(matchId);

               const match = await playGame.getMatch(matchId);
               expect(match.player1Staked).to.be.true;
               expect(match.player2Staked).to.be.false;
               expect(match.status).to.equal(0); // CREATED
          });

          it("Should allow player2 to stake", async function () {
               await gameToken.connect(user2).approve(playGame.address, stake);
               await playGame.connect(user2).stake(matchId);

               const match = await playGame.getMatch(matchId);
               expect(match.player1Staked).to.be.false;
               expect(match.player2Staked).to.be.true;
               expect(match.status).to.equal(0); // CREATED
          });

          it("Should not allow non-players to stake", async function () {
               await gameToken.connect(user3).approve(playGame.address, stake);

               await expect(
                    playGame.connect(user3).stake(matchId)
               ).to.be.revertedWith("Not a player in this match");
          });

          it("Should not allow double staking", async function () {
               await gameToken.connect(user1).approve(playGame.address, stake);
               await playGame.connect(user1).stake(matchId);

               await expect(
                    playGame.connect(user1).stake(matchId)
               ).to.be.revertedWith("Already staked");
          });

          it("Should not allow staking without approval", async function () {
               await expect(
                    playGame.connect(user1).stake(matchId)
               ).to.be.revertedWith("GT transfer failed");
          });

          it("Should change status to STAKED when both players stake", async function () {
               await gameToken.connect(user1).approve(playGame.address, stake);
               await gameToken.connect(user2).approve(playGame.address, stake);

               await playGame.connect(user1).stake(matchId);
               await playGame.connect(user2).stake(matchId);

               const match = await playGame.getMatch(matchId);
               expect(match.status).to.equal(1); // STAKED
               expect(match.startTime).to.be.gt(0);
          });

          it("Should emit Staked event", async function () {
               await gameToken.connect(user1).approve(playGame.address, stake);

               await expect(playGame.connect(user1).stake(matchId))
                    .to.emit(playGame, "Staked")
                    .withArgs(matchId, user1.address, stake);
          });
     });

     describe("Result Settlement", function () {
          let matchId, stake;

          beforeEach(async function () {
               matchId = ethers.utils.id("match1");
               stake = ethers.utils.parseEther("100");
               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );

               // Both players stake
               await gameToken.connect(user1).approve(playGame.address, stake);
               await gameToken.connect(user2).approve(playGame.address, stake);
               await playGame.connect(user1).stake(matchId);
               await playGame.connect(user2).stake(matchId);
          });

          it("Should allow owner to commit result", async function () {
               const initialBalance = await gameToken.balanceOf(user1.address);

               await playGame.commitResult(matchId, user1.address);

               const match = await playGame.getMatch(matchId);
               expect(match.status).to.equal(2); // SETTLED

               // Winner should receive 2x stake
               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    initialBalance.add(stake)
               );
          });

          it("Should not allow non-owner to commit result", async function () {
               await expect(
                    playGame.connect(user1).commitResult(matchId, user1.address)
               ).to.be.revertedWith("Ownable: caller is not the owner");
          });

          it("Should not allow committing result for non-existent match", async function () {
               const nonExistentMatchId = ethers.utils.id("nonexistent");

               await expect(
                    playGame.commitResult(nonExistentMatchId, user1.address)
               ).to.be.revertedWith("Match not ready for settlement");
          });

          it("Should not allow committing result for non-staked match", async function () {
               const matchId2 = ethers.utils.id("match2");
               await playGame.createMatch(
                    matchId2,
                    user1.address,
                    user2.address,
                    stake
               );

               await expect(
                    playGame.commitResult(matchId2, user1.address)
               ).to.be.revertedWith("Match not ready for settlement");
          });

          it("Should not allow setting non-player as winner", async function () {
               await expect(
                    playGame.commitResult(matchId, user3.address)
               ).to.be.revertedWith("Winner must be a player");
          });

          it("Should emit Settled event", async function () {
               await expect(playGame.commitResult(matchId, user1.address))
                    .to.emit(playGame, "Settled")
                    .withArgs(matchId, user1.address, stake.mul(2));
          });
     });

     describe("Refunds", function () {
          let matchId, stake;

          beforeEach(async function () {
               matchId = ethers.utils.id("match1");
               stake = ethers.utils.parseEther("100");
               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );

               // Both players stake
               await gameToken.connect(user1).approve(playGame.address, stake);
               await gameToken.connect(user2).approve(playGame.address, stake);
               await playGame.connect(user1).stake(matchId);
               await playGame.connect(user2).stake(matchId);
          });

          it("Should allow refund after timeout", async function () {
               // Fast forward time by 25 hours
               await time.increase(25 * 60 * 60);

               const initialBalance1 = await gameToken.balanceOf(user1.address);
               const initialBalance2 = await gameToken.balanceOf(user2.address);

               await playGame.refund(matchId);

               const match = await playGame.getMatch(matchId);
               expect(match.status).to.equal(3); // REFUNDED

               // Both players should get their stakes back
               expect(await gameToken.balanceOf(user1.address)).to.equal(
                    initialBalance1.add(stake)
               );
               expect(await gameToken.balanceOf(user2.address)).to.equal(
                    initialBalance2.add(stake)
               );
          });

          it("Should not allow refund before timeout", async function () {
               // Only fast forward by 12 hours
               await time.increase(12 * 60 * 60);

               await expect(playGame.refund(matchId)).to.be.revertedWith(
                    "Timeout not reached"
               );
          });

          it("Should not allow refund for non-staked match", async function () {
               const matchId2 = ethers.utils.id("match2");
               await playGame.createMatch(
                    matchId2,
                    user1.address,
                    user2.address,
                    stake
               );

               await time.increase(25 * 60 * 60);

               await expect(playGame.refund(matchId2)).to.be.revertedWith(
                    "Match not in staking phase"
               );
          });

          it("Should emit Refunded events", async function () {
               await time.increase(25 * 60 * 60);

               await expect(playGame.refund(matchId))
                    .to.emit(playGame, "Refunded")
                    .withArgs(matchId, user1.address, stake)
                    .and.to.emit(playGame, "Refunded")
                    .withArgs(matchId, user2.address, stake);
          });
     });

     describe("Utility Functions", function () {
          let matchId, stake;

          beforeEach(async function () {
               matchId = ethers.utils.id("match1");
               stake = ethers.utils.parseEther("100");
               await playGame.createMatch(
                    matchId,
                    user1.address,
                    user2.address,
                    stake
               );
          });

          it("Should return correct match details", async function () {
               const match = await playGame.getMatch(matchId);
               expect(match.player1).to.equal(user1.address);
               expect(match.player2).to.equal(user2.address);
               expect(match.stake).to.equal(stake);
               expect(match.status).to.equal(0); // CREATED
               expect(match.startTime).to.equal(0);
               expect(match.player1Staked).to.be.false;
               expect(match.player2Staked).to.be.false;
          });

          it("Should correctly check if match can be refunded", async function () {
               // Initially cannot refund
               expect(await playGame.canRefund(matchId)).to.be.false;

               // Both players stake
               await gameToken.connect(user1).approve(playGame.address, stake);
               await gameToken.connect(user2).approve(playGame.address, stake);
               await playGame.connect(user1).stake(matchId);
               await playGame.connect(user2).stake(matchId);

               // Still cannot refund
               expect(await playGame.canRefund(matchId)).to.be.false;

               // Fast forward time
               await time.increase(25 * 60 * 60);

               // Now can refund
               expect(await playGame.canRefund(matchId)).to.be.true;
          });
     });
});
