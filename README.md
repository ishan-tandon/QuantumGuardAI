# QuantumGuard AI

QuantumGuard AI is a blockchain-based security prototype for autonomous AI payments. It combines a local Qwen3 language model with a Solidity smart contract that enforces spending limits, approved recipients, replay protection, human approval, and experimental post-quantum-style authorization.

**Educational prototype only. Use testnets and valueless tokens. Not audited or production-ready.**

## Requirements

- Node.js 22 or newer and npm
- MetaMask browser extension
- [Ollama](https://ollama.com/) with the `qwen3:8b` model
- Windows with WSL2 Ubuntu (recommended), or a compatible development environment

## 1. Install dependencies

From the project directory:

```bash
npm install
npm --prefix frontend install
npm run compile
npm test
npm run build:web
```

Install the AI model:

```bash
ollama pull qwen3:8b
```

Make sure Ollama is running before using the AI features.

## 2. Run locally with Hardhat

On WSL2 Ubuntu:

```bash
npm run setup
./Start-QuantumGuard.sh
```

The launcher starts the local Hardhat blockchain, deploys contracts when needed, and starts the frontend and AI backend.

Open:

**http://127.0.0.1:5173/**

Configure MetaMask for Hardhat Local:

- RPC: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency: ETH

Use a disposable Hardhat development account. Connect MetaMask and import `demo/local-credentials.json` using the dashboard's credential import button.

Do not use development private keys with real assets.

## 3. Run on Ethereum Sepolia

Create a `.env` file in the project root:

```dotenv
RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
DEPLOYER_PRIVATE_KEY=0xYOUR_TESTNET_PRIVATE_KEY
```

Use a dedicated Sepolia test account funded with Sepolia test ETH. Never commit `.env`.

Generate credentials and deploy:

```bash
npm run setup
npm run deploy
```

The deployment writes public contract addresses to `frontend/public/deployment.json` and `demo/deployment.json`.

Start the frontend in one terminal:

```bash
npm run web
```

Start the AI backend in another terminal:

```bash
npm run agent
```

Open **http://127.0.0.1:5173/**, connect MetaMask to Sepolia, and import `demo/local-credentials.json` through the dashboard.

The local Hardhat launcher is not used for Sepolia.

## 4. Using the dashboard

The dashboard includes:

- **Security Overview:** Vault balance, spending limits, and PQ authorization status.
- **Attack Lab:** Authorized payments, oversized payments, and unauthorized-recipient tests.
- **Safe Vault:** Mint and deposit valueless DEMO tokens.
- **Privileged Operations:** Policy changes, emergency pause, agent rotation, and owner recovery.
- **Credentials:** Import local test signing keys.
- **Live AI Agent:** Generate Qwen3 payment proposals and test them against Solidity.
- **Security Evaluation:** View results and export session metrics.
- **PQ Key Operations:** Key synchronization and encrypted credential backups.
- **PQ Threat Simulator:** Read-only compromise and recovery exercises.
- **Cryptography Evaluation:** Browser-based signature benchmarks.
- **Audit Trail:** Session activity and transaction links.

## 5. Sepolia deployment

Final demonstration contracts:

**QuantumGuardWallet**

`0x6BE2DC72b53e29C5d6e6c25e9eB9F2CC62C24b9d`

**DemoUSD**

`0x25C20c0193DFEe73CB3dce3Fc03E13636dB827E2`

Network: Ethereum Sepolia (`11155111`).

These contracts use valueless DEMO tokens.

## 6. Security notes

- Never commit `.env`, `demo/local-credentials.json`, private credential backups, or wallet private keys.
- The AI proposes payments but does not hold private keys or directly execute transactions.
- Solidity independently enforces payment restrictions.
- Blocked Attack Lab scenarios use read-only `eth_call`, not actual reverted transactions.
- The custom hash-based authorization scheme is experimental and is not standardized post-quantum cryptography.
- Ethereum transactions and agent signatures still rely on classical cryptography.

## Additional documentation

Detailed architecture, security information, experiments, and demonstration instructions are available in the `docs/` directory.

## License

See [LICENSE](LICENSE).