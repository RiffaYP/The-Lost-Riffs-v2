# The Lost Riffs v2

A 3D third-person singleplayer browser adventure set inside **"The Basement"** — an intimate indoor underground rock livehouse. You have **15 minutes** before showtime to track down your 4 pieces of lost gear, talk to **Emma** at the merch table for leads, convince **Jason** at the stage gate to drop the velvet rope, and hit the Main Stage for an interactive **Final Riff**.

Built with warm tungsten lighting, weathered brick, scuffed timber floors, dusty spotlight cones, and vintage gig-poster UI — **no neon, no cyberpunk**.

---

## Highlights & Features

- **5 Interconnected Indoor Club Zones (44m × 40m):**
  - **Green Room** — player spawn area with a vintage Persian-style rug, worn leather sofa, coffee table with mugs & setlist, vanity mirror, acoustic foam panels, and a corner guitar stand.
  - **Main Hall** — scuffed wood floors, Edison string bulbs, high-top pub tables with stools & amber pint glasses, **FOH Sound Desk**, and DIY gig posters wrapped around brick pillars.
  - **Merch & Dive Bar** — wooden dive-bar counter, backlit bottle shelf, chalkboard drink menu, **Emma's** merch table with brass clamp lamp & poster easel.
  - **Storage Dock** — concrete floor, roll-up loading door, and climbable flight-cases/crates hiding the elevated Distortion Pedal.
  - **Main Stage** — wooden stage deck & front steps, heavy crimson curtains, *"THE BASEMENT"* backdrop banner, Marshall-style amp stacks, drum kit & riser, wedge monitors, XLR cables, par-can spotlights, and removable velvet rope.
- **Procedural Canvas Textures:** Weathered brick + bump map, scuffed wood planks + bump map, stained concrete, Persian rug, 4 vintage gig posters, amp grilles, flight-case stencils, chalkboard menu, directional venue signs, glowing smartphone setlist screen, and soft bokeh dust/bulb halo sprites (`src/textures.js`).
- **Player Character & Rig Retargeting:** Reuses the rigged 3D character (`public/models/male_character_rigged.fbx`, compressed to ~3 MB with embedded WebP textures) with verified world-space Mixamo animation retargeting (`Idle`, `Walk`, `Run`, `Jump`) and automatic skin-weight sanitization (`src/player.js`).
- **Equipped Back-Slung Guitar:** Picking up the **Guitar** collectible immediately mounts it diagonally across the player's back with a leather strap, then transitions smoothly to the front during the stage riff and climax.
- **Compressed Real-Rigged NPCs:** **Emma** and **Jason** use compressed Mixamo-rigged FBX models with embedded 1024px WebP textures (`scripts/compress-fbx.py`), shrinking them from ~99 MB combined down to **~6.6 MB total** (`emma.fbx` 3.31 MB, `jason.fbx` 3.35 MB) — total model assets across player, NPCs, and clips are now **~11 MB**.
- **Living Crowd & Stage Bandmates:** Animated **Drummer** and **Bassist** grooving on stage at ~118 BPM, **6 barricade fans** who bounce and raise their arms as energy climbs, plus **bar** and **main hall** patrons (`src/crowd.js`).
- **Per-Gear Mini-Puzzles & Replayability:**
  - **Guitar Hardcase Padlock:** Locked with a randomized 3-digit brass keypad code — read the **setlist note on the Green Room coffee table** (`E`) to find this run's code.
  - **FOH Safe-Unplug Patchbay:** Flip all 3 console switches (`CH 1 GAIN`, `CH 2 GAIN`, `48V PHANTOM`) **OFF** before unplugging the Audio Interface.
  - **Distortion Pedal:** Climbable flight-case jump challenge in the Storage Dock.
  - **Shuffle Gear Mode:** Toggle `Shuffle` on the Start screen to randomize all 4 gear locations across 3 curated spots per item (Emma's hints update dynamically!).
- **Interactive Stage Mini-Riff (`Normal` / `Rockstar`):** Stepping onto the Main Stage with all 4 gear items launches either an 8-note (`Normal`) or fast 14-note (`Rockstar`) fretboard encore (`A / S / D / F`, clickable lanes, or `Space`) with spotlight flares, guitar strum recoil, camera punch, tumbling gig flyers, and showtime rating (`LEGENDARY SET!`, `CROWD FAVORITE!`, `SOLID GIG!`, or `ENCORE READY!`).
- **Real CC0 / Public Domain Audio Engine (`src/audio.js`):**
  - Zero synth beeps — all sound comes from real recorded CC0/PD files in `public/audio/` (see `public/audio/CREDITS.txt`).
  - **3D positional stage rock track** (`stage-rock.mp3`), subtle looping **indoor club ambience** (`club-ambience.ogg`), real **wood footsteps & landing thuds**, real **guitar chord strums** on gear pickups & Final Riff hits, and **crowd applause** during `SHOWTIME!`.
  - **Audio Mixer** in the Pause menu with persistent **Music / Ambience / SFX** volume sliders, **Mute All** (`M`), and **Load Custom Stage Song** to drop in any local `.mp3`/`.ogg`/`.wav` file live.
- **Share-Ready Polish:**
  - **Warm subtle tungsten bloom** (`src/postfx.js`), **3.4s intro camera fly-through** with letterbox overlay, and **stage rock-out animation**.
  - **Personal Best records** (`localStorage` best clear time & riff rating) + **Copy Result** share button on the victory screen (`src/records.js`).
  - **Open Graph / Twitter preview card** (`public/og-preview.png`) for rich link previews on Threads, WhatsApp, and X.
- **Camera & Visual Polish:**
  - Wall-safe indoor third-person camera with ray/AABB wall pullback, subtle walk/sprint bob, dynamic sprint FOV (`58° → 62.5°`), and warm analog vignette.
  - Floorplan minimap, pickup toast stack, zone banner, live objective line, pause menu, and runtime `Low / Medium / High` graphics presets.

---

## Controls

| Action | Input |
| --- | --- |
| Move | `W` `A` `S` `D` / `Arrow Up` `Down` |
| Sprint | `Shift` |
| Jump | `Space` |
| Talk / Close Dialogue | `E` |
| Camera Look | `Mouse` (pointer lock or drag) / `←` `→` |
| Toggle Controls Hint | `H` |
| Mute / Unmute Audio | `M` |
| Pause / Resume | `Esc` / `P` (or top-right `II` button) |
| Final Riff (on stage) | `A` `S` `D` `F` (or tap/click lane / `Space` auto-lane) |
| Skip Final Riff | `Enter` |

### Mobile Touch Controls
Touch devices automatically enable an analog overlay (also toggleable anytime in **Pause → Touch Controls**):
- **Left thumb:** virtual analog joystick (push past ~82% for auto-sprint).
- **Right side drag:** smooth camera orbit look.
- **Right buttons:** **Jump** and contextual **Talk / Close** (lights up amber near Emma or Jason).
- Graphics default to `Medium` (`Low` on devices reporting `<= 4 GB` RAM) and can be switched live.

---

## Tech Stack

- **Vite 8** (dev server & production bundler)
- **Three.js** (`^0.187.0` — WebGL rendering, `FBXLoader`, `AnimationMixer`)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Python + Pillow** (offline Binary FBX embedded PNG → WebP compressor)

---

## Project Structure

```text
the-lost-riffs-v2/
├── index.html                  # App entry HTML
├── package.json                # Scripts & dependencies
├── vite.config.js              # Vite + Tailwind v4 config (base: './')
├── public/
│   ├── favicon.svg
│   ├── og-preview.png          # 1200x630 social share preview card
│   ├── audio/                  # CC0/PD rock track, ambience, applause, guitar & wood steps
│   └── models/
│       ├── male_character_rigged.fbx
│       ├── Idle.fbx / Walking_male.fbx / Run.fbx / Jumping.fbx
│       ├── emma.fbx            # Compressed WebP NPC model (~3.31 MB)
│       └── jason.fbx           # Compressed WebP NPC model (~3.35 MB)
├── scripts/
│   ├── compress-fbx.py         # Binary FBX v7500+ PNG -> WebP compressor
│   ├── check-rebind.mjs        # Verifies player rig & Mixamo retargeting
│   └── check-npcs.mjs          # Verifies compressed NPC FBX textures & rigs
└── src/
    ├── main.js                 # Bootstrap, game state machine & frame loop
    ├── config.js               # Tuning constants, zones & quality presets
    ├── utils.js                # Angle damping, smoothstep & time formatter
    ├── textures.js             # Procedural canvas textures & sprites
    ├── boundaries.js           # Walls, walkable props, ramps & camera clamping
    ├── world.js                # The Basement club geometry, lights & dust
    ├── collectibles.js         # Detailed 3D gear models & pickup checks
    ├── input.js                # Keyboard state & one-shot action consumers
    ├── player.js               # Rig retargeting, physics, camera & guitar mount
    ├── npc.js                  # Emma & Jason Mixamo-rigged NPC system
    ├── crowd.js                # Stage bandmates & reactive club patrons
    ├── climax.js               # Interactive Normal/Rockstar Stage Mini-Riff
    ├── puzzles.js              # Setlist clue, Guitar padlock & FOH switchboard modals
    ├── audio.js                # 3D real-audio engine, volume mixer & custom track loader
    ├── postfx.js               # Warm subtle tungsten bloom pipeline
    ├── records.js              # Personal Best persistence & share text builder
    ├── touch.js                # Mobile virtual joystick, look drag & action buttons
    ├── ui.js                   # Vintage club HUD, minimap, vignette & menus
    └── style.css               # Tailwind import, panel styling & animations
```

---

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Build & Verification

```bash
# Production build (outputs to dist/)
npm run build

# Preview production build locally
npm run preview

# Verify player rig retargeting against all 4 Mixamo clips
npm run check:rebind

# Verify compressed Emma & Jason NPC FBX models, WebP textures & clips
node scripts/check-npcs.mjs
```

---

## Deployment

### Deploy to Vercel
1. Import `https://github.com/RiffaYP/The-Lost-Riffs-v2` in [Vercel](https://vercel.com/new).
2. Vercel auto-detects `vercel.json` (`npm run build` → `dist/`) and serves `/models/*` with long-term immutable caching.
3. Click **Deploy** to get a shareable HTTPS link.

### Deploy to GitHub Pages
1. In your repository on GitHub, open **Settings → Pages → Build and deployment**.
2. Set **Source** to **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` and publishes `dist/` automatically (`vite.config.js` uses `base: './'`).

---

## Notes & Next Ideas

- Asset compression script (`scripts/compress-fbx.py`) converts embedded PNG textures inside Binary FBX files to resized WebP (`<= 1024px`, quality `82`) and updates filename references in place so Three.js `FBXLoader` decodes them natively as `image/webp`.
- The production JS bundle is ~778 kB (~206 kB gzipped), mostly from Three.js itself; Vite's 500 kB chunk warning is expected and non-blocking.
