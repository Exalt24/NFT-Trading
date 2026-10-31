# Remix web client

A second web client for the same backend API as `marketplace-frontend/`. It lives in `web-remix/` and is built on React Router framework mode, which is the framework Remix is now part of. React Router 8.5, React 19, TypeScript strict and Tailwind CSS 4.

![Remix client: the listings page on the seeded local stack](web-remix-listings.png)

## What it does

- `/` is the listings page. Its loader reads `/api/marketplace/listings` and each NFT, then filters by `?q=` (name, token id or a `0x` seller address), `?min=` and `?max=` in ETH, and `?sort=`. The filter form is a plain GET form, so it works with JavaScript turned off.
- A bad price (not a plain decimal, or a min above the max) shows a message under the field and is not applied.
- `/nft/:tokenId` is the detail page. Its loader answers 404 for an unknown token or an id that is not a plain integer, 503 when the backend cannot be reached and 502 when it answers with an error.
- The "Watch this NFT" form posts to an action. The server checks the email and the price in ETH, returns the field errors with a 400 and keeps what was typed. A valid alert is kept in the memory of the web server process, one per email and token. The backend has no endpoint for alerts, so nothing is persisted and no email is sent.
- A thin bar shows under the header during any navigation or form submission, and the submit button shows its own pending text.
- The root error boundary renders the 404, 502 and 503 pages.

## Run it

The backend stack has to be running first (`.\scripts\docker-up.ps1`, then `npx tsx seed-demo.ts` in `scripts/`).

```powershell
cd web-remix
npm install
npm run dev        # http://localhost:3004
```

The server reads the API at `http://localhost:4001/api`. Set `API_URL` to point it elsewhere. The browser never calls the backend, so the backend's CORS setting does not matter for this client.

## Tests

```powershell
cd web-remix
npm run typecheck
npm test                 # 35 unit tests, no stack needed
npm run test:mutation    # 20 mutations, each must turn the unit tests red
npm run test:e2e         # Playwright, needs the seeded Docker stack
```

- The unit tests call each loader and the action directly with a faked backend. They cover good input, bad input, a backend that is down, a backend 500, a body that is not JSON, an unknown NFT and a malformed token id. They also check that invalid input never reaches the backend.
- `test:mutation` removes one guard at a time (the email check, the price checks, the 404 and 503 mapping, the token id check, the numeric price compare, the existence check before saving an alert and others), expects the unit tests to fail each time, and puts the file back.
- The Playwright run builds the app, starts it on port 3004 and starts a second copy on port 3005 whose API URL points at nothing, to see the backend-down page for real. It runs 13 checks at 1280 px and the same 13 at 390 px wide. They cover the seeded listings, the filters in the URL, the filters and the form with JavaScript turned off, the detail page, the 404 pages, field errors with no page reload, the loading bar during a slowed navigation, and no sideways scroll at 390 px. Screenshots go to `web-remix/test-results/`.

On 2026-10-31, against the local Docker stack with the seeded sample data: typecheck clean, 35 unit tests pass, 20 of 20 mutations are caught and 26 Playwright checks pass. CI (`ci-more.yml`) runs the typecheck, the unit tests and the build. It does not run Playwright, because that needs the Docker stack.

## Known limits

- The alert store is in memory, so a restart of the web server forgets every alert.
- There is no buy button. Buying needs a wallet, and that stays in `marketplace-frontend/`.
- It has only been run against the local Docker stack, not deployed anywhere.
