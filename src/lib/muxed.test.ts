import assert from "node:assert/strict";
import test from "node:test";
import { encodeMuxedContractAddress, StrKey } from "@stellar/stellar-sdk";
import {
  decodeMuxedContract,
  encodeMuxedContract,
  isValidMuxedContract,
  packMuxedId,
  unpackMuxedId,
} from "./muxed";

const SEP23_CONTRACT = "CA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJUWDA";
const SEP23_MUXED = "WA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJUAAAAAAAAAAAAAWWC";
const LIVE_CONTRACT = "CBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNLPGN";

test("SEP-23 muxed contract vector round-trips", () => {
  const encoded = encodeMuxedContract(SEP23_CONTRACT, 0n);
  assert.equal(encoded, SEP23_MUXED);
  const decoded = decodeMuxedContract(SEP23_MUXED);
  assert.equal(decoded.contractId, SEP23_CONTRACT);
  assert.equal(decoded.muxedId, 0n);
  assert.equal(decoded.tenantId, 0);
  assert.equal(decoded.ruleId, 0);
  assert.equal(decoded.checksumValid, true);
});

test("packs tenant_id and rule_id into a 64-bit muxed id", () => {
  const muxed = packMuxedId(1, 2);
  assert.equal(muxed, (1n << 32n) | 2n);
  assert.deepEqual(unpackMuxedId(muxed), { tenantId: 1, ruleId: 2 });
  assert.deepEqual(unpackMuxedId(packMuxedId(0xffffffff, 0xffffffff)), {
    tenantId: 0xffffffff,
    ruleId: 0xffffffff,
  });
});

test("live SubRoute routes encode and decode", () => {
  const routes = [
    { tenantId: 1, ruleId: 1 },
    { tenantId: 1, ruleId: 2 },
    { tenantId: 2, ruleId: 1 },
  ];
  for (const route of routes) {
    const muxedId = packMuxedId(route.tenantId, route.ruleId);
    const encoded = encodeMuxedContract(LIVE_CONTRACT, muxedId);
    const sdk = encodeMuxedContractAddress(LIVE_CONTRACT, muxedId.toString());
    assert.equal(encoded, sdk);
    assert.equal(StrKey.isValidMuxedContract(encoded), true);
    const decoded = decodeMuxedContract(encoded);
    assert.equal(decoded.contractId, LIVE_CONTRACT);
    assert.equal(decoded.muxedId, muxedId);
    assert.equal(decoded.tenantId, route.tenantId);
    assert.equal(decoded.ruleId, route.ruleId);
  }
});

test("rejects truncated or tampered W addresses", () => {
  assert.equal(isValidMuxedContract(SEP23_MUXED), true);
  assert.equal(isValidMuxedContract(SEP23_MUXED.slice(0, -1) + "A"), false);
  assert.equal(isValidMuxedContract(SEP23_CONTRACT), false);
  assert.throws(() => decodeMuxedContract("WINVALID"));
});
