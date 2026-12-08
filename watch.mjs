import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const number = (value) => value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;

async function json(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Provider returned HTTP ' + response.status);
  return response.json();
}

async function observe(mint, key) {
  const [market, chain] = await Promise.all([
    json('https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/' + mint,
      { headers: { 'x-cg-pro-api-key': key } }),
    json(process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo',
        params: [mint, { encoding: 'jsonParsed', commitment: 'finalized' }] })
    })
  ]);
  const token = market.data?.attributes;
  const account = chain.result?.value?.data?.parsed;
  const slot = chain.result?.context?.slot;
  if (!token || account?.type !== 'mint' || !Number.isInteger(slot)) throw new Error('Incomplete market or mint observation.');
  return {
    at: new Date().toISOString(), slot, mint, name: token.name,
    liquidity: number(token.total_reserve_in_usd), volume24h: number(token.volume_usd?.h24),
    mintAuthority: account.info.mintAuthority, freezeAuthority: account.info.freezeAuthority,
    supply: account.info.supply
  };
}

export function evaluate(previous, current) {
  if (!previous) return [];
  const alerts = [];
  for (const field of ['mintAuthority', 'freezeAuthority']) {
    if (previous[field] !== current[field]) alerts.push({ kind: field, before: previous[field], after: current[field] });
  }
  if (previous.liquidity > 0 && current.liquidity != null &&
      current.liquidity <= previous.liquidity * 0.75) {
    alerts.push({ kind: 'indexedLiquidityDrop', before: previous.liquidity, after: current.liquidity });
  }
  return alerts;
}

async function run(mint, loop) {
  if (!MINT.test(mint ?? '')) throw new Error('Usage: node watch.mjs PUBLIC_MINT [--watch]');
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error('Set COINGECKO_API_KEY in the local environment.');
  const file = '.mint-watch-' + mint + '.json';
  let previous;
  try {
    previous = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  do {
    try {
      const current = await observe(mint, key);
      if (!previous || current.slot >= previous.slot) {
        const alerts = evaluate(previous, current);
        const temporary = file + '.' + randomUUID() + '.tmp';
        await writeFile(temporary, JSON.stringify(current), 'utf8');
        await rename(temporary, file);
        previous = current;
        console.log(JSON.stringify({
          ...current, alerts,
          sources: ['https://www.coingecko.com/en/api', 'https://explorer.solana.com/address/' + mint]
        }));
      }
    } catch (error) {
      if (!loop) throw error;
      console.error('Observation failed. Retrying in 5 minutes.');
    }
    if (loop) await new Promise((resolve) => setTimeout(resolve, 300_000));
  } while (loop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv[2], process.argv.includes('--watch')).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
