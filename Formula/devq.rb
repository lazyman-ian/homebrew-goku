class Devq < Formula
  desc "Share a build and test queue across local projects"
  homepage "https://github.com/lazyman-ian/devq"
  version "3.1.0"
  license "MIT"

  if Hardware::CPU.arm?
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-aarch64-apple-darwin.tar.gz"
    sha256 "5c48e4e0220aab9939066008d037c61a3b18213d3e5b2c731385629e77d9f260"
  else
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-x86_64-apple-darwin.tar.gz"
    sha256 "3e0bf32b506a03bc4069c5090ffc127538c47717c190636b13e631cfa4d779a0"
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
