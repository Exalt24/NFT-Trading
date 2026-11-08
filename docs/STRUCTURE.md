# Project structure

```
NFT-Trading/
├── contracts/              # Solidity contracts, Hardhat tests, Ignition modules
│   ├── contracts/          # GameNFT.sol, Marketplace.sol
│   └── test/               # GameNFT.test.ts, Marketplace.test.ts
├── backend/
│   ├── src/
│   │   ├── services/       # Event indexer, NFT, marketplace, analytics, IPFS, cache
│   │   ├── api/            # REST routes
│   │   ├── websocket/      # Socket.IO server and rooms
│   │   ├── utils/          # retry with backoff
│   │   ├── types/          # row, event and metadata types
│   │   └── config/         # Database, blockchain, IPFS, env
│   ├── prisma/             # schema.prisma
│   ├── tests/unit/         # cache.test.ts, retry.test.ts
│   ├── tests/db/           # Prisma tests on a real PostgreSQL, mutation-check.ts
│   └── migrations/         # PostgreSQL schema and its runner
├── marketplace-frontend/   # Marketplace UI (React, Vite)
├── creator-dashboard/      # Creator UI (React, Vite)
├── web-remix/              # Remix-style marketplace client (React Router framework mode)
├── tests/
│   ├── integration/        # 4 integration scripts
│   └── e2e/                # full-stack.test.ts
├── scripts/                # Docker helpers, deployment, seeding, stack verification
│   └── demo/               # wallet-stub.js, the MetaMask stand-in used for the recording
├── docs/                   # TESTING, SECURITY, ARCHITECTURE, PRODUCTION, DEMO_RECORDING, demo.gif, demo.mp4
└── docker/                 # Dockerfiles
```
