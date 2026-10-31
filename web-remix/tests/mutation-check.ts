import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

// Proves the unit tests can fail. First the untouched code must pass, then each mutation below breaks one guard in the
// source, the unit tests must go red, and the file is put back. Run with: npm run test:mutation (no backend needed).

interface Mutation {
  name: string;
  file: string;
  find: string;
  replace: string;
}

const mutations: Mutation[] = [
  {
    name: 'the watch form stops validating the email',
    file: 'app/lib/watch.server.ts',
    find: '!EMAIL_PATTERN.test(email)',
    replace: 'false',
  },
  {
    name: 'the watch form accepts a price of 0',
    file: 'app/lib/watch.server.ts',
    find: 'else if (wei === 0n)',
    replace: 'else if (false)',
  },
  {
    name: 'the watch form accepts any price however large',
    file: 'app/lib/watch.server.ts',
    find: 'else if (wei > MAX_WATCH_WEI)',
    replace: 'else if (false)',
  },
  {
    name: 'the email is no longer lower-cased before it is stored',
    file: 'app/lib/watch.server.ts',
    find: 'email: email.toLowerCase()',
    replace: 'email',
  },
  {
    name: 'saving the same email twice is counted as a new alert',
    file: 'app/lib/watch.server.ts',
    find: 'const created = !watches.has(key);',
    replace: 'const created = true;',
  },
  {
    name: 'the price parser accepts exponents and signs',
    file: 'app/lib/format.ts',
    find: "const PLAIN_ETH = /^([0-9]{1,12})(?:\\.([0-9]{1,18}))?$/;",
    replace: "const PLAIN_ETH = /^[+-]?([0-9]{1,12})(?:\\.([0-9]{1,18}))?(?:e[0-9]+)?$/i;",
  },
  {
    name: 'an image URI that is not inline, http(s) or ipfs is passed through (javascript: would reach src)',
    file: 'app/lib/format.ts',
    find: "if (/^https?:\\/\\//i.test(uri)) return uri;\n  return null;",
    replace: 'return uri;',
  },
  {
    name: 'a backend 404 is no longer turned into a 404 page',
    file: 'app/lib/api.server.ts',
    find: "if (error.status === 404) throw data({ message: notFoundMessage }, { status: 404 });",
    replace: '',
  },
  {
    name: 'backend down is no longer turned into a 503 page',
    file: 'app/lib/api.server.ts',
    find: 'if (error.status === 503) {',
    replace: 'if (false) {',
  },
  {
    name: 'a token id like 12abc or 1e3 is accepted and sent to the backend',
    file: 'app/lib/api.server.ts',
    find: "if (!raw || !/^[0-9]{1,9}$/.test(raw)) return null;",
    replace: 'if (!raw || Number.isNaN(Number(raw))) return null;',
  },
  {
    name: 'inactive listings are shown',
    file: 'app/lib/api.server.ts',
    find: '.filter(listing => listing.active)',
    replace: '',
  },
  {
    name: 'one failed NFT call fails the whole listings page',
    file: 'app/lib/api.server.ts',
    find: 'await Promise.allSettled(listings.map(listing => getNft(listing.tokenId)))',
    replace: 'await Promise.all(listings.map(listing => getNft(listing.tokenId))).then(all => all.map(value => ({ status: "fulfilled" as const, value })))',
  },
  {
    name: 'the watch action answers 200 when the form is invalid',
    file: 'app/routes/nft.tsx',
    find: "values: result.values }, { status: 400 }",
    replace: "values: result.values }, { status: 200 }",
  },
  {
    name: 'the watch action saves an alert for an NFT that does not exist',
    file: 'app/routes/nft.tsx',
    find: '    await getNft(tokenId);\n  } catch (error) {\n    toRouteError(error, `NFT #${tokenId} does not exist.`);\n  }\n\n  const { created }',
    replace: '  } catch (error) {\n    toRouteError(error, `NFT #${tokenId} does not exist.`);\n  }\n\n  const { created }',
  },
  {
    name: 'the NFT detail loader does not check the token id before calling the backend',
    file: 'app/routes/nft.tsx',
    find: "export async function loader({ params }: Route.LoaderArgs) {\n  const tokenId = parseTokenId(params.tokenId);\n  if (tokenId === null) throw",
    replace: "export async function loader({ params }: Route.LoaderArgs) {\n  const tokenId = Number(params.tokenId);\n  if (false) throw",
  },
  {
    name: 'the price filter stops applying the min bound',
    file: 'app/lib/listings.ts',
    find: 'if (min !== null && price < min) return false;',
    replace: '',
  },
  {
    name: 'the price filter compares prices as text, so 10 ETH sorts below 9 ETH',
    file: 'app/lib/listings.ts',
    find: 'if (min !== null && price < min) return false;',
    replace: 'if (min !== null && String(price) < String(min)) return false;',
  },
  {
    name: 'a min above the max is no longer reported',
    file: 'app/lib/listings.ts',
    find: 'if (min !== null && max !== null && min > max)',
    replace: 'if (false)',
  },
  {
    name: 'a short query like 7 matches every seller address that holds a 7',
    file: 'app/lib/listings.ts',
    find: "(needle.startsWith('0x') && card.listing.seller.toLowerCase().includes(needle))",
    replace: 'card.listing.seller.toLowerCase().includes(needle)',
  },
  {
    name: 'the search text is no longer capped',
    file: 'app/lib/listings.ts',
    find: '.trim().slice(0, MAX_QUERY_LENGTH)',
    replace: '.trim()',
  },
];

function runTests(): { passed: boolean; output: string } {
  const run = spawnSync('npm test', { encoding: 'utf8', shell: true });
  return { passed: run.status === 0, output: `${run.stdout}${run.stderr}` };
}

const baseline = runTests();
if (!baseline.passed) {
  console.error('The untouched code does not pass its tests, so a mutation result would mean nothing.');
  console.error(baseline.output);
  process.exit(1);
}

let caught = 0;
const survivors: string[] = [];

for (const mutation of mutations) {
  const original = readFileSync(mutation.file, 'utf8');
  const occurrences = original.split(mutation.find).length - 1;
  if (occurrences !== 1) {
    console.error(`SETUP ERROR: "${mutation.name}": expected one match in ${mutation.file}, found ${occurrences}`);
    process.exit(1);
  }
  try {
    writeFileSync(mutation.file, original.replace(mutation.find, () => mutation.replace));
    const result = runTests();
    if (result.passed) {
      survivors.push(mutation.name);
      console.log(`SURVIVED  ${mutation.name}`);
    } else {
      caught++;
      console.log(`caught    ${mutation.name}`);
    }
  } finally {
    writeFileSync(mutation.file, original);
  }
}

console.log(`\n${caught} of ${mutations.length} mutations caught.`);
if (survivors.length > 0) {
  console.error(`Survivors: ${survivors.join('; ')}`);
  process.exit(1);
}
