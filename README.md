# Muhammad Usman | 3D Portfolio

An interactive portfolio built with **Next.js 16**, **React 19** and **Three.js**. The page is a normal, server-rendered website (fast, crawlable, accessible). Behind it is a hand-modelled 3D room: the camera moves through it as you scroll, and you can drag to look around it in any direction.

Content comes from [muhmdusman/React-js-Portfolio](https://github.com/muhmdusman/React-js-Portfolio). The 3D direction takes inspiration from [david-hckh.com](https://david-hckh.com/); no code or assets were copied from it.

## What's in it

- **A procedural 3D room.** A closed room with four walls and a ceiling. The desk, a wide 1.44 m monitor, a mechanical keyboard, mouse, lamp, ceramic mug, PC tower, office chair, window, shelf with a rubber duck, a framed photo, two quote posters, a framed print and a plant face the default view. Behind it are a door, a wall clock that shows the time in Pakistan, a sofa, a bookcase and a recessed ceiling light. Everything is built from Three.js primitives; there are no model files to download.
- **Two motto posters.** "Be what you want to be" (a synthwave sunset) and "Hardwork · Faith · Discipline" (a Swiss-style print) hang on the back wall under brass picture lights. Both are drawn on a canvas at 2× resolution, so the type stays sharp up close.
- **A computer that mirrors the page.** The monitor runs "UsmanOS", a desktop drawn into a 1600 × 900 canvas texture (1280 × 720 on phones). Each section opens a different app on it:
  - Home: a terminal that types the same phrases as the hero typewriter.
  - Skills: a code editor showing the selected category.
  - Projects: a full-screen browser showing the project you hover or scroll to. It slowly scrolls through the whole screenshot.
  - Experience: a `git log` of the work history.
  - Contact: a mail app that shows the message as you type it.
- **A keyboard that types along.** It's a 75% layout with 82 sculpted keycaps (each row has its own height and tilt, and every cap has a dished top), printed legends, a volume knob, an aluminium case, an RGB backlight and a coiled cable. Every character typed by the hero typewriter or in the contact form presses the matching key, and the pressed key lights up. All keycaps are one instanced mesh with the legends inked in the shader, so this is a single draw call.
- **Skills orbiting the room.** Every skill is a floating app icon. When you pick a category, its icons leave the orbit and line up in front of the camera. This is one instanced draw call with the motion done in the vertex shader.
- **A scroll-driven camera.** Each section has its own camera shot, with separate shots for landscape and portrait screens. The camera eases between them as you scroll and adds a little pointer parallax. On wide screens the shots are fitted to the space right of the text column, so the monitor fills it at any window size, and the chair rolls aside while the camera is at the desk.
- **Drag to look around.** Press anywhere outside the text panels and drag (or swipe sideways on a phone) to turn the camera around the room, up to the ceiling and down to the floor. The camera stays inside the walls and widens its lens as it turns away from the shot. Scrolling eases it back to the section's shot.
- **A macOS-style dock as the main menu.** Icons magnify under the cursor and bounce when clicked. A dot marks the section you're in, and social links sit after the divider.
- **A house to explore.** The studio is one room of a two-storey house. Click the studio door (or the "Explore the house" button) and the camera turns to the door, the door swings open, daylight comes in and you walk through into first-person mode. See [Exploring the house](#exploring-the-house).
- **Easter eggs.** Click the lamp, the PC tower (it cycles RGB modes, and the keyboard backlight follows), the rubber duck, the plant, the mug or a poster. Clicking the monitor jumps to Projects.

## The interaction layer

On top of the 3D studio, the page itself responds to the visitor. These ideas came from [ThreeUI](https://threeui.com/)'s experimental components and were rebuilt for this site. No code was copied, and no dependencies were added.

- **Kinetic name.** "Muhammad Usman" is set letter by letter. Each letter rises out of its own mask and turns upright in 3D. Letters near the cursor lift, lean away and light up. Click the name and the letters scatter and fall back into place.
- **Decoding labels and counters.** Section eyebrows and the role line decode like a signal locking on the first time they scroll into view. The hero numbers count up.
- **Custom cursor** (mouse and trackpad only). A dot and a trailing ring. The ring grows over links, becomes a labelled pill where an action has a name ("Open", "Move to pan"), and shows drag arrows over the room. The page's text inputs keep the normal I-beam.
- **Magnetic controls and pointer light.** Buttons lean towards the pointer. Their labels roll on hover, and a light follows the pointer across their faces. Cards get a light that follows the pointer along their edges and a holographic sheen.
- **Tilt cards.** Skill cards and stats turn in 3D under the pointer, and the icons float above the card.
- **Stretchy tab indicator.** The selected skill category's pill slides to the new tab, leading edge first.
- **Directional project rows and a flying preview.** A row's highlight pours in from the edge the pointer crossed and drains out the same way. Opening a project flies its thumbnail into the dialog. Moving across the screenshot pans it, and Esc fades the dialog out.
- **Chapters.** Each section has a huge hollow chapter number that drifts slower than the page. A depth rail on the right fills with the scroll and links to each chapter. Section titles wipe up out of a mask, and the experience timeline draws itself with a signal at its tip.
- **Command palette.** ⌘K / Ctrl K, "/" or the search button in the top bar. Jump to a chapter, open any project, filter skills, walk into the house, copy the e-mail, or poke the studio (lamp, RGB, the duck). There is also a cheat code, and a note for whoever opens the console.
- **Atmosphere.** A soft torch trails the pointer over the room, under a faint film grain (desktop). A light beam circles the "Explore the house" button and runs around the focused contact field.

**Performance.**

- The pointer effects are a separate 5 KB chunk, loaded at idle time and only on fine pointers. Phones never download them.
- One shared requestAnimationFrame loop (`lib/motion.ts`) drives every DOM effect and stops as soon as everything has settled, so an idle page runs no JavaScript per frame.
- The springs are solved exactly, so they stay stable on slow frames.
- Scroll effects use CSS scroll timelines. Everything animates transform, opacity or a few CSS variables.
- With `prefers-reduced-motion`, text doesn't scramble or count, letters don't move, and nothing tilts or pulls.

## Exploring the house

![The rooftop](docs/screenshots/rooftop-pergola.webp)

The house is built around the original studio, which stays exactly as it was for the scroll-driven portfolio.

- **Ground floor:** an open living and dining room (sofa, media wall with a TV that plays a reel of my projects, a dining table under pendants), a kitchen (sage cabinets, quartz worktops, sink and gooseneck tap, cooktop and hood, an island with stools, a fridge that opens), a tiled bathroom (walk-in shower that turns on, wall-hung WC, floating vanity, backlit mirror), a bedroom (upholstered bed, bedside lamps that switch, a wardrobe whose doors open onto clothes, a dresser), and an entrance hall with the front door to the garden.
- **Staircase:** a dog-leg stair against the east wall, real geometry with oak treads and handrails, climbing to the first floor and on to a stair tower on the roof.
- **Upstairs lounge:** a navy gallery wall of framed project screenshots (each one links to the live site), a bookcase, a sofa and a reading corner.
- **Rooftop:** opened through the stair tower's door. A pergola that casts striped shadows over an outdoor sofa, string lights, a charpai with chai, solar panels, washing drying in the breeze, planters, a water tank, kites over the neighbourhood and the Margalla Hills on the horizon, under a sky with drifting clouds.
- **Garden and street:** the front door opens onto a porch, a lawn with trees and a boundary wall, and the neighbours' houses across the street.

**Controls.** Click to capture the mouse and look around (dragging also works), WASD or the arrow keys to walk, Shift to run, E to open doors and use things (the HUD shows what the crosshair is on, e.g. "E · Open the rooftop door"), M for a Places menu that jumps to any room and back to the previous spot, Esc to free the mouse. On touch screens there is a joystick; drag to look and tap to interact. "Back to portfolio", or any link in the dock or top bar, fades back to the studio at the same scroll position.

**How it works.**

- `three/house/` models every room from boxes, lathes and tubes at real-world sizes, then merges static meshes by material (`Builder.bake`), so a furnished room costs a handful of draw calls. Planks, tiles, plaster and stucco are procedural canvas textures with normal maps, UV-mapped from world positions so their scale matches on every surface.
- Ambient occlusion is baked: soft contact-shadow strips where walls meet floors and ceilings, and shadow blobs under furniture, all merged into two draw calls. Direct light comes from one shadow-casting sun, plus warm room lights on desktop.
- `three/explore/` is the first-person layer: `Nav` (walls and furniture as height-ranged colliders, floors and stair ramps as walkable surfaces, drops treated as edges so you can't fall down the stairwell), `Player` (sliding collisions, stepping, eased eye height on stairs, a light head bob), `Controls` (keyboard, pointer lock, drag and touch) and `Explore` (aiming, room names, HUD state).
- Doors are hinged leaves on a slightly underdamped spring. The latch lever dips first, and the leaf swings away from you.
- The house is built after the intro, in idle slices, and stays hidden until the door opens. Its shaders are compiled at the same time, so the door opens without a stall. Lighting blends from the studio's moonlight to daylight during the walk-in, and exposure adapts when you step outside.
- The HUD (`components/explore/ExploreHud.tsx`) talks to the world through `lib/store.ts` only, like the rest of the UI.

## Performance

- The hero is server-rendered HTML, so the LCP element is text. The Three.js world is a separate chunk that only downloads once the browser is idle (`requestIdleCallback`), and it fades in after its shaders are precompiled.
- No extra runtime dependencies: just `next`, `react` and `three`. Animation, damping and the dock use small in-house helpers, and icons are bundled as inline SVG (`lib/icons.ts`) instead of being fetched at runtime.
- The shadow map renders once, after the intro, because nothing large moves after that. Glows are additive sprites instead of a post-processing pass, and static props share materials.
- Rendering starts below the display density (1.5× on desktop, 1.25× on phones) and only climbs, up to 2×, when frames stay fast. MSAA stays on. The shadow map is 2048 px on desktop and 1024 px on phones, and it updates a few times during the intro instead of every frame. Canvas textures are drawn with anisotropic filtering. Phones get fewer particles and no extra point lights. The PC's RGB is a dim steady white until you click the tower.
- The render loop pauses when the tab is hidden. The canvas is sized to the large viewport so mobile URL-bar animations don't reallocate it.
- The monitor texture is re-uploaded only when its content changes, at most 20 times a second (12 while a project screenshot is scrolling), and without rebuilding mipmaps.
- Images were converted to WebP at quality 0.92 from the original files: about 550 KB total for the nine project screenshots, down from about 2.9 MB, and 146 KB for the profile photo, down from 994 KB. Pages use `next/image`, and the screenshots for the 3D monitor are lazy-loaded at idle time and drawn with high-quality smoothing.
- Scroll reveals use CSS scroll-driven animations, so no JavaScript runs for them, and content stays visible in browsers without support.
- `prefers-reduced-motion` is respected: no intro flight, idle animation or parallax, and dragging has no momentum.
- Without WebGL, the site shows a pre-rendered frame of the room (`public/images/room-fallback.webp`).
- The house only costs anything after the visitor asks for it: it is built at idle time after the intro and is invisible until the door opens. In first person it is about 280 draw calls and 240k triangles, the shadow map only re-renders while a door moves, and phones skip the room lights. Without WebGL the "Explore the house" button is hidden.

## SEO and accessibility

- Metadata, Open Graph and Twitter cards, a canonical URL, `sitemap.xml`, `robots.txt`, a web manifest and schema.org `Person` JSON-LD.
- `public/google0a415f599e366e4a.html` is carried over so Google Search Console verification keeps working.
- Semantic sections and headings, a skip link, keyboard-operable tabs (arrow keys, Home and End) and a native `<dialog>` for project details. The 3D canvas is `aria-hidden`; all content lives in the DOM.

## Project structure

```
app/                 layout (fonts, metadata, JSON-LD), page, sitemap, robots, manifest, icons
components/
  chrome/            top bar, local time (PKT), active-section tracker
  dock/              dock markup (server) + magnification/active/bounce behaviour (client)
  explore/           HUD for the house: crosshair, hints, Places menu, touch joystick
  fx/                kinetic title, decode text, count-up, chapter rail, command palette, effects loader
  scene/             <Scene/>: lazy-loads the Three.js world into a fixed canvas
  sections/          Hero, Skills, Projects, Experience, Contact (+ small client islands)
  ui/                Icon, SectionHeading
content/portfolio.ts all copy and data (edit this to update the site)
lib/                 shared store (UI <-> 3D), icons, site config, house places,
                     motion (shared rAF ticker, springs, WAAPI timeline), fx/effects (cursor, magnetism, tilt)
three/
  World.ts           renderer, lights, loop, adaptive quality, hotspots, disposal
  CameraRig.ts       scroll-driven camera shots, drag to look around, parallax, intro
  objects/           Room, Posters, Computer (desk/monitor/PC), Keyboard, ScreenUI, SkillsRing, Atmosphere
  house/             the explorable house: layout, Builder (walls, colliders, AO, merging), Shell, Stairs,
                     Door, Sky, materials and textures, rooms/ (ground, upper, rooftop, outdoors)
  explore/           first person: Nav (collisions, floors, stairs), Player, Controls, Explore
  core/              materials, procedural textures, math helpers
styles/              chrome.css (scene, top bar, dock, house HUD), sections.css, fx.css (interaction layer)
```

The UI and the 3D world never import each other. They talk through `lib/store.ts`: React writes things like the active section, the selected skill category, the hovered project and the contact draft, and the world subscribes to them.

## Editing content

Update `content/portfolio.ts`. Screenshots live in `public/images/projects/` (WebP, 1024 px wide). Titles mark the highlighted word with `*asterisks*`.

## Environment variables

Copy `.env.example` to `.env.local` if you need to override either value:

| Variable                    | Default                    | Purpose                                         |
| --------------------------- | -------------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`      | `https://muhmdusman.space` | Canonical URL, Open Graph and sitemap            |
| `NEXT_PUBLIC_WEB3FORMS_KEY` | key from the previous site | [Web3Forms](https://web3forms.com) contact form |

## Scripts

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
npm run lint
```

## Credits

- Icons: [Simple Icons](https://simpleicons.org) (CC0), [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0) and [SVG Logos](https://github.com/gilbarbara/logos) (CC0), bundled from the Iconify sets. Brand icons are trademarks of their owners.
- Fonts: Space Grotesk and JetBrains Mono through `next/font`.
- Design inspiration: [David Heckhoff's portfolio](https://david-hckh.com/).
