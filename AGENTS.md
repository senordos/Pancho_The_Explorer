# Repository Guidelines

## Project Structure & Module Organization

`game/` contains the browser game. `index.html` loads scripts in dependency order; core loop and setup live in `game.js` and `gameSetup.js`. Reusable entities are in `game/sprites/`, terrain code is in `game/bricks/`, and controls, sound, and utilities have their own subdirectories. Keep image and audio assets in `game/tiles/` and `game/sounds/`.

Author levels in `levels/` as Tiled `.tmx` files with matching exported `.json` files. `supportingfiles/buildlevels.py` generates `game/leveldata.js`; `supportingfiles/z_archive/` and `tiles_old/` are historical assets and should not be used for new work.

## Deployment configuration

Production is intended for the Azure Web App `panchotheexplorer`. Pushes to `master` trigger the Azure deployment workflow using a GitHub-hosted runner. The `development` workflow targets a self-hosted Linux runner on FishServer1 for local Ubuntu deployment; it can remain offline when local deployment is not needed. A Mac runner does not directly replace that server because the workflow writes to its local `/var/www/pancho/` directory.

## Build, Test, and Development Commands

No package manager, bundler, linter, or automated test suite is configured.

- `python3 -m http.server 8000 --directory game` serves the game locally; visit `http://localhost:8000/`.
- `cd supportingfiles && python3 buildlevels.py mexico` rebuilds `game/leveldata.js` from `levels/mexico00.json` onward. Run it after exporting changed Mexico levels from Tiled.
- Append `?level=3` to the local URL to start at a specific level during manual checks.

## Coding Style & Naming Conventions

Follow the surrounding vanilla JavaScript style: four-space indentation in new code, semicolons, `camelCase` variables/functions, and `PascalCase` sprite constructors. Name sprite files after their constructor, for example `EnemyEagle1.js`; put shared base classes under `game/sprites/` with the existing leading-underscore convention. Keep script additions ordered in `game/index.html`, so dependencies load before consumers.

## Testing Guidelines

Test changes in a browser on both keyboard and touch-capable viewports where relevant. Verify level loading, collision/physics, restart and exit flow, and relevant sound controls. For level edits, export JSON, rebuild `leveldata.js`, then play the changed level from its query parameter. There is no coverage target or test-file convention currently.

## Authorship and future performance work

The owner values having written the game themselves and currently prefers advice and diagnosis over unsolicited code changes or optimization. Treat the observations below as leads to investigate if a problem arises, not a backlog that needs implementing. Explain the evidence and options so the owner can choose how to proceed; follow any specific request they make. The HTML5 control overlay is an exception to the owner's authorship of the game.

A source review identified these possible improvements, but did not profile the game or establish that they are needed:

1. `checkWorldCollisions()` scans the entire tile map for each world-interacting sprite, separately for each movement axis. If collision work is slow, investigate checking only tiles covered by the sprite's target or swept bounds. Preserve collision order and behavior for hazards, vines, boundaries and large or fast-moving sprites.
2. `drawBricks()` scans the whole map even though it draws only visible tiles. If rendering is slow, consider iterating visible rows and columns; cached map chunks are a possible later step.
3. The loop uses a 20 ms `setInterval`. If timing or animation is a problem, consider `requestAnimationFrame` for rendering with a capped fixed-step simulation. Check that the existing game feel and timing are preserved.
4. All level data and music tracks are loaded up front, and the audio loader decodes the tracks. If startup time or memory is a problem, consider loading levels and music as needed, with appropriate preloading and error handling.
5. Entity creation uses `eval`, some state and loop variables are global, and objects are created repeatedly. A constructor registry, better-scoped state, image reuse or projectile pooling may help reliability or allocation pressure if those become issues. These are separate changes and should be justified individually.

The review also noted a duplicate `EnemyMonkey2.js` script include and a controls image created during drawing. Measure before prioritizing performance work, and compare before and after on representative levels and devices. An earlier, unresolved local-versus-Azure iPad performance investigation is documented in `.agent.md`; investigate the actual environment and profile before attributing its cause.

## Versioning & Release Notes

- Use the release format `v0.06.xx` for the current day’s work, where `06` is the day-based series and `xx` is the incremental deployment number for that day.
- Start each day’s series at `v0.06.01` and increment to `v0.06.02`, `v0.06.03`, and so on for follow-up changes on the same day.
- On a new day, advance the day-based segment: `v0.06.xx` becomes `v0.07.01`, then `v0.07.02`, and so on.
- Keep the browser title in `game/index.html` aligned with the active version label and update the release number whenever a new deployment is made.

## Commit & Pull Request Guidelines

Use short, imperative, sentence-style commit subjects consistent with history, such as `Fix reset level variable` or `Add invincibility chilli`. Keep each commit focused. Pull requests should describe gameplay impact, list affected levels/assets, link any issue when applicable, and include screenshots or a short recording for visible gameplay or UI changes. Do not commit generated level changes without their source level export.
