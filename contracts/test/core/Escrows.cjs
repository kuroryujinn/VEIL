const { expect } = require('chai');
const { ethers } = require('hardhat');

const ZERO = ethers.ZeroAddress;
const e18 = (n) => ethers.parseUnits(String(n), 18);

async function expectRevert(promise, errorName) {
  try {
    await promise;
  } catch (err) {
    if (!errorName) return;
    const selector = ethers.id(`${errorName}()`).slice(0, 10);
    const msg = err.message || '';
    const data = err.data || '';
    if (msg.includes(errorName) || msg.includes(selector) || (typeof data === 'string' && data.startsWith(selector))) {
      return;
    }
    throw new Error(`Expected revert with ${errorName} (${selector}), got: ${msg}`);
  }
  throw new Error(`Expected revert with ${errorName || 'any'}, but transaction succeeded`);
}

describe('Escrows', function () {
  let vault, alice, bob, other;
  let usdc, shares, depositEscrow, queuedEscrow, claimEscrow;

  beforeEach(async function () {
    [vault, alice, bob, other] = await ethers.getSigners();

    const MockUSDC = await ethers.getContractFactory('MockUSDC');
    usdc = await MockUSDC.deploy();

    const TrancheShare = await ethers.getContractFactory('TrancheShare');
    const s0 = await TrancheShare.deploy('Ephirum Alpha', 'eALPHA');
    const s1 = await TrancheShare.deploy('Ephirum Prime', 'ePRIME');
    shares = [s0, s1];

    const shareAddrs = [await s0.getAddress(), await s1.getAddress()];

    const DepositEscrow = await ethers.getContractFactory('DepositEscrow');
    depositEscrow = await DepositEscrow.deploy(await usdc.getAddress(), vault.address);

    const QueuedShareEscrow = await ethers.getContractFactory('QueuedShareEscrow');
    queuedEscrow = await QueuedShareEscrow.deploy(vault.address, shareAddrs);

    const ClaimEscrow = await ethers.getContractFactory('ClaimEscrow');
    claimEscrow = await ClaimEscrow.deploy(await usdc.getAddress(), shareAddrs, vault.address);
  });

  describe('DepositEscrow', function () {
    it('enforces onlyVault and zero checks', async function () {
      await expectRevert(depositEscrow.connect(other).lock.staticCall(alice.address, e18(10)), 'OnlyVault');
      await expectRevert(depositEscrow.connect(other).accept.staticCall(alice.address, e18(10)), 'OnlyVault');
      await expectRevert(depositEscrow.connect(other).refund.staticCall(alice.address, e18(10)), 'OnlyVault');
      await expectRevert(depositEscrow.connect(other).claimRefund.staticCall(alice.address, alice.address), 'OnlyVault');

      await expectRevert(depositEscrow.lock.staticCall(ZERO, e18(10)), 'ZeroAddress');
      await expectRevert(depositEscrow.lock.staticCall(alice.address, 0), 'ZeroAmount');
      await expectRevert(depositEscrow.lock.staticCall(alice.address, e18(10)), 'UnbackedRecord');
    });

    it('locks, accepts, refunds, and claims without affecting other accounts', async function () {
      const addr = await depositEscrow.getAddress();
      await usdc.mint(addr, e18(300));
      await depositEscrow.lock(alice.address, e18(100));
      await depositEscrow.lock(bob.address, e18(200));

      expect(await depositEscrow.locked(alice.address)).to.equal(e18(100));
      expect(await depositEscrow.locked(bob.address)).to.equal(e18(200));
      expect(await depositEscrow.totalObligation()).to.equal(e18(300));

      // Cannot lock more than funded
      await expectRevert(depositEscrow.lock.staticCall(alice.address, 1), 'UnbackedRecord');

      // Accept partial from alice -> goes to vault
      const vaultBefore = await usdc.balanceOf(vault.address);
      await depositEscrow.accept(alice.address, e18(40));
      expect(await usdc.balanceOf(vault.address) - vaultBefore).to.equal(e18(40));
      expect(await depositEscrow.locked(alice.address)).to.equal(e18(60));
      expect(await depositEscrow.totalObligation()).to.equal(e18(260));

      // Refund remainder for alice
      await expectRevert(depositEscrow.refund.staticCall(alice.address, e18(61)), 'InsufficientLocked');
      await depositEscrow.refund(alice.address, e18(60));
      expect(await depositEscrow.locked(alice.address)).to.equal(0n);
      expect(await depositEscrow.refundCredit(alice.address)).to.equal(e18(60));
      expect(await depositEscrow.totalObligation()).to.equal(e18(260));

      // Claim validation & one-time claim
      await expectRevert(depositEscrow.claimRefund.staticCall(alice.address, ZERO), 'ZeroAddress');
      await expectRevert(depositEscrow.claimRefund.staticCall(bob.address, bob.address), 'NothingToClaim');

      const otherBefore = await usdc.balanceOf(other.address);
      await depositEscrow.claimRefund(alice.address, other.address);
      expect(await usdc.balanceOf(other.address) - otherBefore).to.equal(e18(60));
      expect(await depositEscrow.refundCredit(alice.address)).to.equal(0n);
      expect(await depositEscrow.totalObligation()).to.equal(e18(200));

      // Replay rejected
      await expectRevert(depositEscrow.claimRefund.staticCall(alice.address, other.address), 'NothingToClaim');
      // Bob untouched
      expect(await depositEscrow.locked(bob.address)).to.equal(e18(200));
    });
  });

  describe('QueuedShareEscrow', function () {
    it('enforces onlyVault, tranche bounds, and backed records', async function () {
      await expectRevert(queuedEscrow.connect(other).lock.staticCall(0, alice.address, e18(1)), 'OnlyVault');
      await expectRevert(queuedEscrow.connect(other).consume.staticCall(0, alice.address, e18(1)), 'OnlyVault');
      await expectRevert(queuedEscrow.connect(other).releaseUnfilled.staticCall(0, alice.address, e18(1)), 'OnlyVault');
      await expectRevert(queuedEscrow.connect(other).claimUnfilled.staticCall(0, alice.address, alice.address), 'OnlyVault');

      await expectRevert(queuedEscrow.lock.staticCall(2, alice.address, e18(1)), 'InvalidTranche');
      await expectRevert(queuedEscrow.consume.staticCall(2, alice.address, e18(1)), 'InvalidTranche');
      await expectRevert(queuedEscrow.releaseUnfilled.staticCall(2, alice.address, e18(1)), 'InvalidTranche');
      await expectRevert(queuedEscrow.claimUnfilled.staticCall(2, alice.address, alice.address), 'InvalidTranche');

      await expectRevert(queuedEscrow.lock.staticCall(0, ZERO, e18(1)), 'ZeroAddress');
      await expectRevert(queuedEscrow.lock.staticCall(0, alice.address, 0), 'ZeroAmount');
      await expectRevert(queuedEscrow.lock.staticCall(0, alice.address, e18(1)), 'UnbackedRecord');
    });

    it('locks, consumes, releases unfilled, and claims once per account/tranche', async function () {
      const addr = await queuedEscrow.getAddress();
      await shares[0].mint(addr, e18(150));
      await shares[1].mint(addr, e18(50));

      await queuedEscrow.lock(0, alice.address, e18(100));
      await queuedEscrow.lock(0, bob.address, e18(50));
      await queuedEscrow.lock(1, alice.address, e18(50));

      expect(await queuedEscrow.totalObligation(0)).to.equal(e18(150));
      expect(await queuedEscrow.totalObligation(1)).to.equal(e18(50));

      // Consume does not transfer; vault burns externally
      await queuedEscrow.consume(0, alice.address, e18(40));
      await shares[0].burn(addr, e18(40));
      expect(await queuedEscrow.queued(0, alice.address)).to.equal(e18(60));
      expect(await queuedEscrow.totalObligation(0)).to.equal(e18(110));

      // Release unfilled
      await expectRevert(queuedEscrow.releaseUnfilled.staticCall(0, alice.address, e18(61)), 'InsufficientQueued');
      await queuedEscrow.releaseUnfilled(0, alice.address, e18(60));
      expect(await queuedEscrow.queued(0, alice.address)).to.equal(0n);
      expect(await queuedEscrow.unfilled(0, alice.address)).to.equal(e18(60));
      expect(await queuedEscrow.totalObligation(0)).to.equal(e18(110));

      // Claim validation & one-time claim
      await expectRevert(queuedEscrow.claimUnfilled.staticCall(0, alice.address, ZERO), 'ZeroAddress');
      await expectRevert(queuedEscrow.claimUnfilled.staticCall(0, bob.address, bob.address), 'NothingToClaim');

      const aliceBefore = await shares[0].balanceOf(alice.address);
      await queuedEscrow.claimUnfilled(0, alice.address, alice.address);
      expect(await shares[0].balanceOf(alice.address) - aliceBefore).to.equal(e18(60));
      expect(await queuedEscrow.unfilled(0, alice.address)).to.equal(0n);
      expect(await queuedEscrow.totalObligation(0)).to.equal(e18(50));

      await expectRevert(queuedEscrow.claimUnfilled.staticCall(0, alice.address, alice.address), 'NothingToClaim');

      // Other account and tranche preserved
      expect(await queuedEscrow.queued(0, bob.address)).to.equal(e18(50));
      expect(await queuedEscrow.queued(1, alice.address)).to.equal(e18(50));
    });
  });

  describe('ClaimEscrow', function () {
    it('enforces onlyVault, tranche bounds, and backed records', async function () {
      await expectRevert(claimEscrow.connect(other).creditUSDC.staticCall(alice.address, e18(1)), 'OnlyVault');
      await expectRevert(claimEscrow.connect(other).creditShares.staticCall(0, alice.address, e18(1)), 'OnlyVault');
      await expectRevert(claimEscrow.connect(other).claimUSDC.staticCall(alice.address, alice.address), 'OnlyVault');
      await expectRevert(claimEscrow.connect(other).claimShares.staticCall(0, alice.address, alice.address), 'OnlyVault');

      await expectRevert(claimEscrow.creditUSDC.staticCall(ZERO, e18(1)), 'ZeroAddress');
      await expectRevert(claimEscrow.creditUSDC.staticCall(alice.address, 0), 'ZeroAmount');
      await expectRevert(claimEscrow.creditUSDC.staticCall(alice.address, e18(1)), 'UnbackedRecord');

      await expectRevert(claimEscrow.creditShares.staticCall(2, alice.address, e18(1)), 'InvalidTranche');
      await expectRevert(claimEscrow.claimShares.staticCall(2, alice.address, alice.address), 'InvalidTranche');
      await expectRevert(claimEscrow.creditShares.staticCall(1, ZERO, e18(1)), 'ZeroAddress');
      await expectRevert(claimEscrow.creditShares.staticCall(1, alice.address, 0), 'ZeroAmount');
      await expectRevert(claimEscrow.creditShares.staticCall(1, alice.address, e18(1)), 'UnbackedRecord');
    });

    it('credits and claims USDC and shares once while preserving other credits', async function () {
      const addr = await claimEscrow.getAddress();
      await usdc.mint(addr, e18(150));
      await shares[1].mint(addr, e18(75));

      await claimEscrow.creditUSDC(alice.address, e18(100));
      await claimEscrow.creditUSDC(bob.address, e18(50));
      await claimEscrow.creditShares(1, alice.address, e18(50));
      await claimEscrow.creditShares(1, bob.address, e18(25));

      expect(await claimEscrow.totalUSDC()).to.equal(e18(150));
      expect(await claimEscrow.totalShares(1)).to.equal(e18(75));

      await expectRevert(claimEscrow.claimUSDC.staticCall(alice.address, ZERO), 'ZeroAddress');
      await expectRevert(claimEscrow.claimShares.staticCall(1, alice.address, ZERO), 'ZeroAddress');
      await expectRevert(claimEscrow.claimUSDC.staticCall(other.address, other.address), 'NothingToClaim');
      await expectRevert(claimEscrow.claimShares.staticCall(1, other.address, other.address), 'NothingToClaim');

      const aliceUsdcBefore = await usdc.balanceOf(alice.address);
      await claimEscrow.claimUSDC(alice.address, alice.address);
      expect(await usdc.balanceOf(alice.address) - aliceUsdcBefore).to.equal(e18(100));
      expect(await claimEscrow.totalUSDC()).to.equal(e18(50));
      await expectRevert(claimEscrow.claimUSDC.staticCall(alice.address, alice.address), 'NothingToClaim');

      const aliceShareBefore = await shares[1].balanceOf(alice.address);
      await claimEscrow.claimShares(1, alice.address, alice.address);
      expect(await shares[1].balanceOf(alice.address) - aliceShareBefore).to.equal(e18(50));
      expect(await claimEscrow.totalShares(1)).to.equal(e18(25));
      await expectRevert(claimEscrow.claimShares.staticCall(1, alice.address, alice.address), 'NothingToClaim');

      // Bob's credits preserved
      expect(await claimEscrow.usdcCredit(bob.address)).to.equal(e18(50));
      expect(await claimEscrow.shareCredit(1, bob.address)).to.equal(e18(25));
    });
  });
});
