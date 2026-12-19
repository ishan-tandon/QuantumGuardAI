import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { ethers } from 'ethers';

const credsPath = path.resolve('demo/local-credentials.json');
if (!fs.existsSync(credsPath)) throw new Error('Run npm run setup before deployment');
const creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:8545');
const network = await provider.getNetwork();
const chainId = Number(network.chainId);
let deployer;
if (process.env.DEPLOYER_PRIVATE_KEY) {
  deployer = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
} else if (chainId === 31337) {
  deployer = await provider.getSigner(0);
} else {
  throw new Error('A dedicated testnet DEPLOYER_PRIVATE_KEY is required outside local Hardhat');
}
console.log('Network chain ID:', chainId, 'Owner:', await deployer.getAddress());
const artifact = (contract) => JSON.parse(fs.readFileSync(
  path.resolve(`artifacts/contracts/${contract}.sol/${contract}.json`), 'utf8'));
const deploy = async (contract, args) => {
  const { abi, bytecode } = artifact(contract);
  const instance = await new ethers.ContractFactory(abi, bytecode, deployer).deploy(...args);
  await instance.waitForDeployment();
  console.log(contract, await instance.getAddress());
  return instance;
};
const token = await deploy('DemoUSD', []);
const wallet = await deploy('QuantumGuardWallet', [
  await deployer.getAddress(), creds.agentAddress, await token.getAddress(),
  creds.vendorAddress, ethers.parseUnits('25', 6), ethers.parseUnits('100', 6),
  creds.pqKeys[0].publicKeyHash,
]);
console.log('Seeding wallet with 250 DEMO (valueless test token)...');
await (await token.faucet()).wait();
await (await token.transfer(await wallet.getAddress(), ethers.parseUnits('250', 6))).wait();
const deployment = {
  chainId,
  ownerAddress: await deployer.getAddress(),
  agentAddress: creds.agentAddress,
  vendorAddress: creds.vendorAddress,
  tokenAddress: await token.getAddress(),
  walletAddress: await wallet.getAddress(),
  deployedAt: new Date().toISOString(),
};
fs.mkdirSync(path.resolve('frontend/public'), { recursive: true });
fs.writeFileSync(path.resolve('frontend/public/deployment.json'), JSON.stringify(deployment, null, 2));
fs.writeFileSync(path.resolve('demo/deployment.json'), JSON.stringify(deployment, null, 2));
console.log('Wrote PUBLIC contract addresses to frontend/public/deployment.json');
console.log('Keep demo/local-credentials.json PRIVATE and upload it into the UI only via its local file picker.');
