// パックの中の参照が、すべてつながっているか
//   ゲームは、つながらない参照を黙って無視することが多い(見えない敵、四角いだけの絵、鳴らない音になる)。そこで、作った物を先に調べる
import fs from 'fs';
import path from 'path';
import { walk, readJson } from '../lib/files.mjs';

export function checkPacks(BP, RP, vanilla) {
  const bad = [],
    notes = [];
  let n = 0;
  const ok = (c, where, what) => {
    n++;
    if (!c) bad.push(`${where}: ${what}`);
    return c;
  };
  /** 本体にはじめからある物か */
  const has = (kind, name, where, what) =>
    ok(vanilla.has(kind, name), where, `${what} ${name}\n      (${vanilla.hint})`);
  const rpFiles = walk(RP),
    json = {};
  for (const [root, tag, files] of [
    [RP, 'R/', rpFiles],
    [BP, 'B/', walk(BP)],
  ])
    for (const f of files)
      if (f.endsWith('.json'))
        try {
          json[tag + f] = readJson(path.join(root, f));
        } catch (e) {
          bad.push(`${f}: JSONの書き方がちがう ${e.message}`);
        }
  const list = prefix => Object.entries(json).filter(([f]) => f.startsWith(prefix));
  const one = o => (typeof o === 'string' ? o : Object.keys(o)[0]);

  // ---- 絵 ----
  const size = f => {
    const b = fs.readFileSync(path.join(RP, f));
    return b.toString('latin1', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
  };
  const own = t => ['.png', '.tga'].map(e => t + e).find(f => rpFiles.includes(f));
  const texture = (t, where) => own(t) || has('texture', t, where, '絵がない');
  const pictures = rpFiles.filter(f => /^textures\/.*\.png$/.test(f));
  for (const f of pictures) ok(size(f), f, 'PNGではない');

  // ---- 形 ----
  const geo = {};
  for (const [f, j] of list('R/models/'))
    for (const g of j['minecraft:geometry'] ?? []) {
      const d = g.description,
        id = d.identifier,
        W = d.texture_width + 0.01,
        H = d.texture_height + 0.01;
      ok(!geo[id], f, `形の名前が重なっている ${id}`);
      geo[id] = { w: d.texture_width, h: d.texture_height, bones: (g.bones ?? []).map(b => b.name) };
      for (const b of g.bones ?? []) {
        ok(!b.parent || geo[id].bones.includes(b.parent), f, `親の部品 ${b.parent} がない`);
        for (const c of b.cubes ?? []) {
          if (Array.isArray(c.uv)) {
            const [x, y, z] = c.size.map(Math.ceil);
            ok(c.uv[0] + 2 * (x + z) <= W && c.uv[1] + y + z <= H, f, `${b.name} が絵の外を指している uv=${c.uv}`);
          } else
            for (const [side, q] of Object.entries(c.uv ?? {})) {
              const [u, v] = q.uv,
                [a, e] = q.uv_size ?? [0, 0];
              ok(
                Math.max(u, u + a) <= W && Math.max(v, v + e) <= H && Math.min(u, u + a, v, v + e) > -0.01,
                f,
                `${b.name} の ${side} が絵の外を指している`,
              );
            }
        }
      }
    }
  const animations = Object.assign({}, ...list('R/animations/').map(([, j]) => j.animations)),
    controllers = Object.assign({}, ...list('R/render_controllers/').map(([, j]) => j.render_controllers));

  // ---- 敵・住人・仕掛け・装備の見た目 ----
  const usedGeo = new Set(),
    client = new Map();
  for (const [, j] of [...list('R/entity/'), ...list('R/attachables/')]) {
    const d = (j['minecraft:client_entity'] ?? j['minecraft:attachable']).description,
      id = d.identifier,
      textures = Object.entries(d.textures ?? {});
    client.set(id, d);
    for (const m of Object.values(d.materials ?? {})) has('material', m, id, '材質がない');
    for (const [, t] of textures) texture(t, id);
    for (const [k, g] of Object.entries(d.geometry ?? {})) {
      if (!ok(geo[g], id, `形がない ${g}`)) continue;
      usedGeo.add(g);
      const p = own(d.textures[k] ?? d.textures[k.replace(/^g/, 't')] ?? textures[0]?.[1]),
        s = p && size(p);
      if (s) ok(Math.abs(s[0] / s[1] - geo[g].w / geo[g].h) < 0.001, id, `絵の縦横比が形とちがう ${p}`);
    }
    for (const a of Object.values(d.animations ?? {})) if (!animations[a]) has('animation', a, id, '動きがない');
    for (const s of d.scripts?.animate ?? []) ok(d.animations?.[one(s)], id, `動かす名前がない ${one(s)}`);
    for (const r of d.render_controllers ?? []) {
      const c = controllers[one(r)];
      if (!c) has('render_controller', one(r), id, '描き方の設定がない');
      else
        for (const [m, kind, key] of JSON.stringify(c).matchAll(/"(Geometry|Texture|Material)\.(\w+)"/g))
          ok(d[{ Geometry: 'geometry', Texture: 'textures', Material: 'materials' }[kind]]?.[key], id, `${m} がない`);
    }
  }
  // 動きが動かす部品。名前をまちがえても、ゲームは何も言わずに、その部品だけ動かさない
  const parts = {};
  for (const d of client.values())
    for (const a of Object.values(d.animations ?? {}))
      for (const g of Object.values(d.geometry ?? {}))
        for (const b of geo[g]?.bones ?? []) (parts[a] ??= new Set()).add(b);
  // スクリプトから流す動きは、どの形に使うかがここでは分からないので、すべての形と、本体のプレイヤーの形の部品と比べる
  const player = ['root', 'waist', 'body', 'head', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg', 'rightItem'],
    every = new Set([...player, ...Object.values(geo).flatMap(g => g.bones)]);
  for (const [a, { bones }] of Object.entries(animations))
    for (const b in bones) ok((parts[a] ?? every).has(b), a, `動かす部品 ${b} が、どの形にもない`);
  const entities = list('B/entities/').map(([, j]) => j['minecraft:entity'].description);
  for (const e of entities) ok(client.has(e.identifier), e.identifier, '見た目の定義がない');
  const props = Object.fromEntries(entities.map(e => [e.identifier, e.properties ?? {}]));
  for (const [id, d] of client)
    for (const [, p] of (
      JSON.stringify(d) + JSON.stringify((d.render_controllers ?? []).map(r => controllers[one(r)]))
    ).matchAll(/property\('([\w:]+)'\)/g))
      if (ok(props[id]?.[p], id, `性質がない ${p}`))
        ok(props[id][p].client_sync, id, `性質 ${p} が、画面の側へ伝わらない設定になっている`);
  for (const g in geo)
    if (!usedGeo.has(g) && !JSON.stringify(list('B/blocks/')).includes(g)) notes.push(`使っていない形 ${g}`);

  // ---- 道具とブロック ----
  const flat = v => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(flat) : flat(v.path ?? v.textures));
  const items = json['R/textures/item_texture.json']?.texture_data ?? {},
    terrain = json['R/textures/terrain_texture.json']?.texture_data ?? {};
  for (const [name, data] of Object.entries({ ...items, ...terrain }))
    for (const t of flat(data.textures)) texture(t, name);
  for (const [f, j] of list('B/items/')) {
    const c = j['minecraft:item'].components,
      i = c['minecraft:icon'],
      icon = typeof i === 'string' ? i : (i?.textures?.default ?? i?.texture);
    ok(items[icon], f, `アイコンがない ${icon}`);
    if (c['minecraft:wearable']) ok(client.has(j['minecraft:item'].description.identifier), f, '着た姿がない');
  }
  // 動く絵は、コマを縦に並べて、動かし方の表に書く。書き忘れると、全部のコマがつぶれた1枚になる
  const flips = json['R/textures/flipbook_textures.json'] ?? [];
  for (const [name, data] of Object.entries(terrain))
    for (const t of flat(data.textures)) {
      const s = own(t) && size(own(t)),
        q = flips.find(o => o.atlas_tile === name);
      if (!s) continue;
      if (q) ok(q.flipbook_texture === t && s[1] > s[0] && s[1] % s[0] === 0, name, `動く絵のコマが合わない ${s}`);
      else ok(s[0] === s[1], name, `縦横のちがう絵が、動かし方の表にない ${s}`);
    }
  for (const q of flips) ok(terrain[q.atlas_tile], q.atlas_tile, '動く絵の名前が、絵の表にない');
  for (const [f, j] of list('B/blocks/')) {
    // 当たり判定の書き方は、書式の版で変わる(1.26.60から箱の並びだけ、1.26.70から min と max)。まちがうと、ブロックがまるごと登録されない
    const [, a, b] = j.format_version.split('.').map(Number),
      v = a * 1000 + b,
      keys = v < 26070 ? 'origin,size' : 'max,min';
    for (const q of [j['minecraft:block'], ...(j['minecraft:block'].permutations ?? [])].map(p => p.components)) {
      const g = q['minecraft:geometry'],
        id = typeof g === 'string' ? g : g?.identifier,
        box = q['minecraft:collision_box'];
      for (const m of Object.values(q['minecraft:material_instances'] ?? {}))
        if (m.texture) ok(terrain[m.texture], f, `絵がない ${m.texture}`);
      if (id) ok(geo[id] || id.startsWith('minecraft:'), f, `形がない ${id}`);
      if (typeof box === 'object')
        ok(
          (v < 26060 || Array.isArray(box)) && [box].flat().every(o => Object.keys(o).sort().join() === keys),
          f,
          `当たり判定の書き方が、書式 ${j.format_version} に合わない ${JSON.stringify(box)}`,
        );
    }
  }

  // ---- 粒子・霧・音 ----
  const src = walk(path.join(BP, 'scripts'))
    .filter(f => f.endsWith('.js'))
    .map(f => fs.readFileSync(path.join(BP, 'scripts', f), 'utf8'))
    .join('\n');
  const particles = new Set();
  for (const [f, j] of list('R/particles/')) {
    const d = j.particle_effect.description,
      t = d.basic_render_parameters.texture,
      uv = j.particle_effect.components['minecraft:particle_appearance_billboard']?.uv;
    particles.add(d.identifier);
    texture(t, f);
    const s = uv?.texture_width && own(t) && size(own(t));
    if (s) ok(Math.abs(s[0] / s[1] - uv.texture_width / uv.texture_height) < 0.001, f, '絵の縦横比がちがう');
  }
  const sounds = json['R/sounds/sound_definitions.json']?.sound_definitions ?? {};
  for (const [k, v] of Object.entries(sounds))
    for (const s of v.sounds) {
      const f = s.name ?? s;
      if (!rpFiles.includes(f + '.ogg')) has('sound_file', f, k, '音のファイルがない');
    }
  const called = new Set([
    ...[...src.matchAll(/(?:snd|psnd|playSound)\([^'"`;]{0,40}?['"]([a-z0-9_.]+)['"]/g)].map(m => m[1]),
    ...[...src.matchAll(/(?:snd|warn|sound):\s*'([a-z0-9_]+\.[a-z0-9_.]+)'/g)].map(m => m[1]),
    ...[...src.matchAll(/'((?:mob|random|item|dig|block|step|note|beacon|entity|ambient|chime)\.[a-z0-9_.]+)'/g)].map(
      m => m[1],
    ),
  ]);
  for (const s of called) if (!sounds[s]) has('sound', s, 'スクリプト', '効果音がない');
  for (const [, p] of src.matchAll(/['"`](minecraft:[a-z_]+(?:particle|emitter)[a-z_]*)['"`]/g))
    has('particle', p, 'スクリプト', '粒子がない');

  // ---- 文字と名前 ----
  // これより多いか少ないと、本体の文字が消えるか、フリガナが出ない
  const font = walk(path.join(RP, 'font')).join(' '),
    fonts = 'glyph_A1.png glyph_E1.png smooth/smooth_D4.fontdata smooth/smooth_D4.png';
  ok(font === fonts, 'font', `文字の絵は、アイコンとフリガナの頁だけのはず: ${font}`);
  for (const l of readJson(path.join(RP, 'texts/languages.json'))) {
    const t = fs.readFileSync(path.join(RP, `texts/${l}.lang`), 'utf8');
    for (const e of entities) ok(t.includes(`entity.${e.identifier}.name=`), l, `名前がない ${e.identifier}`);
    for (const [, j] of list('B/blocks/')) {
      const id = j['minecraft:block'].description.identifier;
      ok(t.includes(`tile.${id}.name=`), l, `名前がない ${id}`);
    }
    for (const [, j] of list('B/items/')) {
      const id = j['minecraft:item'].description.identifier,
        shown = j['minecraft:item'].components['minecraft:display_name']?.value;
      ok(
        t.includes(`item.${id}.name=`) ||
          t.includes(`item.${id}=`) ||
          (shown && (t.includes(shown + '=') || !/^item\./.test(shown))),
        l,
        `名前がない ${id}`,
      );
    }
  }
  const all = JSON.stringify(json);
  for (const f of pictures) if (!all.includes(f.replace(/\.png$/, ''))) notes.push(`使っていない絵 ${f}`);
  return { n, bad, notes, particles };
}
