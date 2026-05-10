#!/usr/bin/env node
// Patch android/app/build.gradle with versionCode + versionName from a git tag.
// Usage: node scripts/bump-version.mjs <tag>
//   tag examples: v1.0.0, v1.4.2, 1.4.2 (the 'v' is optional)
//
// versionCode is computed as MAJOR*10000 + MINOR*100 + PATCH so it always
// increases monotonically (Play Store requires strictly increasing codes).

import { readFileSync, writeFileSync } from "node:fs";

const raw = process.argv[2] ?? process.env.GITHUB_REF_NAME ?? "v0.0.1";
const tag = raw.replace(/^v/, "");
const m = tag.match(/^(\d+)\.(\d+)\.(\d+)$/);
if (!m) {
  console.error(`Invalid version tag: "${raw}". Expected vMAJOR.MINOR.PATCH`);
  process.exit(1);
}
const [, major, minor, patch] = m.map(Number);
const versionCode = major * 10000 + minor * 100 + patch;
const versionName = `${major}.${minor}.${patch}`;

const path = "android/app/build.gradle";
let src = readFileSync(path, "utf8");
src = src.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
src = src.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);
writeFileSync(path, src);

console.log(`Set versionCode=${versionCode} versionName=${versionName}`);