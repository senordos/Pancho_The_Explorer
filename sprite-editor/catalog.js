const spriteCatalog = (() => {
    const objectSheet = { source: '../game/tiles/spritesheet_objects_16.png', filename: 'spritesheet_objects_16.png', width: 168, height: 720 };
    const artwork = (label, x, y, frames, note, width = 1, height = 1) => ({ label, x, y, frames, note, width, height, speed: 125 });
    const sprite = (id, label, group, description, states) => ({ id, label, group, description, states, sheet: objectSheet });
    return [
        sprite('Player', 'Pancho', 'Player', 'The explorer. Walking frames are stored across the first two rows of the game atlas.', [
            artwork('Standing right', 0, 0, 1, 'Default right-facing frame.'),
            artwork('Walking right', 0, 0, 9, 'Nine walking frames.'),
            artwork('Standing left', 0, 1, 1, 'Default left-facing frame.'),
            artwork('Walking left', 0, 1, 9, 'Nine walking frames.')
        ]),
        sprite('ChilliINV', 'Invincibility chilli', 'Pick-up', 'Collecting this chilli makes Pancho invincible for a short time.', [artwork('Default', 0, 11, 1, 'Single pickup frame.')]),
        sprite('ChilliEL', 'Extra-life chilli', 'Pick-up', 'Collecting this chilli grants an extra life.', [artwork('Default', 0, 12, 1, 'Single pickup frame.')]),
        sprite('Chilli1', 'Chilli', 'Pick-up', 'The standard collectible chilli.', [artwork('Default', 0, 13, 1, 'Single pickup frame.')]),
        sprite('Bridge1', 'Bridge 1', 'World object', 'A single-width bridge segment.', [artwork('Default', 0, 14, 1, 'Single bridge frame.')]),
        sprite('Bridge2', 'Bridge 2', 'World object', 'The alternate bridge segment.', [artwork('Default', 1, 14, 1, 'Single bridge frame.')]),
        sprite('SlidingPlatform1', 'Sliding platform', 'World object', 'The moving platform artwork.', [artwork('Default', 2, 14, 1, 'Single platform frame.')]),
        sprite('Exit1', 'Exit', 'World object', 'The level exit object.', [artwork('Default', 0, 15, 1, 'Single exit frame.')]),
        sprite('Enemy1', 'Enemy 1', 'Enemy', 'A stompable walking enemy. The game switches to the hit row after a stomp.', [
            artwork('Walking', 0, 2, 4, 'Four walking frames.'),
            artwork('Stomped', 0, 3, 4, 'Four hit-state frames.')
        ]),
        sprite('Enemy2', 'Enemy 2', 'Enemy', 'A stompable jumping enemy. The game switches to the hit row after a stomp.', [
            artwork('Walking', 0, 4, 4, 'Four walking frames.'),
            artwork('Stomped', 0, 5, 4, 'Four hit-state frames.')
        ]),
        sprite('Enemy3', 'Enemy 3', 'Enemy', 'A wall-following enemy; each state is the artwork used at a different rotation.', [
            artwork('Facing right', 0, 6, 4, 'Four frames at 0° rotation.'),
            artwork('Facing down', 0, 7, 4, 'Four frames at 90° rotation.'),
            artwork('Facing left', 0, 8, 4, 'Four frames at 180° rotation.'),
            artwork('Facing up', 0, 9, 4, 'Four frames at 270° rotation.')
        ]),
        sprite('EnemyBlock1', 'Falling block', 'Enemy', 'A stationary block that drops when Pancho passes below.', [artwork('Default', 0, 10, 1, 'Single block frame.')]),
        sprite('Enemy4', 'Enemy 4', 'Enemy', 'A charging enemy with directional and hit artwork.', [
            artwork('Facing right', 0, 16, 2, 'Two-frame right-facing animation.'),
            artwork('Facing left', 0, 17, 2, 'Two-frame left-facing animation.'),
            artwork('Hit', 0, 18, 2, 'Two-frame hit animation.')
        ]),
        sprite('EnemyEagle1', 'Eagle', 'Enemy', 'A flying, stompable enemy with two directions and a falling state.', [
            artwork('Flying right', 0, 20, 3, 'Three-frame right-facing animation.'),
            artwork('Flying left', 0, 21, 3, 'Three-frame left-facing animation.'),
            artwork('Hit / falling', 0, 22, 3, 'Three-frame falling animation.')
        ]),
        sprite('EnemyPiranha1', 'Piranha', 'Enemy', 'A water enemy with separate rise and fall artwork.', [
            artwork('Rising', 0, 23, 4, 'Four-frame rising animation.'),
            artwork('Falling', 0, 24, 4, 'Four-frame falling animation.')
        ]),
        sprite('EnemyMonkey1', 'Rock monkey', 'Enemy', 'A monkey that throws rocks. Its hit state is on the following row.', [
            artwork('Throwing', 0, 25, 2, 'Two-frame throwing animation.'),
            artwork('Hit', 0, 26, 2, 'Two-frame hit animation.')
        ]),
        sprite('EnemyMonkeyRock1', 'Monkey rock', 'Projectile', 'The rock thrown by the rock monkey.', [artwork('Spinning', 0, 27, 2, 'Two-frame spinning projectile.')]),
        sprite('EnemyMonkey2', 'Banana monkey', 'Enemy', 'A monkey that throws bananas, with direction and hit states.', [
            artwork('Facing right', 0, 28, 6, 'Six-frame right-facing animation.'),
            artwork('Facing left', 0, 29, 6, 'Six-frame left-facing animation.'),
            artwork('Hit', 0, 30, 6, 'Six-frame hit animation.')
        ]),
        sprite('EnemyMonkeyBanana1', 'Monkey banana', 'Projectile', 'The banana thrown by the banana monkey.', [artwork('Spinning', 0, 31, 2, 'Two-frame spinning projectile.')]),
        sprite('EnemySpikes1', 'Rising spikes', 'Hazard', 'The game selects these four still frames as the spikes rise and lower.', [
            artwork('Lowered', 0, 32, 1, 'Spikes are fully lowered.'),
            artwork('Rising 1', 1, 32, 1, 'First raised position.'),
            artwork('Rising 2', 2, 32, 1, 'Second raised position.'),
            artwork('Raised', 3, 32, 1, 'Spikes are fully raised.')
        ]),
        sprite('EnemyArrowTrap1', 'Arrow trap', 'Hazard', 'A fixed trap that fires downward arrows.', [
            artwork('Ready', 0, 33, 1, 'Ready trap frame.'),
            artwork('Hit', 0, 34, 1, 'Hit-state trap frame.')
        ]),
        sprite('EnemyArrow1', 'Arrow', 'Projectile', 'The downward arrow fired by the trap.', [artwork('Default', 0, 34, 1, 'Single arrow frame.')]),
        sprite('EnemyDisk1', 'Disk', 'Hazard', 'The moving disk uses the active artwork one row beneath its configured offset.', [artwork('Active', 0, 36, 1, 'Single active disk frame.')]),
        sprite('EnemyGenerator1', 'Generator', 'Hazard', 'A fixed generator with alternate facing and destroyed artwork.', [
            artwork('Facing right', 0, 36, 1, 'Default generator frame.'),
            artwork('Facing left', 0, 37, 1, 'Left-facing generator frame.'),
            artwork('Destroyed', 0, 38, 1, 'Destroyed generator frame.')
        ]),
        sprite('EnemyStoneBall1', 'Stone ball', 'Projectile', 'A rolling stone-ball projectile.', [artwork('Rolling', 0, 37, 2, 'Two-frame rolling animation.')]),
        sprite('EnemyElMaloBall1', 'El Malo ball', 'Projectile', 'The projectile thrown by El Malo.', [artwork('Rolling', 0, 37, 2, 'Two-frame rolling animation.')]),
        sprite('InvincibleSphere', 'Invincibility sphere', 'Effect', 'The flashing sphere displayed while Pancho is invincible.', [artwork('Shimmering', 0, 38, 2, 'Two-frame shimmer animation.')]),
        sprite('EnemyElMalo', 'El Malo', 'Boss', 'The boss uses 32×32-pixel source frames (2×2 editor tiles) and changes row as its health falls.', [
            artwork('Three lives', 0, 39, 2, 'Two 2×2 boss frames at full health.', 2, 2),
            artwork('Two lives', 0, 41, 2, 'Two 2×2 boss frames after one hit.', 2, 2),
            artwork('One life / hit', 0, 43, 2, 'Two 2×2 boss frames at low health.', 2, 2)
        ])
    ];
})();
