'use strict';

const layer = (map, name) => map.layers.find(item => item.name === name);
const objects = map => layer(map, 'Objects').objects;
const tiles = map => map.layers.filter(item => item.type === 'tilelayer');

function checkMap(map) {
    const {width, height} = map;
    if (![width, height].every(n => Number.isInteger(n) && n > 0) || width * height > 1000000 ||
        map.version !== 1.1 || map.type !== 'map' || map.orientation !== 'orthogonal' ||
        !Number.isInteger(map.nextobjectid) || map.tilesets?.[0]?.columns !== 7 ||
        map.tilesets?.[1]?.firstgid !== 85 || map.tilesets[1].columns !== 10 ||
        map.tilewidth !== 64 || map.tileheight !== 64 || map.infinite ||
        !Array.isArray(map.layers) || map.layers.length !== 3 ||
        !['Map', 'Background'].every(name => layer(map, name)?.type === 'tilelayer') ||
        tiles(map).some(item => item.width !== width || item.height !== height ||
            !Array.isArray(item.data) || item.data.length !== width * height || !item.data.every(Number.isInteger)) ||
        !Array.isArray(layer(map, 'Objects')?.objects) ||
        objects(map).some(o => !Number.isFinite(o.x) || !Number.isFinite(o.y) || Array.isArray(o.properties))) {
        throw Error('Choose a Pancho source map with Map, Background and Objects layers (JSON 1.1).');
    }
}

// Tiled stores the bottom of a single marker, even for a larger game sprite.
function bounds(o) {
    const frame = spriteCatalog.find(item => item.id === o.name)?.states[0];
    return {x: o.x / 64, y: o.y / 64 - 1, w: frame?.width || 1, h: frame?.height || 1};
}

function inside(box, width, height) {
    return box.x >= 0 && box.y >= 0 && box.x + box.w <= width && box.y + box.h <= height;
}

function resized(map, width, height, dx, dy) {
    const result = structuredClone(map);
    let lostTiles = 0;
    for (const item of tiles(result)) {
        const data = Array(width * height).fill(0);
        item.data.forEach((gid, i) => {
            const x = i % map.width + dx;
            const y = Math.floor(i / map.width) + dy;
            if (x >= 0 && x < width && y >= 0 && y < height) data[y * width + x] = gid;
            else if (gid) lostTiles++;
        });
        Object.assign(item, {width, height, data});
    }
    layer(result, 'Objects').objects = objects(result).filter(o => {
        const before = bounds(o);
        o.x += dx * 64;
        o.y += dy * 64;
        const trigger = o.properties?.activateIfPlayerXGT;
        if (dx && trigger != null && Number.isFinite(Number(trigger))) {
            const shifted = Number(trigger) + dx * 64;
            o.properties.activateIfPlayerXGT = typeof trigger === 'string' ? String(shifted) : shifted;
        }
        const after = bounds(o);
        return !(width < map.width && (after.x < Math.min(0, before.x) ||
            after.x + after.w - width > Math.max(0, before.x + before.w - map.width)) ||
            height < map.height && (after.y < Math.min(0, before.y) ||
            after.y + after.h - height > Math.max(0, before.y + before.h - map.height)));
    });
    Object.assign(result, {width, height});
    return {result, lostTiles, lostObjects: objects(map).length - objects(result).length};
}

function flood(map, data, start, gid) {
    const old = data[start];
    if (old === gid) return;
    const stack = [start];
    while (stack.length) {
        const i = stack.pop();
        if (data[i] !== old) continue;
        data[i] = gid;
        if (i % map.width) stack.push(i - 1);
        if ((i + 1) % map.width) stack.push(i + 1);
        stack.push(i - map.width, i + map.width);
    }
}

// Serialize the embedded Mexico tilesets and JSON 1.1 property dictionaries.
function toTmx(map, filename) {
    const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '&#10;');
    const attrs = (source, keys) => keys.split(' ').filter(key => source[key] != null)
        .map(key => {
            const value = source[key];
            return ' ' + key + '="' + escape(typeof value === 'boolean' ? Number(value) : value) + '"';
        }).join('');
    const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
        '<map version="1.10"' + attrs(map, 'tiledversion orientation renderorder width height tilewidth tileheight infinite backgroundcolor nextlayerid nextobjectid') + '>',
        ' <editorsettings><export format="json1" target="' + escape(filename) + '"/></editorsettings>'];
    function properties(item) {
        if (!item.properties) return;
        lines.push('   <properties>');
        for (const [name, value] of Object.entries(item.properties)) {
            const type = item.propertytypes?.[name] || 'string';
            lines.push('    <property' + attrs({name, type, value}, 'name type value') + '/>');
        }
        lines.push('   </properties>');
    }
    properties(map);
    for (const t of map.tilesets) {
        lines.push(' <tileset' + attrs(t, 'firstgid name tilewidth tileheight tilecount columns spacing margin tilerendersize') + '>');
        properties(t);
        lines.push('  <image' + attrs({source:t.image, width:t.imagewidth, height:t.imageheight}, 'source width height') + '/>');
        for (const [id, values] of Object.entries(t.tileproperties || {})) {
            lines.push('  <tile' + attrs({id}, 'id') + '>');
            properties({properties:values, propertytypes:t.tilepropertytypes?.[id]});
            lines.push('  </tile>');
        }
        lines.push(' </tileset>');
    }
    for (const item of map.layers) {
        const tag = item.type === 'tilelayer' ? 'layer' : 'objectgroup';
        lines.push(' <' + tag + attrs(item, 'id name width height x y opacity visible draworder offsetx offsety') + '>');
        properties(item);
        if (item.data) {
            const rows = [];
            for (let i = 0; i < item.data.length; i += map.width) rows.push(item.data.slice(i, i + map.width).join(','));
            lines.push('  <data encoding="csv">', rows.join(',\n'), '  </data>');
        } else {
            for (const o of item.objects) {
                lines.push('  <object' + attrs(o, 'id name type gid x y width height rotation visible') + '>');
                properties(o);
                lines.push('  </object>');
            }
        }
        lines.push(' </' + tag + '>');
    }
    return [...lines, '</map>', ''].join('\n');
}
