import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { hexlify, keccak256, toUtf8Bytes } from 'ethers';
import { signWots, wotsCommitment, verifyWotsOffchain, SIGNATURE_BYTES } from '../lib/wots.js';

test('Winternitz-like single-use signature signs exactly one message', () => {
  const seed = hexlify(randomBytes(32));
  const msg1 = keccak256(toUtf8Bytes('authorize $20 vendor payment'));
  const msg2 = keccak256(toUtf8Bytes('authorize $200 attacker payment'));
  const commitment = wotsCommitment(seed);
  const signature = signWots(seed, msg1);
  assert.equal((signature.length - 2) / 2, SIGNATURE_BYTES);
  assert.equal(verifyWotsOffchain(msg1, signature, commitment), true);
  assert.equal(verifyWotsOffchain(msg2, signature, commitment), false);
  const broken = signature.slice(0, -2) + (signature.endsWith('00') ? '01' : '00');
  assert.equal(verifyWotsOffchain(msg1, broken, commitment), false);
});
