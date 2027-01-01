# Pancho Sprite Editor

Open `index.html` in a browser, or serve the repository root with
`python3 -m http.server 8000` and visit `http://localhost:8000/sprite-editor/`.
The editor runs locally and does not upload images.

Open a PNG or create a new sheet, click a tile in the sheet, and draw. Set Columns and Rows to edit
larger sprites, such as a 2×2 El Malo frame. The animation preview plays
horizontal frames using the selection dimensions; selecting a tile sets its
starting column and row. The default 125 ms frame time matches the game.
Copy and paste work between selections of the same size. Save downloads a new
PNG, leaving the original untouched. Preserve sheet dimensions and layout
when replacing assets used by the game and Tiled.

Use **Choose sprite** to browse the sprites used by the current game. Selecting
one loads the live object atlas, moves the editor to the correct source frame,
and applies its frame size, frame count, starting column, row, and 125 ms
timing. The artwork-state menu exposes available variants such as direction,
hit state, spike height, and El Malo's health states. Choosing a sprite
reopens the original atlas, so save unsaved changes first.

The picker intentionally uses `game/tiles/spritesheet_objects_16.png`: it is
the atlas the live renderer currently draws for these sprites, including
constructors whose legacy `image_src` value points to a retired sheet.

The game uses the 16-pixel object sheet for bridges, so their original sub-grid
details are simplified. The original 64-pixel sheets are preserved under
`supportingfiles/tiles_old/` for reference. Test any changed sheets in Tiled
and the game.
