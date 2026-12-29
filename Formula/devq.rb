class Devq < Formula
  desc "Share a build and test queue across local projects"
  homepage "https://github.com/lazyman-ian/devq"
  version "2.4.0"
  license "MIT"

  if Hardware::CPU.arm?
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-aarch64-apple-darwin.tar.gz"
    sha256 "73baae74fea8f6083f47e80ca9d8989b42b710204c0c8b8b6427fb7e8a024bee"
  else
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-x86_64-apple-darwin.tar.gz"
    sha256 "3481b2e15879b8f500f71a0e9329def5c3a7ad5210c0e4d4176d059a393ee64c"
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
