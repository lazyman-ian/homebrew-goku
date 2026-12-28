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

## Upgrade devq

**Moving from 1.x to 2.x?** Pause new submissions and let all running and
queued 1.x commands finish first. The versions use different slot locks.
Update wrappers that used `--light` or `--heavy` and check whether an old
`workers` setting still caps each job. See the
[migration guide](https://github.com/lazyman-ian/devq/blob/main/docs/upgrading.md).

```sh
brew update
brew upgrade lazyman-ian/goku/devq
"$(brew --prefix lazyman-ian/goku/devq)/bin/devq" --version
```

The formula leaves user configuration and agent settings untouched. If you
use multiple installations, check the executable selected by each agent.
Examples live under `$(brew --prefix lazyman-ian/goku/devq)/share/devq/examples`.

## Formula updates

The [devq workflow](.github/workflows/devq.yml) checks for a new stable
release every six hours and can also be triggered manually. It verifies provenance for
both archives against the release tag and workflow. A deterministic generator
updates the pinned SHA-256 values. Native installation and formula tests run
on both Mac architectures before the workflow can update the formula.

Apple Silicon tests start on macOS 27 (`xcode-27`). If that job fails or
cannot get a runner, macOS 26 tests the same formula. One complete Apple
Silicon pass and a separate Intel pass are required. Re-run **Apple Silicon
(primary)** to try 27 first again. Scheduled checks skip both architectures
when the formula is current.

Select the manual macOS 26 trial to exercise the committed formula on Apple
Silicon and Intel. Trial runs never publish formula updates.

## Other formulae

The existing [mst formula](Formula/mst.rb) is maintained separately.
