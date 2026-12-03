# Deployment and contract notes

This page covers how the website is hosted and exactly what is known about the `NaiKiDukaanTreasury` contract on Arc Testnet. Anything the repository does not record is listed under [Missing information](#missing-information) instead of guessed.

## Website hosting

- Live site: <https://naikidukaan.vercel.app/> (Vercel). It responded with HTTP 200 when this page was written.
- The repository has no `vercel.json`. The Vercel project settings (framework preset, build command, environment variables) are not recorded here.
- A standard Vite setup works: install with `bun install`, build with `bun run build`, and serve the `dist/` folder.
- `netlify.toml` is also in the repository and redirects `/rpc` to the Arc Testnet RPC. The app code reads the RPC directly from `https://rpc.testnet.arc.io` and does not call `/rpc`, so you do not need it. It was not used for the live Vercel site.
- All environment variables are optional because the code has fallbacks (see the README). On your own host you should set `VITE_REOWN_PROJECT_ID` to your own Reown project id and allow your site's domain in the Reown dashboard.
- There is no backend. The deployed site is static files only.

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
- Vercel project settings and which environment variables, if any, are set there.
- Automated tests or an independent audit for the contract.
