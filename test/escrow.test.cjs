const { expect } = require('chai');
const { ethers, network } = require('hardhat');
const path = require('path');

const ART = path.join(__dirname, '..', 'supabase', 'functions', 'avalanche', 'contracts');
const load = (name) => require(path.join(ART, `${name}.json`));

async function deploy(name, signer, ...args) {
  const a = load(name);
  const f = new ethers.ContractFactory(a.abi, a.bytecode, signer);
  const c = await f.deploy(...args);
  await c.waitForDeployment();
  return c;
}

const usdc = (n) => ethers.parseUnits(String(n), 6);
const WINDOW = 3600;
const Status = { Pending: 0n, Approved: 1n, Vetoed: 2n, Released: 3n };

async function increase(seconds) {
  await network.provider.send('evm_increaseTime', [seconds]);
  await network.provider.send('evm_mine');
}

describe('AgenticMilestoneEscrow v2', () => {
  let owner, agent, guardian, developer, investor, stranger, token, escrow;

  beforeEach(async () => {
    [owner, agent, guardian, developer, investor, stranger] = await ethers.getSigners();
    token = await deploy('MockUSDC', owner);
    escrow = await deploy(
      'AgenticMilestoneEscrow', owner,
      await token.getAddress(), developer.address, agent.address, guardian.address, WINDOW,
    );
    await escrow.addMilestone(usdc(1000));
    await escrow.addMilestone(usdc(2000));
    await token.mint(investor.address, usdc(5000));
    await token.connect(investor).approve(await escrow.getAddress(), usdc(5000));
    await escrow.connect(investor).depositFunds(usdc(3000));
  });

  it('tracks schedule and deposits', async () => {
    expect(await escrow.milestoneCount()).to.equal(2n);
    expect(await escrow.totalScheduled()).to.equal(usdc(3000));
    expect(await escrow.totalDeposited()).to.equal(usdc(3000));
  });

  it('only owner can add milestones', async () => {
    await expect(escrow.connect(stranger).addMilestone(usdc(1))).to.be.revertedWith('Escrow: not owner');
  });

  it('only the agent can approve, and a proof is required', async () => {
    await expect(escrow.connect(stranger).approveMilestone(0, 'ipfs://x')).to.be.revertedWith('Escrow: not authorized agent');
    await expect(escrow.connect(agent).approveMilestone(0, '')).to.be.revertedWith('Escrow: proof required');
  });

  it('enforces milestone order', async () => {
    await expect(escrow.connect(agent).approveMilestone(1, 'ipfs://m2')).to.be.revertedWith('Escrow: previous milestone open');
  });

  it('holds funds during the challenge window, then releases 97/3', async () => {
    await escrow.connect(agent).approveMilestone(0, 'ipfs://m1');
    await expect(escrow.connect(stranger).finalizeMilestone(0)).to.be.revertedWith('Escrow: challenge window open');

    await increase(WINDOW);
    const feeBefore = await token.balanceOf(owner.address);
    await expect(escrow.connect(stranger).finalizeMilestone(0))
      .to.emit(escrow, 'MilestoneReleased')
      .withArgs(0n, developer.address, usdc(1000), usdc(30), usdc(970), 'ipfs://m1');

    expect(await token.balanceOf(developer.address)).to.equal(usdc(970));
    expect((await token.balanceOf(owner.address)) - feeBefore).to.equal(usdc(30));
    expect(await escrow.totalReleased()).to.equal(usdc(1000));
    const m = await escrow.getMilestone(0);
    expect(m.status).to.equal(Status.Released);
    expect(await escrow.nextOpenMilestone()).to.equal(1n);
  });

  it('cannot release the same milestone twice', async () => {
    await escrow.connect(agent).approveMilestone(0, 'ipfs://m1');
    await increase(WINDOW);
    await escrow.finalizeMilestone(0);
    await expect(escrow.finalizeMilestone(0)).to.be.revertedWith('Escrow: not approved');
  });

  it('guardian veto blocks release; owner reset allows re-audit', async () => {
    await escrow.connect(agent).approveMilestone(0, 'ipfs://bad');
    await expect(escrow.connect(stranger).vetoMilestone(0, 'x')).to.be.revertedWith('Escrow: not guardian');
    await expect(escrow.connect(guardian).vetoMilestone(0, 'Inspector cert forged'))
      .to.emit(escrow, 'MilestoneVetoed');
    await increase(WINDOW);
    await expect(escrow.finalizeMilestone(0)).to.be.revertedWith('Escrow: not approved');

    await escrow.resetMilestone(0);
    expect((await escrow.getMilestone(0)).status).to.equal(Status.Pending);
    await escrow.connect(agent).approveMilestone(0, 'ipfs://good');
    await increase(WINDOW);
    await escrow.finalizeMilestone(0);
    expect(await token.balanceOf(developer.address)).to.equal(usdc(970));
  });

  it('veto is not possible after the window closes', async () => {
    await escrow.connect(agent).approveMilestone(0, 'ipfs://m1');
    await increase(WINDOW + 1);
    await expect(escrow.connect(guardian).vetoMilestone(0, 'late')).to.be.revertedWith('Escrow: window closed');
  });

  it('pause stops approve and finalize', async () => {
    await escrow.connect(guardian).setPaused(true);
    await expect(escrow.connect(agent).approveMilestone(0, 'ipfs://m1')).to.be.revertedWith('Escrow: paused');
    await escrow.connect(guardian).setPaused(false);
    await escrow.connect(agent).approveMilestone(0, 'ipfs://m1');
    await escrow.connect(guardian).setPaused(true);
    await increase(WINDOW);
    await expect(escrow.finalizeMilestone(0)).to.be.revertedWith('Escrow: paused');
  });

  it('refuses to release more than it holds', async () => {
    const e2 = await deploy('AgenticMilestoneEscrow', owner,
      await token.getAddress(), developer.address, agent.address, guardian.address, 0);
    await e2.addMilestone(usdc(10));
    await e2.connect(agent).approveMilestone(0, 'ipfs://m1');
    await expect(e2.finalizeMilestone(0)).to.be.revertedWith('Escrow: insufficient balance');
  });

  it('owner alone cannot redirect funds (developer/agent/guardian changes need the guardian)', async () => {
    await expect(escrow.connect(owner).vetoMilestone(0, 'x')).to.be.revertedWith('Escrow: not guardian');
    await expect(escrow.connect(owner).transferGuardian(owner.address)).to.be.revertedWith('Escrow: not guardian');
    await escrow.connect(owner).proposeDeveloper(stranger.address);
    expect(await escrow.developer()).to.equal(developer.address);
    await expect(escrow.connect(owner).confirmDeveloper()).to.be.revertedWith('Escrow: not guardian');
    await escrow.connect(owner).proposeAgent(owner.address);
    await expect(escrow.connect(owner).confirmAgent()).to.be.revertedWith('Escrow: not guardian');

    await escrow.connect(guardian).confirmDeveloper();
    expect(await escrow.developer()).to.equal(stranger.address);
  });

  it('owner can pause but only the guardian can unpause', async () => {
    await escrow.connect(owner).setPaused(true);
    await expect(escrow.connect(owner).setPaused(false)).to.be.revertedWith('Escrow: not guardian');
    await escrow.connect(guardian).setPaused(false);
    expect(await escrow.paused()).to.equal(false);
  });

  it('records who was paid for each milestone', async () => {
    await escrow.connect(agent).approveMilestone(0, 'ipfs://m1');
    await increase(WINDOW);
    await escrow.finalizeMilestone(0);
    expect(await escrow.paidTo(0)).to.equal(developer.address);
    expect(await escrow.paidTo(1)).to.equal(ethers.ZeroAddress);
  });

  it('rejects an over-long challenge window', async () => {
    const a = load('AgenticMilestoneEscrow');
    const f = new ethers.ContractFactory(a.abi, a.bytecode, owner);
    await expect(f.deploy(await token.getAddress(), developer.address, agent.address, guardian.address, 31 * 86400))
      .to.be.reverted;
  });
});
