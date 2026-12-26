# Goku Homebrew Tap

## Install devq

```sh
brew install lazyman-ian/goku/devq
devq --version
devq status
```

[devq](https://github.com/lazyman-ian/devq) shares a build and test queue
across terminals and coding agents on macOS. Homebrew selects the native
Apple Silicon or Intel archive. A Rust toolchain is unnecessary.

If Homebrew asks for trust, review the [formula](Formula/devq.rb) and the
[release](https://github.com/lazyman-ian/devq/releases/latest) first.
On versions with explicit trust controls, you can limit trust to this formula.

```sh
brew tap lazyman-ian/goku
brew trust --formula lazyman-ian/goku/devq
brew install lazyman-ian/goku/devq
```

Use `brew upgrade lazyman-ian/goku/devq` for updates. To inspect examples,
look under `$(brew --prefix lazyman-ian/goku/devq)/share/devq/examples`.
The formula leaves user configuration and agent settings untouched.

## Formula updates

The [devq workflow](.github/workflows/devq.yml) checks for a new stable
release daily and can also be triggered manually. It verifies provenance for
both archives against the release tag and workflow. A deterministic generator
updates the pinned SHA-256 values. Native installation and formula tests run
on both Mac architectures before the workflow can update the formula.

## Other formulae

The existing [mst formula](Formula/mst.rb) is maintained separately.
