# Pancho level editor

Run `python3 level-editor/server.py` from the repository root and open
[the editor](http://127.0.0.1:8010/level-editor/). Keep the terminal running.
The server binds to the loopback interface and serves the repository locally.
Stop with Ctrl+C. No package installation is required.

## Map files

The editor starts with a working copy of Mexico 01. Choose **Local maps** or
**Open JSON** to edit another Pancho JSON 1.1 source map. Use the embedded Mexico
and Objects tilesets, 64 px grid and Map, Background and Objects layers.
Generated `_fixed_y.json` files already have the builder's adjustment and are
unsuitable as sources.

**Save both** writes the filename above the canvas into `levels/` as JSON and
TMX. Change the name first to make a copy. Replacement requires confirmation.
The download buttons export each format separately. TMX is generated from JSON
and includes the JSON1 export target. Tiled-only editor settings and unsupported
custom features outside the Pancho schema may be lost. Keep any edits made in
Tiled in sync by exporting JSON before opening the map here.

**Playtest** opens a snapshot in a new tab, using level 1 as the only playable
level. Allow pop-ups and choose windowed or fullscreen. Each playtest uses
the current unsaved map and applies the 64 px Y adjustment once. Relaunch to
test further edits. The game and generated level data stay unchanged.
For the usual Mexico release build, save the numbered level, then run
`cd supportingfiles && python3 buildlevels.py mexico` as usual.

## Editing

- Select a layer by name. Its checkbox controls visibility in the editor only.
- Tap or click to paint one tile. Drag with the button down to paint a line.
  Right-click to erase or choose Erase for touch. Use B for brush,
  E for erase, F for fill, I to sample, S to select and H to pan.
- Drag a selection on either tile layer. Copy with Ctrl/Command+C, then hover
  over a destination and press Ctrl/Command+V. Empty cells also paste.
  You can also choose **Paste** and click the destination. Switch tile layers
  between copying and pasting to transfer scenery.
- On Sprites, click empty space to place the chosen sprite. Click a sprite to
  inspect it or drag any part of its frame. Use Delete to remove the selection.
  The inspector links to that sprite's artwork in a separate editor tab.
  Throw settings are preserved but the current game checks incorrect paths
  for these properties in `_ProjectileThrower.js`.
- Scroll with two fingers to pan the map and pinch to zoom at the pointer.
  With a mouse, scroll to pan or use Ctrl+wheel to zoom. The +/− buttons,
  Space-drag and navigator are also available. Resize keeps the chosen anchor fixed and reports any cropping.
  Horizontal shifts move absolute player-X activation thresholds with the map.
- Ctrl/Command+Z undoes an edit, Shift+Ctrl/Command+Z redoes it, and
  Ctrl/Command+S saves both files. History is bounded and resets on load.
