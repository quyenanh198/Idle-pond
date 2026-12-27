# Idle Pond — Design Specification

## 1. Vision & Core Goal
**Idle Pond** is a relaxing, top-down **Koi Pond** game built purely for entertainment and visual serenity. **Visual beauty is the #1 priority.** Players care for a living school of koi surrounded by lotus pads and flowers, baby turtles, interactive frogs, fluttering butterflies, drifting light, rain ripples, and soothing procedural water audio—with zero stress, no fish death, and 90%+ of the screen dedicated to the living pond.

---

## 2. Tech Stack & Architecture
- **Build & Language:** Vite 6 + TypeScript 5 (strict mode)
- **Rendering Engine:** PixiJS v8 (WebGL2) running an isolated `requestAnimationFrame` ticker loop outside React state to ensure locked 60 FPS
- **Shaders & Procedural Art:** Custom GLSL shaders (animated sunlit caustics) + procedural canvas/mesh generation (riverbed pebbles, spine-animated koi with genetics patterns, lily pads, lotus blooms, turtles, frogs, butterflies, rain, fireflies)
- **UI & State:** React 19 + Tailwind CSS v4 + Lucide Icons + Zustand + `localStorage` auto-save
- **Audio:** Pure Web Audio API procedural soundscape (flowing water stream, gentle rain, water plops, frog splash, pentatonic zen chimes)
- **Export:** Photo Mode with time control, color grading filters, optional frame/watermark, and high-res PNG capture

---

## 3. Art Direction & Theme System

The engine decouples colors, shader uniforms, and lighting parameters into a `ThemePreset` concept so future visual themes can be swapped in without rewriting core simulation or gameplay code.

### Theme 1 (Active): Stylized Semi-Realistic (`stylized-realistic`)
- **Crystal-clear emerald/teal water** darkening naturally toward the center and brightening toward smooth stone edges.
- **Procedural riverbed** with layered slate, ochre, sand, and moss river pebbles plus gentle depth shading.
- **Animated sunlit caustics** dancing across the submerged stones and sand.
- **Offset depth shadows** beneath swimming koi, turtles, and floating lily pads to convey believable water depth.
- **Vibrant koi scales & markings** (Kohaku, Sanke, Showa, Tancho, Ogon, Asagi, Utsuri) with translucent, gracefully undulating pectoral and caudal fins.
- **Subtle surface reflections** of drifting clouds, concentric ripple harmonics, and warm lantern glow at night.

### Theme 2 (Planned / Future): Ghibli / Cozy Illustrated (`ghibli-cozy`)
- **Intent:** Warm, nostalgic, hand-painted storybook mood inspired by cozy animated films.
- **Planned Palette:** Soft cerulean-jade water, warm honey sunlight, moss-green dappled banks, blush-pink lotus blooms.
- **Visual Treatment:** Subtle warm ink-brown contours on koi, turtles, and frogs; soft painterly gouache texture overlay on pebbles and lily pads; chunky stylized white cloud reflections and golden dust motes in afternoon light.
- **Key Shader Differences:** Stepped soft cel-shading bands on caustics and ripples, warmer LUT grading, softer rounded drop shadows.

### Theme 3 (Planned / Future): Modern Zen Watercolor / Sumi-e (`zen-watercolor`)
- **Intent:** Minimalist, meditative Japanese ink-wash painting brought to life.
- **Planned Palette:** Off-white washi paper base tint, muted indigo-teal washes, vermilion-ink koi accents, sumi charcoal shadows, pale jade lotus tones.
- **Visual Treatment:** Pigment granulation & paper grain overlay, feathered watercolor bleed edges around koi patterns and lily pads, calligraphy-stroke water ripples that dissolve softly like ink dispersing in water.
- **Key Shader Differences:** Multiplicative paper texture composite, subtle edge-darkening pigment pooling shader, desaturated atmospheric tinting.

---

## 4. Eight-Layer Rendering Pipeline (Bottom → Top)
1. **Layer 0 — Riverbed:** Deep radial gradient, underwater moss patches, smooth procedural river pebbles, shoreline boulders.
2. **Layer 1 — Caustics:** Custom GLSL animated Voronoi/sine-interference light network, tinted by time of day.
3. **Layer 2 — Depth Shadows:** Soft offset silhouettes for koi, turtles, lily pads, and faint airborne shadows for butterflies.
4. **Layer 3 — Underwater Creatures:** Procedural spine-based koi fish & swimming baby turtles.
5. **Layer 4 — Water Surface:** Expanding concentric double-ring ripples, shimmer refraction highlights, drifting sky cloud reflections.
6. **Layer 5 — Floating Flora & Fauna:** Swaying lily pads with water droplets, multi-petal lotus blooms & buds, floating food pellets, interactive resting/leaping frogs.
7. **Layer 6 — Airborne:** Fluttering butterflies (occasionally landing on lotus flowers), glowing night fireflies, falling angled rain streaks.
8. **Layer 7 — Lighting & Post-FX:** Time-of-day grading (Morning / Noon / Sunset / Night), sunbeams, floating night lantern glows, subtle vignette.

---

## 5. Gameplay Loop (Relaxed Idle-Care)
- **No Stress:** Koi never die, starve, or get punished for idle time.
- **Direct Pond Interaction:**
  - *Ripple Tool:* Click/drag to create ripples and gently summon curious koi.
  - *Feed Tool:* Click/drag to drop floating pellets; koi and turtles swim to eat, grow smoothly, and release Dew Drops.
  - *Inspect:* Click any koi to open its detail card (rename, inspect genetics/rarity, assign as breeding parent).
  - *Frogs:* Click a frog on a lily pad to make it leap into the pond with a splash ripple.
- **Progression & Economy:**
  - Eating and serene swimming generate **Dew Drops** (currency).
  - Spend Dew Drops to hatch new koi eggs, add lotus blooms, baby turtles, frogs, butterflies, or breed two adult koi.
- **Breeding & Genetics:**
  - Each koi carries a `KoiGenome` (base/secondary/accent colors, pattern type, spot seed, metallic sheen, fin length, rarity).
  - Breeding blends parent colors/patterns with a chance of metallic sheen or rare mutations (e.g., Tancho, Golden Ogon, Legendary Asagi), tracked in the **Koi Dex**.
- **Environment & Audio:**
  - Smooth Day/Night cycle (`morning`, `noon`, `sunset`, `night`) and toggleable gentle rain.
  - Procedural Web Audio soundscape with individual volume controls for Water Stream, Rain, SFX, and Zen Chimes.
- **Photo Mode:**
  - Hide all HUD, freeze or slow motion (`0.25x`), apply color filters, toggle a subtle frame/watermark, and export a high-res PNG directly from the WebGL canvas.

---

## 6. UI / UX Principles
- **Style:** Japanese Modern Glassmorphism (translucent frosted panels, hairline borders, soft shadows, ivory/jade/slate accents).
- **Framing:** Minimal top status bar + compact floating bottom dock + Zen Mode toggle to hide all chrome.
- **Responsive:** Touch-friendly tap/drag and adaptive layout for both desktop and mobile viewports.

---

## 7. Implementation Checkpoints
- **CP0:** Wipe old Godot code, add design spec, scaffold Vite + React + TS + Tailwind + PixiJS v8 + Zustand.
- **CP1:** Riverbed, GLSL caustics shader, and interactive water ripples.
- **CP2:** Procedural spine koi fish, genetics rendering, depth shadows, and swimming AI.
- **CP3:** Lotus pads/blooms, baby turtles, interactive frogs, and fluttering butterflies.
- **CP4:** Feeding, growth, Dew Drops economy, decor shop, `localStorage` persistence, and glassmorphism HUD.
- **CP5:** Koi genetics breeding system, preview odds modal, and Koi Dex collection.
- **CP6:** Day/Night cycle, fireflies, gentle rain weather, and procedural Web Audio soundscape.
- **CP7:** Photo Mode with PNG export, responsive/mobile polish, and final verification.
