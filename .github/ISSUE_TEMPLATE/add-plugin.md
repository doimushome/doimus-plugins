---
name: Add plugin
about: Submit a new plugin to the Doimus registry
title: "Plugin: "
labels: plugin
---

## Plugin: <!-- name -->

- **Source repository:** <!-- https://github.com/you/doimus-your-plugin (must be public) -->
- **Category:** <!-- Air Quality / Appliances / Climate / Energy / Hub / Lighting / Security / Sensor / Switches / Utility -->
- **Devices supported:** <!-- brief list -->

### Checklist

- [ ] Source repository is public
- [ ] `package.json` has a `doimus` block (`"doimus": { "type": "native" }`)
- [ ] `config.schema.json` exists
- [ ] Only real schema keys used — no Home Assistant-vestige keys (`pluginAlias`,
      `pluginType`, `singular`, `headerDisplay`, `footerDisplay`, `form`, `helpText`,
      `enumNames`) or inert `format` values (`email`, `ipv4`, `textarea`, `text`)
- [ ] Every device `type` is a platform type (`light`, `switch`, `sensor`, `lock`,
      `thermostat`, `camera`, `doorbell`, `fan`, `blind`, `outlet`, `meter`,
      `ai_assistant`, `speaker`, `bridge`)
- [ ] CI workflow present (manifest/schema/syntax, tests, secret scan)
- [ ] Entry added to `plugins.json` (sorted by `id`) and `node scripts/validate-registry.js` passes
- [ ] Tested with a Doimus hub

See the [plugin skills](https://github.com/doimushome/doimus-skill) and the README's
[performance checklist](../../README.md#performance--consistency-checklist) before opening the PR.
