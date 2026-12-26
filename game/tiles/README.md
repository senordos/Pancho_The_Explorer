The Mexico maps use the 16-pixel sheets in Tiled, with tile render size set to
the 64-pixel map grid. Keep the sheet layout unchanged so existing tiles retain
their appearance. The game uses the 16-pixel sheets at 64 world units.

In Mexico maps, set newly placed tile objects to 64×64 in Tiled: the tileset's
grid render setting applies to tile layers, while tile objects have their own
size. Existing objects retain their original sizes and positions.

Edit the 16-pixel sheets directly, keeping the existing tile and sprite layout.
Bridges also use the objects sheet at 16 pixels; their fine details are simplified
to fit that grid. Export any changed Tiled levels and rebuild leveldata.js as
described in the repository guidelines.
