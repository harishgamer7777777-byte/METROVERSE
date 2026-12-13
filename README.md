# HPX

**HASHORATECH Gaming**  
Your City. Your Rules. Your Universe.

[Play HPX](https://hpx-game.vercel.app/). [Original address for existing browser saves](https://metroverse-hashtech-07f6.vercel.app/).

An original browser-based open-world game running on Three.js, Cannon-es, and Vite. The production player opens a URL and needs no game-engine installation.

## Controls

| Action | Input |
| --- | --- |
| Move / drive | WASD or arrow keys |
| Look | Drag |
| Jump / brake | Space |
| Sprint | Shift |
| Enter / exit vehicle | E |
| Interact / talk | F / G |
| Fire | X or left mouse button |
| Weapon selection | 1–4 or Q |
| Garage / headlights / horn | P or V / L / H |
| Map / camera | M / C |
| Lead / partner command / phone | T / Y / I |
| Pause / reset | Esc / R |

## Architecture

- `game.js` handles the city simulation, missions, HUD, input, and the existing physics world.
- `models.js` builds original road-car body lofts and animated humanoid rendering rigs independently of gameplay colliders.
- `forest.js` builds Fernwild with instanced vegetation, an on-site visitor center, a physics door and animated dinosaurs.
- `marine.js` builds Sable Coast, water visuals and watercraft movement.
- `wildlife.js` loads the locally served, skinned fox GLB and advances its walk animation near Cedar Park.
- `multiplayer.js` manages invite-based two-player WebRTC connections.
- `index.html` and `style.css` contain the UI and responsive controls.

## Sable Coast

Take West Causeway or set Sable Marina on the map. Walk into the water to swim, or press E by either docked watercraft. WASD steers and Space slows the boat. Start Sable Channel Run from Jobs for a buoy route paying 40 credits.

## Fernwild Safari

Follow East Safari Gate from the east end of the road at Z −80. The visitor center has a hinged, collidable door. Press E at the door and walk through the opening. Start Fernwild Safari Survey from Jobs, use F when a dinosaur is in observation range, and return to the research desk. The phone remembers the field guide discoveries.

Fernwild uses original procedural creature fallbacks and attempts to stream Quaternius's CC0 [Animated Dinosaur Pack](https://quaternius.com/packs/animateddinosaurs.html), converted to GLB by CodePawl. [Pinned asset dataset](https://huggingface.co/datasets/codepawl/quaternius-glb/tree/9e12c244ad281d644b94e01f23c07bc0f4b46709).

## Physical driver entry and vehicular pursuit

Use E near a stationary road car. The character walks around the body if needed, opens the hinged driver-side door, takes the seat, and shuts the door before the vehicle responds to drive controls. Stop and press E to step out. Boats, bikes, and arriving at the circuit retain their existing boarding paths. Select First person with C for a cockpit view.

At wanted level two, a patrol cruiser uses city streets to pursue the player. A second cruiser can join from level four. Red marks on the minimap identify pursuing cars. Existing foot patrols can deploy near an arriving cruiser. The system remains a browser-scale arcade simulation.

Backup branch: [pre-infinity-vehicle-entry](https://github.com/harishgamer7777777-byte/METROVERSE/tree/backup/pre-infinity-vehicle-entry).

## Downtown streetscape milestone

HPX uses an original map. Rockstar's official GTA VI material was used as a reference for how street-level detail supports a readable city, and the HPX streetscape assets are generated in code. This milestone adds textured road surfaces, painted crossings and stop lines, curbs, benches, planters, lamps, segmented facade glazing, daytime vehicle and player shadows on High and above, and wet-road roughness changes. The underlying city blocks, driving routes and mission destinations retain their existing layouts.

## Ultimate quality targets

These are development goals. Performance depends on hardware and has yet to be benchmarked against these targets.

| System | Target |
| --- | --- |
| Renderer | WebGPU with WebGL fallback, cinematic PBR, selective 4K–8K assets |
| Simulation | Advanced rigid bodies, suspension, torque, traction and weight transfer |
| Characters and vehicles | Full-body rigged humans and 150+ unique vehicle models |
| World | Approximately 81 km², including a 3,000-acre dinosaur park and 1,500 acres of beaches |
| City systems | Six-star fictional pursuits, accessible multi-storey interiors and dynamic weather |
| Graphics and performance | Six graphics presets, 60 FPS on capable desktop hardware and 30 FPS on lower-powered devices |
| Engine | Custom HPX browser game systems |

The current WebGL build has six resolution presets. Settings and game saves are stored per browser origin. Existing saves can still be opened using the original address.

## Harborline Tower milestone

Follow Harborline Tower on the map. Press E at the glass entrance. Walk onto the lift at the rear right of the lobby and press F to ride between the lobby, office and roof. When the lift is on another floor, stand just outside the shaft and press F to call it. Start Downtown Office Delivery in Jobs to collect a parcel downstairs and deliver it upstairs for 40 credits.

## HPX House and garage

Find HPX House & Garage on the map. Press E at the house door or F near the garage shutter. Park a road car in the marked bay, hold Space to stop, and press F to save it. The parked vehicle is restored on your next visit on the same browser and address. The bedroom provides a rest-and-save action. The garage stores one road car.

## Offshore wildlife and Fernwild extension

Sable waters now reach west to Whale Passage and Pelagic Shoals, with surfacing whales and schools of fish. Fernwild extends to a driveable hill lookout, Stegosaur Basin and Crestwood Hollow. The safari survey now covers five dinosaur species. Stegosaurus and Parasaurolophus use the same pinned Quaternius packs and original fallback arrangement as the already credited animals.

A new fictional wanted incident starts with a nine-second response countdown. Existing active pursuits continue when a player causes another incident.

## Traffic signals

Signal phases alternate by direction and include a pedestrian window. Ten AI cars use the central and outer loops, slow at amber or red signals, and yield to nearby vehicles and the player. A pedestrian crosses at the Circuit Gate junction during its walk phase.

## North Proving Grounds

Drive north out of downtown on the central road. The connected district contains the Velocity Straight with a browser-saved speed trap, a marked Skid Circle, and two physics ramps in Launch Alley. All four locations appear on the map.

## Save tools

Open Save tools on the pause screen to generate a portable backup or review an import. Import applies only fields in the supplied HPX save, then reloads the game. Use it to carry persistent progress between compatible HPX builds and browser addresses.

## Development checklist

Complete denotes a playable baseline for the named subsystem. Partial denotes an implemented subset of the full design brief.

| # | System | Status | Current coverage |
| --- | --- | --- | --- |
| 1 | Technology | Partial | Three.js, WebGL 2, Cannon-es, PBR, GLB wildlife. WebGPU pending. |
| 2 | Human bodies | Partial | Original jointed bodies, modeled facial details and blended procedural motion. Skinned humans and full clip catalogue pending. |
| 3 | Character customization | Partial | Selectable leads, outfits, colors, previews, saved state. |
| 4 | Road-car models | Partial | Original curved panels, cabin glazing, trim, mirrors, animated wheels, reflective paint. Driver-side hinged door, seats, dashboard, steering wheel and cockpit view. Passenger doors and finer interiors pending. |
| 5 | Vehicle physics | Partial | Acceleration, turning, braking, reverse, traction, condition, stunts, horn and lights. Fuel, suspension rig and drivetrain simulation pending. |
| 6 | Vehicle categories | Partial | Road cars, bikes, ambulance. Heavy, water and air fleets pending. |
| 7 | Vehicle spawning | Partial | Safe spawning, search, paint, speed and acceleration labels. Favorites and preview turntable pending. |
| 8 | World | Partial | City, Cedar Park, transit, circuit and driveable routes to Sable Coast and Fernwild Safari. Remaining regions pending. |
| 9 | Buildings and interiors | Partial | Enterable apartments, shops, bank, hospital and police station. Fernwild visitor center has a physical doorway. Remaining interior transitions and architecture upgrades pending. |
| 10 | Roads | Partial | Lanes, sidewalks, lights, barriers and connected grid. Signal control and crossings pending. |
| 11 | Traffic | Partial | Moving outer-road vehicles with obstacle yielding. Interior routes and schedules pending. |
| 12 | Pedestrians | Partial | Sidewalk travel, residents and dialogue. Daily schedules and deeper behaviors pending. |
| 13 | Wildlife | Partial | Two animated foxes at Cedar Park and five observable species at Fernwild. Expanded habitats and AI pending. |
| 14 | Wanted system | Partial | Six wanted levels, armed patrols, road-grid pursuit cars, cooldown and defeat. Larger response fleet and roadblocks pending. |
| 15 | Combat | Partial | Fictional blasters, aim, keyboard and mouse fire, health and respawn. Ammo, armor and binding editor pending. |
| 16 | Stunts | Partial | Physical ramps and saved airtime. Replay and specialized courses pending. |
| 17 | Racing | Partial | Circuit with AI rivals and checkpoint races. Drag, drifting and off-road competitions pending. |
| 18 | Time | Complete | Day/night cycle and in-game clock. |
| 19 | Weather | Partial | Forecast, rain, fog and wet-weather grip. Localized storms and surface drying pending. |
| 20 | Graphics | Partial | PBR paint, environment reflections, lighting and resolution presets. Advanced shadow and texture pass pending. |
| 21 | Cameras | Complete | Chase, wide, face and first-person modes. |
| 22 | Map and GPS | Complete | Minimap, destination map, waypoints and grid guidance. |
| 23 | Story and missions | Partial | Dispatches, race checkpoints, interactive side jobs and Night Relay. Full story and cinematics pending. |
| 24 | Economy | Partial | Credits earned through jobs and spent on activities and outfits. Broader businesses and ownership pending. |
| 25 | Customization garage | Partial | Model and paint selection. Mechanical and interior upgrades pending. |
| 26 | Properties | Partial | Enterable homes, shops and public buildings. Property purchases and management pending. |
| 27 | Phone | Partial | Weather, bond, fitness, credits and origin choice. Media and contact apps pending. |
| 28 | Audio | Partial | Synthesized vehicle horn. Full audio mix, radio and ambient sounds pending. |
| 29 | Water | Partial | Swimming, marina boarding, runabout, jet ski, wake rendering and an offshore circuit job. Diving pending. |
| 30 | Flight | Pending | Aircraft, controls and airfields. |
| 31 | Environmental detail | Partial | Signs, vegetation, corridors and furnishings. Expanded environmental interactions pending. |
| 32 | UI | Partial | Responsive HUD, map, garage and graphics preset. Full UI redesign pending. |
| 33 | Keyboard | Partial | Keyboard and mouse gameplay. Custom binding editor pending. |
| 34 | Mobile | Partial | Touch movement, vehicle controls, jump, shooting and interactions. Device QA pending. |
| 35 | Saves | Partial | Local dispatch, campaign, appearance and records. Cloud sync and save slots pending. |
| 36 | Multiplayer | Partial | Direct two-player invite. Server-backed sessions pending. |
| 37 | Performance | Partial | Instancing, shared geometry, localized rendering updates and resolution preset. Device profiling pending. |
| 38 | Asset quality | Partial | Original anatomy and road-car model passes. Remaining geometric assets and environment upgrades pending. |
| 39 | QA | Ongoing | Production smoke tests per release. Full regression and device matrix pending. |
| 40 | Deployment | Complete | Dedicated GitHub repository and Vercel production deployment. |

## Asset attribution

The locally hosted [Fox GLB](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox) is from the Khronos glTF Sample Assets collection. Model by PixelMannen, rigging and animation by tomkranis, glTF conversion by AsoboStudio and scurest. The original file is served unmodified. METROVERSE adjusts instance scale and placement in code. See [the upstream model-specific license](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Fox/LICENSE.md), [Creative Commons Zero](https://creativecommons.org/publicdomain/zero/1.0/) and [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
