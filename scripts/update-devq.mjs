#!/usr/bin/env node
// Both archives must already be verified. Hash bytes offline without extracting or running them.
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const formula = join(import.meta.dirname, '../Formula/devq.rb')
const stable = /^(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}$/
const usage = 'Usage: node scripts/update-devq.mjs --version vX.Y.Z --assets DIR [--check] [--upgrade-only]'

async function checksum(assets, version, arch) {
  const name = `devq-${version}-${arch}-apple-darwin.tar.gz`
  const path = join(assets, name)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat?.isFile() || !stat.size) throw new Error('missing or invalid archive ' + name)
  const hash = createHash('sha256')
  for await (const block of createReadStream(path)) hash.update(block)
  return hash.digest('hex')
}

async function render(version, assets) {
  if (!stable.test(version)) throw new Error('expected a stable X.Y.Z release')
  const arm = await checksum(assets, version, 'aarch64')
  const intel = await checksum(assets, version, 'x86_64')
  if (arm === intel) throw new Error('expected distinct architecture archives')
  return `class Devq < Formula
  desc "Share a build and test queue across local projects"
  homepage "https://github.com/lazyman-ian/devq"
  version "${version}"
  license "MIT"

  if Hardware::CPU.arm?
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-aarch64-apple-darwin.tar.gz"
    sha256 "${arm}"
  else
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-x86_64-apple-darwin.tar.gz"
    sha256 "${intel}"
  end

  depends_on :macos

  def install
    libexec.install "devq", "dev_limit_jest.cjs"
    bin.install_symlink libexec/"devq"
    bin.install_symlink libexec/"devq" => "dev-limit"
    doc.install "docs"
    pkgshare.install "examples"
  end

  test do
    assert_equal "devq #{version}", shell_output("#{bin}/devq --version").strip
    assert_equal "devq #{version}", shell_output("#{bin}/dev-limit --version").strip
    assert_path_exists libexec/"dev_limit_jest.cjs"
    assert_operator JSON.parse(shell_output("#{bin}/devq status --json")).fetch("workers"), :>, 0
    payload = { tool_name: "Bash", tool_input: { command: "cargo test" } }.to_json
    output = JSON.parse(pipe_output("#{bin}/devq --hook", payload, 0))
    assert_equal "deny", output.dig("hookSpecificOutput", "permissionDecision")
    assert_equal "queued", shell_output("#{bin}/devq -- /bin/echo queued").strip
  end
end
`
}

function requireUpgrade(current, version) {
  const old = current.match(/^  version "([0-9.]+)"$/m)?.[1]
  if (!stable.test(old)) throw new Error('cannot determine installed formula version')
  const previous = old.split('.').map(BigInt)
  for (const [i, part] of version.split('.').map(BigInt).entries()) {
    if (part > previous[i]) return
    if (part < previous[i]) break
  }
  throw new Error('automatic updates require a newer version')
}

async function main() {
  const { values } = parseArgs({ options: {
    version: { type: 'string' },
    assets: { type: 'string' },
    check: { type: 'boolean' },
    'upgrade-only': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  } })
  if (values.help) {
    console.log(usage)
    console.log('  --check         Compare without writing')
    console.log('  --upgrade-only  Reject downgrades and changed releases')
    return
  }
  if (values.version === undefined || values.assets === undefined) {
    throw new Error('--version and --assets are required')
  }
  const version = values.version.replace(/^v/, '')
  const content = await render(version, values.assets)
  const current = existsSync(formula) ? readFileSync(formula, 'utf8') : ''
  if (content === current) {
    console.log(`devq ${version} is current`)
    return
  }
  if (values.check) throw new Error('formula does not match the release')
  if (values['upgrade-only']) requireUpgrade(current, version)
  writeFileSync(formula, content)
  console.log(`updated devq to ${version}`)
}

main().catch(error => {
  console.error(usage)
  console.error('update-devq.mjs: error: ' + error.message)
  process.exitCode = 2
})
