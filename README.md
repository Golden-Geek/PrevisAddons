# Previs Add-ons

These optional packages add recipes, motion and a framing check to a Previs Scene in MapGyver. Use **Generate with AI** on the Previs media row and describe the recipe, motion or framing you want to use.

| Package | Adds |
| --- | --- |
| Previs - Mechanism Kit | A bank of editable panels with individual pivots, tip sockets and standard or tall folded sections |
| Previs - Branching Growth Kit | A repeatable stem and branches with tip sockets and local pivots |
| Previs - Phased Joint Motion | Staggered motion on declared joints, limited to each joint's range |
| Previs - Safe Frame Check | Horizontal and vertical margin checks and eye-plane diagnostics |

Mechanism Kit uses a 2 m high, 0.06 m thick section by default. Ask for tall folded panels or set the assembly's **Section profile** control to `tall-folded` and rebuild. The tall profile is built into Mechanism Kit. An explicitly selected external profile takes precedence. [Tall Panel Sections 1.0.0-alpha.1](https://github.com/Golden-Geek/PrevisSections/releases/tag/v1.0.0-alpha.1) remains available for projects that saved its provider selection.

## Pack

Use the Golden author tool and the SDK export from the MapGyver build you target. Export the Previs publisher SDK with the Previs author tool before packing packages that need its argument validator.

```sh
node tools/pack.mjs mechanisms <golden-cli> <host-sdk.json> <previs.golden-extension> <previs-sdk-directory> <output.golden-extension>
```

Replace `mechanisms` with `organic-growth`, `joint-motion` or `safe-frame` to pack the other add-ons. The wrapper runs each package's Golden author tests when present. To build the legacy `sections` fixture, pass the packed Mechanism Kit as the final argument.
