import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Wallet, hexlify } from 'ethers';
import { wotsCommitment } from '../lib/wots.js';

const dst = path.resolve('demo/local-credentials.json');
if (fs.existsSync(dst)) {
  throw new Error(`Refusing to overwrite ${dst}. Back up your keys or delete it deliberately.`);
}
const keys = Array.from({ length: 8 }, (_, index) => {
  const seed = hexlify(randomBytes(32));
  return { index, seed, publicKeyHash: wotsCommitment(seed) };
});
const agent = Wallet.createRandom();
const vendor = Wallet.createRandom();
const attacker = Wallet.createRandom();
const credentials = {
  warning: 'DEMO TESTNET CREDENTIALS ONLY. NEVER FUND WITH REAL ASSETS. NEVER COMMIT OR UPLOAD.',
  version: 1,
  agentAddress: agent.address,
  agentPrivateKey: agent.privateKey,
  vendorAddress: vendor.address,
  attackerAddress: attacker.address,
  pqKeys: keys,
};
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, JSON.stringify(credentials, null, 2), { mode: 0o600 });
console.log('Generated TEST-ONLY credential file:', dst);
console.log('Agent address:', agent.address);
console.log('Vendor address:', vendor.address);
console.log('PQ commitment #0:', keys[0].publicKeyHash);
console.log('This private file is gitignored. Never put it in frontend/public or GitHub.');
