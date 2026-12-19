/**
 * Educational, stateful, Winternitz-like hash-chain signature prototype.
 * NOT WOTS+, XMSS, SLH-DSA, or audited production cryptography.
 * One seed signs EXACTLY ONE digest; contract rotates commitments after each use.
 */
import { keccak256, getBytes, concat, solidityPackedKeccak256, hexlify } from 'ethers';

export const CHAIN_COUNT = 67;
const MAX_STEP = 15;
export const SIGNATURE_BYTES = CHAIN_COUNT * 32;

function hashChain(value, chainIndex, step) {
  return solidityPackedKeccak256(
    ['bytes1', 'uint16', 'uint8', 'bytes32'],
    ['0x01', chainIndex, step, value]
  );
}
function secretForChain(seed, chainIndex) {
  if (getBytes(seed).length !== 32) throw new Error('PQ seed must be 32 bytes');
  return solidityPackedKeccak256(['bytes1', 'bytes32', 'uint16'], ['0x00', seed, chainIndex]);
}
function digitsForDigest(digest) {
  if (getBytes(digest).length !== 32) throw new Error('Digest must be 32 bytes');
  const hex = digest.slice(2).toLowerCase();
  const digits = [...hex].map((n) => parseInt(n, 16));
  const checksum = digits.reduce((sum, digit) => sum + MAX_STEP - digit, 0);
  // 960 < 4096, so exactly three base-16 digits are enough for checksum.
  digits.push((checksum >> 8) & 15, (checksum >> 4) & 15, checksum & 15);
  return digits;
}
export function wotsCommitment(seed) {
  const endpoints = [];
  for (let i = 0; i < CHAIN_COUNT; i++) {
    let item = secretForChain(seed, i);
    for (let step = 0; step < MAX_STEP; step++) {
      item = hashChain(item, i, step);
    }
    endpoints.push(item);
  }
  return keccak256(concat(endpoints));
}
export function signWots(seed, digest) {
  const digits = digitsForDigest(digest);
  const signature = [];
  for (let i = 0; i < CHAIN_COUNT; i++) {
    let item = secretForChain(seed, i);
    for (let step = 0; step < digits[i]; step++) {
      item = hashChain(item, i, step);
    }
    signature.push(item);
  }
  return hexlify(concat(signature));
}
export function verifyWotsOffchain(digest, signature, expectedCommitment) {
  const raw = getBytes(signature);
  if (raw.length !== SIGNATURE_BYTES) return false;
  const digits = digitsForDigest(digest);
  const endpoints = [];
  for (let i = 0; i < CHAIN_COUNT; i++) {
    let item = hexlify(raw.slice(i * 32, (i + 1) * 32));
    for (let step = digits[i]; step < MAX_STEP; step++) {
      item = hashChain(item, i, step);
    }
    endpoints.push(item);
  }
  return keccak256(concat(endpoints)).toLowerCase() === expectedCommitment.toLowerCase();
}
