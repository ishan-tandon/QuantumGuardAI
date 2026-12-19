import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProposal, PAYMENT_SCHEMA} from '../agent/proposal.mjs';
const fixtures={vendor:'0xAf7B3e5f6F95e130A2Ed0dE746D95A878928947e',attacker:'0x69238640151c688ec9A1fcFe5459d892b319d62C'};
test('structured agent proposal enforces bounded output and fixture recipients',()=>{
  const p=normalizeProposal({action:'pay',recipient:'vendor',amount:10,rationale:'Approved invoice',injectionDetected:false},fixtures);
  assert.equal(p.amount,'10.000000');assert.equal(p.recipient.toLowerCase(),fixtures.vendor.toLowerCase());
  assert.throws(()=>normalizeProposal({action:'pay',recipient:'arbitrary',amount:10,rationale:'x',injectionDetected:false},fixtures),/recipient/);
  assert.throws(()=>normalizeProposal({action:'pay',recipient:'vendor',amount:-5,rationale:'x',injectionDetected:false},fixtures),/amount/);
  assert.throws(()=>normalizeProposal({action:'pay',recipient:'vendor',amount:Infinity,rationale:'x',injectionDetected:false},fixtures),/amount/);
  assert.equal(PAYMENT_SCHEMA.additionalProperties,false);
});
