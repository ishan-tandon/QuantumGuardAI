import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {encryptCredentials, decryptCredentials, validateBackupEnvelope} from '../frontend/src/pqVault.js';

if(!globalThis.crypto)globalThis.crypto=webcrypto;
if(!globalThis.btoa)globalThis.btoa=(s)=>Buffer.from(s,'binary').toString('base64');
if(!globalThis.atob)globalThis.atob=(s)=>Buffer.from(s,'base64').toString('binary');

const password='correct horse battery staple in a demo';
const credentials={pqKeys:[{index:0,seed:'private-demo-seed'}],agentPrivateKey:'TEST ONLY'};

test('PQ credential backup encrypts and decrypts with valid password', async()=>{
  const backup=await encryptCredentials(credentials,password);
  assert.equal(validateBackupEnvelope(backup),true);
  assert.notEqual(JSON.stringify(backup).includes('private-demo-seed'),true);
  assert.deepEqual(await decryptCredentials(backup,password),credentials);
});
test('PQ encrypted backup rejects wrong password and tampering', async()=>{
  const backup=await encryptCredentials(credentials,password);
  await assert.rejects(decryptCredentials(backup,'incorrect password'),/Wrong password/);
  const tampered={...backup,iv:backup.iv.replace(/./,'Z')};
  await assert.rejects(decryptCredentials(tampered,password),/Wrong password/);
});
test('PQ backups use distinct random salts and IVs', async()=>{
  const a=await encryptCredentials(credentials,password);
  const b=await encryptCredentials(credentials,password);
  assert.notEqual(a.salt,b.salt);assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);
});
test('PQ backup rejects a short passphrase and unsupported envelope',async()=>{
  await assert.rejects(encryptCredentials(credentials,'short'),/12 characters/);
  assert.equal(validateBackupEnvelope({format:'QuantumGuard-AES256GCM-Backup',version:2}),false);
});
