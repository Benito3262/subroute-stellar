export const STELLAR_NETWORK = "testnet" as const;
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const SOROBAN_RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER_TX = "https://stellar.expert/explorer/testnet/tx";
export const EXPLORER_CONTRACT = "https://stellar.expert/explorer/testnet/contract";
export const EXPLORER_ACCOUNT = "https://stellar.expert/explorer/testnet/account";

/** Deployed SubRoute router on Stellar Testnet (Protocol 30). */
export const CONTRACT_ID = "CBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNLPGN";

export const NATIVE_XLM_SAC = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const TESTNET_USDC_SAC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const TESTNET_USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export const DEPLOYER_ADDRESS = "GAEIE33S3QDBMGBQAU56N3CXJ3BFZGGB33LC4AQ4Y263MN7W7GZP5HOZ";
export const DEMO_PAYER_ADDRESS = "GC7GDGXDZTLHKMZHLSJNOYRQLF4QB75FTCI5KRKQFQBLULF6IJARDLKZ";

export const WASM_UPLOAD_TX = "2473aac0537892fd72d2a0d6495039d0ca22aadeb08a55663a4db4f340cb3d19";
export const CONTRACT_DEPLOY_TX = "9a5140886933392b97f19baa65fbfc8537f750f701bd3ba6618bcf79f74cab7d";

export const REGISTER_RULE_TXS = {
  atlasStudio: "996bf48910c98a6748f92462f266a31ecc897307e8434cafc0ffbf8dd22f7af6",
  atlasApi: "4a721c0661decd035a0192044fd9dfc0b7d08ae2f5ee9aa3f9e6ae253a88aba5",
  northwind: "fb00e7b4b2ab8d1a19ee9816c0902e0cc391f062fdf00b9aedef8110d1229897",
} as const;

export const SPLIT_TXS = {
  atlasStudio: "9521f89144840cc15d00c53488dd89a4fcf311c698cfa40b876e4e9b433216f4",
  northwind: "e18e37a5be091ae4470dccc9cfe177decc8849d8c5f6ba1e1bf0717fb4d15f7a",
} as const;

export const SAMPLE_ROUTES = [
  {
    tenantId: 1,
    ruleId: 1,
    muxedId: "4294967297",
    label: "Atlas Studio Revenue",
    muxedAddress: "WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAAAQAAAAAH25E",
    x402PriceStroops: "10000000",
    recipients: [
      { address: "GASQMNXIHEPOTBES3RE64WDERB4FNZF6H3AYIUD2QWHURPCFZSBTEWAW", bps: 7000, role: "primary" },
      { address: "GDRXN5OU7IEA7I4JDJT7PAHDF7AUYXNPUSLNRQDSWE4AQ2Z6354SWVF2", bps: 2000, role: "affiliate" },
      { address: "GDUGGFKD3WNRSC7KQZMLFRNKVK6VDJTUHFZMYWS5HPCWKVEZIGMYBQNX", bps: 1000, role: "treasury" },
    ],
  },
  {
    tenantId: 1,
    ruleId: 2,
    muxedId: "4294967298",
    label: "Atlas API Metering",
    muxedAddress: "WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAAAQAAAAAKLOE",
    x402PriceStroops: "5000000",
    recipients: [
      { address: "GASQMNXIHEPOTBES3RE64WDERB4FNZF6H3AYIUD2QWHURPCFZSBTEWAW", bps: 8500, role: "primary" },
      { address: "GDUGGFKD3WNRSC7KQZMLFRNKVK6VDJTUHFZMYWS5HPCWKVEZIGMYBQNX", bps: 1500, role: "treasury" },
    ],
  },
  {
    tenantId: 2,
    ruleId: 1,
    muxedId: "8589934593",
    label: "Northwind Marketplace",
    muxedAddress: "WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAABAAAAAAETTY",
    x402PriceStroops: "7500000",
    recipients: [
      { address: "GDXETYKE52Z3JCNYRHTUQOJYDP7ANT22MRGMJXQ4NWHASWBWWNK5GDEH", bps: 6000, role: "primary" },
      { address: "GBM5DY57UFHNXGW72KQLCDVWWDJURS4V6DPQ2THOGQGAS7ZVR5R2ZXSM", bps: 2500, role: "collaborator" },
      { address: "GCYGIOGQFXWPHONO4GZI3FAH5GZ27H3HGMAJNGFYTNTZPW52C2CINJSP", bps: 1500, role: "treasury" },
    ],
  },
] as const;

export function explorerTx(hash: string) {
  return `${EXPLORER_TX}/${hash}`;
}

export function explorerContract(id: string = CONTRACT_ID) {
  return `${EXPLORER_CONTRACT}/${id}`;
}

export function explorerAccount(id: string) {
  return `${EXPLORER_ACCOUNT}/${id}`;
}

export function stroopsToXlm(stroops: string | number | bigint): string {
  const value = Number(stroops) / 10_000_000;
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 7 });
}
