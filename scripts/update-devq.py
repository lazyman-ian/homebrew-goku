#!/usr/bin/env python3
"""Generate the devq formula from two already verified macOS release archives.

Example: python3 scripts/update-devq.py --version v1.0.0 --assets ./dist
This script is offline. It never runs, extracts or imports code from the release.
"""
import argparse
import hashlib
import re
from pathlib import Path
from string import Template

FORMULA = Path(__file__).resolve().parents[1] / "Formula/devq.rb"
TARGETS = {"arm": "aarch64-apple-darwin", "intel": "x86_64-apple-darwin"}
VERSION = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}")
TEMPLATE = Template('''class Devq < Formula
  desc "Share a build and test queue across local projects"
  homepage "https://github.com/lazyman-ian/devq"
  version "$version"
  license "MIT"

  if Hardware::CPU.arm?
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-aarch64-apple-darwin.tar.gz"
    sha256 "$arm"
  else
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-x86_64-apple-darwin.tar.gz"
    sha256 "$intel"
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
''')


def render(version, assets):
    if not VERSION.fullmatch(version):
        raise ValueError("expected a stable X.Y.Z release")
    hashes = {}
    for arch, target in TARGETS.items():
        path = assets / f"devq-{version}-{target}.tar.gz"
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise ValueError(f"missing or invalid archive {path.name}")
        digest = hashlib.sha256()
        with path.open("rb") as archive:
            for block in iter(lambda: archive.read(1024 * 1024), b""):
                digest.update(block)
        hashes[arch] = digest.hexdigest()
    if hashes["arm"] == hashes["intel"]:
        raise ValueError("expected distinct architecture archives")
    return TEMPLATE.substitute(version=version, **hashes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True)
    parser.add_argument("--assets", type=Path, required=True)
    parser.add_argument("--check", action="store_true", help="compare without writing")
    parser.add_argument("--upgrade-only", action="store_true", help="reject downgrades and changed releases")
    args = parser.parse_args()
    version = args.version.removeprefix("v")
    try:
        formula = render(version, args.assets)
        current = FORMULA.read_text(encoding="utf-8") if FORMULA.exists() else ""
        if formula == current:
            print(f"devq {version} is current")
            return
        if args.check:
            parser.error("formula does not match the release")
        if args.upgrade_only:
            old = re.search(r'^  version "([0-9.]+)"$', current, re.MULTILINE)
            if not old or not VERSION.fullmatch(old[1]):
                parser.error("cannot determine installed formula version")
            if tuple(map(int, version.split("."))) <= tuple(map(int, old[1].split("."))):
                parser.error("automatic updates require a newer version")
        FORMULA.write_text(formula, encoding="utf-8")
        print(f"updated devq to {version}")
    except (OSError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
