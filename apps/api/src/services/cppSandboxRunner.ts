import { execFile } from "node:child_process";
import fs from "node:fs";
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

const FORBIDDEN_CPP_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bsystem\s*\(/, reason: "system() calls are not permitted" },
  { pattern: /\bpopen\s*\(/, reason: "popen() calls are not permitted" },
  { pattern: /\bexec(?:l|le|lp|v|ve|vp|vpe)?\s*\(/, reason: "exec* calls are not permitted" },
  { pattern: /\bfork\s*\(/, reason: "fork() calls are not permitted" },
  { pattern: /<\s*(?:fstream|filesystem|sys\/socket\.h|unistd\.h|dlfcn\.h)\s*>/, reason: "System/IO header not permitted in firmware grader" },
  { pattern: /\basm\s*\(|__asm__/, reason: "Inline assembly is not permitted" },
];

export function validateSafeCppSubmission(code: string): string | null {
  for (const rule of FORBIDDEN_CPP_PATTERNS) {
    if (rule.pattern.test(code)) {
      return rule.reason;
    }
  }
  return null;
}

function resolveGraderIncludeDir(): string | null {
  const candidates = [
    "/opt/grader",
    path.resolve(process.cwd(), "docker/cpp-grader"),
    path.resolve(process.cwd(), "../../docker/cpp-grader"),
    path.resolve(import.meta.dirname, "../../../../docker/cpp-grader"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "esp_mock.hpp"))) {
      return dir;
    }
  }
  return null;
}

export async function runCppInNativeSandbox(
  solutionCode: string,
  harnessCpp: string
): Promise<CppSandboxResult> {
  const safetyError = validateSafeCppSubmission(solutionCode);
  if (safetyError) {
    return {
      available: true,
      compiled: false,
      passed: false,
      score: 0,
      passedTests: 0,
      totalTests: 0,
      mistakeTags: ["unsafe_cpp_submission"],
      stdout: "",
      stderr: `Rejected submission: ${safetyError}`,
    };
  }

  const graderDir = resolveGraderIncludeDir();
  if (!graderDir) {
    return {
      available: false,
      compiled: false,
      passed: false,
      score: 0,
      passedTests: 0,
      totalTests: 0,
      mistakeTags: ["sandbox_unavailable"],
      stdout: "",
      stderr: "C++ grader headers (esp_mock.hpp) not found on this host.",
    };
  }

  const workDir = await mkdtemp(path.join(os.tmpdir(), "mech-native-cpp-"));
  try {
    await chmod(workDir, 0o755);
    await writeFile(path.join(workDir, "solution.hpp"), solutionCode, "utf8");
    await writeFile(path.join(workDir, "harness.cpp"), harnessCpp, "utf8");

    try {
      const cmd = `ulimit -t 5 -f 2048 2>/dev/null || true; g++ -std=c++17 -O2 -Wall -I"${graderDir}" -I"${workDir}" "${workDir}/harness.cpp" -o "${workDir}/runner" && "${workDir}/runner"`;
      const { stdout, stderr } = await execFileAsync("sh", ["-c", cmd], {
        timeout: 8000,
        maxBuffer: 256 * 1024,
      });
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
      if (
        e.code === "ENOENT" ||
        stderr.includes("g++: not found") ||
        stderr.includes("g++: command not found")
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
          stderr: "Native g++ compiler is not available on this host.",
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

export async function runCppInDockerSandbox(
  solutionCode: string,
  harnessCpp: string
): Promise<CppSandboxResult> {
  const safetyError = validateSafeCppSubmission(solutionCode);
  if (safetyError) {
    return {
      available: true,
      compiled: false,
      passed: false,
      score: 0,
      passedTests: 0,
      totalTests: 0,
      mistakeTags: ["unsafe_cpp_submission"],
      stdout: "",
      stderr: `Rejected submission: ${safetyError}`,
    };
  }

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

      // Distinguish Docker daemon/image missing -> fallback seamlessly to native g++
      if (
        stderr.includes("Cannot connect to the Docker daemon") ||
        stderr.includes("No such image") ||
        stderr.includes("Unable to find image") ||
        e.code === "ENOENT"
      ) {
        return runCppInNativeSandbox(solutionCode, harnessCpp);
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
