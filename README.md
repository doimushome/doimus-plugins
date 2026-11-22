# Doimus Plugins

Curated registry of [Doimus](https://github.com/doimushome) smart home plugins.

The hub fetches [`plugins.json`](plugins.json) as its catalog and installs a plugin
by **cloning the entry's `repository` URL**, so your plugin must be pushed to a
public git repository first. Publishing to npm is optional.

## Adding a Plugin

1. Fork this repository
2. Add your plugin entry to [`plugins.json`](plugins.json) — keep the array sorted by `id`
3. Run the validator: `node scripts/validate-registry.js`
4. Open a Pull Request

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

| Field | Required | Description |
|---|---|---|
| `id` | yes | Unique id, also the clone directory name (e.g. `doimus-airmega`). Must match `^[a-z0-9][a-z0-9-]*$`. |
| `repository` | yes | Public git repository URL. |
| `license` | yes | `MIT` or `Apache-2.0`, matching the repo's `LICENSE.md` and `package.json`. |
| `display_name` | yes | Human-readable name shown in the app. |
| `description` | yes | One-line description. |
| `category` | yes | One of: `Air Quality`, `Appliances`, `Climate`, `Energy`, `Hub`, `Lighting`, `Security`, `Sensor`, `Switches`, `Utility`. |
| `icon` | yes | Single emoji for the plugin card. |
| `tags` | yes | Array of lowercase search tags (min 2). |

The validator enforces all of the above, plus alphabetical order and unique ids.

**Requirements:**

- `package.json` with a `doimus` block (`"doimus": { "type": "native" }`)
- `config.schema.json`
- CI (see below) and a `LICENSE.md` matching the upstream you derive from
- Follow the [Doimus plugin skills](https://github.com/doimushome/doimus-skill)

### Licensing

A plugin's licence is the licence of the upstream it derives from. The registry
accepts exactly two: **MIT** and **Apache-2.0**.

| Upstream's licence | Your plugin ships | What you must add |
|---|---|---|
| MIT / ISC / BSD | **MIT** | `NOTICE` with the upstream's copyright notice and licence text |
| Apache-2.0 | **Apache-2.0** | `NOTICE`, the upstream's licence text, a per-file header on ported files |
| GPL / AGPL | **MIT** (only if you reimplement the derived surface) | `NOTICE` recording that no upstream code is included |
| none | **MIT** | nothing |

A README credit is not attribution that discharges these terms — you owe a
`NOTICE` file, a copy of the upstream's licence, a per-file header on each
ported file, and a statement of changes. Full rules in the
[plugin skills](https://github.com/doimushome/doimus-skill) →
[`plugin-test-and-ship` → Licensing](https://github.com/doimushome/doimus-skill/blob/main/plugin-test-and-ship/SKILL.md#licensing).
Fleet policy lives in `policy/licenses.json`; enforce with
`node scripts/check-licenses.mjs`.

### Setup quality

The hub validates a saved config against `config.schema.json` and rejects
violations with a 422, so schema mistakes are user-facing. Key rules:

- No field is `required` if the plugin can discover or generate it
- Tuning knobs (poll intervals, timeouts, debug flags) are `"advanced": true`
- Every credential is `"format": "password"` (or `"type": "secret"`)
- Each `description` is one short sentence saying *why* the value is needed
- A plugin that talks to a device or cloud account declares `"test_action": "testConfig"`
- No Home Assistant-vestige keys; only `"format": "password"` and `"type": "secret"` hide and redact a value
- Device `type` must be a platform type (`light`, `switch`, `sensor`, `lock`, …)

### Performance & consistency checklist

Before opening a PR, check that your plugin:

- Lazy-requires heavy SDKs inside `start()`, never at module top
- Prefers `node:https` over the global `fetch`
- Caches `Intl` formatters
- Guards pollers and `unref()`s timers
- Opts into `"host": "shared"` only where it holds no long-lived resource

### Testing & CI

Plugin repos carry a `check` + `secret-scan` workflow. Tests use Node's
built-in runner:

```json
{ "scripts": { "test": "node --test test/*.test.js" } }
```

Mock the hub `api` object and inject a fake transport rather than touching
hardware. See the [plugin-test-and-ship skill](https://github.com/doimushome/doimus-skill)
for the workflow and mocked-api pattern.

### Reference implementations

Before writing a new integration, copy one that already works: `doimus-hue`
(local HTTP + pairing), `doimus-govee` (cloud key), `doimus-bold` (hub OAuth),
`doimus-tuya` (first-run account linking), `doimus-mqtt` (event-driven),
`doimus-ble-presence` (BLE), `doimus-zigbee` / `doimus-zwave` (serial mesh),
`doimus-tapo-kasa` (cameras, LAN discovery, polling), `doimus-octopus`
(energy meters, clean tests).

## License

Released under the [Apache License 2.0](LICENSE.md).
The Doimus name and logo are trademarks and are not licensed under this license.