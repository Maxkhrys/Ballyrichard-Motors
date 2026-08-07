# Ballyrichard Motors

Site for Ballyrichard Motors, an independent used car dealership in Arklow,
Co. Wicklow.

The whole opening is one interaction: the mercury **B.R.M.** wordmark is held
together by a structural force that scrolling takes away. As it goes the emblem
buckles, runs, breaks into streams and droplets, and pools at the foot of the
viewport. Scrolling back up restores the force and the metal climbs home.

## Stack

Next.js (App Router) · TypeScript · three.js · @react-three/fiber · motion/react

## How the effect works

Everything lives in `components/webgl/mercury/`.

| File | Role |
| --- | --- |
| `seed.ts` | Resamples the artwork so its opaque pixel count matches the point count, then seeds one simulated point per pixel — home position, colour, mass, cohesion, damping, and the support level at which that point lets go. |
| `shaders.ts` | All GLSL. Density splat, separable smoothing, velocity integration, advection, fluid accumulation, and the shading composite. |
| `Simulation.ts` | Owns the render targets and runs the passes. |
| `choreography.ts` | Maps scroll progress to every physics and rendering constant. Pure function of progress — this is what makes the narrative reversible. |
| `MercuryScene.tsx` | Camera framing and the frame loop. |

Per frame: points splat into a coarse density field (which also carries weighted
velocity for the XSPH term), that field is smoothed, forces integrate against
it, positions advance, then the points splat colour and thickness at screen
resolution and a composite turns thickness into a shaded liquid-metal surface.

Two details matter more than they look:

- **Each point normalises its own splat weight** against the kernel it is about
  to draw with. Radius is chosen per point from that point's support, so
  mid-collapse the emblem holds tight splats at its top while loose ones run
  beneath it. One global normalisation makes the still-supported parts read as
  far thinner than they are and the letters fade instead of deforming.
- **The screen-space smoothing pass is off at rest.** Its width comes from
  repeating a compact kernel, not stretching one, and the pass count is zero
  while support holds — so the resting emblem is the artwork, unfiltered.

## Data

`lib/stock.ts` holds the dealership's real stock, transcribed from its published
DoneDeal listings. `lib/business.ts` holds verified business facts; anything the
dealership has not published is `null` there and the corresponding block is
omitted rather than filled in. Nothing in either file is invented.

`Vehicle.photo` remains optional because live dealership photography has not
been supplied. The three Audi images in `public/cars/` are generated concept
assets for the featured mercury sequence; they are deliberately kept separate
from the verified live stock data and should be replaced with current arrivals
before launch.

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run lint
npm run assets   # regenerate public/brm-mercury.* from _source/
```

`scripts/` also holds the harnesses used to build the effect: `shoot.mjs`
captures the narrative stage by stage, `calibrate.mjs` measures accumulated
thickness, `probe.mjs` and `probe-collapse.mjs` read the simulation buffers
back, `page-shot.mjs` captures layout, and `a11y-check.mjs` audits names,
targets and the fallback paths. They drive headless Chromium through
SwiftShader, which is far slower than a real GPU — `fastForward` exists so the
physics can be judged without waiting on software frames.

## Asset preparation

`scripts/prepare-assets.mjs` keys the supplied artwork off its black background.
A plain luminance key punches holes in the unlit flanks of the chrome, so it
keys structurally instead: seed the foreground from lit pixels, flood the
background in from the border, treat everything the flood cannot reach as
material, then punch back only the three genuine counters. It also cuts a lens
flare above the B that would otherwise seed a cloud of grey points floating
above the letter.

## Fallbacks

- **Reduced motion** — the canvas never mounts. The exact static emblem stays,
  the page scrolls normally, and the mercury trail through the body stops
  animating.
- **No WebGL, or a lost context** — same static emblem, no loader, no empty
  screen. Navigation and stock stay fully functional.
- The simulation also stops when the tab is hidden or the hero leaves the
  viewport.
