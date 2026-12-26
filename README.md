# পুলিশ ও সন্ত্রাসী (Police o Sontrashi)

A Bangla first-person tactical shooter that runs in the browser on three.js's WebGPU renderer (with a
WebGL 2 fallback), as a Vite + React + React Three Fiber project.

Levels: প্রশিক্ষণ (training), ১ লবণ কারখানা (salt yard), ২ বস্তি (slum), ৩ রাস্তা (street, with the metro over
the road), ৪ ধাওয়া (Dhawa, the boss chase, on its own page), ৫ কমলাপুর রেলস্টেশন, ৬ স্টেশনের ছাদ,
৭ কন্টেইনার ডিপো, ৮ গতি (Motku Baker's trains), ৯ বোমা (the bomb stage on its own),
১০ গুলশানের যানজট (a traffic jam on Gulshan Avenue), ১১ শাহবাগ চত্বর (a protest sit-in at the Shahbag junction),
১২ রথ (a hostage rescue in an old church), ১৩ চেতনা (a hostage rescue in a neighbourhood mosque), ১৪ প্যাগোডা (a hostage
rescue in a Buddhist vihara) and ১৫ ঢাকেশ্বরী (a hostage rescue at Dhakeshwari temple in old Dhaka). The four hostage
levels are missions in three stages, shot like a John Woo film: dual pistols, a slow-motion dive on F, doves, and
fittings (chandeliers, fans, pews, lamps, clocks, gallery railings) that break apart under NVIDIA PhysX 5 (`physx-js-webidl`, its
WebAssembly build), with Rapier (`@dimforge/rapier3d-compat`) as the backup if PhysX cannot load. All four halls have two floors:
galleries reached by stairs beside the door, where the gang posts gunmen.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173  (Dhawa: /dhawa/index.html)
npm run build     # static site in dist/
npm run preview   # serve dist/
```

Any page can open straight on a map with `?map=<id>` (`tutorial`, `yard`, `slum`, `street`, `station`,
`roof`, `depot`, `train`, `bomb`, `gulshan`, `shahbag`, `church`, `mosque`, `pagoda`, `dhakeshwari`).

## How it is put together

```
index.html                 main game page  -> src/game/main.jsx
dhawa/index.html           Dhawa's page    -> src/dhawa/main.jsx
public/soldiers.glb        the rigged soldiers and civilians (was base64 inside the page)
public/dhawa/kit/          Dhawa's Old Dhaka building kit (kit.json + textures)

src/game/
  App.jsx                  the page: the R3F canvas plus the menu, HUD and overlays
  GameCanvas.jsx           <Canvas> with an async gl factory that makes the WebGPURenderer; a useFrame
                           callback (priority 1) runs the engine's frame(), which renders its own scenes
  host.js                  handles shared with the engine (the renderer, the soldiers' file URL)
  ui/                      Menu, Hud, PauseOverlay, BuyMenu, KillCamBanner, EndScreen
  engine/                  the game engine, one module per subject:
    core/                  helpers and settings, renderer setup, cameras
    world/                 sky, textures, props, grime, dust, litter, dust devils, posters
    levels/                the level builder, levels/index.js (LEVELS, buildLevel) and one folder per level
                           (index.js = the level's description; map/kit/metro/oil/train modules beside it)
    physics/               rays, debris, glass, vehicles on springs, cloth
    fx/                    impacts, fracture, feathers, wind, hanging debris
    ai/navgrid.js          the navigation grid and paths
    weapons/  cams/        gun models, shells, bullets, the butterfly knife; bullet cam and knife cam
    actors/                soldiers, civilians, the player's body in third person
    game/                  state, tutorial, combat, player, rounds, input, kill slow-motion, main loop
    hud/hud.js             fills the HUD
src/dhawa/
  DhawaApp.jsx  DhawaCanvas.jsx  ui/   the page, its R3F canvas and its overlays
  engine/                  Dhawa's own engine modules (city, cars, AI, crowd, camera director, fx, audio)
```

The engine is the original hand-written game loop, kept as it was and split into modules; React renders
the menus and HUD once and the engine fills them by element id, as before. Each engine module first
imports the module that came before it in the original script (`import './previous.js'`), so everything
still runs in the original order. Where one module assigns another module's variable, it does so through a
small `__set_<name>()` function exported next to that variable.

Dhawa was written against three r187 and the main game against r180. Both are installed (`three-r187` is
an npm alias of `three@0.187.0`) and `vite.config.js` sends every `three` import made from `src/dhawa`
to r187.

Settings (volume, effects, fullscreen) are kept in `localStorage['saltworks']` and shared by both pages.

## Deploy on Vercel

The repository deploys with Vercel's defaults for Vite (`vercel.json` spells them out: `npm run build`,
output `dist`).

1. In Vercel, choose **Add New… → Project** and import this GitHub repository.
2. Leave the framework preset as **Vite** and press **Deploy**.

Every push to the main branch deploys again on its own.
