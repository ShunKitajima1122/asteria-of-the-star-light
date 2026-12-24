// Minecraft本体にはじめからある名前(材質・動き・効果音など)の一覧
//   本体のファイルは再配布できないので、このワールドが使っている名前だけを vanilla-names.json に控えてある
//   ゲームか公式の見本(https://github.com/Mojang/bedrock-samples)が手もとにあれば、実物と照らし合わせて一覧を更新できる:
//     npm run check -- --vanilla "<resource_packs か resource_pack のフォルダー>"
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { walk } from '../lib/files.mjs';
const LIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'vanilla-names.json');

/** 控えてある一覧で調べる */
export function fromList() {
  const list = JSON.parse(fs.readFileSync(LIST, 'utf8'));
  return {
    has: (kind, name) => list[kind].includes(name),
    hint: '本体にある名前なら tools/check/vanilla-names.json に書き足してください。つづりは公式の見本で確かめられます',
    save() {},
  };
}

/** 本体のファイルと照らし合わせる。save() で、使った名前を一覧に控える */
export function fromGame(dir) {
  const files = walk(dir),
    used = Object.fromEntries(Object.keys(JSON.parse(fs.readFileSync(LIST, 'utf8'))).map(k => [k, new Set()]));
  const text = re =>
    files
      .filter(f => re.test(f))
      .map(f => fs.readFileSync(path.join(dir, f), 'latin1'))
      .join('\n');
  const src = {
    material: text(/materials.*\.(material|json|brarchive)$/),
    animation: text(/animations.*\.(json|brarchive)$/),
    render_controller: text(/render_controllers.*\.(json|brarchive)$/),
    particle: text(/particles.*\.(json|brarchive)$/),
    sound: text(/(sounds\.brarchive|sound_definitions\.json|sounds\.json)$/),
    texture: text(/(terrain_texture|item_texture|textures_list)\.json$|textures[^/]*\.brarchive$/),
  };
  if (!src.sound || !src.animation) throw new Error('本体のリソースパックが見つかりません: ' + dir);
  const file = (name, ...ext) => ext.some(e => files.some(f => f.endsWith(name + e)));
  const real = {
    material: n => src.material.includes(n),
    texture: n => file(n, '.png', '.tga') || src.texture.includes(n),
    sound_file: n => file(n, '.ogg', '.fsb'),
  };
  return {
    has(kind, name) {
      const ok = real[kind]?.(name) ?? src[kind].includes(`"${name}"`);
      if (ok) used[kind].add(name);
      return ok;
    },
    hint: '本体のファイルに見つかりません',
    save() {
      const o = Object.fromEntries(Object.entries(used).map(([k, s]) => [k, [...s].sort()]));
      fs.writeFileSync(LIST, JSON.stringify(o, null, 2) + '\n');
    },
  };
}
