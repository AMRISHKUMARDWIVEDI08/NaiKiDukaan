<div align="center">

<img src="public/images/nukkad-banner-1280.webp" alt="NaiKiDukaan (नाई की दुकान): Sasta, Sukoon aur Style. A village barber shop under a banyan tree." width="100%" />

# NaiKiDukaan (नाई की दुकान)

**A village-style barber shop on Arc Testnet. Pick a service, book a time, pay in USDC.**

[Live website](https://naikidukaan.vercel.app/) · [Deployment and contract notes](docs/DEPLOYMENT.md)

Built with [Arc Studio](https://studio.arc.io)

</div>

> **Testnet demo.** NaiKiDukaan runs on Arc Testnet with test USDC that has no real value. Do not send real funds to it.

---

## What it is

NaiKiDukaan is a mobile-first web app for a barber shop. Customers browse the shop's services, add them to a cart, choose an appointment date and time, and pay with USDC from their own wallet. The shop owner can watch the shop wallet and a small treasury contract on a Treasury tab.

Live site: <https://naikidukaan.vercel.app/>

## For shop owners

- Customers pay straight into your shop wallet. The app never holds customer funds.
- The shop wallet is set in one place (`VITE_BARBER_WALLET_ADDRESS`, see [Environment variables](#environment-variables)). It is a public address, never a private key.
- The **Treasury** tab shows live USDC balances and transfer history for the shop wallet and the treasury contract, read from public Arc Testnet data.
- The home page has a "Scan and Pay" QR card showing the shop wallet. Payments made by scanning are plain wallet transfers. They are **not** linked to a booking.
- Bookings are **not** sent to the shop. There is no merchant dashboard or confirmation step yet (see [Current limitations](#current-limitations)).

## Features

- **14 services** in three groups (core, desi and combos), each with its own artwork, price in USDC and description.
- **Cart and booking form:** customer name, appointment date and time.
- **USDC payment on Arc Testnet** with a direct ERC-20 `transfer()` to the shop wallet. A payment is shown as confirmed only after the transaction receipt succeeds and a matching USDC `Transfer` log (payer, shop wallet, amount) is found.
- **My Bookings** screen with a booking reference and a payment receipt link for verified payments.
- **Downloadable receipts:** after a payment is verified, the success screen and each paid booking offer "Download PDF" and "Save as JPEG". The receipt shows the booking reference, customer, services, appointment, amount in USDC, "Payment verified", Arc Testnet, the full transaction hash with an Arc Explorer link, and the payment time (India time). Pending and failed bookings get no receipt. A receipt proves payment only; it says the appointment is awaiting shop confirmation.
- **Treasury** screen with live balances, transfer history and charts.
- **Six languages:** English, Hindi, Punjabi, Bengali, Tamil and Telugu.
- **Background music** with an ON/OFF button (your choice is remembered in the browser) and a separate volume knob.
- **Wallets:** Brave Wallet and other browser wallets, plus WalletConnect wallets through Reown AppKit.

## How bookings and payments work today

1. The customer connects a wallet and the app asks it to use Arc Testnet.
2. The customer builds a cart and enters a name, date and time.
3. A booking record is created in **this browser's `localStorage`** with the status `pending`.
4. The customer confirms a USDC transfer in their wallet.
5. After the receipt and `Transfer` log are verified in the browser, the booking becomes `paid`. If the payment fails or the sheet is closed before verification, the booking becomes `failed`.

Booking statuses that exist in the code: `pending`, `paid`, `failed`.

### Not implemented yet

These are **planned or not built**. Do not rely on them:

- A backend or database for bookings.
- Customer accounts or sign-in. Bookings are not tied to an authenticated user.
- Viewing bookings across devices.
- Slot availability or protection against double booking.
- A merchant dashboard, "Pending confirmations" list, or confirm and decline actions.
- Statuses such as "Awaiting shop confirmation", "Confirmed" or "Declined".
- Refunds, in the app or through the smart contract.

## Tech stack

- React 18, TypeScript and Vite
- Tailwind CSS, Framer Motion, Lucide icons
- wagmi v2, viem v2, TanStack Query
- Reown AppKit (with the wagmi adapter) for wallet connection, plus ConnectKit
- Sonner for toasts, `qrcode` for the QR card
- Solidity 0.8.28 and OpenZeppelin Contracts 5.1.0 for the treasury contract
- Bun for package management and scripts

## Project structure

```
.
├── src/
│   ├── App.tsx                 App shell and tab routing
│   ├── config.ts               Reown AppKit and wagmi setup, Arc Testnet chain
│   ├── components/             Screens and UI (Home, Services, Cart,
│   │                           PaymentSheet, Bookings, Treasury, Header, ...)
│   ├── data/services.ts        The 14 services and USDC prices
│   └── lib/
│       ├── bookings.ts         Booking storage (browser localStorage)
│       ├── merchant.ts         Shop wallet address
│       ├── treasury.ts         Treasury reads (balances, transfers)
│       ├── bgAudio.ts          Background music player
│       └── i18n.ts             Translations
├── public/
│   ├── images/                 Banner and service artwork
│   └── audio/                  Background music file
├── contracts/
│   ├── NaiKiDukaanTreasury.sol Treasury contract source
│   ├── contract-metadata/      Arc Studio deployment record
│   └── script/                 CREATE2 factory and deploy script (templates)
├── scripts/                    Deploy helper scripts from Arc Studio
├── docs/DEPLOYMENT.md          Hosting and contract deployment notes
├── foundry.toml                Local Solidity compile settings
└── netlify.toml                Netlify settings (not used by the live site)
```

## Getting started

You need [Bun](https://bun.sh) (the repo pins `1.3.14` in `.bun-version`).

```bash
bun install
bun run dev
```

Open the local address Vite prints. Connect a wallet that is on Arc Testnet and has test USDC.

Other commands:

```bash
bun run build       # production build into dist/
bun run typecheck   # TypeScript check
bun run lint        # oxlint
```

The `check` script runs `scripts/check.sh`, which is not part of this repository, so use `lint` and `typecheck` above instead.

### Contracts (optional)

Foundry (`forge`) is only needed if you want to compile the contract yourself.

```bash
bun install
forge build --skip script
```

`forge build` without `--skip script` also compiles `contracts/script/DeployCreate2.s.sol`, which imports `forge-std`. `forge-std` is not in the repo (`lib/` is gitignored), so install it first (`forge install foundry-rs/forge-std`) or use the flag above. There are no Foundry tests yet.

## Environment variables

Create a `.env` file in the project root. Every value the web app reads is **public**, because Vite ships it to the browser. Never put a seed phrase, private key or API secret in a `VITE_` variable.

All of these are optional, because the code has built-in fallbacks:

- `VITE_BARBER_WALLET_ADDRESS`: the shop wallet that receives USDC payments and appears on the QR card. If it is missing or invalid, the app falls back to the address in `src/lib/merchant.ts`.
- `VITE_TREASURY_CONTRACT_ADDRESS`: the treasury contract shown on the Treasury tab. Falls back to the address in `src/lib/treasury.ts`.
- `VITE_REOWN_PROJECT_ID`: your Reown (WalletConnect) project id for wallet connection. `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is accepted as an alternative. A default project id is built in. Use your own id for your own deployment, and allow your site's domain in the Reown dashboard.

Used only by the deploy scripts in `scripts/` (not by the website):

- `DEPLOYER_PRIVATE_KEY`: only for the `--signer private-key` mode of `bun run compass:deploy`. Keep it in a local `.env` that is never committed.
- Circle API credentials: the Circle-based deploy scripts read them from `.env`. See the comments at the top of each script for the exact names.

Provisioned by Arc Studio and **optional outside it**: `RPC_PROXY_BASE_URL`, `RPC_PROXY_TOKEN`, `RPC_PROXY_CHAINS`.

`.env` is gitignored. Do not commit it.

## Smart contract

`NaiKiDukaanTreasury` is a small USDC payout vault deployed on Arc Testnet (chain ID `5042002`).

- Address: `0xf5e04c5288200f4bAd2fAc406389eAF67500811c`
- Deployment transaction: `0xebeb7307b229ccae3f99772b7dc8b5db4d9dde1923971ccabe92d39bf0b5c665`
- Source: [`contracts/NaiKiDukaanTreasury.sol`](contracts/NaiKiDukaanTreasury.sol)
- **Blockscout verification: not verified.** As of 3 Dec 2026 the Arc Testnet explorer shows no verified source for this address. Steps to verify it are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#verifying-the-contract-on-blockscout).

What it does: anyone can call `sweep()` to push the contract's whole USDC balance to the fixed treasury wallet. Only that treasury wallet can call `withdraw(to, amount)` to pay USDC out, or `rescueToken(...)` to recover another token. It has no `approve` or `transferFrom` logic.

**Customer payments do not go through this contract.** They go straight to the shop wallet. The contract is not used for bookings or refunds, and the app has no refund feature.

The address and transaction above come from the Arc Studio deployment record in `contracts/contract-metadata/NaiKiDukaanTreasury.json` and were checked against Arc Testnet. Full details, including constructor arguments and compiler settings, are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Current limitations

- Booking data lives in the customer's browser only. Clearing site data or switching device loses it. The screen filters by the connected wallet, but the records are stored unprotected in the browser, so they are not private.
- No backend, accounts, slot checking, merchant confirmation or refunds (see [Not implemented yet](#not-implemented-yet)).
- The app and contract run on **Arc Testnet only**. Nothing here has been prepared or reviewed for mainnet.
- The contract has had no independent audit and has no automated tests in this repository.
- The contract is not verified on Blockscout yet.
- Appointment date and time are plain text values. The app does not convert or check them against shop hours or time zones.
- Service descriptions and some detailed copy are English only.

## Credits

Built with [Arc Studio](https://studio.arc.io), on [Arc](https://docs.arc.io) by Circle.
