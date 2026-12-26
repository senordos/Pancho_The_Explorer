The Mexico maps use the 16-pixel sheets in Tiled, with tile render size set to
the 64-pixel map grid. Keep the sheet layout unchanged so existing tiles retain
their appearance. The game uses the 16-pixel sheets at 64 world units.

In Mexico maps, set newly placed tile objects to 64×64 in Tiled: the tileset's
grid render setting applies to tile layers, while tile objects have their own
size. Existing objects retain their original sizes and positions.

After editing a 64-pixel sheet, regenerate its 16-pixel counterpart using
nearest-neighbour sampling at 25% in each dimension. Each 4×4 block in the
editing sheet should contain the same RGBA colour to preserve the appearance.
The bridge row in the objects sheet contains sub-grid details, so the game
draws that row from the 64-pixel sheet to preserve those details exactly.
Commit both sheets together, then export any changed Tiled levels and rebuild
leveldata.js as described in the repository guidelines.
