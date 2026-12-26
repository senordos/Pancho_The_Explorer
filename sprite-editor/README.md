# Pancho Sprite Editor

Open `index.html` in a browser, or serve the repository root with
`python3 -m http.server 8000` and visit `http://localhost:8000/sprite-editor/`.
The editor runs locally and does not upload images.

Open a PNG or create a new sheet, click a tile in the sheet, and draw. Set Columns and Rows to edit
larger sprites, such as a 2×2 El Malo frame. The animation preview plays
horizontal frames using the selection dimensions; selecting a tile sets its
row, and playback always starts at the first column. The default 125 ms frame time matches the game.
Copy and paste work between selections of the same size. Save downloads a new
PNG, leaving the original untouched. Preserve sheet dimensions and layout
when replacing assets used by the game and Tiled.

The game uses the 16-pixel object sheet for bridges, so their original sub-grid
details are simplified. The original 64-pixel sheets are preserved under
`supportingfiles/tiles_old/` for reference. Test any changed sheets in Tiled
and the game.
