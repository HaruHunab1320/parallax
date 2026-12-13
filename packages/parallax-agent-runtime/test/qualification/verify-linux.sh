#!/bin/sh
# Run after frozen installation with scripts disabled, in a network-denied Linux environment.
set -eu
cd "$(dirname "$0")/../../../.."
[ "$(pwd -P)" = "$PWD" ]
[ "$(cat .nvmrc)" = 24.20.0 ]
[ "$(node -v)" = v24.20.0 ]
[ "$(pnpm -v)" = 10.11.0 ]
[ "$(uname -s)" = Linux ]
for dir in node_modules node_modules/.pnpm; do
  if [ ! -d "$dir" ] || [ -L "$dir" ]; then
    printf 'Expected a physical directory: %s\n' "$dir" >&2
    exit 1
  fi
done
[ -n "${TMPDIR:?}" ] && [ -d "$TMPDIR" ]
[ -n "${npm_config_nodedir:?}" ] && [ -f "$npm_config_nodedir/include/node/node.h" ]
node -e 'const d = require("./packages/parallax-agent-runtime/package.json").dependencies; require("node:assert/strict").deepEqual([d["pty-manager"], d["coding-agent-adapters"]], ["1.12.4", "0.18.1"])'
addon=node_modules/.pnpm/node-pty@1.1.0/node_modules/node-pty/build/Release/pty.node
[ ! -e "$addon" ]
lock_before=$(sha256sum pnpm-lock.yaml)
# The repository allowlists node-pty. Explicit rebuild, not a cached side-effect.
pnpm --filter parallax-agent-runtime rebuild node-pty
[ -f "$addon" ] && [ ! -L "$addon" ]
printf 'Source-built addon: %s\n' "$(sha256sum "$addon" | cut -d ' ' -f 1)"

pkg=packages/parallax-agent-runtime
pnpm --dir "$pkg" run build
pnpm --dir "$pkg" run type-check
pnpm --dir "$pkg" exec tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext \
  test/qualification/check-public.cts test/qualification/check-public.mts
pnpm --dir "$pkg" run test --reporter=json --outputFile="$TMPDIR/parallax-vitest.json"
node - "$TMPDIR/parallax-vitest.json" <<'NODE'
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
assert.equal(report.success, true);
assert.equal(report.numPassedTests, 121);
assert.equal(report.numTotalTests, report.numPassedTests);
assert.deepEqual(report.testResults.map(x => path.relative(process.cwd(), x.name)).sort(),
  ['agent-manager.test.ts', 'ansi-utils.test.ts', 'mcp-server.test.ts', 'tools/index.test.ts']
    .map(x => `packages/parallax-agent-runtime/src/${x}`));
console.log(`Scoped Vitest: ${report.numPassedTests}/${report.numTotalTests} passed`);
NODE
[ "$(sha256sum pnpm-lock.yaml)" = "$lock_before" ]
cd "$pkg"
: > "$TMPDIR/parallax-native.jsonl"
for repeat in 1 2; do
  for mode in require import; do
    for scenario in quiet hook cursor question; do
      timeout --kill-after=2s 15s node test/qualification/native-linux.mjs "$mode" "$scenario" "$repeat" >> "$TMPDIR/parallax-native.jsonl"
    done
  done
done
node - "$TMPDIR/parallax-native.jsonl" <<'NODE'
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map(x => JSON.parse(x));
const expected = ['1', '2'].flatMap(repeat => ['require', 'import'].flatMap(mode =>
  ['quiet', 'hook', 'cursor', 'question'].map(scenario => [repeat, mode, scenario])));
assert.deepEqual(rows.map(x => [x.repeat, x.mode, x.scenario]), expected);
for (const x of rows) {
  assert.equal(x.runtime, 'v24.20.0');
  assert.equal(x.arch, process.arch);
  assert.equal(x.exitCode, 0);
  assert.equal(x.cleanup, 'ESRCH');
  assert.match(x.nativeSha256, /^[a-f0-9]{64}$/);
  assert.equal(x.nativeSha256, rows[0].nativeSha256);
  console.log(JSON.stringify(x));
}
console.log(`Native Linux PTY: ${rows.length}/${expected.length} passed (both entry points, every child reaped)`);
NODE
