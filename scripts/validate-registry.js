"use strict";

// Validates plugins.json — the Doimus plugin registry consumed by the website
// and the mobile catalog. Run in CI (.github/workflows/validate.yml) and locally:
//   node scripts/validate-registry.js

const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "plugins.json");
const REQUIRED = ["id", "repository", "display_name", "category"];
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

// The allowed categories are documented once, in the README, which is the
// registry's source of truth. The site's catalog filter builds its own list
// from the entries, so there is no second copy to keep in sync.
function readCategories() {
  const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
  const row = readme.match(/^\|\s*`category`\s*\|[^|]*\|([^|]*)\|/m);
  if (!row) return null;
  const categories = [...row[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  return categories.length > 0 ? categories : null;
}

const CATEGORIES = readCategories();
if (!CATEGORIES) {
  console.error(
    "could not read the allowed categories from README.md — its `category` field row must list them",
  );
  process.exit(1);
}

let plugins;
try {
  plugins = JSON.parse(fs.readFileSync(file, "utf8"));
} catch (err) {
  console.error(`plugins.json is not valid JSON: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(plugins)) {
  console.error("plugins.json must be a JSON array");
  process.exit(1);
}

const errors = [];
const ids = [];

for (const p of plugins) {
  const label = p && p.id ? p.id : "<entry without id>";
  if (!p || typeof p !== "object") {
    errors.push("registry contains a non-object entry");
    continue;
  }
  for (const key of REQUIRED) {
    if (!p[key] || typeof p[key] !== "string") {
      errors.push(`${label}: missing or non-string "${key}"`);
    }
  }
  if (typeof p.repository === "string" && !p.repository.startsWith("https://")) {
    errors.push(`${label}: repository must be an https:// URL (got ${p.repository})`);
  }
  // id is the directory the hub clones into, not an npm name: it is rejected by
  // the hub's own validation if it has a scope (e.g. "@doimus/ring").
  if (typeof p.id === "string" && !NAME_RE.test(p.id)) {
    errors.push(
      `${label}: id must be a plain directory name matching ${NAME_RE} (got ${p.id})`,
    );
  }
  // category drives the app's catalog filter, so an unknown value is a bug even
  // though the app would still render it.
  if (typeof p.category === "string" && !CATEGORIES.includes(p.category)) {
    errors.push(
      `${label}: category must be one of ${CATEGORIES.join(" / ")} (got ${JSON.stringify(p.category)})`,
    );
  }
  // icon and tags are what the catalog card and search render.
  if (typeof p.icon !== "string" || p.icon.trim() === "") {
    errors.push(`${label}: icon must be a non-empty string (a single emoji)`);
  }
  if (!Array.isArray(p.tags) || p.tags.length < 2) {
    errors.push(`${label}: tags must be an array of at least 2 entries`);
  } else {
    for (const tag of p.tags) {
      if (typeof tag !== "string" || !NAME_RE.test(tag)) {
        errors.push(
          `${label}: each tag must be a lowercase string matching ${NAME_RE} (got ${JSON.stringify(tag)})`,
        );
      }
    }
  }
  if (typeof p.id === "string") ids.push(p.id);
}

const sorted = [...ids].sort();
if (JSON.stringify(ids) !== JSON.stringify(sorted)) {
  errors.push("entries are not sorted by id (README asks for alphabetical order)");
}

const seen = new Set();
for (const id of ids) {
  if (seen.has(id)) errors.push(`duplicate id: ${id}`);
  seen.add(id);
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(`OK: ${plugins.length} plugin(s) validated`);
