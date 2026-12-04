# Deployment and contract notes

This page covers how the website is hosted and exactly what is known about the `NaiKiDukaanTreasury` contract on Arc Testnet. Anything the repository does not record is listed under [Missing information](#missing-information) instead of guessed.

## Website hosting

- Live site: <https://naikidukaan.vercel.app/> (Vercel).
- The repository has no `vercel.json`. The Vercel project settings (framework preset, build command, environment variables) are not recorded here.
- A standard Vite setup works: install, `bun run build`, serve `dist/`. Vercel also turns the `api/` folder into serverless functions, which is where the booking API runs.
- `netlify.toml` is also in the repository and redirects `/rpc` to the Arc Testnet RPC. The app code reads the RPC directly from `https://rpc.testnet.arc.io` and does not call `/rpc`, so you do not need it. It was not used for the live Vercel site. It does not run the booking API: use Vercel (or another host that runs `api/` functions).
- Website variables are optional because the code has fallbacks (see the README). On your own host set `VITE_REOWN_PROJECT_ID` to your own Reown project id and allow your site's domain in the Reown dashboard.

## Booking backend (database and API)

Bookings, sign-in sessions, slots, payment verification, the merchant dashboard and refunds run on the server in `server/`, exposed as one Vercel function at `api/index.ts`, reached through the rewrite in `vercel.json`, with a Postgres database. Nothing about a booking is stored in the browser.

### 1. Create the database (Supabase)

1. Create a Supabase project.
2. Copy the pooled connection string (Project settings > Database > Connection string, "Transaction pooler"). This is `DATABASE_URL`. It carries full database access: never commit it, never put it in a `VITE_` variable.
3. Apply the schema from `supabase/migrations/` (bookings, then customer profiles). Each file is applied once and skipped if already applied, so it is safe to run again after an update:

   ```bash
   DATABASE_URL="<your connection string>" bun run db:migrate
   ```

   Or paste each file in `supabase/migrations/` into the Supabase SQL editor, in file-name order, and run it once.

The schema (bookings, notifications, sign-in codes and customer profiles) enables row level security on every table with no policies, and revokes access from the Supabase `anon` and `authenticated` roles, so the tables cannot be read through Supabase's public API or a public key. Only the server, using `DATABASE_URL`, reads and writes them, and the server decides who may see which booking. A unique index allows only one live booking per slot, which is what stops two people booking the same slot at the same moment.

### 2. Set the server environment variables in the Vercel project

Set these in Project Settings > Environment Variables (Production), then redeploy:

- `DATABASE_URL` (required)
- `SESSION_SECRET` (required): a random string of 32+ characters
- `MERCHANT_OWNER_ADDRESSES` (recommended): the wallet(s) allowed to open the merchant dashboard. If unset, the shop wallet is the owner.
- `MERCHANT_WALLET_ADDRESS` (optional): the wallet customers pay. If unset, `VITE_BARBER_WALLET_ADDRESS`, then the shop wallet in the repository, is used.
- `ARC_RPC_URL`, `ALLOWED_ORIGINS` (optional)

Without `DATABASE_URL` and `SESSION_SECRET`, every `/api` request returns an error and booking cannot work.

### 3. Shop hours

Hours are defaults in `src/shared/schedule.ts` (10:00 to 20:00 India time, 30-minute slots, one booking per slot, 15-minute payment hold, up to 30 days ahead). They are not from the original repository. Confirm or change them there and redeploy.

### Customer profiles and photos

- A profile is a display name plus an optional photo, stored in the `customer_profiles` table for the signed-in wallet. The photo is stored as a small JPEG (at most 256 x 256 and 256 KB) in the database, so no separate file storage is needed.
- Photos are re-encoded in the browser, and the server accepts only a real JPEG and rewrites it without EXIF, GPS, comments, thumbnails or trailing data. Uploads over about 150 KB after resizing are rejected.
- Profiles are private. `GET /api/profile` and the photo route return only the signed-in wallet's own data. The shop owner can fetch a customer's photo only for a customer who has a booking on the dashboard. There is no endpoint that lists customers.
- Names and photos are customer-provided and are not identity-verified. The wallet is the verified part: it signs in with a signature and, for a paid booking, it is the sender of the verified USDC payment.
- No new environment variables are needed.

### Check the setup: `/api/health`

Open `https://<your-site>/api/health` in a browser. It shows what is and is not set up, with setting **names** and yes/no answers only (never values):

| What you see | Meaning | Fix |
| --- | --- | --- |
| `"configured": false` with `"missing": [...]` | Those server settings are not set in Vercel. Booking, profile and sign-in return HTTP 503 `not_configured`. | Add the listed variables (Vercel > Project > Settings > Environment Variables > Production), then **redeploy**. Changing a variable does not affect an existing deployment. |
| `"database": false` | `DATABASE_URL` is set but the database cannot be reached or the password is wrong. Requests return 503 `database_unreachable`. | Re-copy the connection string from Supabase (Project Settings > Database > Connection string > Transaction pooler) and make sure the password is filled in. |
| `"migrationsApplied": false` or a table shows `false` | The database is reachable but the schema is missing or incomplete. Requests return 503 `migrations_missing`. | Run the migrations (below). |
| `"ok": true` | Database and all tables are in place. | Nothing. `"feedbackEmail": false` only means the report email is not set up yet. |

In the app, the same problems show as a clear red notice in Profile, Bookings and the booking form (for example "The booking service is not set up on this site yet") instead of a vague error. A bare "HTTP 404" now appears only if the `api/` function itself is missing from the deployment.

### Exact steps for a new production setup

1. **Supabase:** create a project. Project Settings > Database > Connection string > **Transaction pooler**: copy the string and put your database password in it. This is `DATABASE_URL`.
2. **Create the tables** (pick one):
   - Supabase dashboard > SQL Editor: paste and run each file in `supabase/migrations/`, one at a time, in file-name order: `20261203000000_booking_system.sql`, then `20261203120000_customer_profiles.sql`, then `20261203180000_feedback_rate_limit.sql`, then `20261204100000_feedback_reports.sql`. Run each only once.
   - Or on your computer: `DATABASE_URL="<the string>" bun run db:migrate` (it skips files already applied).
3. **Vercel** > Project > Settings > Environment Variables > Production: add `DATABASE_URL`, `SESSION_SECRET` (32+ random characters, for example `openssl rand -base64 32`) and `MERCHANT_OWNER_ADDRESSES` (the shop wallet address that may open the dashboard). Add the three feedback email variables when you set up email.
4. **Redeploy** the Production deployment (Deployments > the latest > Redeploy), then open `/api/health` and confirm `"ok": true`.

### Why every `/api` route needs `vercel.json`

Vercel's file-based catch-all (`api/[...path].ts`) matched only single-segment URLs such as `/api/me` and `/api/slots`. Nested URLs the app calls (`/api/auth/nonce`, `/api/merchant/bookings`, `/api/bookings/<id>/verify-payment`, `/api/profile/photo`) returned Vercel's own "NOT_FOUND" page, which the app showed as "booking service was not found (HTTP 404)". `vercel.json` now rewrites `/api/:path*` to the single function `api/index.ts`, which restores the original path from `?route=` (`server/node.ts`). If you ever see a plain-text "The page could not be found" on an `/api/...` URL, the rewrite is not active in that deployment.

### Help & Feedback: saved first, email optional

Reports from the form are **saved in the `feedback_reports` table first** and shown only to the owner wallet in **Merchant dashboard > Feedback reports**. This works with no email setup. The form reports two separate things: "Report saved" (the database confirmed it) and "Email sent" or "Email not sent" (true only when the provider accepted the email).

To also receive reports by email, set up Resend as below. Without a verified sending domain the report is still saved and the form says the email was not sent.

### Optional: email delivery through Resend

The server can also email each saved report through [Resend](https://resend.com). Nothing is emailed until you set this up:

1. Create a Resend account and **verify a sending domain** (Resend dashboard > Domains > add the DNS records it shows). Per Resend's documentation, you can only send from an address on a verified domain; its shared test sender can deliver only to your own account email, so check their docs before relying on it.
2. Create an API key (Resend dashboard > API Keys).
3. In the Vercel project (Production), add these environment variables, then redeploy:
   - `RESEND_API_KEY`: the key from step 2
   - `FEEDBACK_FROM_EMAIL`: for example `NaiKiDukaan <reports@yourdomain.com>` (an address on the verified domain)
   - `FEEDBACK_TO_EMAIL`: the admin address that should receive reports
4. Apply the database migrations (`bun run db:migrate`). `feedback_attempts` holds only a keyed hash of the sender's network address and a timestamp for rate limiting; `feedback_reports` holds the saved reports.

Behaviour: the server validates every field, ignores submissions that fill the hidden honeypot field, allows 5 reports per hour per sender (and 60 per hour in total), saves the report, and then tries the email. It reports the email as sent only after Resend accepts the message. With any of the three variables missing, the report is saved and the form says the email was not sent. The wallet address is added only when the customer ticks the box while signed in, and it is read from the server session, not from the request.

Not done here: no test email was sent, and no email credentials exist in this repository.

### How verification works

- **Sign-in:** the server issues a one-time code, the wallet signs a readable EIP-4361 message (no funds, no private key), the server checks the signature, the site address, the chain (5042002) and the code, and sets a signed HTTP-only cookie.
- **Owner access:** the dashboard role comes from the server-side owner list and the verified wallet, never from anything the browser sends.
- **Payment:** the server reads the transaction on Arc Testnet and requires a successful transaction with a USDC (`0x3600…0000`) Transfer event from the customer's signed-in wallet to the shop wallet for exactly the booking total. A transaction hash can be linked to only one booking.
- **Refund:** the server requires a successful USDC transfer of exactly the paid amount to the customer's payer wallet, sent from the shop wallet, in a block at or after the payment. Until then the booking stays Refund pending.

### Local development and tests

```bash
bun run db:migrate   # needs DATABASE_URL (a local Postgres works)
bun run server       # API on port 3001; `bun run dev` proxies /api to it
bun run test:api     # integration test against a local database
```

The integration test covers sign-in, privacy between customers, simultaneous bookings of one slot, payment and refund verification (with a stand-in for the chain, no real funds), hold expiry, and owner-only access. The server's Arc Testnet transfer check and signature check were also run against the real network, read-only, using an existing historical USDC transfer.

## Contract: NaiKiDukaanTreasury

| Item | Value |
| --- | --- |
| Network | Arc Testnet, chain ID `5042002` |
| Address | `0xf5e04c5288200f4bAd2fAc406389eAF67500811c` |
| Deployment transaction | `0xebeb7307b229ccae3f99772b7dc8b5db4d9dde1923971ccabe92d39bf0b5c665` |
| Deployed at (Arc Studio record) | 2026-12-02T15:00:01.943Z |
| Explorer | <https://explorer.testnet.arc.io/address/0xf5e04c5288200f4bad2fac406389eaf67500811c> |
| Source | `contracts/NaiKiDukaanTreasury.sol` |
| License | MIT (SPDX header in the source) |

The address and transaction hash come from `contracts/contract-metadata/NaiKiDukaanTreasury.json` (the Arc Studio deployment record). On 3 Dec 2026 they were checked against the Arc Testnet RPC:

- The transaction exists in block `75243918` and its receipt status is success.
- The code at the address matches a local compile of the source (see [Source and build settings](#source-and-build-settings)).

### Constructor arguments

- `usdc_`: `0x3600000000000000000000000000000000000000` (Arc Testnet USDC, ERC-20 view, 6 decimals)
- `treasury_`: `0xec6dd2224C75e2FC56462D56230a14106d6762fE` (the shop wallet, and the only address allowed to withdraw)

Both are `immutable`. ABI-encoded (the form some verification forms ask for):

```
0x0000000000000000000000003600000000000000000000000000000000000000000000000000000000000000ec6dd2224c75e2fc56462d56230a14106d6762fe
```

These values were read from the creation data in the deployment transaction, so they are what the deployed contract actually uses.

### Source and build settings

- Compiler: Solidity `0.8.28+commit.7893614a`
- Optimizer: enabled, 200 runs
- EVM version: `paris`
- `viaIR`: off
- Metadata hash: `ipfs` (Foundry default)
- Imports: OpenZeppelin Contracts `5.1.0` (`IERC20`, `SafeERC20`, `ReentrancyGuard`), pinned in `package.json`
- Remapping: `@openzeppelin/contracts/=node_modules/@openzeppelin/contracts/` (see `remappings.txt`)

These match `foundry.toml`. Note that `foundry.toml` being present does not by itself show how the contract was deployed. The deployment record only says `ARC-TESTNET` and gives a deployer wallet id, and the transaction was sent to `0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789` with input starting `0x1fad948c`, which looks like an ERC-4337 smart-account user operation rather than a direct `forge create`. What the repository can show is that compiling the source with the settings above reproduces the on-chain code exactly: the deployed runtime bytecode is identical to a `forge build` of this source (including the metadata hash) once the two immutable values are filled in, and the creation data in the transaction starts with the same compiled creation bytecode. That is the evidence a verifier will use.

### What the contract does

- `sweep()`: anyone can call it. It sends the contract's whole USDC balance to the fixed treasury wallet. It reverts when the balance is zero.
- `withdraw(to, amount)`: only the treasury wallet. Pays USDC out of the contract.
- `rescueToken(token, to, amount)`: only the treasury wallet. Recovers tokens other than USDC.
- `balance()`: view, returns the contract's USDC balance.
- It can receive native USDC (`receive()` emits `Received`).
- It uses OpenZeppelin `ReentrancyGuard` and `SafeERC20`, has no `approve` or `transferFrom` logic, and has no upgrade or ownership-transfer function (the treasury address is immutable).

The website does **not** send payments to this contract. Booking payments go straight to the shop wallet. The Treasury tab in the app only reads balances and history for both addresses. The contract has no refund logic.

### Blockscout verification status

**Not verified.** On 3 Dec 2026 the Arc Testnet explorer's Blockscout API (`/api/v2/smart-contracts/<address>`) returned only the raw creation and deployed bytecode for this address. It had no contract name, ABI or source, which is what a verified contract would show. Re-check the explorer page before relying on this, because someone may have verified it since.

Do not describe the contract as verified until the explorer shows the green verified check and a source tab.

### Verifying the contract on Blockscout

Steps for the shop owner or a developer. None of these have been run for this repository.

**Option A: Standard JSON input through the explorer page (recommended)**

1. Install the dependencies and `forge-std` (the Foundry project imports it from the deploy script):

   ```bash
   bun install
   forge install foundry-rs/forge-std
   ```

2. Generate the compiler input. `2>/dev/null` keeps compiler logs out of the file:

   ```bash
   forge verify-contract 0xf5e04c5288200f4bAd2fAc406389eAF67500811c \
     contracts/NaiKiDukaanTreasury.sol:NaiKiDukaanTreasury \
     --show-standard-json-input 2>/dev/null > standard-input.json
   ```

3. Open the contract page on <https://explorer.testnet.arc.io>, choose **Verify & publish**, and pick **Solidity (Standard JSON input)**.
4. Enter compiler `v0.8.28+commit.7893614a`, upload `standard-input.json`, and submit. If the form asks for constructor arguments, use the encoded value above.
5. Reload the contract page and confirm it shows as verified. Do not commit `standard-input.json`, it is a generated file.

**Option B: Foundry command line**

```bash
forge verify-contract 0xf5e04c5288200f4bAd2fAc406389eAF67500811c \
  contracts/NaiKiDukaanTreasury.sol:NaiKiDukaanTreasury \
  --chain 5042002 \
  --verifier blockscout \
  --verifier-url https://explorer.testnet.arc.io/api/ \
  --compiler-version 0.8.28 \
  --num-of-optimizations 200 \
  --evm-version paris \
  --constructor-args 0x0000000000000000000000003600000000000000000000000000000000000000000000000000000000000000ec6dd2224c75e2fc56462d56230a14106d6762fe
```

This uses Foundry's Blockscout verifier. If the explorer rejects it, fall back to Option A.

### Deploying your own copy

`contracts/script/Create2Factory.sol` and `contracts/script/DeployCreate2.s.sol` are generic CREATE2 templates that came with the Arc Studio project. They are not what deployed the live contract and they are not tied to it.

The `scripts/` folder holds Arc Studio deploy helpers (`bun run deploy:self`, `bun run compass:deploy`). They need Circle credentials or a deployer key in `.env`. Use testnet only, never commit `.env`, and never paste a private key into chat or code. A new deployment creates a new address, so update `VITE_TREASURY_CONTRACT_ADDRESS` and this document if you do that.

## Missing information

The repository and deployment record do not contain, and this document therefore does not state:

- The address of the account that deployed the contract (the record has only an internal wallet id).
- The exact tool and command used for the deployment.
- A committed copy of the compiler input (`contracts/out/` is gitignored), so it has to be regenerated as shown above.
- Any Blockscout verification submission or its result.
- Vercel project settings and which environment variables, if any, are set there (including whether the booking database and `SESSION_SECRET` are configured).
- Automated tests or an independent audit for the contract.
