---
name: Add plugin
about: Submit a new plugin to the Doimus registry
title: "Plugin: "
labels: plugin
---

## Plugin: <!-- name -->

- **Source repository:** <!-- https://github.com/you/doimus-your-plugin (must be public) -->
- **Category:** <!-- one of the categories listed in the README -->
- **Devices supported:** <!-- brief list -->

### Checklist

The full submission rules, entry format, licensing and setup-quality requirements
live in the [README](../../README.md); the plugin skills cover the rest. Confirm:

- [ ] Entry added to `plugins.json` (sorted by `id`) and `node scripts/validate-registry.js` passes
- [ ] Tested with a Doimus hub

See the [plugin skills](https://github.com/doimushome/doimus-skill) and the README's
[performance checklist](../../README.md#performance--consistency-checklist) before opening the PR.
