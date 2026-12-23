# SubRoute

**Live app (Vercel):** [https://subroute-pay.vercel.app](https://subroute-pay.vercel.app)

Single-contract multi-tenant revenue and x402 split router for **Stellar Hacks: Full Orbit 2026**.

SubRoute connects two Protocol 30 headline releases:

1. **CAP-0084 muxed contract addresses (`W...`)** — a 64-bit `(tenant_id, rule_id)` is packed into one Soroban router address, so a single contract can serve unlimited merchants and split rules.
2. **x402 HTTP 402 payments** — a paywalled API returns a real `402 Payment Required` challenge targeting a tenant `W...` route. Settlement invokes the router, which atomically splits the payment in one Testnet ledger close.

## Who it is for

SubRoute is built for merchants, marketplaces, creator platforms and API providers on Stellar that need to split incoming payments across several parties, such as a platform fee, a collaborator share and a partner cut. Instead of deploying one contract per merchant, they register a split rule on the shared router and receive a dedicated `W...` route. AI agents and paid APIs can pay that route through the x402 flow, and the payment is divided automatically in the same transaction.

## Live Testnet deployment

| Item | Value |
| --- | --- |
| Network | Stellar Testnet |
| RPC | `https://soroban-testnet.stellar.org` |
| Contract ID | `CBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNLPGN` |
| Native XLM SAC | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| Explorer | [contract](https://stellar.expert/explorer/testnet/contract/CBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNLPGN) |

### Verified transactions

| Step | Hash |
| --- | --- |
| WASM upload | [`2473aac0537892fd72d2a0d6495039d0ca22aadeb08a55663a4db4f340cb3d19`](https://stellar.expert/explorer/testnet/tx/2473aac0537892fd72d2a0d6495039d0ca22aadeb08a55663a4db4f340cb3d19) |
| Contract deploy | [`9a5140886933392b97f19baa65fbfc8537f750f701bd3ba6618bcf79f74cab7d`](https://stellar.expert/explorer/testnet/tx/9a5140886933392b97f19baa65fbfc8537f750f701bd3ba6618bcf79f74cab7d) |
| Register Atlas Studio Revenue | [`996bf48910c98a6748f92462f266a31ecc897307e8434cafc0ffbf8dd22f7af6`](https://stellar.expert/explorer/testnet/tx/996bf48910c98a6748f92462f266a31ecc897307e8434cafc0ffbf8dd22f7af6) |
| Register Atlas API Metering | [`4a721c0661decd035a0192044fd9dfc0b7d08ae2f5ee9aa3f9e6ae253a88aba5`](https://stellar.expert/explorer/testnet/tx/4a721c0661decd035a0192044fd9dfc0b7d08ae2f5ee9aa3f9e6ae253a88aba5) |
| Register Northwind Marketplace | [`fb00e7b4b2ab8d1a19ee9816c0902e0cc391f062fdf00b9aedef8110d1229897`](https://stellar.expert/explorer/testnet/tx/fb00e7b4b2ab8d1a19ee9816c0902e0cc391f062fdf00b9aedef8110d1229897) |
| Split 25 XLM · Atlas Studio | [`9521f89144840cc15d00c53488dd89a4fcf311c698cfa40b876e4e9b433216f4`](https://stellar.expert/explorer/testnet/tx/9521f89144840cc15d00c53488dd89a4fcf311c698cfa40b876e4e9b433216f4) |
| Split 10 XLM · Northwind | [`e18e37a5be091ae4470dccc9cfe177decc8849d8c5f6ba1e1bf0717fb4d15f7a`](https://stellar.expert/explorer/testnet/tx/e18e37a5be091ae4470dccc9cfe177decc8849d8c5f6ba1e1bf0717fb4d15f7a) |
| Sandbox x402 settlement | [`0a4bb5fa2b865bc0bc4258bba7acf880e2d67bd548b1afb7e386215eaa946242`](https://stellar.expert/explorer/testnet/tx/0a4bb5fa2b865bc0bc4258bba7acf880e2d67bd548b1afb7e386215eaa946242) |

### Sample `W...` routes

| Label | tenant / rule | muxed ID | Address |
| --- | --- | --- | --- |
| Atlas Studio Revenue | 1 / 1 | `4294967297` | `WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAAAQAAAAAH25E` |
| Atlas API Metering | 1 / 2 | `4294967298` | `WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAAAQAAAAAKLOE` |
| Northwind Marketplace | 2 / 1 | `8589934593` | `WBIFXCEDTKWB2YDWRZ2NR3G6C4CCTRWEZ5EPKCS7RCU2HVCNP6BNKAAAAABAAAAAAETTY` |

Muxed ID packing:

```text
muxed_id = (tenant_id << 32) | rule_id
```

## Architecture

```text
Browser / agent
    │
    ├─ Next.js app (Overview, Routes, Inspector, x402, Profile)
    │     ├─ GET  /api/routes, /api/splits     live Soroban reads + cache fallback
    │     ├─ POST /api/sandbox/fund            Friendbot sandbox wallet
    │     ├─ POST /api/sandbox/execute         1-click Testnet split / register
    │     └─ GET/POST /api/x402/market-feed    HTTP 402 → settle → 200
    │
    └─ CAP-0084 codec
          W... = base32(0xb0 || contract_id || muxed_id || CRC16-XMODEM)

Stellar Testnet
    └─ subroute-router (one C... contract)
          register_rule / update_rule / route_payment
          get_rule / get_stats / list_rules / list_recent_splits
```

`route_payment` pulls the SAC token from the payer, distributes exact pro-rata shares, and sends rounding dust to the primary recipient so the distributed total always equals the paid amount.

## CAP-0084 and x402

A `W...` strkey is the SEP-23 encoding of:

- version byte `0xb0`
- 32-byte contract ID
- 8-byte big-endian muxed ID
- CRC16-XMODEM checksum

The x402 challenge uses scheme `exact` on `stellar:testnet`. `payTo` is the tenant `W...` route. After a verified Testnet transaction hash is submitted, the API returns `200 OK`, the unlocked payload, the split receipt, and a Stellar Expert link.

## App pages

1. `/` — live protocol stats, featured routes, recent settlements
2. `/routes` — split-rule builder, bps allocator, `W...` preview, register on Testnet
3. `/inspector` — CAP-0084 decoder and 64-bit bit layout
4. `/x402` — HTTP 402 playground with 1-click Testnet pay-and-split
5. `/profile` — Varial/Freighter popup connect plus Friendbot sandbox wallet

## How to run

The quickest way to try SubRoute is the live app at [https://subroute-pay.vercel.app](https://subroute-pay.vercel.app). Click **Sandbox wallet** and then **Pay & split on Testnet** to settle a real Testnet split without installing a browser extension.

To run it locally:

Requirements: Node 22+, Rust 1.91+, `wasm32v1-none`, Stellar CLI 30+.

```bash
# Contract
cargo test --manifest-path contracts/subroute-router/Cargo.toml
stellar contract build

# App
npm install
npm run test:strkey
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then click **Sandbox wallet** and **Pay & split on Testnet**.

Environment variables: none are required. The app talks to the public Stellar Testnet RPC and uses the contract ID and sample routes committed in `src/lib/stellar-config.ts`.

Notes on the current build: the Overview reads live from the Testnet contract and only falls back to a cached snapshot of the verified on-chain state if the RPC is unreachable. The one-click sandbox wallet keeps its Friendbot-funded Testnet key in an HTTP-only cookie so the demo can sign Testnet transactions on the server; it is for Testnet demonstration only.

## Redeploy the contract

```bash
stellar keys generate subroute-deployer --network testnet --fund
stellar contract build
stellar contract deploy \
  --wasm target/wasm32v1-none/release/subroute_router.wasm \
  --source-account subroute-deployer \
  --network testnet
```

If you deploy a new instance, update `CONTRACT_ID` and the sample `W...` addresses in `src/lib/stellar-config.ts`.

## Project layout

```text
contracts/subroute-router/   Soroban router + unit tests
src/app/                     Next.js pages and API routes
src/lib/muxed.ts             CAP-0084 W... codec
src/lib/stellar-config.ts    Testnet IDs and verified tx hashes
```
