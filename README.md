This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## verify — the deterministic check tool

`./verify` (repo root; code in `scripts/verify/`) runs the project against a fixed input: a seeded
local database, a frozen clock (Friday 2026-12-18 20:00 WIB) and no outbound network, so the same
code always gives the same result. Needs `npm install`, and for `screenshot` Playwright's browser
(`npx playwright install chromium`). The database is an embedded PostgreSQL in `.verify/pgdata`
(loopback only, never committed).

```bash
./verify seed                # reset the local database and load the fixed dataset; prints the row counts
./verify run <flow>          # home | stocks | api-market | cross-page — the flow twice, digests compared; no name lists them
./verify screenshot <page>   # home | stocks — two full-page PNGs in .verify/screens, sha256 compared
./verify check               # prisma validate, prisma generate, tsc, lint, unit tests, build, every flow
```

- `run <flow>` and `screenshot <page>` each do their work twice and exit 0 only when the two results
  are identical (and every page answered 200); `seed` runs once and prints the dataset digest;
  `check` exits 0 only when every rule exits 0.
- `check` stops at the first rule that does not exit 0 and prints its last output lines
  (prisma validate, prisma generate, tsc, lint, unit tests, build, then each flow as its own rule).
- Facts are read from the pages' text (Top Gainer/Loser, breadth, IHSG) and from `/api/market`;
  `cross-page` fails when the Top Gainer numbers differ between `/`, `/stocks` and `/api/market`.
- Screenshots use one viewport (1280×800), locale id-ID, Asia/Jakarta, reduced motion. Anything masked
  is listed in `scripts/verify/lib/screenshot.ts` with its reason and printed on every run.
- Every process the tool starts (the check rules, the app server, the flows) runs with
  `NODE_OPTIONS=--max-old-space-size=1400` unless the caller already set `NODE_OPTIONS`. 1400 is the value
  measured on the shared 2 GiB computer: `tsc` passes in 16 s, while 2560 and 4096 are OOM-killed there
  by the cgroup.
- The build rule (`next build --webpack`) needs about 4 GiB of memory and is OOM-killed on a 2 GiB machine
  (shown as `build: killed (SIGKILL)`); run it on a machine with 4 GiB or more, or in CI.

Unit tests of the tool itself: `tests/verify/` (run by `npm test`).

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
