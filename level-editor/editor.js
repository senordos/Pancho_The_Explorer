'use strict';

const $ = id => document.getElementById(id);
const say = text => $('status').textContent = text;
const view = $('view');
const ctx = view.getContext('2d');
const mini = $('mini');
const terrain = new Image();
const atlas = new Image();
terrain.src = '../game/tiles/spritesheet_mexico_16.png';
atlas.src = '../game/tiles/spritesheet_objects_16.png';
const names = {Objects:'Sprites', Map:'Foreground', Background:'Background'};
const visible = new Set(Object.keys(names));
const sprites = spriteCatalog.filter(s => !['Projectile', 'Effect'].includes(s.group));
const findSprite = name => spriteCatalog.find(s => s.id === name);
const toolNames = ['Brush', 'Erase', 'Fill', 'Pick', 'Select', 'Pan'];
let map, template, saved, gesture, selection, selected, clipboard, cursor;
let active = 'Map', tool = 'Brush', tile = 18, sprite = sprites[0];
let scale = 32, left = 0, topY = 0, holdingSpace = false;
let past = [], future = [];
const isObject = () => active === 'Objects';
const data = () => layer(map, active).data;
const index = p => p.y * map.width + p.x;
const point = (x, y) => ({x, y, w:1, h:1});
const valid = box => inside(box, map.width, map.height);
const snapshot = () => JSON.stringify(map);
const changed = () => map && snapshot() !== saved;
const stem = () => $('name').value.trim().replace(/\.(json|tmx)$/i, '');

function button(text, action, parent) {
    const el = document.createElement('button');
    el.textContent = text;
    el.onclick = action;
    parent.append(el);
    return el;
}

function clearSelection() {
    selected = selection = null;
}

function commit(before) {
    if (before !== snapshot()) {
        past.push(before);
        if (past.length > Math.min(60, 24000000 / before.length)) past.shift();
        future = [];
        say(changed() ? 'Unsaved changes' : 'Up to date');
    }
    refresh();
}

function historyStep(source, target) {
    if (!source.length || gesture) return;
    target.push(snapshot());
    map = JSON.parse(source.pop());
    clearSelection();
    say(changed() ? 'Unsaved changes' : 'Up to date');
    refresh();
}

$('undo').onclick = () => historyStep(past, future);
$('redo').onclick = () => historyStep(future, past);

function load(value, name, fresh = false) {
    checkMap(value);
    if (changed() && !confirm('Discard unsaved edits?')) return;
    map = value;
    saved = fresh ? null : snapshot();
    $('name').value = name;
    past = [];
    future = [];
    clearSelection();
    const player = objects(map).find(o => o.name === 'Player');
    scale = 32;
    left = player ? player.x / 64 - 5 : 0;
    topY = player ? player.y / 64 - view.height / scale * .65 : 0;
    for (const key in names) visible.add(key);
    chooseLayer('Map');
    say(fresh ? 'New map · Unsaved' : 'Opened ' + name);
}

async function readMap(name) {
    const response = await fetch('../levels/' + encodeURIComponent(name), {cache:'no-store'});
    if (!response.ok) throw Error('Could not read ' + name);
    return response.json();
}

async function listMaps() {
    const response = await fetch('/maps');
    if (!response.ok) throw Error('Run python3 level-editor/server.py');
    $('examples').length = 1;
    for (const name of await response.json()) {
        $('examples').add(new Option(name, name));
    }
}

$('examples').onchange = async event => {
    const name = event.target.value;
    event.target.value = '';
    try { load(await readMap(name), name); } catch (error) { say(error.message); }
};
$('open').onclick = () => $('file').click();
$('file').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
        if (/_fixed_y\.json$/i.test(file.name)) throw Error('Open the source JSON before Y adjustment.');
        load(JSON.parse(await file.text()), file.name);
    } catch (error) { say(error.message); }
};

$('save').onclick = async () => {
    const name = stem();
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(name) || /_fixed_y$/i.test(name)) {
        return say('Use letters, numbers, underscores or hyphens. The _fixed_y suffix is reserved.');
    }
    const copy = structuredClone(map);
    const payload = {name, map:copy, tmx:toTmx(copy, name + '.json')};
    const post = () => fetch('/save', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
    $('save').disabled = true;
    try {
        let response = await post();
        if (response.status === 409) {
            if (!confirm('Replace existing ' + name + '.json and ' + name + '.tmx in levels/?')) return;
            payload.overwrite = true;
            response = await post();
        }
        if (!response.ok) throw Error(await response.text());
        saved = JSON.stringify(copy);
        say('Saved levels/' + name + '.json and .tmx' + (changed() ? ' · Newer edits unsaved' : ''));
        await listMaps();
    } catch (error) { say(error.message); }
    finally { $('save').disabled = false; }
};

function download(extension) {
    const link = document.createElement('a');
    link.download = stem() + extension;
    const content = extension === '.json' ? snapshot() : toTmx(map, stem() + '.json');
    link.href = URL.createObjectURL(new Blob([content]));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
$('tmx').onclick = () => download('.tmx');
$('json').onclick = () => download('.json');

function problems() {
    const issues = [];
    const list = objects(map);
    if (list.filter(o => o.name === 'Player').length !== 1) issues.push('Place exactly one Pancho.');
    if (!list.some(o => o.name === 'Exit1')) issues.push('No exit placed.');
    if (map.width < 16 || map.height < 12) issues.push('Map is smaller than the game viewport.');
    for (const o of list) {
        if (!findSprite(o.name)) issues.push('Object ' + o.id + ' has an unknown or blank sprite name.');
        if (!valid(bounds(o))) issues.push('Object ' + o.id + ' extends outside the map.');
    }
    return issues;
}
$('check').onclick = () => alert(problems().join('\n') || 'Start, exit, sprite names and bounds look good.');
$('play').onclick = () => {
    const list = objects(map);
    if (list.some(o => o.properties?.ThrowObject && !findSprite(o.properties.ThrowObject))) {
        return alert('Choose a recognised projectile before playtesting.');
    }
    if (list.some(o => o.name && !sprites.some(s => s.id === o.name)) ||
        list.filter(o => o.name === 'Player').length !== 1) {
        return alert('Playtest needs one Pancho and recognised map sprites.\n' + problems().join('\n'));
    }
    try {
        sessionStorage.setItem('panchoPreview', snapshot());
        const tab = window.open('../game/preview.html?level=1', '_blank');
        if (!tab) say('Allow pop-ups for the playtest tab.');
        sessionStorage.removeItem('panchoPreview');
    } catch (error) { say(error.message); }
};

let creating;
for (const row of ['Top', 'Middle', 'Bottom']) {
    for (const col of ['left', 'centre', 'right']) $('anchor').add(new Option(row + ' ' + col));
}
function dimensions(fresh) {
    creating = fresh;
    $('heading').textContent = fresh ? 'New map' : 'Resize map';
    $('width').value = fresh ? 60 : map.width;
    $('height').value = fresh ? 20 : map.height;
    $('anchorLabel').style.display = fresh ? 'none' : '';
    $('anchor').selectedIndex = 0;
    $('dimensions').showModal();
    $('form').oninput();
}
$('new').onclick = () => dimensions(true);
$('resize').onclick = () => dimensions(false);
$('cancel').onclick = () => $('dimensions').close();
function proposal() {
    const w = $('width').valueAsNumber, h = $('height').valueAsNumber;
    if (!$('form').checkValidity() || w * h > 1000000) return null;
    const a = $('anchor').selectedIndex;
    return resized(creating ? template : map, w, h, creating ? 0 : Math.trunc((w - map.width) * (a % 3) / 2),
        creating ? 0 : Math.trunc((h - map.height) * Math.floor(a / 3) / 2));
}
$('form').oninput = () => {
    const change = proposal();
    $('apply').disabled = !change;
    $('loss').textContent = !change ? 'Enter valid dimensions up to one million tiles.' :
        creating ? 'Place Pancho and an exit from the Sprites layer.' :
        'Crops ' + change.lostTiles + ' painted tiles and ' + change.lostObjects + ' sprites. You can undo this.';
};
$('form').onsubmit = event => {
    event.preventDefault();
    const {result, lostTiles, lostObjects} = proposal();
    if ((lostTiles || lostObjects) && !confirm($('loss').textContent + ' Continue?')) return;
    $('dimensions').close();
    if (creating) return load(result, 'untitled.json', true);
    const before = snapshot();
    map = result;
    clearSelection();
    commit(before);
};

function drawTile(c, gid, x, y, size) {
    if (!gid) return;
    c.drawImage(terrain, (gid - 1) % 7 * 16, Math.floor((gid - 1) / 7) * 16, 16, 16, x, y, size, size);
}

function stateIndex(o) {
    const p = o.properties || {};
    if (o.name === 'EnemySpikes1') return 3;
    if (o.name === 'Enemy3') return Number(p.rotation || 0) / 90;
    if (['Enemy4', 'EnemyEagle1', 'EnemyMonkey2', 'EnemyGenerator1'].includes(o.name)) {
        return Number(p.startXDirection ?? (o.name === 'EnemyGenerator1' ? -1 : 1)) < 0 ? 1 : 0;
    }
    return 0;
}

function drawSprite(c, o, x, y, size) {
    const item = findSprite(o.name);
    if (!item) {
        c.fillStyle = '#bf4236';
        c.fillRect(x, y, size, size);
        c.fillStyle = 'white';
        c.fillText('?', x + size / 3, y + size * .7);
        return;
    }
    const f = item.states[stateIndex(o)] || item.states[0];
    c.drawImage(atlas, f.x * 16, f.y * 16, f.width * 16, f.height * 16, x, y, f.width * size, f.height * size);
}

function render(c, zoom, ox, oy, grid) {
    const w = c.canvas.width, h = c.canvas.height;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(-ox * zoom, -oy * zoom);
    c.fillStyle = '#d9eef3';
    c.fillRect(0, 0, map.width * zoom, map.height * zoom);
    const x0 = Math.floor(ox), y0 = Math.floor(oy);
    const x1 = Math.min(map.width, Math.ceil(ox + w / zoom));
    const y1 = Math.min(map.height, Math.ceil(oy + h / zoom));
    for (const key of ['Background', 'Map']) {
        if (!visible.has(key)) continue;
        const cells = layer(map, key).data;
        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) drawTile(c, cells[y * map.width + x], x * zoom, y * zoom, zoom);
        }
    }
    if (grid && zoom >= 12) {
        c.beginPath();
        for (let x = x0; x <= x1; x++) {
            c.moveTo(x * zoom + .5, y0 * zoom);
            c.lineTo(x * zoom + .5, y1 * zoom);
        }
        for (let y = y0; y <= y1; y++) {
            c.moveTo(x0 * zoom, y * zoom + .5);
            c.lineTo(x1 * zoom, y * zoom + .5);
        }
        c.strokeStyle = '#23445925';
        c.stroke();
    }
    if (visible.has('Objects')) {
        for (const o of objects(map)) {
            const b = bounds(o);
            drawSprite(c, o, b.x * zoom, b.y * zoom, zoom);
        }
    }
    c.restore();
}

function outline(box, colour) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.strokeRect((box.x - left) * scale + 1, (box.y - topY) * scale + 1, box.w * scale - 2, box.h * scale - 2);
}

function draw() {
    if (!map) return;
    left = Math.max(0, Math.min(left, map.width - view.width / scale));
    topY = Math.max(0, Math.min(topY, map.height - view.height / scale));
    render(ctx, scale, left, topY, $('grid').checked);
    if (visible.has(active)) {
        if (tool === 'Paste' && cursor && !gesture) {
            const size = isObject() ? bounds(clipboard.sprite) : clipboard;
            const box = {...cursor, w:size.w, h:size.h};
            outline(box, valid(box) ? '#075eb8' : '#bf4236');
        }
        if (selected) outline(bounds(selected), '#ff652c');
        if (selection) outline(selection, '#075eb8');
        if (cursor && valid(cursor) && !gesture && tool === 'Brush') {
            const x = (cursor.x - left) * scale, y = (cursor.y - topY) * scale;
            ctx.globalAlpha = .6;
            if (isObject()) drawSprite(ctx, {name:sprite.id}, x, y, scale);
            ctx.globalAlpha = 1;
            outline(isObject() ? bounds(makeObject(cursor)) : cursor, '#ca502d');
        }
    }
    const m = mini.getContext('2d');
    const ratio = Math.min(420 / map.width, 300 / map.height);
    mini.width = Math.max(1, Math.ceil(map.width * ratio));
    mini.height = Math.max(1, Math.ceil(map.height * ratio));
    mini.style.maxWidth = Math.min(100, mini.width / 4.2) + '%';
    render(m, ratio, 0, 0, false);
    m.strokeStyle = '#ec5424';
    m.lineWidth = 3;
    m.strokeRect(left * ratio, topY * ratio, view.width * ratio / scale, view.height * ratio / scale);
    $('zoom').textContent = Math.round(scale / 64 * 100) + '%';
}

function zoomTo(value, x = view.width / 2, y = view.height / 2) {
    const next = Math.min(128, Math.max(.01, value));
    left += x / scale - x / next;
    topY += y / scale - y / next;
    scale = next;
    draw();
}
$('more').onclick = () => zoomTo(scale * 2);
$('less').onclick = () => zoomTo(scale / 2);
$('fit').onclick = () => zoomTo(Math.min(view.width / map.width, view.height / map.height));
$('grid').onchange = draw;
// Trackpad scrolling supplies both axes. Chromium and Firefox report a
// trackpad pinch as a Ctrl-wheel event, while Safari uses GestureEvent.
let pinch = null;
view.addEventListener('wheel', event => {
    event.preventDefault();
    if (!map || gesture || pinch) return;
    cursor = null;
    $('position').textContent = '';
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.height : 1;
    const dy = event.deltaY * unit;
    if (event.ctrlKey) {
        zoomTo(scale * Math.exp(-dy / 100), event.offsetX, event.offsetY);
    } else {
        left += event.deltaX * unit / scale;
        topY += dy / scale;
        draw();
    }
}, {passive:false});
view.addEventListener('gesturestart', event => {
    event.preventDefault();
    if (!map || gesture) return;
    const rect = view.getBoundingClientRect();
    pinch = {
        scale,
        x:Number.isFinite(event.clientX) ? event.clientX - rect.left : view.width / 2,
        y:Number.isFinite(event.clientY) ? event.clientY - rect.top : view.height / 2
    };
    cursor = null;
    $('position').textContent = '';
}, {passive:false});
view.addEventListener('gesturechange', event => {
    event.preventDefault();
    if (pinch) zoomTo(pinch.scale * event.scale, pinch.x, pinch.y);
}, {passive:false});
view.addEventListener('gestureend', event => {
    event.preventDefault();
    pinch = null;
}, {passive:false});
mini.onpointerdown = event => {
    left = event.offsetX / mini.clientWidth * map.width - view.width / scale / 2;
    topY = event.offsetY / mini.clientHeight * map.height - view.height / scale / 2;
    draw();
};
new ResizeObserver(() => {
    view.width = view.clientWidth;
    view.height = view.clientHeight;
    draw();
}).observe($('stage'));

for (const key in names) {
    const row = document.createElement('div');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.title = 'Show ' + names[key];
    toggle.onchange = () => {
        if (toggle.checked) visible.add(key);
        else visible.delete(key);
        if (key === active) clearSelection();
        refresh();
    };
    row.append(toggle);
    button(names[key], () => chooseLayer(key), row).id = key;
    $('layers').append(row);
}

function chooseLayer(key) {
    active = key;
    visible.add(key);
    clearSelection();
    const palette = $('palette');
    palette.scrollTop = 0;
    palette.replaceChildren();
    palette.className = isObject() ? 'sprites' : '';
    $('library').textContent = isObject() ? 'Game sprites' : 'Mexico tiles';
    for (const item of isObject() ? sprites : Array.from({length:84}, (_, i) => i + 1)) {
        const b = button(item.label || '', () => {
            if (isObject()) sprite = item;
            else tile = item;
            clearSelection();
            setTool('Brush');
        }, palette);
        b.title = item.description || 'Tile ' + item;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        b.prepend(canvas);
        const c = canvas.getContext('2d');
        c.imageSmoothingEnabled = false;
        if (isObject()) drawSprite(c, {name:item.id}, 0, 0, 32 / item.states[0].width);
        else drawTile(c, item, 0, 0, 32);
    }
    setTool('Brush');
}

function setTool(value) {
    tool = value;
    $('paste').classList.toggle('active', value === 'Paste');
    view.style.cursor = value === 'Pan' ? 'grab' : 'crosshair';
    $('help').textContent = ({
        Brush:isObject() ? 'Click empty space to place. Drag a sprite to move it.' : 'Tap to paint one tile. Drag to paint several.',
        Erase:'Drag to erase on this layer.', Pick:'Click to sample artwork.', Fill:'Replace connected tiles.',
        Select:isObject() ? 'Click a sprite to inspect it or drag to move.' : 'Drag a rectangle to copy or delete tiles.',
        Paste:'Click the destination on the map. Choose another tool to cancel.',
        Pan:'Drag the map or click the navigator.'
    })[value];
    refresh();
}
for (const name of toolNames) button(name, () => setTool(name), $('tools')).id = name;

function refresh() {
    $('undo').disabled = !past.length;
    $('redo').disabled = !future.length;
    $('copy').disabled = $('remove').disabled = !selected && !selection;
    $('paste').disabled = !clipboard || clipboard.object !== isObject() || !visible.has(active);
    $('Fill').disabled = isObject();
    for (const key in names) {
        $(key).classList.toggle('active', key === active);
        $(key).previousElementSibling.checked = visible.has(key);
    }
    for (const name of toolNames) $(name).classList.toggle('active', name === tool);
    Array.from($('palette').children).forEach((b, i) => b.classList.toggle('active', isObject() ? sprites[i] === sprite : i + 1 === tile));
    const count = objects(map).length;
    $('size').textContent = map.width + ' × ' + map.height + ' tiles · ' + count + (count === 1 ? ' object' : ' objects');
    $('hint').textContent = isObject() ? sprite.description : 'Tile ' + tile + ' · ' +
        (active === 'Background' ? 'Decorative' : ({1:'Spikes',2:'Vine',3:'Spikes',4:'Spikes',5:'Vine',7:'Invisible enemy boundary',8:'Water',9:'Water'})[tile] || 'Solid');
    inspect();
    draw();
}

const directions = {'-1':'Left', 0:'Still', 1:'Right'};
const vertical = {'-1':'Up', 0:'Still', 1:'Down'};
const yesNo = {true:'Yes', false:'No'};
const fields = {
    startXDirection:['Horizontal', directions],
    startYDirection:['Vertical', vertical],
    rotation:['Rotation', {0:'0°', 90:'90°', 180:'180°', 270:'270°'}],
    activateIfPlayerXGT:['Player X > (px)'],
    delayActivation:['Delay (ms)'],
    maxTravel:['Travel (px)'],
    positionIsLocked:['Lock position', yesNo],
    canSeeEdges:['See edges', yesNo],
    ThrowDirection:['Throw direction', {UP:'Up', DOWN:'Down', LEFT:'Left', RIGHT:'Right'}],
    ThrowInterval:['Interval (ms)'],
    ThrowObject:['Projectile', Object.fromEntries(spriteCatalog.filter(s => s.group === 'Projectile' || s.id === 'Enemy1').map(s => [s.id, s.label]))]
};
function property(o, key, value) {
    if (value === '') {
        delete o.properties?.[key];
        delete o.propertytypes?.[key];
        return;
    }
    o.properties ??= {};
    o.propertytypes ??= {};
    const string = ['positionIsLocked', 'canSeeEdges', 'ThrowDirection', 'ThrowObject'].includes(key);
    o.properties[key] = string ? value : Number(value);
    o.propertytypes[key] = string ? 'string' : 'int';
}
function inspect() {
    const el = $('details');
    const o = selected;
    const item = o ? findSprite(o.name) : isObject() ? sprite : null;
    $('art').href = '../sprite-editor/' + (item ? '?sprite=' + item.id + '&state=' + (o ? stateIndex(o) : 0) : '');
    $('art').textContent = item ? 'Edit sprite artwork ↗' : 'Sprite editor ↗';
    el.replaceChildren();
    const title = document.createElement('h3');
    title.textContent = o ? (item?.label || 'Unknown sprite') + ' #' + o.id :
        selection ? selection.w + ' × ' + selection.h + ' tiles' : names[active];
    el.append(title);
    const note = document.createElement('p');
    if (!o) {
        note.textContent = !visible.has(active) ? 'Show this layer to edit it.' : isObject() ?
            'Place or select a sprite to edit its settings.' : 'Select a region to copy tiles between layers.';
        el.append(note);
        return;
    }
    const b = bounds(o);
    note.textContent = (o.name || 'Unnamed') + ' · ' + b.w + ' × ' + b.h + ' · Tile ' + b.x + ', ' + b.y;
    el.append(note);
    const keys = new Set(Object.keys(o.properties || {}).filter(k => Object.hasOwn(fields, k)));
    if (item?.group === 'Enemy' || ['SlidingPlatform1','EnemyDisk1','EnemyGenerator1','EnemyElMalo'].includes(o.name)) {
        keys.add('startXDirection').add('activateIfPlayerXGT');
    }
    if (['Enemy3','EnemyEagle1'].includes(o.name)) keys.add('startYDirection');
    if (o.name === 'Enemy3') keys.add('rotation');
    if (o.name === 'EnemyPiranha1') keys.add('delayActivation');
    if (o.name === 'EnemyDisk1') keys.add('maxTravel');
    if (['Enemy1','Enemy2','Enemy4'].includes(o.name)) keys.add('canSeeEdges');
    if (['EnemyMonkey1','EnemyMonkey2','EnemyGenerator1','EnemyArrowTrap1'].includes(o.name)) {
        keys.add('positionIsLocked').add('ThrowDirection').add('ThrowInterval').add('ThrowObject');
    }
    for (const [key, [label, options]] of Object.entries(fields)) {
        if (!keys.has(key)) continue;
        const row = document.createElement('label');
        row.textContent = label;
        row.title = key;
        const control = document.createElement(options ? 'select' : 'input');
        let value = String(o.properties?.[key] ?? '');
        if (options) {
            control.add(new Option('Default', ''));
            if (options === yesNo) value = value.toLowerCase();
            for (const [code, text] of Object.entries(options)) control.add(new Option(text, code));
            if (value && !Object.hasOwn(options, value)) control.add(new Option(value, value));
        } else {
            control.type = 'number';
            control.placeholder = 'Default';
            if (key !== 'activateIfPlayerXGT') control.min = 0;
        }
        control.value = value;
        control.onchange = () => {
            if (!control.reportValidity()) return;
            const before = snapshot();
            property(o, key, control.value);
            if (o.name === 'Enemy3' && control.value !== '') {
                // Enemy3 reads its initial orientation only when all three values exist.
                for (const [k, fallback] of Object.entries({rotation:0, startXDirection:1, startYDirection:0})) {
                    if (o.properties[k] == null) property(o, k, fallback);
                }
            }
            commit(before);
        };
        row.append(control);
        el.append(row);
    }
    if (keys.has('ThrowDirection')) {
        const warning = document.createElement('p');
        warning.textContent = 'Throw settings are saved, but the current game may ignore them.';
        el.append(warning);
    }
}

function makeObject(p) {
    const f = sprite.states[stateIndex({name:sprite.id})];
    const o = {gid:85 + f.y * 10 + f.x, name:sprite.id, type:'', visible:true, opacity:1,
        width:64, height:64, rotation:0, x:p.x * 64, y:(p.y + 1) * 64};
    if (o.name === 'Enemy3') {
        property(o, 'rotation', 0);
        property(o, 'startXDirection', 1);
        property(o, 'startYDirection', 0);
    }
    return o;
}
function addObject(o) {
    if (!valid(bounds(o))) return say('Sprite does not fit here.');
    while (objects(map).some(item => item.id === map.nextobjectid)) map.nextobjectid++;
    o.id = map.nextobjectid++;
    objects(map).push(o);
    selected = o;
}
function hit(p) {
    return objects(map).slice().reverse().find(o => {
        const b = bounds(o);
        return p.x + .5 >= b.x && p.x + .5 < b.x + b.w && p.y + .5 >= b.y && p.y + .5 < b.y + b.h;
    });
}
function paint(p, erase) {
    if (!valid(p)) return;
    if (!isObject()) data()[index(p)] = erase ? 0 : tile;
    else if (erase) {
        const o = hit(p);
        if (o) objects(map).splice(objects(map).indexOf(o), 1);
    }
}
function getPoint(event) {
    return point(Math.floor(left + event.offsetX / scale), Math.floor(topY + event.offsetY / scale));
}
view.oncontextmenu = e => e.preventDefault();
view.onpointerdown = e => {
    if (!map || gesture || pinch || e.button > 2) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const p = getPoint(e);
    const mode = holdingSpace || e.button === 1 ? 'Pan' : e.button === 2 ? 'Erase' : tool;
    if (mode !== 'Pan' && (!valid(p) || !visible.has(active))) return;
    view.setPointerCapture(e.pointerId);
    gesture = {mode, p, last:p, before:snapshot(), id:e.pointerId, x:e.clientX, y:e.clientY, left, topY};
    if (mode === 'Pan') return;
    if (mode === 'Paste') {
        pasteAt(p);
        setTool('Select');
        return;
    }
    clearSelection();
    if (mode === 'Pick') {
        if (isObject()) sprite = sprites.find(s => s.id === hit(p)?.name) || sprite;
        else tile = data()[index(p)] || tile;
        setTool('Brush');
    } else if (mode === 'Fill') {
        flood(map, data(), index(p), tile);
    } else if (mode === 'Erase') {
        paint(p, true);
    } else if (isObject()) {
        selected = hit(p);
        if (!selected && mode === 'Brush') addObject(makeObject(p));
        if (selected) {
            sprite = sprites.find(s => s.id === selected.name) || sprite;
            gesture.origin = bounds(selected);
        }
    } else if (mode === 'Select') selection = p;
    else paint(p, false);
    draw();
};
view.onpointermove = e => {
    if (!map || pinch) return;
    const p = getPoint(e);
    cursor = p;
    $('position').textContent = valid(p) ? 'X ' + p.x + '   Y ' + p.y : '';
    const g = gesture;
    if (!g || g.id !== e.pointerId) return draw();
    // A slight wobble at a tile boundary still counts as a single tap.
    if (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 3) return;
    g.dragging = true;
    if (g.mode === 'Pan') {
        left = g.left - (e.clientX - g.x) / scale;
        topY = g.topY - (e.clientY - g.y) / scale;
    } else if (valid(p)) {
        if (g.origin) {
            const box = {...g.origin, x:g.origin.x + p.x - g.p.x, y:g.origin.y + p.y - g.p.y};
            if (valid(box)) {
                selected.x = box.x * 64;
                selected.y = (box.y + 1) * 64;
            }
        } else if (g.mode === 'Select' && !isObject()) {
            selection = {x:Math.min(p.x,g.p.x), y:Math.min(p.y,g.p.y), w:Math.abs(p.x-g.p.x)+1, h:Math.abs(p.y-g.p.y)+1};
        } else if (g.mode === 'Erase' || (g.mode === 'Brush' && !isObject())) {
            const dx = p.x - g.last.x, dy = p.y - g.last.y;
            const n = Math.max(Math.abs(dx), Math.abs(dy));
            for (let i = 1; i <= n; i++) {
                paint(point(g.last.x + Math.round(dx*i/n), g.last.y + Math.round(dy*i/n)), g.mode === 'Erase');
            }
        }
        g.last = p;
    }
    draw();
};
view.onlostpointercapture = e => {
    if (gesture?.id !== e.pointerId) return;
    const before = gesture.before;
    gesture = null;
    commit(before);
};
view.onpointerleave = () => { cursor = null; draw(); };

function region(box, fn) {
    for (let y = 0; y < box.h; y++) {
        for (let x = 0; x < box.w; x++) fn((box.y + y) * map.width + box.x + x, y * box.w + x);
    }
}
$('copy').onclick = () => {
    clipboard = {object:isObject(), cells:[]};
    if (selected) clipboard.sprite = structuredClone(selected);
    else {
        Object.assign(clipboard, selection);
        const cells = data();
        region(selection, (i, j) => clipboard.cells[j] = cells[i]);
    }
    refresh();
    say('Copied. Hover and press Ctrl/⌘ V, or choose Paste and click the destination.');
};
$('paste').onclick = () => setTool('Paste');
function pasteAt(dest) {
    if (isObject()) {
        const o = structuredClone(clipboard.sprite);
        o.x = dest.x * 64;
        o.y = (dest.y + 1) * 64;
        addObject(o);
    } else {
        const box = {x:dest.x, y:dest.y, w:clipboard.w, h:clipboard.h};
        if (!valid(box)) return say('Selection does not fit here.');
        const cells = data();
        region(box, (i, j) => cells[i] = clipboard.cells[j]);
        selection = box;
    }
}
$('remove').onclick = () => {
    const before = snapshot();
    if (selected) objects(map).splice(objects(map).indexOf(selected), 1);
    else region(selection, i => data()[i] = 0);
    clearSelection();
    commit(before);
};
document.onkeydown = e => {
    if (!map || gesture || $('dimensions').open || /INPUT|SELECT/.test(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    if (key === ' ') { holdingSpace = true; e.preventDefault(); return; }
    const action = e.ctrlKey || e.metaKey ?
        {z:e.shiftKey ? 'redo':'undo', y:'redo', c:'copy', v:'paste', s:'save'}[key] :
        {delete:'remove', backspace:'remove', b:'Brush', e:'Erase', f:'Fill', i:'Pick', s:'Select', h:'Pan'}[key];
    if (action === 'paste' && cursor && !$('paste').disabled) {
        e.preventDefault();
        const before = snapshot();
        pasteAt(cursor);
        commit(before);
    } else if (action) {
        e.preventDefault();
        $(action).click();
    }
};
document.onkeyup = e => { if (e.key === ' ') holdingSpace = false; };
window.onblur = () => {
    holdingSpace = false;
    pinch = null;
};
window.onbeforeunload = e => { if (changed()) { e.preventDefault(); e.returnValue = ''; } };

async function start() {
    const [source] = await Promise.all([readMap('mexico01.json'), terrain.decode(), atlas.decode()]);
    checkMap(source);
    template = structuredClone(source);
    for (const item of tiles(template)) item.data.fill(0);
    objects(template).length = 0;
    template.nextobjectid = 1;
    load(source, 'mexico01.json');
    await listMaps();
}
start().catch(error => say(error.message + ' · Start python3 level-editor/server.py'));
