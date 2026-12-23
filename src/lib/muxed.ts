/**
 * CAP-0084 / SEP-23 muxed contract (`W...`) strkey codec.
 *
 * Payload: [version 0xb0][32-byte contract id][8-byte big-endian mux id][CRC16-XMODEM LE]
 * Base32 (RFC 4648, no padding) yields a 69-character `W...` address.
 */

const VERSION_MUXED_CONTRACT = 0xb0; // 22 << 3
const VERSION_CONTRACT = 0x10; // 2 << 3
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export type DecodedMuxedContract = {
  contractId: string;
  muxedId: bigint;
  tenantId: number;
  ruleId: number;
  checksumValid: boolean;
  payloadHex: string;
  versionByte: number;
};

export function packMuxedId(tenantId: number, ruleId: number): bigint {
  if (!Number.isInteger(tenantId) || tenantId < 0 || tenantId > 0xffffffff) {
    throw new Error("tenant_id must be a u32");
  }
  if (!Number.isInteger(ruleId) || ruleId < 0 || ruleId > 0xffffffff) {
    throw new Error("rule_id must be a u32");
  }
  return (BigInt(tenantId) << BigInt(32)) | BigInt(ruleId);
}

export function unpackMuxedId(muxedId: bigint | string | number): {
  tenantId: number;
  ruleId: number;
} {
  const id = BigInt(muxedId);
  if (id < BigInt(0) || id > BigInt("0xffffffffffffffff")) {
    throw new Error("muxed_id must be a u64");
  }
  return {
    tenantId: Number(id >> BigInt(32)),
    ruleId: Number(id & BigInt(0xffffffff)),
  };
}

export function encodeMuxedContract(contractId: string, muxedId: bigint | string | number): string {
  const contractBytes = decodeContractId(contractId);
  const id = BigInt(muxedId);
  if (id < BigInt(0) || id > BigInt("0xffffffffffffffff")) {
    throw new Error("muxed_id must be a u64");
  }
  const payload = new Uint8Array(40);
  payload.set(contractBytes, 0);
  writeU64BE(payload, 32, id);
  return encodeStrkey(VERSION_MUXED_CONTRACT, payload);
}

export function decodeMuxedContract(address: string): DecodedMuxedContract {
  const raw = decodeBase32(address);
  if (raw.length !== 43) {
    throw new Error("Muxed contract strkey must decode to 43 bytes");
  }
  const versionByte = raw[0];
  if (versionByte !== VERSION_MUXED_CONTRACT) {
    throw new Error("Not a muxed contract strkey");
  }
  const body = raw.subarray(0, 41);
  const checksum = raw[41] | (raw[42] << 8);
  const expected = crc16Xmodem(body);
  if (checksum !== expected) {
    throw new Error("Invalid strkey checksum");
  }
  const reencoded = encodeBase32(raw);
  if (reencoded !== address) {
    throw new Error("Non-canonical strkey encoding");
  }

  const contractBytes = raw.subarray(1, 33);
  const muxedId = readU64BE(raw, 33);
  const { tenantId, ruleId } = unpackMuxedId(muxedId);
  return {
    contractId: encodeStrkey(VERSION_CONTRACT, contractBytes),
    muxedId,
    tenantId,
    ruleId,
    checksumValid: true,
    payloadHex: bytesToHex(raw.subarray(1, 41)),
    versionByte,
  };
}

export function isValidMuxedContract(address: string): boolean {
  try {
    decodeMuxedContract(address);
    return true;
  } catch {
    return false;
  }
}

export function decodeContractId(contractId: string): Uint8Array {
  const raw = decodeBase32(contractId);
  if (raw.length !== 35) {
    throw new Error("Contract strkey must decode to 35 bytes");
  }
  if (raw[0] !== VERSION_CONTRACT) {
    throw new Error("Not a contract strkey");
  }
  const checksum = raw[33] | (raw[34] << 8);
  if (checksum !== crc16Xmodem(raw.subarray(0, 33))) {
    throw new Error("Invalid contract checksum");
  }
  if (encodeBase32(raw) !== contractId) {
    throw new Error("Non-canonical contract strkey");
  }
  return raw.subarray(1, 33);
}

export function crc16Xmodem(data: Uint8Array): number {
  let crc = 0x0000;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function encodeStrkey(version: number, payload: Uint8Array): string {
  const body = new Uint8Array(1 + payload.length);
  body[0] = version;
  body.set(payload, 1);
  const crc = crc16Xmodem(body);
  const out = new Uint8Array(body.length + 2);
  out.set(body, 0);
  out[body.length] = crc & 0xff;
  out[body.length + 1] = (crc >> 8) & 0xff;
  return encodeBase32(out);
}

function encodeBase32(data: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Uint8Array {
  if (!/^[A-Z2-7]+$/.test(input)) {
    throw new Error("Invalid base32 alphabet");
  }
  if ([1, 3, 6].includes(input.length % 8)) {
    throw new Error("Invalid base32 length");
  }
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of input) {
    const idx = BASE32_ALPHABET.indexOf(char);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (bits > 0 && (value & ((1 << bits) - 1)) !== 0) {
    throw new Error("Non-zero unused base32 bits");
  }
  return Uint8Array.from(bytes);
}

function writeU64BE(target: Uint8Array, offset: number, value: bigint) {
  for (let i = 7; i >= 0; i--) {
    target[offset + i] = Number(value & BigInt(0xff));
    value >>= 8n;
  }
}

function readU64BE(source: Uint8Array, offset: number): bigint {
  let value = BigInt(0);
  for (let i = 0; i < 8; i++) {
    value = (value << 8n) | BigInt(source[offset + i]);
  }
  return value;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
