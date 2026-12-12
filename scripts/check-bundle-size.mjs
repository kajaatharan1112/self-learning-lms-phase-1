#!/usr/bin/env node
/**
 * Bundle-size budget (offline-first decision: initial client JS ≤ 100 KB gzip).
 *
 * Reads the Vite client manifest and SvelteKit's generated route dictionary after
 * `npm run build` and, for every route, computes the JavaScript a first visit downloads:
 * SvelteKit's entry chunks + root layout/error nodes + the route's layouts and page,
 * following static imports (dynamic imports are lazy and excluded). Fails when the heaviest
 * route is over budget.
 *
 * Usage: node scripts/check-bundle-size.mjs [--budget-kb 100]
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const CLIENT_DIR = '.svelte-kit/output/client';
const MANIFEST = join(CLIENT_DIR, '.vite/manifest.json');
const ROUTES = '.svelte-kit/generated/build/client-optimized/app.js';

const flag = process.argv.indexOf('--budget-kb');
const budgetKb = Number(flag > -1 ? process.argv[flag + 1] : (process.env.JS_BUDGET_KB ?? 100));

if (!existsSync(MANIFEST)) {
	console.error(`No ${MANIFEST}. Run "npm run build" first.`);
	process.exit(2);
}

/** @typedef {{ file: string, name?: string, isEntry?: boolean, imports?: string[] }} Chunk */
/** @type {unknown} */
const rawManifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const manifest = /** @type {Record<string, Chunk>} */ (rawManifest);
/** @param {string} key @returns {Chunk} */
function entry(key) {
	const chunk = manifest[key];
	if (!chunk) throw new Error(`Unknown manifest key ${key}`);
	return chunk;
}
/** @type {Map<string, number>} */
const gzipCache = new Map();

/** @param {string} file @returns {number} */
function gzipBytes(file) {
	let bytes = gzipCache.get(file);
	if (bytes === undefined) {
		bytes = gzipSync(readFileSync(join(CLIENT_DIR, file)), { level: 9 }).length;
		gzipCache.set(file, bytes);
	}
	return bytes;
}

/** @param {string[]} keys @returns {string[]} */
function closure(keys) {
	/** @type {Set<string>} */
	const seen = new Set();
	const stack = [...keys];
	while (stack.length) {
		const key = stack.pop();
		if (!key || seen.has(key) || !manifest[key]) continue;
		seen.add(key);
		stack.push(...(entry(key).imports ?? []));
	}
	return [...seen].map((k) => entry(k).file).filter((f) => f.endsWith('.js'));
}

const keys = Object.keys(manifest);
const byName = (/** @type {RegExp} */ re) => keys.filter((k) => re.test(entry(k).name ?? ''));
const base = [...byName(/^entry\//), ...byName(/^nodes\/[01]$/)];
const nodeKey = (/** @type {number} */ n) => keys.find((k) => entry(k).name === `nodes/${n}`);

/** Route id → node indexes (page + layouts), from `export const dictionary = { "/x": [~4,[2]] }`. */
const routes = [...readFileSync(ROUTES, 'utf8').matchAll(/^\s*"([^"]+)":\s*\[([^\n]*)\],?$/gm)].map(
	/** @returns {{ id: string, nodes: number[] }} */ ([, id = '', nums = '']) => ({
		id,
		nodes: [...nums.matchAll(/\d+/g)].map((m) => Number(m[0]))
	})
);

const kb = (/** @type {number} */ n) => (n / 1024).toFixed(1);
const sum = (/** @type {string[]} */ files) => files.reduce((t, f) => t + gzipBytes(f), 0);

const rows = (routes.length ? routes : [{ id: '(shell)', nodes: [] }]).map((route) => {
	const extra = route.nodes.map(nodeKey).filter((k) => k !== undefined);
	return { node: route.id, bytes: sum(closure([...base, ...extra])) };
});
rows.sort((a, b) => b.bytes - a.bytes);

const allJs = [...new Set(Object.values(manifest).map((m) => m.file))].filter((f) =>
	f.endsWith('.js')
);
const worst = rows[0] ?? { node: '(none)', bytes: 0 };

console.log('Initial client JS per route (gzip):');
for (const r of rows) console.log(`  ${r.node.padEnd(20)} ${kb(r.bytes).padStart(7)} KB`);
console.log(`Total client JS (all chunks, gzip): ${kb(sum(allJs))} KB`);
console.log(
	`Budget: ${budgetKb} KB · heaviest initial load: ${kb(worst.bytes)} KB (${worst.node})`
);

if (worst.bytes > budgetKb * 1024) {
	console.error(`✖ Over budget by ${kb(worst.bytes - budgetKb * 1024)} KB.`);
	process.exit(1);
}
console.log('✔ Within budget.');
