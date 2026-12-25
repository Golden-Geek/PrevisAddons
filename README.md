# Previs Add-ons

These packages add recipes, motion and a framing check to a Previs Scene in MapGyver. Open **Scene tools** on a Previs Scene and choose **Compose with providers**.

| Package | Adds |
| --- | --- |
| Mechanism Kit | A bank of editable panels with individual pivots and tip sockets |
| Tall Panel Sections | A selectable profile for the Mechanism Kit |
| Branching Growth Kit | A repeatable stem and branches with tip sockets and local pivots |
| Phased Joint Motion | Staggered motion on declared joints, limited to each joint's range |
| Safe Frame Check | Horizontal and vertical margin checks and eye-plane diagnostics |

Each package builds in its own author directory from the host SDK and publisher exports. The Mechanism Kit uses a 2 m high, 0.06 m thick section by default. Tall Panel Sections supplies a different profile when explicitly selected. The section package depends on the kit, which depends on Previs.

The `1.0.0-alpha.1` qualification packages use the MapGyver staging catalog for Previs. Tall Panel Sections uses the explicit [Mechanism Kit Git source](https://github.com/Golden-Geek/PrevisMechanisms), and its archive is published through the [Tall Panel Sections Git source](https://github.com/Golden-Geek/PrevisSections). The organic, motion and framing archives are listed individually in the staging catalog from this repository's release.

## Pack

Use the Golden author tool and the SDK export from the MapGyver build you target. Export the Previs publisher SDK with the Previs author tool before packing packages that need its argument validator.

```sh
node tools/pack.mjs mechanisms <golden-cli> <host-sdk.json> <previs.golden-extension> <previs-sdk-directory> <output.golden-extension>
```

Replace `mechanisms` with the package directory name. For `sections`, pass the packed Mechanism Kit as the final argument. This uses the kit archive to derive the profile contract. The wrapper runs each package's Golden author tests when present.
