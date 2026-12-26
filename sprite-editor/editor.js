(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const sheet = document.createElement('canvas');
    const source = sheet.getContext('2d', { willReadFrequently: true });
    const editor = $('editor');
    const sheetView = $('sheet');
    const preview = $('preview');
    const editorContext = editor.getContext('2d');
    const sheetContext = sheetView.getContext('2d');
    const previewContext = preview.getContext('2d');
    const cell = 16;
    const editorScale = 20;
    const sheetScale = 2;
    const colours = ['#282423','#ffffff','#e5d8c0','#a79076','#eebc8d','#c47c4c','#8a4c30','#d85a36','#ecad38','#f2d955','#96aa45','#47743b','#75b7b2','#477e91','#566092','#a45882','#a294bc','#d5a197','#bcb7aa','#6f726e'];
    let tool = 'pencil';
    let selectedX = 0;
    let selectedY = 0;
    let filename = 'pancho-sprites.png';
    let history = [];
    let future = [];
    let clipboard = null;
    let gesture = null;
    let playing = true;
    let frame = 0;
    let lastFrameTime = 0;
    let dirty = false;

    function number(id, min, max) {
        const element = $(id);
        const value = Number.parseInt(element.value, 10);
        return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
    }
    function columns() { return Math.floor(sheet.width / cell); }
    function rows() { return Math.floor(sheet.height / cell); }
    function selectionWidth() { return Math.min(number('select-width', 1, 16), columns()); }
    function selectionHeight() { return Math.min(number('select-height', 1, 16), rows()); }
    function clampSelection() {
        selectedX = Math.max(0, Math.min(selectedX, columns() - selectionWidth()));
        selectedY = Math.max(0, Math.min(selectedY, rows() - selectionHeight()));
    }
    function message(text) { $('message').textContent = text; }
    function updateFilename() { $('filename').textContent = filename + (dirty ? ' •' : ''); }
    function snapshot() { return source.getImageData(0, 0, sheet.width, sheet.height); }
    function commit(before) {
        history.push(before);
        if (history.length > 40) history.shift();
        future = [];
        dirty = true;
        render();
    }
    function render() {
        clampSelection();
        const w = selectionWidth() * cell;
        const h = selectionHeight() * cell;
        editor.width = w * editorScale;
        editor.height = h * editorScale;
        editorContext.imageSmoothingEnabled = false;
        editorContext.drawImage(sheet, selectedX * cell, selectedY * cell, w, h, 0, 0, editor.width, editor.height);
        if ($('grid').checked) {
            editorContext.strokeStyle = 'rgba(63, 48, 34, 0.16)';
            editorContext.lineWidth = 1;
            editorContext.beginPath();
            for (let x = 1; x < w; x++) { editorContext.moveTo(x * editorScale + 0.5, 0); editorContext.lineTo(x * editorScale + 0.5, editor.height); }
            for (let y = 1; y < h; y++) { editorContext.moveTo(0, y * editorScale + 0.5); editorContext.lineTo(editor.width, y * editorScale + 0.5); }
            editorContext.stroke();
        }
        sheetView.width = sheet.width * sheetScale;
        sheetView.height = sheet.height * sheetScale;
        sheetContext.imageSmoothingEnabled = false;
        sheetContext.drawImage(sheet, 0, 0, sheetView.width, sheetView.height);
        sheetContext.strokeStyle = '#d76a42';
        sheetContext.lineWidth = 2;
        sheetContext.strokeRect(selectedX * cell * sheetScale + 1, selectedY * cell * sheetScale + 1, w * sheetScale - 2, h * sheetScale - 2);
        $('selection-label').textContent = `Tile ${selectedX + 1}, ${selectedY + 1} · ${w} × ${h} px`;
        $('canvas-size').textContent = `${w} × ${h} PX`;
        $('sheet-size').textContent = `${sheet.width} × ${sheet.height} px`;
        $('undo').disabled = history.length === 0;
        $('redo').disabled = future.length === 0;
        $('paste').disabled = !clipboard;
        updateFilename();
        renderPreview();
    }
    function point(event) {
        const rect = editor.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(selectionWidth() * cell - 1, Math.floor((event.clientX - rect.left) / rect.width * selectionWidth() * cell))),
            y: Math.max(0, Math.min(selectionHeight() * cell - 1, Math.floor((event.clientY - rect.top) / rect.height * selectionHeight() * cell)))
        };
    }
    function paintPixel(x, y, erase) {
        const px = selectedX * cell + x;
        const py = selectedY * cell + y;
        if (erase) source.clearRect(px, py, 1, 1);
        else { source.fillStyle = $('colour').value; source.fillRect(px, py, 1, 1); }
    }
    function line(a, b, erase) {
        let x = a.x, y = a.y;
        const dx = Math.abs(b.x - x), sx = x < b.x ? 1 : -1;
        const dy = -Math.abs(b.y - y), sy = y < b.y ? 1 : -1;
        let error = dx + dy;
        while (true) {
            paintPixel(x, y, erase);
            if (x === b.x && y === b.y) break;
            const twice = 2 * error;
            if (twice >= dy) { error += dy; x += sx; }
            if (twice <= dx) { error += dx; y += sy; }
        }
    }
    function ellipse(a, b) {
        const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
        const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
        const rx = (right - left) / 2, ry = (bottom - top) / 2;
        if (!rx || !ry) { line(a, b, false); return; }
        const cx = left + rx, cy = top + ry;
        const steps = Math.max(32, Math.ceil(Math.PI * 8 * Math.max(rx, ry)));
        for (let i = 0; i < steps; i++) {
            const angle = 2 * Math.PI * i / steps;
            paintPixel(Math.round(cx + rx * Math.cos(angle)), Math.round(cy + ry * Math.sin(angle)), false);
        }
    }
    function fill(start) {
        const w = selectionWidth() * cell, h = selectionHeight() * cell;
        const ox = selectedX * cell, oy = selectedY * cell;
        const image = source.getImageData(ox, oy, w, h);
        const data = image.data;
        const index = (start.y * w + start.x) * 4;
        const target = Array.from(data.slice(index, index + 4));
        const hex = $('colour').value;
        const replacement = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
        if (target.every((v, i) => v === replacement[i])) return false;
        const stack = [start.y * w + start.x];
        while (stack.length) {
            const p = stack.pop(), i = p * 4;
            if (!target.every((v, n) => data[i + n] === v)) continue;
            data.set(replacement, i);
            const x = p % w, y = Math.floor(p / w);
            if (x > 0) stack.push(p - 1);
            if (x + 1 < w) stack.push(p + 1);
            if (y > 0) stack.push(p - w);
            if (y + 1 < h) stack.push(p + w);
        }
        source.putImageData(image, ox, oy);
        return true;
    }
    function setColour(value) { $('colour').value = value; $('hex').value = value.toUpperCase(); }
    function setTool(value) {
        tool = value;
        document.querySelectorAll('.tool').forEach(button => button.classList.toggle('active', button.dataset.tool === tool));
        message(`${value.charAt(0).toUpperCase() + value.slice(1)} selected.`);
    }
    function handleStart(event) {
        if (event.button !== 0 || gesture) return;
        event.preventDefault();
        const p = point(event);
        if (tool === 'eyedropper') {
            const c = source.getImageData(selectedX * cell + p.x, selectedY * cell + p.y, 1, 1).data;
            if (!c[3]) { message('That pixel is transparent.'); return; }
            setColour('#' + Array.from(c.slice(0, 3)).map(v => v.toString(16).padStart(2, '0')).join(''));
            message('Colour picked.');
            return;
        }
        const before = snapshot();
        if (tool === 'fill') { if (fill(p)) commit(before); return; }
        gesture = { start: p, last: p, before, pointer: event.pointerId };
        editor.setPointerCapture(event.pointerId);
        paintPixel(p.x, p.y, tool === 'eraser');
        render();
    }
    function handleMove(event) {
        const p = point(event);
        $('coordinates').textContent = `X ${p.x + 1}  ·  Y ${p.y + 1}`;
        if (!gesture || event.pointerId !== gesture.pointer) return;
        if (tool === 'pencil' || tool === 'eraser') line(gesture.last, p, tool === 'eraser');
        else {
            source.putImageData(gesture.before, 0, 0);
            if (tool === 'line') line(gesture.start, p, false);
            if (tool === 'circle') ellipse(gesture.start, p);
        }
        gesture.last = p;
        render();
    }
    function handleEnd(event) {
        if (!gesture || event.pointerId !== gesture.pointer) return;
        const before = gesture.before;
        gesture = null;
        commit(before);
    }
    function renderPreview() {
        const width = selectionWidth() * cell, height = selectionHeight() * cell;
        const start = 0;
        const row = number('anim-row', 1, rows()) - 1;
        const available = Math.max(1, Math.floor((sheet.width - start * cell) / width));
        const count = number('anim-count', 1, available);
        frame %= count;
        previewContext.clearRect(0, 0, preview.width, preview.height);
        previewContext.imageSmoothingEnabled = false;
        const fit = Math.min(preview.width / width, preview.height / height);
        const x = Math.floor((preview.width - width * fit) / 2);
        const y = Math.floor((preview.height - height * fit) / 2);
        const sourceHeight = Math.min(height, sheet.height - row * cell);
        previewContext.drawImage(sheet, (start + frame * selectionWidth()) * cell, row * cell, width, sourceHeight, x, y, width * fit, sourceHeight * fit);
        $('frame-label').textContent = `FRAME ${frame + 1} / ${count}`;
    }
    function animate(time) {
        const speed = number('anim-speed', 30, 5000);
        if (playing && time - lastFrameTime >= speed) { frame++; lastFrameTime = time; renderPreview(); }
        requestAnimationFrame(animate);
    }
    function moveHistory(from, to) {
        if (!from.length) return;
        to.push(snapshot());
        source.putImageData(from.pop(), 0, 0);
        dirty = true;
        render();
    }
    function makeSheet(width, height) {
        sheet.width = width; sheet.height = height;
        selectedX = 0; selectedY = 0; frame = 0; history = []; future = []; clipboard = null; dirty = false;
        $('select-width').value = 1; $('select-height').value = 1;
        $('anim-row').value = 1; $('anim-count').value = Math.min(4, columns());
        render();
    }

    $('tools').addEventListener('click', event => { const button = event.target.closest('[data-tool]'); if (button) setTool(button.dataset.tool); });
    $('palette').innerHTML = colours.map(colour => `<button class="swatch" style="background:${colour}" data-colour="${colour}" title="${colour}" aria-label="${colour}"></button>`).join('');
    $('palette').addEventListener('click', event => { if (event.target.dataset.colour) setColour(event.target.dataset.colour); });
    $('colour').addEventListener('input', event => setColour(event.target.value));
    $('hex').addEventListener('change', event => { if (/^#[0-9a-f]{6}$/i.test(event.target.value)) setColour(event.target.value); else setColour($('colour').value); });
    editor.addEventListener('pointerdown', handleStart);
    editor.addEventListener('pointermove', handleMove);
    editor.addEventListener('pointerup', handleEnd);
    editor.addEventListener('pointercancel', handleEnd);
    editor.addEventListener('pointerleave', () => { if (!gesture) $('coordinates').textContent = 'Ready to draw'; });
    sheetView.addEventListener('click', event => {
        const rect = sheetView.getBoundingClientRect();
        selectedX = Math.floor((event.clientX - rect.left) / rect.width * sheet.width / cell);
        selectedY = Math.floor((event.clientY - rect.top) / rect.height * sheet.height / cell);
        clampSelection(); $('anim-row').value = selectedY + 1; frame = 0; render();
    });
    ['grid', 'select-width', 'select-height'].forEach(id => $(id).addEventListener('change', render));
    ['anim-row', 'anim-count', 'anim-speed'].forEach(id => $(id).addEventListener('input', () => { frame = 0; renderPreview(); }));
    $('undo').addEventListener('click', () => moveHistory(history, future));
    $('redo').addEventListener('click', () => moveHistory(future, history));
    $('copy').addEventListener('click', () => { clipboard = source.getImageData(selectedX * cell, selectedY * cell, selectionWidth() * cell, selectionHeight() * cell); render(); message('Selection copied.'); });
    $('paste').addEventListener('click', () => {
        if (!clipboard) return;
        if (clipboard.width !== selectionWidth() * cell || clipboard.height !== selectionHeight() * cell) { message('Match the selection size to the copied artwork before pasting.'); return; }
        const before = snapshot(); source.putImageData(clipboard, selectedX * cell, selectedY * cell); commit(before); message('Selection pasted.');
    });
    $('play').addEventListener('click', () => { playing = !playing; $('play').classList.toggle('paused', !playing); $('play').innerHTML = playing ? '▶ <span>Playing</span>' : 'Ⅱ <span>Paused</span>'; });
    $('new').addEventListener('click', () => {
        if (dirty && !confirm('Create a new sheet and discard unsaved changes?')) return;
        const width = prompt('Number of 16-pixel columns (1–64):', '10');
        if (width === null) return;
        const height = prompt('Number of 16-pixel rows (1–128):', '1');
        if (height === null) return;
        if (!/^\d+$/.test(width) || !/^\d+$/.test(height) || +width < 1 || +width > 64 || +height < 1 || +height > 128) {
            message('Sheet size must be 1–64 columns and 1–128 rows.'); return;
        }
        filename = 'pancho-sprites.png';
        makeSheet(+width * cell, +height * cell);
        message('New sheet created.');
    });
    $('open').addEventListener('change', event => {
        const file = event.target.files[0];
        if (!file) return;
        if (dirty && !confirm('Open another sheet and discard unsaved changes?')) { event.target.value = ''; return; }
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(url);
            if (image.width < cell || image.height < cell || image.width * image.height > 16000000) { message('Choose a PNG at least 16×16 and under 16 million pixels.'); return; }
            makeSheet(image.width, image.height); source.drawImage(image, 0, 0); filename = file.name; render();
            message(image.width % cell || image.height % cell ? 'Opened. Partial edge tiles are preserved but cannot be selected.' : 'Sheet opened. Select a tile to begin.');
        };
        image.onerror = () => { URL.revokeObjectURL(url); message('Could not open this PNG.'); };
        image.src = url;
        event.target.value = '';
    });
    $('save').addEventListener('click', () => {
        sheet.toBlob(blob => {
            if (!blob) { message('Could not save this image.'); return; }
            const url = URL.createObjectURL(blob), link = document.createElement('a');
            link.href = url; link.download = filename.replace(/\.png$/i, '') + '-edited.png'; link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            message('PNG downloaded. Your original file is unchanged.');
        }, 'image/png');
    });
    document.addEventListener('keydown', event => {
        if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
        const key = event.key.toLowerCase();
        if ((event.metaKey || event.ctrlKey) && key === 'z') { event.preventDefault(); moveHistory(event.shiftKey ? future : history, event.shiftKey ? history : future); return; }
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const keys = { p: 'pencil', e: 'eraser', l: 'line', o: 'circle', f: 'fill', i: 'eyedropper' };
        if (keys[key]) setTool(keys[key]);
    });
    window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
    makeSheet(160, 16);
    requestAnimationFrame(animate);
})();
