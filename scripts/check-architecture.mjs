#!/usr/bin/env node
/**
 * Lightweight architecture boundary check for the feature-first layout.
 *
 * Run from anywhere with: node scripts/check-architecture.mjs
 *
 * It checks imports only (no application code is executed):
 *  - shared code (backend com.ielts.speaking.shared, frontend src/shared) must not import features/app;
 *  - features must not import app code or another feature's controller;
 *  - cross-feature imports must be in the explicit allowlist below;
 *  - the removed legacy top-level folders/packages must not return.
 *
 * When a new feature or an intentional new feature dependency is added, update the allowlist here.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FRONTEND_SRC = path.join(ROOT, "frontend", "src");
const BACKEND_MAIN = path.join(ROOT, "backend-springboot", "src", "main", "java", "com", "ielts", "speaking");
const BACKEND_TEST = path.join(ROOT, "backend-springboot", "src", "test", "java", "com", "ielts", "speaking");

const BACKEND_FEATURES = new Set([
  "account", "admin", "auth", "billing", "identity", "learner", "quota", "roleplay", "speaking",
]);

// Feature -> other features it may import. `shared` is always allowed and is not listed.
const BACKEND_ALLOWED = {
  account: ["billing", "identity", "quota", "roleplay"],
  admin: ["billing", "identity"],
  auth: ["identity"],
  billing: ["identity"],
  identity: [],
  learner: [],
  quota: [],
  roleplay: ["billing", "identity", "quota"],
  speaking: ["identity", "learner", "quota"], // H2.1: grading callback normalizes learner mistakes
};

// Existing cross-feature imports. Cycles through the learner sync / pronunciation APIs are
// intentional today; add a new edge here only after owner review.
const FRONTEND_ALLOWED = {
  account: ["auth", "learner", "speaking"], // H1b: read-only learning-data overview and recordings
  admin: ["auth"],
  auth: [],
  billing: ["auth"],
  dashboard: ["auth", "speaking"],
  flashcard: ["learner", "practice", "speaking", "vocabulary"], // H2 revision 4.3: inline mistake practice components
  history: ["learner", "roleplay", "speaking"], // H1b: roleplay/mock history reads learner APIs and scenario catalog
  landing: ["auth"],
  learner: ["flashcard", "mock", "vocabulary"],
  mock: ["auth", "learner", "speaking"],
  mistakes: ["learner"], // H2.4: Sổ lỗi reads/writes learner mistake APIs
  practice: ["auth", "learner", "speaking"], // H2.3: focused retry reads the selected fix
  roleplay: ["auth", "learner"],
  speaking: ["learner", "vocabulary"], // H2.2: one-fix card reads learner mistake API
  vocabulary: ["learner", "speaking"],
};

const LEGACY_BACKEND_PACKAGES = ["controller", "service", "dto", "entity", "repository", "config", "security"];
const LEGACY_FRONTEND_DIRS = ["components", "lib"];
const violations = [];

function relative(file) {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

function report(file, line, message) {
  violations.push(`${relative(file)}${line ? ":" + line : ""}  ${message}`);
}

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

// ── Backend ───────────────────────────────────────────────────────────────────
const backendFeatureDirs = readdirSync(BACKEND_MAIN, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "shared")
  .map((entry) => entry.name)
  .sort();
const backendNames = [...BACKEND_FEATURES].sort();
if (backendFeatureDirs.join(",") !== backendNames.join(",")) {
  report(BACKEND_MAIN, 0,
    `backend feature folders (${backendFeatureDirs.join(", ")}) do not match BACKEND_FEATURES (${backendNames.join(", ")})`);
}
if (Object.keys(BACKEND_ALLOWED).sort().join(",") !== backendNames.join(",")) {
  report(path.join(ROOT, "scripts", "check-architecture.mjs"), 0,
    "BACKEND_ALLOWED must contain one entry for every backend feature");
}

let javaFiles = 0;
for (const base of [BACKEND_MAIN, BACKEND_TEST]) {
  for (const file of listFiles(base).filter((f) => f.endsWith(".java"))) {
    const rel = path.relative(base, file).split(path.sep);
    if (rel.length < 2) continue;
    const source = rel[0];
    if (source !== "shared" && !BACKEND_FEATURES.has(source)) continue;
    javaFiles += 1;
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      const match = line.match(/^\s*import\s+(?:static\s+)?com\.ielts\.speaking\.([A-Za-z0-9_.]+);/);
      if (!match) return;
      const segments = match[1].split(".");
      const target = segments[0];
      const layer = segments[1];
      if (target === source) return;
      if (target === "shared") return;
      if (target === "SpeakingGraderApplication") return;
      if (BACKEND_FEATURES.has(target)) {
        if (source === "shared") {
          report(file, index + 1, `shared code must not import feature "${target}"`);
          return;
        }
        if (!BACKEND_ALLOWED[source].includes(target)) {
          report(file, index + 1, `feature "${source}" must not import feature "${target}" (not in allowlist)`);
        }
        if (layer === "controller") {
          report(file, index + 1, `feature "${source}" must not import another feature's controller ("${target}.controller")`);
        }
        return;
      }
      if (LEGACY_BACKEND_PACKAGES.includes(target)) {
        report(file, index + 1, `legacy top-level package "${target}" must not be imported`);
      } else {
        report(file, index + 1, `unknown internal package/import target "${target}"`);
      }
    });
  }
}

for (const base of [BACKEND_MAIN, BACKEND_TEST]) {
  for (const legacy of LEGACY_BACKEND_PACKAGES) {
    const dir = path.join(base, legacy);
    if (existsSync(dir)) report(dir, 0, `legacy top-level package directory "${legacy}" must not return`);
  }
}

// ── Frontend ──────────────────────────────────────────────────────────────────
const frontendFeatureDirs = readdirSync(path.join(FRONTEND_SRC, "features"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
if (frontendFeatureDirs.join(",") !== Object.keys(FRONTEND_ALLOWED).sort().join(",")) {
  report(path.join(FRONTEND_SRC, "features"), 0,
    `frontend feature folders (${frontendFeatureDirs.join(", ")}) do not match FRONTEND_ALLOWED (${Object.keys(FRONTEND_ALLOWED).sort().join(", ")})`);
}
for (const legacy of LEGACY_FRONTEND_DIRS) {
  const dir = path.join(FRONTEND_SRC, legacy);
  if (existsSync(dir)) report(dir, 0, `legacy top-level folder "${legacy}" must not return`);
}

let frontendFiles = 0;
for (const file of listFiles(FRONTEND_SRC).filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"))) {
  const rel = path.relative(FRONTEND_SRC, file).split(path.sep);
  const area = rel[0];
  const sourceFeature = area === "features" ? rel[1] : null;
  if (!["app", "features", "shared"].includes(area)) continue;
  frontendFiles += 1;
  const text = readFileSync(file, "utf8");
  const pattern = /\b(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g;
  for (const match of text.matchAll(pattern)) {
    const specifier = match[1];
    let targetArea;
    let targetFeature;
    if (specifier.startsWith("@/")) {
      const parts = specifier.slice(2).split("/");
      targetArea = parts[0];
      targetFeature = parts[1];
    } else if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(file), specifier);
      const parts = path.relative(FRONTEND_SRC, resolved).split(path.sep);
      targetArea = parts[0];
      targetFeature = parts[1];
    } else {
      continue; // external package
    }
    const line = text.slice(0, match.index).split("\n").length;

    if (targetArea === "components" || targetArea === "lib") {
      report(file, line, `legacy top-level import "${specifier}" must not return`);
      continue;
    }
    if (area === "shared" && (targetArea === "features" || targetArea === "app")) {
      report(file, line, `shared code must not import ${targetArea} ("${specifier}")`);
      continue;
    }
    if (area === "features") {
      if (targetArea === "app") {
        report(file, line, `feature must not import app code ("${specifier}")`);
      } else if (targetArea === "features" && targetFeature !== sourceFeature) {
        if (!FRONTEND_ALLOWED[sourceFeature].includes(targetFeature)) {
          report(file, line, `feature "${sourceFeature}" must not import feature "${targetFeature}" (not in allowlist)`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Architecture boundary violations:\n");
  for (const violation of violations) console.error("  " + violation);
  console.error(`\n${violations.length} violation(s). Update the code or, for an intentional new dependency, update the allowlist with owner approval.`);
  process.exitCode = 1;
} else {
  console.log(`Architecture boundaries OK (${javaFiles} Java files, ${frontendFiles} TS/TSX files scanned).`);
}
