## Plugin: <!-- name -->

- **Source repository:** <!-- https://github.com/you/doimus-your-plugin (must be public) -->
- **npm package:** <!-- optional — the hub installs by cloning the repository above -->
- **Category:** <!-- Air Quality / Appliances / Climate / Energy / Hub / Lighting / Security / Sensor / Switches / Utility -->
- **Devices supported:** <!-- brief list -->

### Checklist

- [ ] Source repository is **public** and reachable at the URL in `repository`
- [ ] `package.json` has a `doimus` block (`"doimus": { "type": "native" }`)
- [ ] `config.schema.json` exists and parses the schema the app renders
- [ ] No Home Assistant-vestige keys (`pluginAlias`, `pluginType`, `singular`,
      `headerDisplay`, `footerDisplay`, `form`, `helpText`, `enumNames`) or inert `format`
      values (`email`, `ipv4`, `textarea`, `text`) — the hub ignores them
- [ ] Every device `type` is a platform type (`light`, `switch`, `sensor`, `lock`,
      `thermostat`, `camera`, `doorbell`, `fan`, `blind`, `outlet`, `meter`,
      `ai_assistant`, `speaker`, `bridge`) — anything else is coerced to `sensor`
- [ ] A saved config passes the hub's validation (no 422) — including every field the
      user can leave empty
- [ ] CI workflow present and passing (manifest/schema/syntax, tests, secret scan)
- [ ] Test suite added, or a note explaining why this plugin is trivial enough without one
- [ ] `LICENSE` matches the licence of the upstream this plugin derives from — MIT when
      you wrote it all yourself, Apache-2.0 when the upstream is Apache-2.0 — and the same
      value is in `package.json`'s `license` field and in the `license` field of this entry
- [ ] Derived from another project? A `NOTICE` file with the upstream's attribution, its
      licence text and a statement of changes, plus a header on each ported file. A GPL
      upstream means the derived surface was reimplemented — no upstream code included
- [ ] `README` has a `## License` section and followable setup steps
- [ ] Entry added to `plugins.json` (sorted by `id`) and `node scripts/validate-registry.js` passes
- [ ] Tested with a Doimus hub: devices appear, a command reaches the hardware, state comes back

### Setup quality (the hub enforces this now)

- [ ] No field is `required` that the plugin could discover or generate itself
- [ ] Tuning fields (poll intervals, timeouts, debug flags) are `"advanced": true`
- [ ] Every credential is `"format": "password"` (masked in the app, redacted by the hub)
- [ ] Each `description` is one short sentence; `helpUrl` used for the walkthrough
- [ ] `"test_action": "testConfig"` declared if the plugin talks to a device or cloud
      account, so a bad credential is caught on the Test button at setup time

### Performance & consistency

- [ ] Heavy SDKs are required inside `start()` (after config validation), not at module top
- [ ] Uses `node:https` instead of the global `fetch`
- [ ] `Intl` formatters are cached, not rebuilt per call
- [ ] Pollers guard against overlapping runs and `unref()` their timers
- [ ] `"host": "shared"` used only if the plugin holds no long-lived socket/BLE/serial/camera resource

See the [Doimus plugin skills](https://github.com/doimushome/doimus-skill) for the
scaffold, transport recipes, the CI workflow and the registry rules.
