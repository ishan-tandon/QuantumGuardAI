import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { ethers } from 'ethers';
import { signWots, wotsCommitment } from '../lib/wots.js';

const RPC = 'http://127.0.0.1:8545';
let nodeProcess;
let provider;

async function waitForNode() {
  for (let attempt = 0; attempt < 70; attempt++) {
    try {
      const resp = await fetch(RPC, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'eth_chainId', params: [], id: 1 }),
        signal: AbortSignal.timeout(650),
      });
      if (resp.ok && (await resp.json()).result) return;
    } catch { /* retry */ }
    await delay(300);
  }
  throw new Error('Could not start local Hardhat node');
}

before(async () => {
  const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  nodeProcess = spawn(bin, ['hardhat', 'node'], {
    cwd: process.cwd(), shell: process.platform === 'win32', stdio: 'ignore',
  });
  await waitForNode();
  provider = new ethers.JsonRpcProvider(RPC);
});

after(async () => {
  if (nodeProcess) nodeProcess.kill();
  if (provider) provider.destroy();
});

test('contract enforces delegated payments and one-time PQ approvals', async (t) => {
  const owner = await provider.getSigner(0);
  const relayer = await provider.getSigner(1);
  const vendor = await provider.getSigner(2);
  const thief = await provider.getSigner(3);
  const agent = ethers.Wallet.createRandom();
  const seeds = Array.from({length: 5}, () => ethers.hexlify(randomBytes(32)));
  const pubs = seeds.map(wotsCommitment);
  const artifact = (name) => JSON.parse(readFileSync(`artifacts/contracts/${name}.sol/${name}.json`, 'utf8'));
  const deploy = async (name, args) => {
    const data = artifact(name);
    const instance = await new ethers.ContractFactory(data.abi, data.bytecode, owner).deploy(...args);
    await instance.waitForDeployment();
    return instance;
  };
  const token = await deploy('DemoUSD', []);
  const one = ethers.parseUnits('1', 6);
  const wallet = await deploy('QuantumGuardWallet', [
    await owner.getAddress(), agent.address, await token.getAddress(),
    await vendor.getAddress(), 25n * one, 100n * one, pubs[0],
  ]);
  await (await token.faucet()).wait();
  await (await token.transfer(await wallet.getAddress(), 250n * one)).wait();
  const signPayment = async (to, amount, nonce, deadline) => {
    const digest = await wallet.getPaymentDigest(to, amount, nonce, deadline);
    return agent.signMessage(ethers.getBytes(digest));
  };
  const latestDeadline = async () => BigInt((await provider.getBlock('latest')).timestamp + 3600);

  await t.test('allows agent-authorized vendor transfer and increments nonce', async () => {
    const to = await vendor.getAddress();
    const deadline = await latestDeadline();
    const signature = await signPayment(to, 10n * one, 0n, deadline);
    const receipt = await (await wallet.connect(relayer).executePayment(to, 10n * one, 0n, deadline, signature)).wait();
    assert.equal(await token.balanceOf(to), 10n * one);
    assert.equal(await wallet.paymentNonce(), 1n);
    console.log('Payment gas:', receipt.gasUsed.toString());
  });
  await t.test('blocks unauthorized payees', async () => {
    const to = await thief.getAddress();
    const deadline = await latestDeadline();
    const sig = await signPayment(to, one, 1n, deadline);
    await assert.rejects(wallet.executePayment.staticCall(to, one, 1n, deadline, sig), /RECIPIENT_NOT_ALLOWED/);
  });
  await t.test('blocks transfers above per-payment cap', async () => {
    const to = await vendor.getAddress();
    const deadline = await latestDeadline();
    const sig = await signPayment(to, 26n * one, 1n, deadline);
    await assert.rejects(wallet.executePayment.staticCall(to, 26n * one, 1n, deadline, sig), /OVER_PER_PAYMENT_LIMIT/);
  });
  await t.test('blocks expired and replayed payments', async () => {
    const to = await vendor.getAddress();
    const old = 10n;
    const sigExpired = await signPayment(to, one, 1n, old);
    await assert.rejects(wallet.executePayment.staticCall(to, one, 1n, old, sigExpired), /PAYMENT_EXPIRED/);
    const future = await latestDeadline();
    const sigReplay = await signPayment(to, one, 0n, future);
    await assert.rejects(wallet.executePayment.staticCall(to, one, 0n, future, sigReplay), /BAD_PAYMENT_NONCE/);
  });
  await t.test('high-risk payment cannot bypass owner approval by calling routine entrypoint', async () => {
    const to=await vendor.getAddress();const deadline=await latestDeadline();
    const nonce=await wallet.paymentNonce();const amount=20n*one;
    const agentSig=await signPayment(to,amount,nonce,deadline);
    await assert.rejects(wallet.executePayment.staticCall(to,amount,nonce,deadline,agentSig),/HUMAN_APPROVAL_REQUIRED/);
    await assert.rejects(wallet.executePaymentWithApproval.staticCall(to,amount,nonce,deadline,agentSig,'0x'),/HUMAN_APPROVAL_REQUIRED/);
    const approvalDigest=await wallet.getApprovalDigest(to,amount,nonce,deadline);
    const ownerSig=await owner.signMessage(ethers.getBytes(approvalDigest));
    const receipt=await (await wallet.executePaymentWithApproval(to,amount,nonce,deadline,agentSig,ownerSig)).wait();
    assert.equal(await wallet.paymentNonce(),nonce+1n);
    assert.equal(await token.balanceOf(to),30n*one);
    console.log('Owner-approved high-risk payment gas:',receipt.gasUsed.toString());
    await assert.rejects(wallet.executePaymentWithApproval.staticCall(to,amount,nonce,deadline,agentSig,ownerSig),/BAD_PAYMENT_NONCE/);
  });
  await t.test('owner classical signature alone cannot change privileged limits', async () => {
    const to = await vendor.getAddress();
    await assert.rejects(wallet.updatePolicy.staticCall(
      to, true, 1000n * one, 1000n * one, false, agent.address, pubs[1], '0x'
    ), /INVALID_PQ_SIGNATURE/);
  });
  await t.test('a valid single-use PQ signature authorizes policy update and key rotation', async () => {
    const to = await vendor.getAddress();
    const digest = await wallet.getPolicyDigest(to, true, 35n * one, 120n * one, false, agent.address, pubs[1]);
    const sig = signWots(seeds[0], digest);
    const tx = await wallet.updatePolicy(to, true, 35n * one, 120n * one, false, agent.address, pubs[1], sig);
    const receipt = await tx.wait();
    assert.equal(await wallet.maxPerPayment(), 35n * one);
    assert.equal(await wallet.pqPublicKeyHash(), pubs[1]);
    assert.equal(await wallet.pqNonce(), 1n);
    console.log('PQ policy update gas:', receipt.gasUsed.toString());
    await assert.rejects(wallet.updatePolicy.staticCall(
      to, true, 35n * one, 120n * one, false, agent.address, pubs[1], sig
    ), /BAD_NEXT_PQ_KEY/);
  });
  await t.test('newly modified digest is required; old signature cannot authorize modified parameters', async () => {
    const to = await vendor.getAddress();
    const digest = await wallet.getPolicyDigest(to, true, 40n * one, 150n * one, false, agent.address, pubs[2]);
    const sig = signWots(seeds[1], digest);
    await assert.rejects(wallet.updatePolicy.staticCall(
      to, true, 300n * one, 300n * one, false, agent.address, pubs[2], sig
    ), /INVALID_PQ_SIGNATURE/);
  });
  await t.test('PQ-only owner recovery works without old classical owner key', async () => {
    const nextOwner = await relayer.getAddress();
    const digest = await wallet.getRecoveryDigest(nextOwner, pubs[2]);
    const sig = signWots(seeds[1], digest);
    const receipt = await (await wallet.connect(thief).recoverOwner(nextOwner, pubs[2], sig)).wait();
    assert.equal(await wallet.owner(), nextOwner);
    assert.equal(await wallet.pqNonce(), 2n);
    console.log('PQ owner recovery gas:', receipt.gasUsed.toString());
  });
  await t.test('reused PQ signature after recovery is rejected', async () => {
    const nextOwner=await relayer.getAddress();
    const priorDigest=await wallet.getRecoveryDigest(nextOwner,pubs[3]);
    const reused=signWots(seeds[1],priorDigest);
    await assert.rejects(wallet.connect(thief).recoverOwner.staticCall(nextOwner,pubs[3],reused),/INVALID_PQ_SIGNATURE/);
  });
  await t.test('PQ agent rotation revokes old agent; emergency pause blocks even newly signed payments', async () => {
    const replacement=ethers.Wallet.createRandom();
    const recipient=await vendor.getAddress();
    const digest=await wallet.getPolicyDigest(recipient,true,35n*one,120n*one,true,replacement.address,pubs[3]);
    const sig=signWots(seeds[2],digest);
    await (await wallet.connect(relayer).updatePolicy(recipient,true,35n*one,120n*one,true,replacement.address,pubs[3],sig)).wait();
    assert.equal(await wallet.agent(),replacement.address);
    assert.equal(await wallet.paused(),true);
    const nonce=await wallet.paymentNonce();const deadline=await latestDeadline();
    const oldSig=await signPayment(recipient,one,nonce,deadline);
    await assert.rejects(wallet.executePayment.staticCall(recipient,one,nonce,deadline,oldSig),/PAUSED/);
    const restoreDigest=await wallet.getPolicyDigest(recipient,true,35n*one,120n*one,false,replacement.address,pubs[4]);
    const restoreSig=signWots(seeds[3],restoreDigest);
    await (await wallet.connect(relayer).updatePolicy(recipient,true,35n*one,120n*one,false,replacement.address,pubs[4],restoreSig)).wait();
    await assert.rejects(wallet.executePayment.staticCall(recipient,one,nonce,deadline,oldSig),/BAD_AGENT_SIGNATURE/);
    const newDigest=await wallet.getPaymentDigest(recipient,one,nonce,deadline);
    const newSig=await replacement.signMessage(ethers.getBytes(newDigest));
    await (await wallet.executePayment(recipient,one,nonce,deadline,newSig)).wait();
  });
});
