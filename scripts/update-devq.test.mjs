import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, beforeEach, test } from 'node:test'

// Run the real CLI against its own copy of the Tap, without touching the checkout.
const root = mkdtempSync(join(tmpdir(), 'devq-tap-'))
after(() => rmSync(root, { recursive: true, force: true }))
mkdirSync(join(root, 'Formula'))
mkdirSync(join(root, 'scripts'))
const program = join(root, 'scripts/update-devq.mjs')
copyFileSync(join(import.meta.dirname, 'update-devq.mjs'), program)
const formula = join(root, 'Formula/devq.rb')
const assets = join(root, 'release assets')
const archive = (version, arch) => join(assets, `devq-${version}-${arch}-apple-darwin.tar.gz`)
const args = version => ['--version', version, '--assets', assets]
const read = () => existsSync(formula) ? readFileSync(formula, 'utf8') : undefined
beforeEach(() => {
  rmSync(formula, { force: true })
  rmSync(assets, { recursive: true, force: true })
  mkdirSync(assets)
})

function run(argv, error) {
  const before = read()
  const result = spawnSync(process.execPath, [program, ...argv], { cwd: assets, encoding: 'utf8' })
  assert.equal(result.status, error ? 2 : 0, result.stderr)
  if (error) {
    assert.match(result.stderr, error)
    assert.equal(read(), before)
  }
  return result.stdout.trim()
}

function release(version, arm = 'arm', intel = 'intel') {
  writeFileSync(archive(version, 'aarch64'), arm)
  writeFileSync(archive(version, 'x86_64'), intel)
  return args(version)
}

test('parse the public command line and reject unstable versions', () => {
  assert.match(run(['-h']), /--upgrade-only/)
  run([], /--version and --assets/)
  run(['--version', '1.0.0'], /--version and --assets/)
  run(['--unknown'], /Unknown option/)
  for (const version of ['1', '1.2', '1.2.3-beta', '01.2.3', 'v1.02.3', 'vv1.2.3', '1.2.3\n']) {
    run(args(version), /expected a stable X.Y.Z/)
  }
})

test('reject missing, empty, symlink, directory and identical archives', () => {
  const version = '2.0.0'
  const invalid = /missing or invalid archive/
  run(args(version), invalid)
  const arm = archive(version, 'aarch64'), intel = archive(version, 'x86_64')
  writeFileSync(arm, 'arm')
  run(args(version), /missing or invalid archive devq-2.0.0-x86_64/)
  writeFileSync(intel, '')
  run(args(version), invalid)
  rmSync(intel)
  symlinkSync(arm, intel)
  run(args(version), invalid)
  rmSync(intel)
  mkdirSync(intel)
  run(args(version), invalid)
  rmSync(intel, { recursive: true })
  writeFileSync(intel, 'arm')
  run(args(version), /expected distinct architecture archives/)
})

test('match the complete formula template and hash both archives without extracting', () => {
  const version = '3.0.1'
  const samples = [Buffer.alloc(1048577, 255), Buffer.from('not a tarball')]
  release(version, ...samples)
  const tag = args('v' + version)
  run([...tag, '--check'], /formula does not match/)
  assert.equal(run(tag), 'updated devq to 3.0.1')
  const expected = readFileSync(join(import.meta.dirname, '../Formula/devq.rb'), 'utf8')
    .replace(/^  version ".*"$/m, '  version "3.0.1"')
    .replace(/[a-f0-9]{64}/g, () => createHash('sha256').update(samples.shift()).digest('hex'))
  assert.equal(read(), expected)
  assert.equal(run([...args(version), '--check']), 'devq 3.0.1 is current')
  assert.equal(run([...tag, '--upgrade-only']), 'devq 3.0.1 is current')
  run([...release(version, 'changed'), '--check'], /formula does not match/)
  run([...tag, '--upgrade-only'], /automatic updates require a newer version/)
})

test('automatic updates accept only strictly newer numeric version tuples', () => {
  const upgrade = version => [...release(version), '--upgrade-only']
  run(upgrade('1.0.0'), /cannot determine installed/)
  writeFileSync(formula, '  version "1.2"\n')
  run(upgrade('1.0.0'), /cannot determine installed/)
  run(release('1.9.9'))
  run(upgrade('1.8.100'), /automatic updates require a newer version/)
  for (const version of ['1.9.10', '1.10.0', '2.0.0', '2.0.9007199254740992', '2.0.9007199254740993']) {
    assert.equal(run(upgrade(version)), 'updated devq to ' + version)
  }
  assert.equal(run(release('0.1.0')), 'updated devq to 0.1.0')
})
