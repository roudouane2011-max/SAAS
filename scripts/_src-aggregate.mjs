/**
 * Wave 12C helper for verify suites: aggregated source of the split
 * frontend monoliths. `src/types.ts` and `src/lib/api.ts` are now barrels
 * over domain slices (ADR-046); suites that grep declarations/methods must
 * read barrel + every slice. `_src-aggregate.mjs` does not match the
 * `verify-*` runner glob.
 */
import { readdirSync, readFileSync } from 'node:fs';

const joinDir = (dir) =>
  readdirSync(dir)
    .sort()
    .map((f) => readFileSync(`${dir}/${f}`, 'utf8'))
    .join('\n');

export const readTypes = () => `${readFileSync('src/types.ts', 'utf8')}\n${joinDir('src/types')}`;
export const readApi = () => `${readFileSync('src/lib/api.ts', 'utf8')}\n${joinDir('src/lib/api')}`;

/** Wave 13A: a view file plus every file in its extracted-sections directory. */
export const readWithDir = (file, dir) => `${readFileSync(file, 'utf8')}\n${joinDir(dir)}`;
