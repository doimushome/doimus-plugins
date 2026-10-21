# Doimus Plugins

Curated registry of [Doimus](https://github.com/doimushome) smart home plugins.

The hub fetches [`plugins.json`](plugins.json) as its catalog and installs a plugin
by **cloning the entry's `repository` URL**, so your plugin must be pushed to a
public git repository first. Publishing to npm is optional.

## Adding a Plugin

1. Fork this repository
2. Add your plugin entry to [`plugins.json`](plugins.json) — keep the array sorted by `id`
3. Run the validator: `node scripts/validate-registry.js`
4. Open a Pull Request — the repository's PR template will guide you

### Entry Format

```json
{
  "id": "doimus-your-plugin",
  "repository": "https://github.com/you/doimus-your-plugin",
  "display_name": "Your Plugin",
  "description": "One-line description of what it does",
  "category": "Lighting",
  "icon": "💡",
  "tags": ["light", "bulb"]
}
```

**Fields:**

| Field | Required | Description |
|---|---|---|
| `id` | yes | Unique identifier, also the directory name used when cloning (e.g. `doimus-airmega`). Must match `^[a-z0-9][a-z0-9-]*$` — never an npm scope |
| `repository` | yes | Public git repository URL (e.g. `https://github.com/doimushome/doimus-airmega`) |
| `license` | yes | The plugin's licence — `MIT` or `Apache-2.0`, matching the repository's `LICENSE` and `package.json` |
| `display_name` | yes | Human-readable name shown in the app |
| `description` | yes | One-line description |
| `category` | yes | One of: `Air Quality`, `Appliances`, `Climate`, `Energy`, `Hub`, `Lighting`, `Security`, `Sensor`, `Switches`, `Utility` |
| `icon` | yes | Single emoji for the plugin card |
| `tags` | yes | Array of lowercase search tags (min 2), matching `^[a-z0-9][a-z0-9-]*$` |

The validator enforces all of the above, plus alphabetical order and unique ids.

**Requirements:**

- Your plugin must have a `package.json` with a `doimus` block
  (`"doimus": { "type": "native" }` — a convention marker the hub keeps for
  consistency; declaring real `permissions` is optional but recommended)
- Your plugin must have a `config.schema.json`
- Your plugin must have CI (see below) and a `LICENSE` **matching the licence of the
  upstream you derive from** — see [Licensing](#licensing) below
- Your plugin must follow the [Doimus plugin skills](https://github.com/doimushome/doimus-skill)

### Licensing

**A plugin's licence is the licence of the upstream it derives from.** A blanket MIT is
only right when you wrote everything yourself.

| Upstream's licence | Your plugin ships | What you must add |
|---|---|---|
| MIT / ISC / BSD | **MIT** | `NOTICE` with the upstream's copyright notice and its licence text |
| **Apache-2.0** | **Apache-2.0** | `NOTICE`, the upstream's licence text, a per-file header on the ported files |
| **GPL / AGPL** | **MIT** — but only if you reimplement the derived surface | `NOTICE` recording that no upstream code is included |
| none | **MIT** | nothing |

The registry accepts exactly two plugin licences: **MIT** and **Apache-2.0**.

If you port from another project, the upstream's terms travel with its code. A README
credit is not attribution that discharges them — you owe a `NOTICE` file, a copy of the
upstream's licence, a per-file header on each ported file, and a statement of changes.
The full rules are in the
[plugin skills](https://github.com/doimushome/doimus-skill) →
[`plugin-test-and-ship` → Licensing](https://github.com/doimushome/doimus-skill/blob/main/plugin-test-and-ship/SKILL.md#licensing).

The fleet's own policy — every repo, its licence, its upstream and what each one owes — is
`policy/licenses.json`, and `node scripts/check-licenses.mjs` enforces it. Run it over the
whole workspace with `node scripts/check-licenses.mjs --workspace ..`, or one repo at a
time with `--repo <name>`.

`scripts/check-licenses.mjs --self` checks the policy file on its own — no sibling
checkout needed — and is what the `Check fleet licences` workflow runs first. The
per-repo matrix job that follows checks out every sibling repo, so it needs a token
with `repo` scope: add a PAT as the **`FLEET_TOKEN`** secret on this repository. The
fleet repos are private, so `GITHUB_TOKEN` cannot reach them and the job fails until
the secret is set — which is the intended loud failure.

**Setup quality** — the hub validates a saved config against `config.schema.json` and
rejects violations with a 422 naming the field, so schema mistakes are now user-facing:

- No field is `required` if the plugin can discover or generate it (a LAN address the
  plugin can find needs a `discover` action, not `required`)
- Tuning knobs — poll intervals, timeouts, debug flags — are `"advanced": true`
- Every credential is `"format": "password"` (the app masks it and the hub redacts it)
- Each `description` is one short sentence and says *why* the value is needed; use
  `helpUrl` for the walkthrough
- A plugin that talks to a device or a cloud account declares
  `"test_action": "testConfig"`, so a wrong credential fails at setup time rather than
  later as "no devices"
- A plugin whose device state can go stale — a push channel that can drop — may declare
  `"actions": [{"name": "<plugin>.status.refresh", "label": "Refresh", "scope": "device"}]`
  in its `doimus` block; the app then offers a **Refresh** control on the device detail
  screen. See the create-plugin skill's "Declaring plugin actions"
- No Home Assistant-vestige keys — the hub and app ignore `pluginAlias`, `pluginType`,
  `singular`, `headerDisplay`, `footerDisplay`, `form`, `helpText` and `enumNames`. The
  `format` values `email`, `ipv4`, `textarea` and `text` do nothing either; only
  `"format": "password"` has any effect
- Device `type` is one of the platform types — `light`, `switch`, `sensor`, `lock`,
  `thermostat`, `camera`, `doorbell`, `fan`, `blind`, `outlet`, `meter`,
  `ai_assistant`, plus `speaker` and `bridge`; an unrecognised type is coerced to
  `sensor` by the app

> The fastest path is to copy the scaffold in the
> [create-plugin skill](https://github.com/doimushome/doimus-skill) — it already has
> the manifest, schema, README, licence, `.gitignore`, `.gitleaks.toml` and the CI
> workflow, so you only write the transport.

### Performance & consistency checklist

Every installed plugin runs in its own Node process, so small per-plugin choices add up
across a fleet. Before opening a PR, check that your plugin:

- [ ] **Lazy-requires heavy SDKs** — `require()` / `await import()` them inside `start()`
      after config validation, never at module top. The runner loads your module even when
      the plugin is disabled, so a top-level SDK is paid for on every hub start.
- [ ] **Prefers `node:https` over the global `fetch`** — undici adds ~35 MB RSS / ~26 MB
      PSS per process, against ~7 / ~4 MB for `node:https`.
- [ ] **Caches `Intl` formatters** — build each `Intl.DateTimeFormat` once and reuse it;
      constructing one per call is expensive ICU work.
- [ ] **Guards pollers and `unref()`s timers** — never let two polls overlap (in-flight
      flag), and `unref()` every `setTimeout`/`setInterval` so a pending poll cannot keep
      the process alive.
- [ ] **Opts into `"host": "shared"`** only where the plugin holds no long-lived
      socket/BLE/serial/camera resource.

See the [plugin-recipes skill](https://github.com/doimushome/doimus-skill) for the
measured numbers and copy-pasteable patterns, and
[`plugin-troubleshooting`](https://github.com/doimushome/doimus-skill) for the real
traps these rules exist to avoid.

### Testing & CI

Plugin repos carry a `check` + `secret-scan` workflow (the scaffold ships it):
manifest and schema validation, `node --check` on the entrypoint, the test suite, and
a gitleaks secret scan. Tests use Node's built-in runner — no framework:

```json
{ "scripts": { "test": "node --test test/*.test.js" } }
```

Mock the hub `api` object and inject a fake transport rather than touching hardware.
The [plugin-test-and-ship skill](https://github.com/doimushome/doimus-skill) has the
exact workflow, the mocked-api pattern, and the registry submission steps.

### Reference implementations

Before writing a new integration, copy one that already works: `doimus-hue` (local
HTTP + pairing), `doimus-govee` (cloud key), `doimus-bold` (hub OAuth), `doimus-tuya`
(first-run account linking, large test suite), `doimus-mqtt` (event-driven),
`doimus-ble-presence` (BLE), `doimus-zigbee` / `doimus-zwave` (serial mesh),
`doimus-tapo-kasa` (cameras, LAN discovery, polling), `doimus-octopus` (energy meters,
clean tests).

## License

Released under the [Apache License 2.0](LICENSE).
The Doimus name and logo are trademarks and are not licensed under this license.
