#!/usr/bin/env node
'use strict';
/**
 * Fleet licence checker.
 *
 * Reads policy/licenses.json — the single source of truth — and verifies that
 * every repo in the workspace matches it. Exits non-zero on any finding, so it
 * can be wired into CI as a failing job rather than a report.
 *
 *   node scripts/check-licenses.mjs [--workspace <path>]
 *
 * Checks per repo:
 *   - LICENSE exists and is the canonical text for the expected licence
 *   - package.json "license" matches the expected licence
 *   - README has a "## License" section
 *   - NOTICE exists when the policy requires one, and names every upstream
 *   - the registry entry (when the repo is a plugin) declares the same licence
 *
 * The `private` tier is a deployment-only record for proprietary repos that are
 * never published as source. For those the checker inverts the test: the repo
 * must NOT ship a canonical MIT/Apache LICENSE text and must NOT declare
 * MIT/Apache in package.json. NOTICE obligations still apply.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGINS_DIR = path.resolve(HERE, '..');

function findWorkspaceRoot() {
  let dir = PLUGINS_DIR;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'doimus-plugins', 'policy', 'licenses.json'))) return dir;
    dir = path.dirname(dir);
  }
  return process.cwd();
}

const argWorkspace = process.argv.indexOf('--workspace');
const ROOT = argWorkspace > -1 ? path.resolve(process.argv[argWorkspace + 1]) : findWorkspaceRoot();
const argRepo = process.argv.indexOf('--repo');
const ONLY = argRepo > -1 ? process.argv[argRepo + 1] : null;
const SELF = process.argv.includes('--self');
const POLICY_PATH = path.join(ROOT, 'doimus-plugins', 'policy', 'licenses.json');
const policy = JSON.parse(fs.readFileSync(POLICY_PATH, 'utf8'));

const findings = [];
const fail = (repo, msg) => findings.push(`${repo}: ${msg}`);

// ---------------------------------------------------------------- canonical texts

// Read the canonical texts from the policy directory — immutable reference
// files, not from the fleet's own LICENSE files. A checker that derives its
// reference from the thing it is checking agrees with whatever is there.
const LICENCE_DIR = path.join(PLUGINS_DIR, 'policy', 'licenses');
const CANON = {
  'MIT': fs.readFileSync(path.join(LICENCE_DIR, 'MIT.txt'), 'utf8'),
  'Apache-2.0': fs.readFileSync(path.join(LICENCE_DIR, 'Apache-2.0.txt'), 'utf8'),
};

/** Blank the copyright line so a differing year range still matches. */
function normalise(text) {
  return text
    .replace(/^ {3}Copyright .*$/m, '')
    .replace(/^Copyright \(c\) .*$/m, '')
    .trim();
}

// ---------------------------------------------------------------- per-repo checks

const registryPath = path.join(ROOT, 'doimus-plugins', 'plugins.json');
const registry = fs.existsSync(registryPath)
  ? JSON.parse(fs.readFileSync(registryPath, 'utf8'))
  : [];
const registryById = new Map(registry.map((p) => [p.id, p]));

// -- policy self-check: everything that can be judged without the fleet
const TIERS = ['core', 'plugin', 'service', 'docs', 'private'];

if (SELF) {
  for (const [repo, entry] of Object.entries(policy.repos)) {
    if (!TIERS.includes(entry.tier)) {
      fail(repo, `unknown tier "${entry.tier}"`);
    }
    if (entry.tier === 'private') {
      if (entry.license !== 'Proprietary') {
        fail(repo, 'private tier must declare license "Proprietary"');
      }
    } else if (!CANON[entry.license]) {
      fail(repo, `unknown licence "${entry.license}"`);
    }
    for (const up of entry.upstreams) {
      if (!up.name) fail(repo, 'an upstream has no name');
      if (!up.url) fail(repo, `upstream ${up.name} has no URL`);
      if (!up.changes) fail(repo, `upstream ${up.name} has no statement of changes`);
      if (!up.license) fail(repo, `upstream ${up.name} has no licence`);
      if (entry.notice && !up.gplReimplemented) {
        // The NOTICE quotes the upstream's licence. It can only do that if the
        // upstream publishes the text, declares it elsewhere, or is public domain.
        const hasText = Boolean(up.licenseFile);
        const declaredElsewhere = Boolean(up.licenseFrom);
        const publicDomain = /public domain/i.test(up.license);
        if (!hasText && !declaredElsewhere && !publicDomain) {
          fail(repo, `upstream ${up.name} needs a licenceFile, a licenseFrom, or a public-domain licence`);
        }
      }
    }
  }
  for (const p of registry) {
    const entry = policy.repos[p.id];
    if (!entry) { fail('plugins.json', `entry "${p.id}" has no policy entry`); continue; }
    if (p.license !== entry.license) {
      fail(p.id, `plugins.json declares license "${p.license}", expected "${entry.license}"`);
    }
  }
  for (const p of Object.keys(policy.repos)) {
    if (p.startsWith('doimus-') && !registryById.has(p) && policy.repos[p].tier === 'plugin') {
      fail(p, 'is a plugin but has no plugins.json entry');
    }
  }
}

if (!SELF) for (const [repo, entry] of Object.entries(policy.repos)) {
  if (ONLY && repo !== ONLY) continue;
  const dir = path.join(ROOT, repo);
  if (!fs.existsSync(dir)) { fail(repo, 'repo directory is missing'); continue; }

  const isPrivate = entry.tier === 'private';

  // LICENSE — the fleet carries the extensionless historical name in some
  // repos and LICENSE.md in the rest; whichever exists is the licence file.
  let licensePath = path.join(dir, 'LICENSE.md');
  if (!fs.existsSync(licensePath)) licensePath = path.join(dir, 'LICENSE');
  if (isPrivate) {
    // A proprietary repo must never ship a public open-source licence text.
    if (fs.existsSync(licensePath)) {
      const text = fs.readFileSync(licensePath, 'utf8');
      for (const [name, canon] of Object.entries(CANON)) {
        if (normalise(text) === normalise(canon)) {
          fail(repo, `private repo ships a public ${name} LICENSE`);
        }
      }
    }
  } else if (!fs.existsSync(licensePath)) {
    fail(repo, 'LICENSE is missing');
  } else {
    const text = fs.readFileSync(licensePath, 'utf8');
    if (normalise(text) !== normalise(CANON[entry.license])) {
      fail(repo, `LICENSE is not the canonical ${entry.license} text`);
    }
    if (/Copyright[^\n]*\bDoimus\b/.test(text)) {
      fail(repo, 'LICENSE still names "Doimus" as the copyright holder');
    }
    if (!text.includes(policy.holder)) {
      fail(repo, `LICENSE does not name the holder "${policy.holder}"`);
    }
  }

  // package.json
  const pkgPath = path.join(dir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (isPrivate) {
      if (pkg.license === 'MIT' || pkg.license === 'Apache-2.0') {
        fail(repo, `private repo declares the open-source licence "${pkg.license}" in package.json`);
      }
    } else if (pkg.license !== entry.license) {
      fail(repo, `package.json license is "${pkg.license}", expected "${entry.license}"`);
    }
  }

  // README
  const readmePath = path.join(dir, 'README.md');
  let readme = null;
  if (!fs.existsSync(readmePath)) {
    fail(repo, 'README.md is missing');
  } else {
    readme = fs.readFileSync(readmePath, 'utf8');
    if (!isPrivate && !/^## License\s*$/m.test(readme)) {
      fail(repo, 'README.md has no "## License" section');
    }
    // Every upstream in the policy must be credited in the README too: the
    // NOTICE carries the legal obligation, the README carries the credit.
    // Proprietary repos are unpublished, so NOTICE alone carries it there.
    if (!isPrivate) {
      for (const up of entry.upstreams) {
        if (!readme.includes(up.url)) {
          fail(repo, `README.md does not credit the upstream ${up.url}`);
        }
      }
    }
  }

  // NOTICE
  const noticePath = path.join(dir, 'NOTICE');
  if (entry.notice) {
    if (!fs.existsSync(noticePath)) {
      fail(repo, 'NOTICE is required by the policy but is missing');
    } else {
      const notice = fs.readFileSync(noticePath, 'utf8');
      for (const up of entry.upstreams) {
        if (!notice.includes(up.url)) {
          fail(repo, `NOTICE does not name the upstream ${up.url}`);
        }
        if (!notice.includes(up.license)) {
          fail(repo, `NOTICE does not state the upstream licence ${up.license} (${up.name})`);
        }
        if (!notice.includes(up.changes)) {
          fail(repo, `NOTICE is missing the statement of changes for ${up.name}`);
        }
      }
    }
  } else if (fs.existsSync(noticePath)) {
    fail(repo, 'NOTICE exists but the policy does not require one');
  }

  // registry entry
  if (!isPrivate) {
    const reg = registryById.get(repo);
    if (reg && reg.license !== entry.license) {
      fail(repo, `plugins.json declares license "${reg.license}", expected "${entry.license}"`);
    }
  }
}

// ---------------------------------------------------------------- report

const repoCount = Object.keys(policy.repos).length;
if (findings.length) {
  console.error(`${findings.length} licence finding(s):\n`);
  for (const f of findings) console.error('  ' + f);
  process.exit(1);
}
console.log(SELF
  ? `licence policy OK: ${repoCount} repos, ${registry.length} registry entries`
  : ONLY
    ? `licences OK: ${ONLY} matches policy/licenses.json`
    : `licences OK: ${repoCount} repos match policy/licenses.json`);
