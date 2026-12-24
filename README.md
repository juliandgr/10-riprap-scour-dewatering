# Riprap Scour & Dewatering

Standalone interactive 3D diorama illustrating shoreline riprap `D50` stone stability (Isbash-inspired velocity threshold), geotextile filter fabric piping protection, and sump dewatering filter bag turbidity control during a coastal storm squall.

> **Educational visualization only** — not for coastal riprap design, erosion & sediment control permits, or PE sign-off. Always defer to project plans, specifications, and the Engineer of Record.

## Features

- **Dynamic Riprap Stability:** Adjust **Riprap D50**, **Channel Flow Velocity**, **Storm Surge Elevation**, and toggle **Filter Fabric**. When flow velocity exceeds the conceptual critical velocity `V_crit`, 84 individual granite boulders dislodge, roll, and scatter downstream exposing bank soil.
- **Dewatering & Turbidity Control:** Adjust **Dewatering Pump Rate** (`200–2,000 gpm`) and toggle the **Filter Bag** sitting on a gravel pad flanked by hay bales. Exceeding bag capacity or removing it spills muddy discharge and expands a brown sediment turbidity plume into the receiving waterway.
- **Coastal Squall 3D Diorama:** Dark storm-slate framing, 3-layer geological strata slab, concrete culvert outfall pipe, timber wingwall, cofferdam sump pit, orange diesel trash pump with flashing strobe, staked silt fence, parked excavator on timber mats, windswept coastal pines, and animated driving rain streaks (`LineSegments`).
- **Dual Unit System:** Live **US Customary / SI Metric** toggle (`ft`/`m`, `in`/`mm`, `ft/s`/`m/s`, `gpm`/`L/s`).
- **Performance:** Vanilla Three.js + Vite ES modules, capped pixel ratio (`1.5`), baked shadow map (`autoUpdate = false`), single-draw-call rain streaks, and zero live-HUD backdrop blurs.
- **Discreet Video Export:** Press `R` (or click the small footer `Rec` trigger) to run a 16-second automated orbit export in `1:1` or `16:9` at `1080p`, `2K`, or `4K`.

## Local Development

```bash
npm install
npm run dev
```

Build for static hosting (e.g., GitHub Pages with `base: './'`):

```bash
npm run build
npm run preview
```
