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

NaiKiDukaan is a mobile-first web app for a barber shop. Customers browse the shop's services, pick a free time slot (India time), and pay with USDC from their own wallet. The shop owner confirms or declines each paid booking in a private dashboard and can refund declined bookings.

Live site: <https://naikidukaan.vercel.app/>

## For shop owners

- Customers pay straight into your shop wallet. The app never holds customer funds.
- The shop wallet is set in one place (`VITE_BARBER_WALLET_ADDRESS`, see [Environment variables](#environment-variables)). It is a public address, never a private key.
- Sign in with the shop wallet and open the **Bookings** tab: the shop owner sees the merchant dashboard there (all customers), while every other wallet sees only its own bookings. The owner check is done by the server, not just the screen. The dashboard (also reachable from **Profile > Merchant dashboard**) shows counts and lists for pending confirmation, confirmed, declined/cancelled, refunds pending and completed, and a booking history with each booking's latest status and timestamps. The **Pending confirmation** list shows each paid booking with the customer, services, appointment time, amount, payer wallet and verified transaction hash, with **Confirm booking** and **Decline booking** buttons. Each booking shows the customer's photo or initials and display name, the wallet address (shortened, with a Copy button and the full address below), and a reminder that the name and photo are customer-provided while the wallet is verified as the payment sender.
- A declined or cancelled paid booking moves to **Refunds to process**. See [Refunds](#refunds).
- The **Treasury** tab shows live USDC balances and transfer history for the shop wallet and the treasury contract, read from public Arc Testnet data.
- The home page has a "Scan and Pay" QR card showing the shop wallet. Payments made by scanning are plain wallet transfers. They are **not** linked to a booking.
- Shop hours are a default (10:00 to 20:00 India time, 30-minute slots, one booking per slot). Please confirm or change them in `src/shared/schedule.ts`.

## Features

- **14 services** in three groups (core, desi and combos), each with its own artwork, price in USDC and description.
- **Private customer accounts:** the customer signs in with their wallet (one free message signature, no funds, no private key). Bookings are stored on the server and linked to that wallet, so they show on any device and never show another customer's records.
- **Two-step account:** connecting a wallet and signing in are separate steps. The Profile card shows "Wallet: Connected" and "Booking account: Signed in / Not signed in", and explains that signing in is one free message that moves no funds and shares no private key. Errors from the booking service are shown as they are (for example "not set up yet") instead of a vague failure.
- **Customer profile:** at the top of the Profile tab, a round photo (or initials), the display name and an **Edit profile** button. The customer can set a name and an optional JPG, PNG or WebP photo. The photo is cropped to a square, shrunk to 256 x 256 and re-encoded in the browser, and cleaned again on the server, so camera and location metadata are removed. The profile is saved on the server for the signed-in wallet and follows the customer to other devices. It is private: only the customer, and the shop owner for customers who have a booking, can see it. The name and photo are chosen by the customer and are **not** identity-verified.
- **Name at checkout:** the booking form starts with the saved profile name, and the customer can review or change it before paying. Each booking keeps its own copy of the name and wallet, so old receipts never change if the profile is edited later.
- **Free slots only:** the customer picks a date and a time from slots that are actually available, in India time (Asia/Kolkata). A slot is held for 15 minutes while the customer pays and cannot be double booked, even by simultaneous requests.
- **USDC payment on Arc Testnet** with a direct ERC-20 `transfer()` to the shop wallet. The **server** reads the transaction on Arc Testnet and checks the USDC Transfer (right token, sender, recipient and exact amount) before a booking counts as paid.
- **Two separate statuses:** booking status (Awaiting payment, Awaiting shop confirmation, Confirmed, Declined, Cancelled, Completed) and payment status (Pending, Paid, Refund pending, Refunded, Failed).
- **Shop confirmation:** a paid booking stays "Awaiting shop confirmation" until the shop confirms or declines it. Confirming keeps the slot reserved. Declining releases the slot and sets the payment to Refund pending.
- **Notifications:** customers see in-app updates in My Bookings when payment is verified and when the shop confirms, declines or refunds. My Bookings refreshes on its own every few seconds.
- **Downloadable payment receipts:** after payment is verified, the success screen and each paid booking offer "Download PDF" and "Save as JPEG". The receipt names the customer under "Billed to" and shows the booking reference, services, appointment (India time), amount in USDC, "Payment verified", Arc Testnet, payer wallet, the full transaction hash with an Arc Explorer link, and the payment time. Files are named like `NaiKiDukaan-Receipt-Customer-Name-BK-REFERENCE.pdf`. It is a payment receipt, not a tax invoice: the app has no GST or tax-registration details and does not invent any. The appointment status is shown separately: payment verified does not mean the shop has confirmed. Pending, failed and refunded payments get no paid receipt.
- **Help & Feedback:** a card in the Profile tab (below the wallet details) and a "Report a bug" link in the footer open a bottom-sheet form. The customer picks Bug report, Payment issue, Booking issue or Suggestion, adds a title and description (bug reports can add steps to reproduce and expected versus actual result), and may add a reply email and a booking reference. Only the page, language, browser, device type and app version are attached automatically. The wallet address is included only if the customer ticks a box while signed in; profile photos and transaction details are never attached. **Every valid report is saved securely in the database first** and appears in the shop owner's **Merchant dashboard > Feedback reports** (private; owner wallet only), where it can be marked read or resolved. **Emailing it to the admin is a separate, optional step**: the form shows "Report saved" and, separately, "Email sent" or "Email not sent". Email is reported as sent only when the email provider accepts it; without a verified sender the report is still saved and the form says the email was not sent. Spam is limited by server-side validation, a hidden honeypot field and a rate limit of 5 reports per hour per sender. Available in all six languages.
- **Treasury** screen with live balances, transfer history and charts.
- **Six languages** for the main screens: English, Hindi, Punjabi, Bengali, Tamil and Telugu. The booking, merchant and receipt screens are English only.
- **Background music** with an ON/OFF button (your choice is remembered in the browser) and a separate volume knob.
- **Wallets:** Brave Wallet and other browser wallets, plus WalletConnect wallets through Reown AppKit.

## How bookings, payments and refunds work

1. The customer connects a wallet and signs in (a free message signature). The server issues a one-time code, checks the signature, and sets a sign-in cookie.
2. The customer picks services, a date and a free slot. The server prices the booking from its own service list, ignores any price sent by the browser, and holds the slot for 15 minutes.
3. The customer sends the USDC payment from their wallet. The server then reads the transaction on Arc Testnet and marks the booking **Paid** only if it contains a matching USDC transfer from the customer's wallet to the shop wallet. The booking becomes **Awaiting shop confirmation**. A transaction hash can be used for only one booking.
4. The owner confirms (**Confirmed**) or declines (**Declined**, payment **Refund pending**, slot released). Only the owner wallet can do this: the server checks a server-side owner list on every request.
5. If an unpaid hold times out, the slot is freed. If the payment then arrives and the slot is still free, the booking is restored. If someone else took the slot, the booking is cancelled and the payment is marked **Refund pending**, so the customer's money is never ignored.

### Refunds

The payment contract flow sends USDC straight to the shop wallet and has no refund logic. **Funds cannot be reversed automatically.** A refund is a normal USDC transfer from the shop wallet to the customer's verified payer wallet:

- On a declined or cancelled paid booking the owner taps **Process refund**. The dashboard shows the verified payer wallet, amount, token (USDC) and network (Arc Testnet).
- If the shop wallet is connected, the owner can send the refund from the website, or send it from any wallet app and paste the transaction hash.
- The server reads the refund transaction on Arc Testnet. It must have succeeded, be a USDC transfer of exactly the paid amount to the customer's payer wallet, come from the shop wallet, and be newer than the payment. Until then the booking stays **Refund pending**. Only after that check does it become **Refunded**, with who processed it, when, the amount and the transaction hash recorded.
- No private key is ever requested or stored.

## Tech stack

- React 18, TypeScript and Vite
- Tailwind CSS, Framer Motion, Lucide icons
- wagmi v2, viem v2, TanStack Query
- Reown AppKit (with the wagmi adapter) for wallet connection, plus ConnectKit
- Booking backend: serverless API functions (`api/` and `server/`, TypeScript) on Vercel, Postgres database (Supabase) with row level security, wallet sign-in with Sign-In with Ethereum (EIP-4361)
- Sonner for toasts, `qrcode` for the QR card
- Solidity 0.8.28 and OpenZeppelin Contracts 5.1.0 for the treasury contract
- Bun for package management and scripts

## Project structure

```
.
├── src/
│   ├── App.tsx                 App shell and tab routing
│   ├── config.ts               Reown AppKit and wagmi setup, Arc Testnet chain
│   ├── components/             Screens and UI (Home, Services, Cart, PaymentSheet,
│   │                           Bookings, Merchant dashboard, Treasury, Header, ...)
│   ├── data/services.ts        The 14 services and USDC prices
│   ├── shared/                 Code shared with the server: shop hours and India
│   │                           time helpers, API types, sign-in message
│   └── lib/                    API client, wallet session, receipts, music, i18n
├── api/index.ts                Vercel serverless entry; vercel.json rewrites every /api/* request to it
├── server/                     Booking API: sign-in, slots, bookings, payment and
│                               refund verification on Arc Testnet, merchant actions
├── supabase/migrations/        Database schema with row level security
├── vercel.json                 Rewrites /api/* to the one serverless function
├── scripts/                    migrate.ts, API integration test, Arc Studio deploy helpers
├── public/                     Banner, service artwork, audio
├── contracts/                  Treasury contract source and Arc Studio deployment record
├── docs/DEPLOYMENT.md          Hosting, database and contract deployment notes
└── foundry.toml                Local Solidity compile settings
```

## Getting started

You need [Bun](https://bun.sh) (the repo pins `1.3.14` in `.bun-version`) and a Postgres database (a free Supabase project works, or a local Postgres).

```bash
bun install
cp .env.example .env     # then fill in DATABASE_URL and SESSION_SECRET
bun run db:migrate       # creates the booking tables
bun run server           # booking API on http://localhost:3001
bun run dev              # website; /api is proxied to the API server
```

Open the address Vite prints. Connect a wallet that is on Arc Testnet and has test USDC, then sign in to book.

Other commands:

```bash
bun run build       # production build into dist/
bun run typecheck   # TypeScript check
bun run lint        # oxlint
bun run test:api    # booking API integration test (local database only; no real payments)
```

`bun run test:api` empties the booking tables of the database in `DATABASE_URL`, so it refuses to run unless that database is on `localhost`/`127.0.0.1`. It uses throw-away wallet keys and a stand-in for the chain, so it never sends a real payment or refund.

The `check` script runs `scripts/check.sh`, which is not part of this repository, so use `lint` and `typecheck` above instead.

### Contracts (optional)

Foundry (`forge`) is only needed if you want to compile the contract yourself.

```bash
forge build --skip script
```

`forge build` without `--skip script` also compiles `contracts/script/DeployCreate2.s.sol`, which imports `forge-std`. `forge-std` is not in the repo (`lib/` is gitignored), so install it first (`forge install foundry-rs/forge-std`) or use the flag above. There are no Foundry tests yet.

## Environment variables

Names only, never values. `.env` is gitignored: do not commit it. See `.env.example`.

**Booking backend (server only, set in the Vercel project or your `.env`; never prefix with `VITE_`)**

- `DATABASE_URL` (required): Postgres connection string. On Supabase use the pooled connection string from Project settings > Database. It gives full database access, so keep it private.
- `SESSION_SECRET` (required): random string of 32+ characters that signs sign-in cookies.
- `MERCHANT_WALLET_ADDRESS` (optional): the wallet customers pay. Defaults to `VITE_BARBER_WALLET_ADDRESS`, then to the shop wallet in the repository.
- `MERCHANT_OWNER_ADDRESSES` (optional): comma-separated wallets allowed to use the merchant dashboard. Defaults to the merchant wallet.
- `ARC_RPC_URL` (optional): Arc Testnet RPC the server reads transactions from. Defaults to the public Arc Testnet RPC.
- `ALLOWED_ORIGINS` (optional): comma-separated site origins allowed to sign in, for example `https://naikidukaan.vercel.app`.

**Help & Feedback email (server only; optional, reports are saved and shown in the dashboard without it)**

- `RESEND_API_KEY`: API key from [Resend](https://resend.com). Keep it secret.
- `FEEDBACK_TO_EMAIL`: the fixed admin address that receives emailed reports. It stays on the server and is never shown on the site.
- `FEEDBACK_FROM_EMAIL` (optional): the sender, for example `NaiKiDukaan <reports@yourdomain.com>`, on a domain verified in Resend. If it is not set, reports are sent from Resend's own test sender (`onboarding@resend.dev`), which **Resend delivers only to the Resend account owner's own address**. If Resend refuses, the form shows "Email not sent" with Resend's wording (any address removed), the dashboard shows the exact error, and a verified sending domain is what lets you email any other address.

**Website (public values; Vite ships these to the browser, all optional because the code has fallbacks)**

- `VITE_BARBER_WALLET_ADDRESS`: the shop wallet that receives USDC payments and appears on the QR card.
- `VITE_TREASURY_CONTRACT_ADDRESS`: the treasury contract shown on the Treasury tab.
- `VITE_REOWN_PROJECT_ID`: your Reown (WalletConnect) project id. `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is accepted as an alternative. Allow your site's domain in the Reown dashboard.

**Deploy scripts only (not used by the website)**

- `DEPLOYER_PRIVATE_KEY`: only for the `--signer private-key` mode of `bun run compass:deploy`. Keep it in a local `.env`.
- Circle API credentials for the Circle-based deploy scripts: see the comments at the top of each script.

Provisioned by Arc Studio and **optional outside it**: `RPC_PROXY_BASE_URL`, `RPC_PROXY_TOKEN`, `RPC_PROXY_CHAINS`.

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

- **Setup needed:** bookings need a Postgres database with the migrations applied and the two required server variables. Without them the site loads but booking, profile, sign-in and the dashboard are unavailable, and the app says so (HTTP 503 with the missing setting names). Open `/api/health` on your site to see what is missing. Exact steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Shop hours are a default** (10:00 to 20:00 IST, 30-minute slots, one booking at a time). The owner should confirm them.
- **Profile photos** are stored in the database (a small re-encoded JPEG per customer). There is no photo moderation, and no way for customers to hide their photo from the shop for a booking they made.
- **Old bookings:** bookings saved by earlier versions in a browser's local storage are not read and are not moved to the server, because their owner cannot be verified.
- **Refunds are manual transfers** from the shop wallet (see [Refunds](#refunds)). Funds cannot be reversed automatically, and there is no automatic cancellation policy: a customer can release an unpaid hold, but only the shop cancels a paid booking.
- **Feedback email needs a verified sending domain for other recipients:** with `RESEND_API_KEY` and `FEEDBACK_TO_EMAIL` set but no verified domain, Resend only delivers to the Resend account owner's own address; anything else is refused and shown as "Email not sent". Reports are always saved and readable in the dashboard. Reports contain what the customer typed (and a wallet only if they chose to share it); they are kept until the owner deletes them in the database. Only a keyed hash and a timestamp are kept for the rate limit.
- **Notifications are in-app only** (My Bookings). There is no email or SMS.
- **Testnet only:** the app and contract run on Arc Testnet. Nothing here has been prepared or reviewed for mainnet.
- The contract has had no independent audit and has no automated tests in this repository. It is not verified on Blockscout yet.
- The booking server has an integration test (`bun run test:api`) but no independent security review.
- The booking, merchant and receipt screens are English only.

## Credits

Built with [Arc Studio](https://studio.arc.io), on [Arc](https://docs.arc.io) by Circle.
