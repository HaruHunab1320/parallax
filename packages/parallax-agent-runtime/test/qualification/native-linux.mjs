import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const [mode, scenario, repeat] = process.argv.slice(2);
const completionsExpected = {
  quiet: '\r\nOwned quiet report: four seats.\r\n✻ Cooked for 1s\r\n❯ \x1b[7m \x1b[27m',
  hook: '\r\nOwned hook report: four seats.',
  cursor: '\r\n  <owned\r\n    seats="four"\r\n  >\r\n✻ Cooked for 1s\r\n❯ \x1b[7m \x1b[27m',
  question: '\r\n\x1b[36m⏺\x1b[0m The booking now retains four seats.\r\n✻ Cooked for 1s\r\n❯ \x1b[7m \x1b[27m',
};
assert.ok(['require', 'import'].includes(mode) && Object.hasOwn(completionsExpected, scenario));
assert.ok(['1', '2'].includes(repeat));
assert.equal(process.version, 'v24.20.0');
assert.equal(process.platform, 'linux');
const pkg = fileURLToPath(new URL('../../', import.meta.url));
assert.equal(process.cwd(), realpathSync(pkg));
const virtualStore = resolve(pkg, '../../node_modules/.pnpm');
assert.ok(lstatSync(virtualStore).isDirectory());
assert.equal(realpathSync(virtualStore), virtualStore);
const req = createRequire(import.meta.url);
const load = mode === 'require' ? req : (specifier) => import(specifier);
const readManifest = (base) => JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'));
for (const [name, version, cjs, esm] of [
  ['pty-manager', '1.12.4', 'index.js', 'index.mjs'],
  ['coding-agent-adapters', '0.18.1', 'index.cjs', 'index.js'],
]) {
  const entry = mode === 'require' ? req.resolve(name) : fileURLToPath(import.meta.resolve(name));
  const physical = join(virtualStore, `${name}@${version}`, 'node_modules', name);
  assert.equal(realpathSync(entry), join(physical, 'dist', mode === 'require' ? cjs : esm));
  assert.equal(readManifest(physical).version, version);
}
const { PTYManager, ensurePty } = await load('pty-manager');
const { ClaudeAdapter } = await load('coding-agent-adapters');
const { AgentManager, ensurePty: runtimeEnsurePty } = await load(mode === 'require' ? '../../dist/index.js' : '../../dist/index.mjs');
assert.equal(runtimeEnsurePty, ensurePty, 'the built runtime uses the matching installed export');
const ptyReq = createRequire(req.resolve('pty-manager'));
const nodePtyRoot = dirname(ptyReq.resolve('node-pty/package.json'));
assert.equal(nodePtyRoot, join(virtualStore, 'node-pty@1.1.0', 'node_modules', 'node-pty'));
assert.equal(readManifest(nodePtyRoot).version, '1.1.0');
const adapterTypes = join(virtualStore, 'adapter-types@0.2.1', 'node_modules', 'adapter-types');
assert.equal(realpathSync(ptyReq.resolve('adapter-types')), join(adapterTypes, 'dist/index.js'));
assert.equal(readManifest(adapterTypes).version, '0.2.1');
const native = join(nodePtyRoot, 'build/Release/pty.node');
assert.ok(lstatSync(native).isFile());
assert.equal(realpathSync(native), native);
const elf = readFileSync(native);
assert.equal(elf.subarray(0, 4).toString('hex'), '7f454c46');
assert.equal(elf[4], 2, '64-bit ELF');
assert.equal(elf[5], 1, 'little-endian ELF');
assert.ok(Object.hasOwn({ x64: 62, arm64: 183 }, process.arch));
assert.equal(elf.readUInt16LE(18), { x64: 62, arm64: 183 }[process.arch]);

class OwnedClaude extends ClaudeAdapter {
  getCommand() { return process.execPath; }
  getArgs() { return [fileURLToPath(new URL('./owned-fixture.mjs', import.meta.url))]; }
}
const logger = { trace() {}, debug() {}, info() {}, warn() {}, error() {} };
const manager = new AgentManager(logger);
await manager.initialize();
assert.ok(manager.ptyManager instanceof PTYManager);
manager.ptyManager.registerAdapter(new OwnedClaude());
const statuses = [], stopped = [], exitCodes = [], questions = [], completions = [], messages = [], errors = [], lifecycle = [];
let output = '', pid;
manager.on('agent_started', (handle) => {
  lifecycle.push('started');
  pid = handle.pid;
  const session = manager.ptyManager.getSession(handle.id);
  assert.ok(session.adapter instanceof OwnedClaude);
  session.on('status_changed', (status) => statuses.push(status));
  session.on('task_complete', (raw) => completions.push(raw));
  session.on('exit', (code) => exitCodes.push(code));
  manager.ptyManager.attachTerminal(handle.id).onData((bytes) => { output += bytes; });
});
manager.on('agent_ready', () => lifecycle.push('ready'));
manager.on('agent_stopped', (handle, reason) => { stopped.push([handle.status, handle.exitCode, reason]); lifecycle.push('stopped'); });
manager.on('task_complete', (handle) => { assert.equal(handle.id, scenario); lifecycle.push('complete'); });
manager.on('question', (handle, text) => { assert.equal(handle.id, scenario); questions.push(text); });
manager.on('message', (message) => messages.push([message.direction, message.type, message.content]));
for (const event of ['agent_error', 'auth_required', 'login_required', 'blocking_prompt']) manager.on(event, () => errors.push(event));
async function wait(predicate, phase) {
  const end = performance.now() + 3000;
  while (!predicate()) {
    assert.deepEqual(errors, []);
    assert.ok(performance.now() < end, `${scenario}/${mode}: ${phase}`);
    await delay(10);
  }
}
async function send(text) {
  const result = await manager.send(scenario, text);
  assert.deepEqual([result.agentId, result.content, result.direction, result.type], [scenario, text, 'inbound', 'task']);
}
const workdir = await mkdtemp(join(process.env.TMPDIR, 'owned-pty-'));
try {
  const handle = await manager.spawn({ id: scenario, name: 'owned-qualification', type: 'claude', workdir,
    capabilities: [], inheritProcessEnv: false, skipAdapterAutoResponse: true, readySettleMs: 10 });
  assert.equal(handle.pid, pid);
  assert.ok(Number.isSafeInteger(pid) && pid > 1);
  await wait(() => lifecycle.includes('ready'), 'runtime ready');
  assert.equal((await manager.get(scenario)).status, 'ready');
  await send(scenario);
  const marker = { quiet: 'Owned quiet report: four seats.', hook: 'Owned hook report: four seats.', cursor: 'seats="four"', question: 'Which seat count' }[scenario];
  await wait(() => output.includes(marker), 'child output');
  const session = manager.ptyManager.getSession(scenario);
  if (scenario === 'hook') manager.notifyHookEvent(scenario, 'task_complete');
  if (scenario === 'question') {
    manager.notifyHookEvent(scenario, 'task_complete');
    await wait(() => questions.length === 1, 'forwarded question');
    assert.deepEqual(questions, ['Which seat count should the booking retain?']);
    assert.deepEqual(messages, [['outbound', 'question', questions[0]]]);
    assert.deepEqual(completions, [], 'hook cannot complete an unanswered question');
    await send('four');
    await wait(() => output.includes('The booking now retains'), 'fresh answer bytes');
    manager.notifyHookEvent(scenario, 'task_complete');
  } else assert.deepEqual(questions, []);
  await wait(() => lifecycle.includes('complete'), 'runtime completion');
  assert.equal((await manager.get(scenario)).status, 'ready');
  assert.deepEqual(completions, [completionsExpected[scenario]]);
  if (scenario === 'cursor') assert.equal(session.adapter.parseOutput(completions[0]), null);
  assert.equal(session.getOutputBuffer(), '');
  assert.deepEqual(statuses, scenario === 'question' ? ['busy', 'ready', 'busy', 'ready'] : ['busy', 'ready']);
  let log = '';
  for await (const line of manager.logs(scenario)) log += `${line}\n`;
  assert.ok(log.includes(marker));
  manager.writeRaw(scenario, '\x08');
  await wait(() => stopped.length > 0, 'clean natural exit');
  assert.deepEqual(stopped, [['stopped', undefined, 'normal exit']]);
  assert.deepEqual(exitCodes, [0]);
  assert.deepEqual(lifecycle, ['started', 'ready', 'complete', 'stopped']);
  assert.deepEqual(errors, []);
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
  assert.ok(process.report.getReport().sharedObjects.includes(native), 'the runtime loaded the source-built Linux add-on');
  console.log(JSON.stringify({ mode, scenario, repeat, runtime: process.version, arch: process.arch,
    nativeSha256: createHash('sha256').update(elf).digest('hex'), exitCode: 0, cleanup: 'ESRCH' }));
} finally {
  if (pid && stopped.length === 0) await manager.stop(scenario, { force: true, timeout: 500 });
  await rm(workdir, { recursive: true, force: true });
}
