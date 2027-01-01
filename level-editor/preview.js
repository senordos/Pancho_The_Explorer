// The new tab receives a copy of the editor's session storage.
(() => {
    const map = JSON.parse(sessionStorage.getItem('panchoPreview'));
    if (!map) return;
    sessionStorage.removeItem('panchoPreview');
    for (const o of map.layers.find(item => item.name === 'Objects').objects) o.y -= 64;
    levels[1] = map;
    levels.length = 2;
    document.title = 'Pancho · Playtest';
})();
