import { execFile } from "node:child_process";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface CppSandboxResult {
  available: boolean;
  compiled: boolean;
  passed: boolean;
  score: number;
  passedTests: number;
  totalTests: number;
  mistakeTags: string[];
  stdout: string;
  stderr: string;
}

const DOCKER_IMAGE =
  process.env.CPP_GRADER_IMAGE || "mechatronics-cpp-grader:latest";

export async function runCppInDockerSandbox(
  solutionCode: string,
  harnessCpp: string
): Promise<CppSandboxResult> {
  const workDir = await mkdtemp(path.join(os.tmpdir(), "mech-cpp-"));
  try {
    await chmod(workDir, 0o755);
    await writeFile(path.join(workDir, "solution.hpp"), solutionCode, "utf8");
    await writeFile(path.join(workDir, "harness.cpp"), harnessCpp, "utf8");
    await chmod(path.join(workDir, "solution.hpp"), 0o644);
    await chmod(path.join(workDir, "harness.cpp"), 0o644);

    try {
      const { stdout, stderr } = await execFileAsync(
        "docker",
        [
          "run",
          "--rm",
          "--network=none",
          "--read-only",
          "--tmpfs",
          "/tmp:rw,exec,nosuid,size=32m",
          "--memory=128m",
          "--cpus=0.5",
          "--pids-limit=32",
          "-v",
          `${workDir}:/work:ro`,
          DOCKER_IMAGE,
          "sh",
          "-c",
          "g++ -std=c++17 -O2 -Wall -I/opt/grader -I/work /work/harness.cpp -o /tmp/runner && /tmp/runner",
        ],
        { timeout: 10000, maxBuffer: 256 * 1024 }
      );

      return parseSandboxOutput(stdout, stderr, true);
    } catch (err) {
      const e = err as {
        code?: number | string;
        stdout?: string;
        stderr?: string;
        message?: string;
      };
      const stderr = e.stderr ?? e.message ?? "";
      const stdout = e.stdout ?? "";

      // Distinguish Docker daemon/image missing vs compiler/test non-zero exit
      if (
        stderr.includes("Cannot connect to the Docker daemon") ||
        stderr.includes("No such image") ||
        stderr.includes("Unable to find image") ||
        e.code === "ENOENT"
      ) {
        return {
          available: false,
          compiled: false,
          passed: false,
          score: 0,
          passedTests: 0,
          totalTests: 0,
          mistakeTags: ["sandbox_unavailable"],
          stdout,
          stderr: "Docker C++ grader image is not available on this host.",
        };
      }

      const hasTestMarkers =
        stdout.includes("PASS:") || stdout.includes("FAIL:");
      return parseSandboxOutput(stdout, stderr, hasTestMarkers);
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

function parseSandboxOutput(
  stdout: string,
  stderr: string,
  compiled: boolean
): CppSandboxResult {
  const lines = stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let passedTests = 0;
  const failTags: string[] = [];

  for (const line of lines) {
    if (line.startsWith("PASS:")) {
      passedTests++;
    } else if (line.startsWith("FAIL:")) {
      failTags.push(line.slice("FAIL:".length));
    }
  }

  const totalTests = passedTests + failTags.length;

  if (!compiled || totalTests === 0) {
    return {
      available: true,
      compiled: false,
      passed: false,
      score: 0,
      passedTests: 0,
      totalTests: 0,
      mistakeTags: ["cpp_compile_error"],
      stdout,
      stderr,
    };
  }

  const score = Math.round((passedTests / totalTests) * 100);
  return {
    available: true,
    compiled: true,
    passed: failTags.length === 0,
    score,
    passedTests,
    totalTests,
    mistakeTags: Array.from(new Set(failTags)),
    stdout,
    stderr,
  };
}
