import assert from 'node:assert/strict';
assert.equal(process.version, 'v24.20.0');
assert.ok(process.stdin.isTTY && process.stdout.isTTY, 'requires a real PTY');
assert.equal(process.env.NODE_OPTIONS, undefined);
assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
assert.equal(process.env.OPENAI_API_KEY, undefined);
process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
const watchdog = setTimeout(() => process.exit(72), 10000);
let input = '';
process.stdin.on('data', chunk => {
  for (const ch of chunk) {
    if (ch === '\x08') {
      clearTimeout(watchdog);
      process.stdin.pause();
      return;
    }
    if (ch !== '\r') { input += ch; continue; }
    assert.ok(['quiet', 'hook', 'cursor', 'question', 'four'].includes(input), `unexpected input ${input}`);
    if (input === 'quiet') process.stdout.write('\nOwned quiet report: four seats.\n✻ Cooked for 1s\n❯ \x1b[7m \x1b[27m');
    if (input === 'hook') process.stdout.write('\nOwned hook report: four seats.');
    if (input === 'cursor') process.stdout.write('\n  <owned\n    seats="four"\n  >\n✻ Cooked for 1s\n❯ \x1b[7m \x1b[27m');
    if (input === 'question') process.stdout.write('\nWhich seat count should the booking retain?');
    if (input === 'four') process.stdout.write('\n\x1b[36m⏺\x1b[0m The booking now retains four seats.\n✻ Cooked for 1s\n❯ \x1b[7m \x1b[27m');
    input = '';
  }
});
// Let the runtime publish session_started and install its output observer before the first byte.
setTimeout(() => process.stdout.write('How can I help\n'), 100);
