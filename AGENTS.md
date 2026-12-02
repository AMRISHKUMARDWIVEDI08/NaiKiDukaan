# Arc Barber Hub, Since 1995

> Built with Arc Studio — money-powered apps in minutes

A mobile-first barbershop USDC payment demo on Arc Testnet.
Customers connect their Brave Wallet (or any injected EVM wallet), browse services,
and pay with real testnet USDC. Every balance and payment confirmation comes from
live on-chain data — no fake values.

---

## What This App Does

- Displays the customer's live Arc Testnet USDC balance (ERC-20 `balanceOf`, 6 decimals)
- Lists 6 barbershop services with USDC prices
- Opens an invoice bottom sheet when a service is tapped
- Submits a real ERC-20 `transfer()` to the barber's wallet on Arc Testnet
- Confirms payment only after `useWaitForTransactionReceipt` returns `isSuccess: true`
- Shows an Arc Testnet Explorer link for the confirmed transaction

---

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit 1.9.2
- Wallet: Injected (Brave Wallet, MetaMask, etc.) + optional WalletConnect v2
- Chain: Arc Testnet (Chain ID: 5042002)
- USDC: ERC-20 at `0x3600000000000000000000000000000000000000` (6 decimals)
- Toasts: Sonner

## Key Files

- `src/App.tsx` — thin composition shell
- `src/config.ts` — wagmi config (ConnectKit getDefaultConfig)
- `src/components/Header.tsx` — sticky brand bar + ConnectKit button
- `src/components/BalanceCard.tsx` — live USDC balance card
- `src/components/ServiceMenu.tsx` — service catalogue
- `src/components/PaymentSheet.tsx` — invoice + payment + receipt
- `src/components/SetupBanner.tsx` — guides the developer through .env setup
- `src/types.ts` — shared Service interface

---

## Required Setup (.env)

The `.env` file is at the project root. It must contain:

```
VITE_BARBER_WALLET_ADDRESS=0xYourArcTestnetPublicAddress
```

This is the Arc Testnet address that receives USDC when a payment is made.
Use your own Brave Wallet public address (the 0x… address shown in the wallet).
**Do not enter a seed phrase, private key, or any secret here.**

WalletConnect Project ID is optional for Brave Wallet (not required):
```
VITE_WALLETCONNECT_PROJECT_ID=yourProjectId   # optional
```

---

## How to Set VITE_BARBER_WALLET_ADDRESS (mobile steps)

1. Open Brave on Android → tap the wallet icon → tap your account name → copy the address (starts with 0x, 42 characters).
2. In Arc Studio → Code panel → file tree → tap `.env`.
3. Find the line `VITE_BARBER_WALLET_ADDRESS=` and paste your address after the `=`.
4. Save the file.
5. Restart the dev server (see below).

---

## How to Restart the Dev Server (simplest method from Arc Studio)

**From the terminal tab in the Code panel:**

```bash
bun run dev
```

If the server is already running, stop it first by pressing `Ctrl+C` in the terminal,
then run `bun run dev` again.

Vite only reads `.env` at startup — a restart is required after any `.env` change.

---

## To Run

```bash
bun install
bun run dev
```

---

## Deployed Contracts

None — this demo uses only the pre-deployed USDC ERC-20 at
`0x3600000000000000000000000000000000000000` on Arc Testnet.

---

## Security Notes

- `VITE_BARBER_WALLET_ADDRESS` is a public address — safe to put in `.env`
- No private keys, seed phrases, or API secrets are ever used by this app
- `.env` is gitignored and never committed
- All balances and payment confirmations come from live on-chain data

## Deployed contracts (Arc Testnet, chain 5042002)
- NaiKiDukaanTreasury: 0xf5e04c5288200f4bAd2fAc406389eAF67500811c
  - tx: 0xebeb7307b229ccae3f99772b7dc8b5db4d9dde1923971ccabe92d39bf0b5c665
  - constructor: usdc = 0x3600000000000000000000000000000000000000, treasury = 0xec6dd2224C75e2FC56462D56230a14106d6762fE
  - only the treasury wallet can withdraw; anyone can sweep the USDC balance to the treasury; no approve/transferFrom.
  - Frontend reads it from VITE_TREASURY_CONTRACT_ADDRESS (fallback constant in src/lib/treasury.ts).
- Shop wallet (payments + QR): 0xec6dd2224C75e2FC56462D56230a14106d6762fE (src/lib/merchant.ts, VITE_BARBER_WALLET_ADDRESS).
