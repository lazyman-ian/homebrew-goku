class Devq < Formula
  desc "Share a build and test queue across local projects"
  homepage "https://github.com/lazyman-ian/devq"
  version "2.6.1"
  license "MIT"

  if Hardware::CPU.arm?
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-aarch64-apple-darwin.tar.gz"
    sha256 "791118d84bdaa2040414394da87db0b87f3eff41262fd472ef8e8cae6b411d0f"
  else
    url "https://github.com/lazyman-ian/devq/releases/download/v#{version}/devq-#{version}-x86_64-apple-darwin.tar.gz"
    sha256 "203c3d697f3ec62e07063214eb482f9ef7f243c2b363c98283768e0df2e864eb"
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
