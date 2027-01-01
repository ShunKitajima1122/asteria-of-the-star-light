// ビヘイビアパック/リソースパックの生成: node generator/packs.mjs [--test]
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { M as EN } from './art/enemies.mjs';
import './art/bosses.mjs';
import './art/people.mjs';
import { NPCS as NPC_ORDER } from './art/people.mjs';
import { HANDS, GESTURES, ANIMATE, INIT, SETUP, SCALE } from './art/gestures.mjs';
import { M as DV, DEVICES } from './art/devices.mjs';
import * as STAGE from './art/scenery.mjs';
import { ICONS, GLYPH, glyphSheet, PART, BLOCKS, LINE, ARMOR } from './art/icons.mjs';
import { smoothPage, dotPage } from './art/furigana.mjs';
import { ANIMATIONS, rigOf } from './art/anims.mjs';
import { PARTICLES, REPLAY_PARTICLES } from './art/particles.mjs';
import { Canvas, encodePng, shade, blend } from './art/canvas.mjs';
import { Model, glow } from './art/model.mjs';
import { ENEMIES, BOSSES } from '../src/scripts/data/enemies.js';
import { SCENERY, SOLID } from '../src/scripts/data/scenery.js';
import { TIERS, ITEMS, ARMOR_PARTS } from '../src/scripts/data/items.js';
import { SKILLS, CLASSES } from '../src/scripts/data/classes.js';
import { NPCS } from '../src/scripts/data/npcs.js';
import { checkText, checkIcons } from './textcheck.mjs';
import { replayModule } from '../tools/server/replay.mjs';
import { double, walk } from './art/replay.mjs';
/** 版と、対応するゲームの版。中身を変えて配り直すときは、必ず版を上げる(docs/release.md) */
export const VERSION = [1, 6, 0],
  ENGINE = [1, 26, 70];
/** 確認用のワールドに付ける印(npm run build -- --trial <印>)。配布するワールドでは空 */
export const TRIAL = process.env.ASTERIA_TRIAL ?? '';
/** ゲームは、パックを識別番号と版で見分ける。確認用のワールドは、配布版と取り違えないように別の番号にする */
const uuid = id => {
  if (!TRIAL) return id;
  const h = createHash('sha256')
    .update(id + TRIAL)
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
/** 配布版の識別番号。変えないこと */
export const UUID = {
  bp: uuid('298a7f75-6596-45e2-9cd5-9d80b0ae655a'),
  bpData: uuid('861efc4c-703e-46bb-929e-71c8d6e27920'),
  bpScript: uuid('5c73d82c-d7ce-4c6b-9de9-cd4b0b4ac93a'),
  rp: uuid('43ffa6ac-d035-43b3-a90f-326890826fb3'),
  rpRes: uuid('091bd88e-6a7f-4d1d-a60e-8cb79e1ec6db'),
};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CROPS = [
  'wheat_stage_4',
  'wheat_stage_5',
  'wheat_stage_6',
  'wheat_stage_7',
  'carrots_stage_2',
  'carrots_stage_3',
  'potatoes_stage_2',
  'potatoes_stage_3',
  'beetroots_stage_3',
];
const NAME = '星灯のアステリア',
  DESC = '四つの星灯を取り戻す、日本語オリジナルRPG';
export function buildPacks({ out = path.join(ROOT, 'build'), test = false } = {}) {
  const BP = path.join(out, 'BP'),
    RP = path.join(out, 'RP');
  for (const d of [BP, RP]) fs.rmSync(d, { recursive: true, force: true });
  let files = 0;
  const w = (f, d) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, typeof d === 'string' || Buffer.isBuffer(d) ? d : JSON.stringify(d));
    files++;
  };
  const bp = (f, d) => w(path.join(BP, f), d),
    rp = (f, d) => w(path.join(RP, f), d);
  const png = (f, c) => rp(f + '.png', encodePng(c.w, c.h, c.d));
  const mc = o => Object.fromEntries(Object.entries(o).map(([k, v]) => ['minecraft:' + k, v]));
  const lang = {
    'pack.name': NAME,
    'pack.description': DESC,
    'action.interact.aster.talk': '話す',
    'action.interact.aster.pet': 'なでる',
    'action.interact.aster.touch': '調べる',
    'entity.aster:npc.name': '住人',
    'entity.aster:device.name': '仕掛け',
    'tile.aster:seal.name': '夜の封印',
    'tile.aster:bridge.name': '光の橋',
    'tile.aster:unlit_lantern.name': '火の消えた街灯',
    'tile.aster:line.name': '洗濯ひも',
    'tile.aster:field.name': '畑',
    'tile.aster:crop.name': '作物',
    'entity.aster:shot.name': '弾',
    'entity.aster:scenery.name': '舞台の仕掛け',
  };
  // ---- manifest ----
  bp('manifest.json', {
    format_version: 2,
    header: {
      name: NAME,
      description: DESC,
      uuid: UUID.bp,
      version: VERSION,
      min_engine_version: ENGINE,
      lock_template_options: true,
    },
    modules: [
      { type: 'data', uuid: UUID.bpData, version: VERSION },
      {
        type: 'script',
        language: 'javascript',
        entry: `scripts/${test ? 'test_main' : TRIAL ? 'debug_main' : 'main'}.js`,
        uuid: UUID.bpScript,
        version: VERSION,
      },
    ],
    dependencies: [
      { uuid: UUID.rp, version: VERSION },
      { module_name: '@minecraft/server', version: '2.12.0' },
      { module_name: '@minecraft/server-ui', version: '2.4.0' },
      ...(test ? [{ module_name: '@minecraft/server-gametest', version: '1.0.0-beta' }] : []),
    ],
    metadata: { authors: ['Asteria Project'], generated_with: {} },
  });
  rp('manifest.json', {
    format_version: 2,
    header: { name: NAME, description: DESC, uuid: UUID.rp, version: VERSION, min_engine_version: ENGINE },
    modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
    metadata: { authors: ['Asteria Project'] },
  });
  const icon = packIcon();
  bp('pack_icon.png', icon);
  rp('pack_icon.png', icon);
  // ---- スクリプト ----
  const copy = (src, dst) => {
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      const a = path.join(src, e.name),
        b = path.join(dst, e.name);
      if (e.isDirectory()) copy(a, b);
      else w(b, fs.readFileSync(a));
    }
  };
  copy(path.join(ROOT, 'src/scripts'), path.join(BP, 'scripts'));
  // デバッグの画面は、確認用のワールドにだけ入れる
  if (test || TRIAL) {
    copy(path.join(ROOT, 'src/debug'), path.join(BP, 'scripts'));
    bp('scripts/debug_records.js', replayModule(!!TRIAL || process.env.ASTERIA_REPLAY_TEST === '1'));
  }
  if (test) {
    copy(path.join(ROOT, 'src/test'), path.join(BP, 'scripts'));
    bp('scripts/routes.js', fs.readFileSync(path.join(ROOT, 'build/routes.js')));
  }
  bp(
    'scripts/data/mapdata.js',
    'export default ' + fs.readFileSync(path.join(ROOT, 'build/mapdata.json'), 'utf8') + ';\n',
  );
  bp('scripts/data/glyph.js', 'export default ' + JSON.stringify(GLYPH) + ';\n');
  rp('font/glyph_E1.png', encodePng(256, 256, glyphSheet.d));
  // フリガナ: 画面の文字の頁(D4)と、名札と看板の頁(A1)
  const smooth = smoothPage(),
    dot = dotPage();
  rp('font/smooth/smooth_D4.png', encodePng(smooth.size, smooth.size, smooth.d));
  rp('font/smooth/smooth_D4.fontdata', smooth.table);
  rp('font/glyph_A1.png', encodePng(dot.size, dot.size, dot.d));
  // ---- モデル ----
  const model = (id, m, dir) => {
    rp(`models/entity/${id}.geo.json`, m.geometry());
    png(`textures/aster/${dir}/${id}`, m.canvas);
  };
  for (const id in EN) model(id, EN[id], id.startsWith('npc_') ? 'npc' : 'mob');
  for (const m of HANDS) model(m.id, m, 'npc');
  for (const id in DV) model(id, DV[id], 'prop');
  for (const id in STAGE.M) model(id, STAGE.M[id], 'scenery');
  for (const id in ARMOR) model('armor_' + id, ARMOR[id], 'armor');
  {
    const m = new Model('mark', { tex: 32, w: 1, h: 4, off: 2 });
    const q = (rows, c) => {
      const cv = new Canvas(32);
      return cv;
    };
    m.bone('mark', [0, 42, 0]).box([-3, 38, -0.5], [6, 11, 1], () => [0, 0, 0, 0], '#fff');
    m.build();
    rp('models/entity/mark.geo.json', m.geometry());
    const [u, v] = m.cubes[0].uv;
    const draw = (rows, c) => {
      const cv = new Canvas(m.T);
      for (const X of [u + 1, u + 1 + 6 + 1]) cv.art(X, v + 1, rows, { '#': glow(c), o: glow(shade(c, 0.72)) });
      return cv;
    };
    png(
      'textures/aster/npc/mark1',
      draw(
        ['.####.', '.####o', '.####o', '.####o', '.####o', '..##o.', '..##o.', '......', '..##..', '..##o.', '......'],
        '#ffd23a',
      ),
    );
    png(
      'textures/aster/npc/mark2',
      draw(
        ['.####.', '##oo##', '##o.##', '....##', '...##o', '..##o.', '..##o.', '......', '..##..', '..##o.', '......'],
        '#6fd8ff',
      ),
    );
  }
  rp('animations/aster.animation.json', ANIMATIONS);
  rp('animations/gestures.animation.json', GESTURES);
  rp('animations/scenery.animation.json', STAGE.ANIMATIONS);
  for (const id in PARTICLES) rp(`particles/${id}.json`, PARTICLES[id]);
  if (test || TRIAL) for (const id in REPLAY_PARTICLES) rp(`particles/${id}.json`, REPLAY_PARTICLES[id]);
  for (const id in PART) png(`textures/aster/particle/${id}`, PART[id]);
  const std = { materials: [{ '*': 'Material.default' }], geometry: 'Geometry.default', textures: ['Texture.default'] };
  const arr = (n, l) => ({ ['Array.' + n]: l });
  const KINDS = Object.keys(SCENERY),
    V = "q.property('aster:v')",
    DI = `${V} * 2 + q.property('aster:lit')`;
  rp('render_controllers/aster.render_controllers.json', {
    format_version: '1.8.0',
    render_controllers: {
      'controller.render.aster': std,
      'controller.render.aster.npc': {
        arrays: {
          geometries: arr(
            'geos',
            NPC_ORDER.map((_, i) => 'Geometry.g' + i),
          ),
          textures: arr(
            'texs',
            NPC_ORDER.map((_, i) => 'Texture.t' + i),
          ),
        },
        materials: std.materials,
        geometry: `Array.geos[${V}]`,
        textures: [`Array.texs[${V}]`],
      },
      // 手に持つ物。人の形に重ねて描く
      'controller.render.aster.hold': {
        arrays: {
          geometries: arr(
            'held',
            [0, ...HANDS.keys()].map(i => 'Geometry.h' + i),
          ),
          textures: arr(
            'held',
            [0, ...HANDS.keys()].map(i => 'Texture.h' + i),
          ),
        },
        materials: std.materials,
        geometry: "Array.held[q.property('aster:hold')]",
        textures: ["Array.held[q.property('aster:hold')]"],
        part_visibility: [{ '*': "q.property('aster:hold') > 0" }],
      },
      'controller.render.aster.mark': {
        arrays: { textures: arr('marks', ['Texture.mark1', 'Texture.mark1', 'Texture.mark2']) },
        materials: std.materials,
        geometry: 'Geometry.mark',
        textures: ["Array.marks[q.property('aster:mark')]"],
        part_visibility: [{ '*': "q.property('aster:mark') > 0" }],
      },
      'controller.render.aster.device': {
        arrays: {
          geometries: arr(
            'geos',
            DEVICES.flatMap((_, i) => ['Geometry.g' + i, 'Geometry.o' + i]),
          ),
          textures: arr(
            'texs',
            DEVICES.flatMap((_, i) => ['Texture.t' + i, 'Texture.o' + i]),
          ),
        },
        materials: [...std.materials, { spirit: 'Material.ghost' }],
        geometry: `Array.geos[${DI}]`,
        textures: [`Array.texs[${DI}]`],
        part_visibility: [{ '*': "q.property('aster:hide') < 0.5" }],
      },
      'controller.render.aster.scenery': {
        arrays: {
          geometries: arr(
            'geos',
            KINDS.map((_, i) => 'Geometry.g' + i),
          ),
          textures: arr(
            'texs',
            KINDS.map((_, i) => 'Texture.t' + i),
          ),
        },
        materials: std.materials,
        geometry: `Array.geos[${V}]`,
        textures: [`Array.texs[${V}]`],
      },
    },
  });
  const client = (id, d) =>
    rp(`entity/${id}.entity.json`, {
      format_version: '1.10.0',
      'minecraft:client_entity': {
        description: { identifier: 'aster:' + id, materials: { default: 'entity_emissive_alpha' }, ...d },
      },
    });
  const anim = l => ({
    animations: Object.fromEntries(l.map(k => [k, 'animation.aster.' + k])),
    scripts: { animate: l },
  });
  // ---- 住人と仕掛け ----
  const prop = { behavior: 1 };
  const still = {
    type_family: { family: ['aster_prop', 'inanimate'] },
    health: { value: 20, max: 20 },
    damage_sensor: { triggers: { cause: 'all', deals_damage: 'no' } },
    knockback_resistance: { value: 1, max: 1 },
    pushable: { is_pushable: false, is_pushable_by_piston: false },
    physics: { has_gravity: false, has_collision: false },
    persistent: {},
    breathable: { total_supply: 15, suffocate_time: 0, breathes_water: true, breathes_lava: true, breathes_air: true },
    fire_immune: {},
    movement: { value: 0 },
  };
  /** 触れられる物。一覧は [画面に出す言葉, 条件] */
  const inter = (...l) => ({
    interactions: l.map(([word, ...when]) => ({
      on_interact: {
        filters: { all_of: [{ test: 'is_family', subject: 'other', value: 'player' }, ...when] },
        event: 'aster:touched',
        target: 'self',
      },
      interact_text: 'action.interact.aster.' + word,
      swing: true,
      cooldown: 0.2,
    })),
  });
  const beasts = NPC_ORDER.flatMap((n, i) =>
    NPCS[n]?.beast ? [{ test: 'int_property', subject: 'self', domain: 'aster:v', value: i }] : [],
  );
  const pInt = (lo, hi) => ({ type: 'int', range: [lo, hi], default: 0, client_sync: true });
  const entity = (id, properties, comp, groups = {}, events = {}, desc = {}) =>
    bp(`entities/${id}.json`, {
      format_version: '1.21.0',
      'minecraft:entity': {
        description: {
          identifier: 'aster:' + id,
          is_spawnable: false,
          is_summonable: true,
          ...(Object.keys(properties).length ? { properties } : {}),
          ...desc,
        },
        component_groups: groups,
        components: mc(comp),
        events,
      },
    });
  const gone = { 'aster:gone': { 'minecraft:instant_despawn': {} } },
    goneE = { 'aster:gone': { add: { component_groups: ['aster:gone'] } } };
  entity(
    'npc',
    {
      'aster:v': pInt(0, 63),
      'aster:mark': pInt(0, 2),
      'aster:pose': pInt(0, 7),
      'aster:act': pInt(0, 63),
      'aster:hold': pInt(0, 31),
      'aster:look': pInt(-4, 4), // 顔の向き。1つで18度、プラスが右
      'aster:beat': pInt(0, 1), // 一振りの音が鳴るたびに入れかわる。画面の側は、これを合図に動きをそろえる
    },
    {
      ...still,
      collision_box: { width: 0.7, height: 1.9 },
      interact: inter(['pet', { any_of: beasts }], ['talk', { none_of: beasts }]),
      nameable: { always_show: true, allow_name_tag_renaming: false },
      'navigation.walk': {},
      'movement.basic': {},
      'jump.static': {},
    },
    gone,
    { 'aster:touched': {}, ...goneE },
  );
  client('npc', {
    textures: {
      ...Object.fromEntries(NPC_ORDER.map((n, i) => ['t' + i, 'textures/aster/npc/npc_' + n])),
      ...Object.fromEntries(HANDS.map((m, i) => ['h' + i, 'textures/aster/npc/' + m.id])),
      mark1: 'textures/aster/npc/mark1',
      mark2: 'textures/aster/npc/mark2',
    },
    geometry: {
      ...Object.fromEntries(NPC_ORDER.map((n, i) => ['g' + i, 'geometry.aster.npc_' + n])),
      ...Object.fromEntries(HANDS.map((m, i) => ['h' + i, 'geometry.aster.' + m.id])),
      mark: 'geometry.aster.mark',
    },
    animations: {
      spin: 'animation.aster.spin',
      ...Object.fromEntries(Object.keys(GESTURES.animations).map(k => [k.replace('animation.aster.', ''), k])),
    },
    scripts: { initialize: INIT, pre_animation: SETUP, animate: ['spin', ...ANIMATE], scale: SCALE },
    render_controllers: ['controller.render.aster.npc', 'controller.render.aster.hold', 'controller.render.aster.mark'],
  });
  entity(
    'device',
    { 'aster:v': pInt(0, 31), 'aster:lit': pInt(0, 1), 'aster:hide': pInt(0, 1) },
    {
      ...still,
      collision_box: { width: 1, height: 1.6 },
      interact: inter(['touch']),
      nameable: { always_show: true, allow_name_tag_renaming: false },
    },
    gone,
    { 'aster:touched': {}, ...goneE },
  );
  const deviceAppearance = {
    materials: { default: 'entity_emissive_alpha', ghost: 'entity_alphablend' },
    textures: Object.fromEntries(
      DEVICES.flatMap((n, i) => [
        ['t' + i, 'textures/aster/prop/dev_' + n],
        ['o' + i, `textures/aster/prop/dev_${n}_on`],
      ]),
    ),
    geometry: Object.fromEntries(
      DEVICES.flatMap((n, i) => [
        ['g' + i, 'geometry.aster.dev_' + n],
        ['o' + i, `geometry.aster.dev_${n}_on`],
      ]),
    ),
    ...anim(['spin', 'lid']),
    render_controllers: ['controller.render.aster.device'],
  };
  client('device', deviceAppearance);
  // ---- 技で舞台に出てくる物 ----  出し入れは src/scripts/core/scenery.js
  const sceneryProperties = {
    'aster:v': pInt(0, KINDS.length - 1),
    'aster:up': pInt(0, 3), // 0 まだ見せない  1 出ている  2 引っこむところ  3 倒れるところ
    'aster:wait': pInt(0, 200), // 現れてから動きだすまで(ティック)
    'aster:len': pInt(0, 60), // 進む長さ(マス)。倒れるときは、その向き(6度単位)
    'aster:size': pInt(0, 60), // 大きさ(0.1倍単位)
  };
  entity(
    'scenery',
    sceneryProperties,
    {
      ...still,
      // 攻撃やねらいのじゃまにならないように、小さくしておく
      collision_box: { width: 0.1, height: 0.1 },
      // 片付けそこねても、いつかは消える
      timer: { looping: false, time: 120, time_down_event: { event: 'aster:gone', target: 'self' } },
    },
    {
      ...gone,
      'aster:solid': {
        'minecraft:collision_box': { width: SOLID[0], height: SOLID[1] },
        'minecraft:is_collidable': {},
      },
    },
    {
      ...goneE,
      'aster:solid': { add: { component_groups: ['aster:solid'] } },
      'aster:soft': { remove: { component_groups: ['aster:solid'] } },
    },
  );
  const sceneryAppearance = {
    textures: Object.fromEntries(KINDS.map((k, i) => ['t' + i, 'textures/aster/scenery/' + STAGE.shapeOf(k)])),
    geometry: Object.fromEntries(KINDS.map((k, i) => ['g' + i, 'geometry.aster.' + STAGE.shapeOf(k)])),
    animations: Object.fromEntries(
      Object.keys(STAGE.ANIMATIONS.animations).map(k => [k.replace('animation.aster.', ''), k]),
    ),
    scripts: { initialize: STAGE.INIT, pre_animation: STAGE.SETUP, animate: STAGE.ANIMATE, scale: STAGE.SCALE },
    render_controllers: ['controller.render.aster.scenery'],
  };
  client('scenery', sceneryAppearance);
  // ---- 敵 ----
  const foe = (id, e, boss) => {
    const [bw, bh] = e.box,
      sp = { 'minecraft:movement': { value: e.sp || 0 } };
    const mv =
      e.prop || !e.sp
        ? {}
        : {
            'movement.basic': { max_turn: boss ? 20 : 30 },
            'navigation.walk': { can_path_over_water: true, avoid_damage_blocks: true, avoid_water: false },
            'jump.static': {},
            'behavior.float': { priority: 0 },
          };
    const tgt = {
      'behavior.hurt_by_target': { priority: 1 },
      'behavior.nearest_attackable_target': {
        priority: 2,
        must_see: false,
        reselect_targets: true,
        within_radius: boss ? 48 : 15,
        entity_types: [{ filters: { test: 'is_family', subject: 'other', value: 'player' }, max_dist: boss ? 48 : 15 }],
      },
      follow_range: { value: boss ? 64 : 22, max: boss ? 64 : 22 },
    };
    const fight =
      e.prop || e.atk === 0
        ? {}
        : e.rng
          ? {
              shooter: { def: 'aster:shot' },
              'behavior.ranged_attack': {
                priority: 3,
                attack_interval_min: 2.2,
                attack_interval_max: 3.4,
                attack_radius: 13,
              },
            }
          : {
              'behavior.melee_box_attack': {
                priority: 3,
                track_target: true,
                speed_multiplier: 1.25,
                cooldown_time: boss ? 1.4 : 1,
                horizontal_reach: boss ? 1.4 : 0.7,
                random_stop_interval: 0,
              },
            };
    entity(
      id,
      { 'aster:pose': pInt(0, 4) }, // 1 浮く  2 ひざをつく  3 受けの構え  4 姿を消す
      {
        type_family: { family: ['aster_foe', ...(boss ? ['aster_boss'] : []), 'monster', 'mob'] },
        health: { value: 1000, max: 1000 },
        collision_box: { width: bw, height: bh },
        attack: { damage: 3 },
        knockback_resistance: { value: boss ? 1 : (e.kb ?? 0), max: 1 },
        physics: {},
        pushable: { is_pushable: !boss && !e.prop, is_pushable_by_piston: false },
        persistent: {},
        fire_immune: {},
        nameable: { always_show: !boss, allow_name_tag_renaming: false },
        breathable: {
          total_supply: 15,
          suffocate_time: 0,
          breathes_water: true,
          breathes_air: true,
          breathes_lava: true,
        },
        damage_sensor: {
          triggers: [
            { cause: 'fall', deals_damage: 'no' },
            { cause: 'suffocation', deals_damage: 'no' },
            { cause: 'lava', deals_damage: 'no' },
            { cause: 'drowning', deals_damage: 'no' },
          ],
        },
        loot: { table: 'loot_tables/empty.json' },
        experience_reward: { on_death: '0' },
        ...(boss ? { boss: { hud_range: 42, should_darken_sky: false, name: e.name } } : {}),
        ...mv,
        ...(e.prop || !e.sp
          ? {}
          : {
              ...tgt,
              ...fight,
              'behavior.look_at_player': { priority: 7, look_distance: 9 },
              'behavior.random_look_around': { priority: 8 },
              ...(boss ? {} : { 'behavior.random_stroll': { priority: 6, speed_multiplier: 0.7 } }),
            }),
      },
      { ...gone, 'aster:walk': sp, 'aster:hold': { 'minecraft:movement': { value: 0 } } },
      {
        ...goneE,
        'minecraft:entity_spawned': { add: { component_groups: ['aster:walk'] } },
        'aster:hold': { remove: { component_groups: ['aster:walk'] }, add: { component_groups: ['aster:hold'] } },
        'aster:go': { remove: { component_groups: ['aster:hold'] }, add: { component_groups: ['aster:walk'] } },
      },
    );
    const l = rigOf(id),
      src = EN[id] ?? DV[id];
    if (!src) throw new Error('モデルなし ' + id);
    const POSES = ['hover', 'kneel', 'ward', 'gone'],
      an = anim([...l, ...POSES]);
    an.scripts.animate = [...l, ...POSES.map((k, i) => ({ [k]: `q.property('aster:pose') == ${i + 1}` }))];
    an.scripts.scale = String(e.scale ?? 1);
    const appearance = {
      textures: { default: `textures/aster/${EN[id] ? 'mob' : 'prop'}/${id}` },
      geometry: { default: 'geometry.aster.' + id },
      ...an,
      render_controllers: ['controller.render.aster'],
    };
    client(id, appearance);
    if (test || TRIAL) {
      entity('replay_' + id, { 'aster:pose': pInt(0, 4) }, ghost);
      client('replay_' + id, appearance);
    }
    lang[`entity.aster:${id}.name`] = e.name;
  };
  // 観戦用は同じ見た目で、当たり判定・攻撃・戦利品を持たせない。
  const ghost = { ...still, collision_box: { width: 0.01, height: 0.01 } };
  const unseen = {
    textures: { default: 'textures/aster/npc/mark1' },
    geometry: { default: 'geometry.aster.mark' },
    render_controllers: [{ 'controller.render.aster': '0.0' }],
  };
  if (test || TRIAL) {
    // 観戦する人が座る席。降り方の案内(本体が出す)には、操作の案内を重ねる
    entity(
      'replay_seat',
      {},
      { ...ghost, rideable: { seat_count: 1, family_types: ['player'], seats: { position: [0, 0, 0] } } },
    );
    client('replay_seat', unseen);
    lang['action.hint.exit.aster:replay_seat'] = '右クリック: 操作';
    entity('replay_lamp', { 'aster:v': pInt(0, 31), 'aster:lit': pInt(0, 1), 'aster:hide': pInt(0, 1) }, ghost);
    client('replay_lamp', deviceAppearance);
    // 停止・巻き戻しの間も、牙や氷の柱が予兆より先に出きらないようにする。
    entity('replay_scenery', { ...sceneryProperties, 'aster:age': pInt(0, 32000) }, ghost);
    client('replay_scenery', {
      ...sceneryAppearance,
      scripts: {
        ...sceneryAppearance.scripts,
        pre_animation: STAGE.SETUP.map(s => s.replace('q.life_time * 20', "q.property('aster:age') * 0.25")),
      },
    });
    rp('animations/replay.animation.json', walk);
    for (const cls in CLASSES)
      for (let t = 1; t <= 6; t++) {
        const id = 'replay_' + cls + '_' + t;
        model(id, double(id, cls, t), 'replay');
        entity(id, { 'aster:stride': pInt(-45, 45), 'aster:raise': pInt(0, 90) }, ghost);
        client(id, {
          textures: { default: 'textures/aster/replay/' + id },
          geometry: { default: 'geometry.aster.' + id },
          ...anim(['replay']),
          render_controllers: ['controller.render.aster'],
        });
      }
  }
  for (const id in ENEMIES) foe(id, ENEMIES[id], false);
  for (const id in BOSSES) foe(id, BOSSES[id], true);
  bp('loot_tables/empty.json', { pools: [] });
  // 遠くから撃つ敵は、本体の「弾を撃つ」動きで間合いをとる。本体の弾は当たっても撃った敵が分からないので、見えない合図にして、出たらすぐ消す(実際の弾は scripts/systems/ai.js)
  entity(
    'shot',
    {},
    {
      type_family: { family: ['aster_shot'] },
      collision_box: { width: 0.1, height: 0.1 },
      physics: {},
      pushable: { is_pushable: false, is_pushable_by_piston: false },
      projectile: {
        on_hit: { remove_on_hit: {} },
        power: 0.1,
        gravity: 0,
        uncertainty_base: 0,
        uncertainty_multiplier: 0,
        anchor: 1,
        should_bounce: false,
      },
      timer: { looping: false, time: 1, time_down_event: { event: 'aster:gone', target: 'self' } },
    },
    gone,
    goneE,
  );
  client('shot', unseen);
  // ---- アイテム ----
  const tex = {};
  const icn = id => {
    if (!tex['aster_' + id]) {
      png('textures/aster/items/' + id, ICONS[id]);
      tex['aster_' + id] = { textures: 'textures/aster/items/' + id };
    }
    return 'aster_' + id;
  };
  for (const id in ICONS) icn(id);
  const item = (id, name, comp, cat = 'equipment') => {
    bp(`items/${id}.json`, {
      format_version: '1.21.40',
      'minecraft:item': {
        description: { identifier: 'aster:' + id, menu_category: { category: cat } },
        components: mc({ icon: 'aster_' + id, display_name: { value: name }, ...comp }),
      },
    });
  };
  const one = { max_stack_size: 1, allow_off_hand: false, can_destroy_in_creative: false };
  // 弓は、「使う」を押している間、引き続ける。放つのは、離したとき(systems/skills.js の draw と loose)
  const PULL = { use_modifiers: { use_duration: 3600, movement_modifier: 0.6 }, use_animation: 'bow' };
  for (let t = 1; t <= 6; t++) {
    for (const k of ['sword', 'bow', 'staff'])
      item(`${k}_${t}`, TIERS[t].w[k], {
        ...one,
        hand_equipped: true,
        ...(t === 6 ? { glint: true } : {}),
        ...(k === 'bow' ? PULL : {}),
      });
    ARMOR_PARTS.forEach((p, i) => {
      item(`${p}_${t}`, TIERS[t].a, {
        ...one,
        wearable: { slot: 'slot.armor.' + ['head', 'chest', 'legs', 'feet'][i], protection: 0 },
      });
      rp(`attachables/${p}_${t}.json`, {
        format_version: '1.10.0',
        'minecraft:attachable': {
          description: {
            identifier: `aster:${p}_${t}`,
            materials: { default: 'entity_emissive_alpha' },
            textures: { default: `textures/aster/armor/armor_${p}_${t}` },
            geometry: { default: `geometry.aster.armor_${p}_${t}` },
            scripts: { parent_setup: `variable.${['helmet', 'chest', 'leg', 'boot'][i]}_layer_visible = 0.0;` },
            render_controllers: ['controller.render.aster'],
          },
        },
      });
    });
  }
  for (const k in SKILLS) {
    ICONS['skill_' + k] = ICONS['sk_' + k];
    icn('skill_' + k);
    item(
      'skill_' + k,
      SKILLS[k].name,
      { ...one, cooldown: { category: 'aster_' + k, duration: SKILLS[k].cd } },
      'items',
    );
  }
  item('notebook', '灯守の手帳', { ...one }, 'items');
  if (test || TRIAL) {
    // 観戦する人に持たせ、右クリックを受け取る物。手に持っても写らない
    item('replay_remote', '観戦の操作', { ...one, icon: 'aster_notebook' }, 'none');
    rp('attachables/replay_remote.json', {
      format_version: '1.10.0',
      'minecraft:attachable': {
        description: {
          identifier: 'aster:replay_remote',
          materials: { default: 'entity_emissive_alpha' },
          ...unseen,
        },
      },
    });
  }
  for (const k in ITEMS)
    item(
      k,
      ITEMS[k].name,
      { max_stack_size: ITEMS[k].stack, allow_off_hand: false, cooldown: { category: 'aster_item', duration: 1 } },
      'items',
    );
  rp('textures/item_texture.json', { resource_pack_name: 'aster', texture_name: 'atlas.items', texture_data: tex });
  // ---- ブロック ----
  for (const k in BLOCKS) png('textures/aster/blocks/' + k, BLOCKS[k]);
  const lines = Object.keys(BLOCKS).filter(k => k.startsWith('line_'));
  // コマを縦に並べた絵は、ここに書いた物だけが動く
  rp(
    'textures/flipbook_textures.json',
    lines
      .filter(k => BLOCKS[k].h > 16)
      .map(k => ({
        flipbook_texture: 'textures/aster/blocks/' + k,
        atlas_tile: 'aster_' + k,
        ticks_per_frame: 5,
        blend_frames: false,
      })),
  );
  rp('textures/terrain_texture.json', {
    resource_pack_name: 'aster',
    texture_name: 'atlas.terrain',
    padding: 8,
    num_mip_levels: 4,
    texture_data: {
      aster_seal: { textures: 'textures/aster/blocks/seal' },
      aster_bridge: { textures: 'textures/aster/blocks/bridge' },
      aster_lamp: { textures: 'textures/aster/blocks/lamp' },
      ...Object.fromEntries(lines.map(k => ['aster_' + k, { textures: 'textures/aster/blocks/' + k }])),
      aster_field_top: { textures: 'textures/blocks/farmland_wet' },
      aster_field_side: { textures: 'textures/blocks/dirt' },
      ...Object.fromEntries(CROPS.map((t, i) => ['aster_crop_' + i, { textures: 'textures/blocks/' + t }])),
    },
  });
  rp('blocks.json', {
    format_version: [1, 1, 0],
    'aster:seal': { sound: 'amethyst_block' },
    'aster:bridge': { sound: 'glass' },
    'aster:unlit_lantern': { sound: 'lantern' },
    'aster:line': { sound: 'cloth' },
    'aster:field': { sound: 'gravel' },
    'aster:crop': { sound: 'grass' },
  });
  const mat = t => ({ '*': { texture: t, render_method: 'blend', face_dimming: false } }),
    blk = { destructible_by_mining: false, destructible_by_explosion: false, light_dampening: 0 };
  bp('blocks/seal.json', {
    format_version: '1.21.40',
    'minecraft:block': {
      description: { identifier: 'aster:seal', menu_category: { category: 'none' } },
      components: mc({
        geometry: 'minecraft:geometry.full_block',
        material_instances: mat('aster_seal'),
        light_emission: 9,
        map_color: '#8a4ae8',
        ...blk,
      }),
    },
  });
  rp('models/blocks/slab.geo.json', {
    format_version: '1.12.0',
    'minecraft:geometry': [0, 8].map((y, i) => ({
      description: {
        identifier: 'geometry.aster.slab' + i,
        texture_width: 16,
        texture_height: 16,
        visible_bounds_width: 2,
        visible_bounds_height: 2,
        visible_bounds_offset: [0, 0.5, 0],
      },
      bones: [
        {
          name: 'slab',
          pivot: [0, 0, 0],
          cubes: [
            {
              origin: [-8, y, -8],
              size: [16, 8, 16],
              uv: Object.fromEntries(
                ['north', 'south', 'east', 'west', 'up', 'down'].map(f => [
                  f,
                  { uv: [0, 0], uv_size: [16, f === 'up' || f === 'down' ? 16 : 8] },
                ]),
              ),
            },
          ],
        },
      ],
    })),
  });
  const half = i =>
    mc({
      geometry: 'geometry.aster.slab' + i,
      collision_box: { origin: [-8, i * 8, -8], size: [16, 8, 16] },
      selection_box: { origin: [-8, i * 8, -8], size: [16, 8, 16] },
    });
  bp('blocks/bridge.json', {
    format_version: '1.21.40',
    'minecraft:block': {
      description: {
        identifier: 'aster:bridge',
        menu_category: { category: 'none' },
        states: { 'aster:top': [false, true] },
      },
      components: {
        ...mc({ material_instances: mat('aster_bridge'), light_emission: 14, map_color: '#cfe6ff', ...blk }),
        ...half(0),
      },
      permutations: [{ condition: "q.block_state('aster:top') == true", components: half(1) }],
    },
  });
  const solid = { destructible_by_mining: false, destructible_by_explosion: false };
  // 火の消えた街灯。夜が明けたあと、昼のあいだだけ、つり下げたランタンと置きかわる(src/scripts/systems/town.js)
  //   本体には火の消えたランタンがない。入れかわっても形が動いて見えないよう、胴・笠・鎖の大きさと高さを、本体のランタンにそろえる
  const part = (u, v, w, h) => ({ uv: [u, v], uv_size: [w, h] }),
    round = (side, cap) => ({ north: side, south: side, east: side, west: side, up: cap, down: cap }),
    link = { pivot: [0, 8, 0], rotation: [0, 45, 0] };
  rp('models/blocks/unlit_lantern.geo.json', {
    format_version: '1.12.0',
    'minecraft:geometry': [
      {
        description: {
          identifier: 'geometry.aster.unlit_lantern',
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 2,
          visible_bounds_height: 2,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: 'lantern',
            pivot: [0, 0, 0],
            cubes: [
              { origin: [-3, 1, -3], size: [6, 7, 6], uv: round(part(0, 0, 6, 7), part(0, 7, 6, 6)) },
              { origin: [-2, 8, -2], size: [4, 2, 4], uv: round(part(6, 0, 4, 2), part(6, 2, 4, 4)) },
              {
                origin: [-1.5, 11, 0],
                size: [3, 4, 0],
                ...link,
                uv: { north: part(11, 0, 3, 4), south: part(11, 0, 3, 4) },
              },
              {
                origin: [0, 10, -1.5],
                size: [0, 6, 3],
                ...link,
                uv: { east: part(11, 5, 3, 6), west: part(11, 5, 3, 6) },
              },
            ],
          },
        ],
      },
    ],
  });
  bp('blocks/unlit_lantern.json', {
    format_version: '1.26.70',
    'minecraft:block': {
      description: { identifier: 'aster:unlit_lantern', menu_category: { category: 'none' } },
      components: mc({
        geometry: 'geometry.aster.unlit_lantern',
        material_instances: {
          // to_opaque の付かない種類は、遠くから見ると消えてしまう
          '*': { texture: 'aster_lamp', render_method: 'alpha_test_single_sided_to_opaque', ambient_occlusion: 0 },
        },
        collision_box: [{ min: [5, 1, 5], max: [11, 10, 11] }],
        selection_box: { origin: [-3, 1, -3], size: [6, 9, 6] },
        map_color: '#424a5a',
        light_dampening: 0,
        ...solid,
      }),
    },
  });
  // 洗濯ひも: 大通りをまたいで、向かいの家どうしが張る(yards.mjs)。aster:hang は下がる物(icons.mjs の LINE)、aster:axis は向き 0=東西 1=南北
  const strip = part(0, 0, 16, 1),
    knot = part(0, 0, 1, 1),
    // 形のファイルは、東西も逆に書く。xのマイナスの側が東
    rope = east => ({
      origin: [-8 - east, 15, -0.5],
      size: [16 + east, 1, 1],
      uv: { north: strip, south: strip, up: strip, down: strip, east: knot, west: knot },
    }),
    cloth = {
      origin: [-8, 0, 0],
      size: [16, 15, 0],
      // まっすぐ下げると、横から見たときに消えて見える。風を受けたように、少しかたむける
      pivot: [0, 15, 0],
      rotation: [6, 0, 0],
      // 表と裏で、布の形がずれないように、片方は絵を左右に返す
      uv: { north: part(16, 1, -16, 15), south: part(0, 1, 16, 15) },
    };
  rp('models/blocks/line.geo.json', {
    format_version: '1.12.0',
    'minecraft:geometry': Object.entries({ rope: [rope(0)], rope_end: [rope(8)], line: [rope(0), cloth] }).map(
      ([k, cubes]) => ({
        description: {
          identifier: 'geometry.aster.' + k,
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 3,
          visible_bounds_height: 2,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [{ name: 'line', pivot: [0, 0, 0], cubes }],
      }),
    ),
  });
  const hung = k => ({
    '*': {
      texture: 'aster_line_' + k,
      render_method: 'alpha_test_single_sided_to_opaque',
      ambient_occlusion: 0,
      face_dimming: false,
    },
  });
  bp('blocks/line.json', {
    format_version: '1.26.70',
    'minecraft:block': {
      description: {
        identifier: 'aster:line',
        menu_category: { category: 'none' },
        states: { 'aster:axis': [0, 1], 'aster:hang': LINE.map((_, k) => k) },
      },
      components: mc({
        geometry: 'geometry.aster.rope',
        material_instances: hung(0),
        collision_box: false,
        selection_box: false,
        map_color: '#b0a080',
        light_dampening: 0,
        ...solid,
      }),
      permutations: [
        {
          condition: `q.block_state('aster:axis') == 1`,
          components: mc({ transformation: { rotation: [0, 90, 0] } }),
        },
        ...LINE.map((item, k) => ({
          condition: `q.block_state('aster:hang') == ${k}`,
          components: mc(
            item
              ? { geometry: 'geometry.aster.line', material_instances: hung(k) }
              : { geometry: 'geometry.aster.rope_end' },
          ),
        })).slice(1),
      ],
    },
  });
  // 畑と作物: 本体の畑は、上でとびはねると踏みあらされて作物が消えるので、こわれない自前のブロックにする。aster:kind は CROPS の番号(generator/town.mjs の crop と同じ)
  bp('blocks/field.json', {
    format_version: '1.21.40',
    'minecraft:block': {
      description: { identifier: 'aster:field', menu_category: { category: 'none' } },
      components: mc({
        geometry: 'minecraft:geometry.full_block',
        material_instances: {
          '*': { texture: 'aster_field_side', render_method: 'opaque' },
          up: { texture: 'aster_field_top', render_method: 'opaque' },
        },
        map_color: '#5a3a22',
        ...solid,
      }),
    },
  });
  const face = { uv: [0, 0], uv_size: [16, 16] };
  rp('models/blocks/crop.geo.json', {
    format_version: '1.12.0',
    'minecraft:geometry': [
      {
        description: {
          identifier: 'geometry.aster.crop',
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 2,
          visible_bounds_height: 2,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: 'crop',
            pivot: [0, 0, 0],
            cubes: [-4, 4].flatMap(q => [
              { origin: [-8, 0, q], size: [16, 16, 0], uv: { north: face, south: face } },
              { origin: [q, 0, -8], size: [0, 16, 16], uv: { east: face, west: face } },
            ]),
          },
        ],
      },
    ],
  });
  const grow = i =>
    mc({
      material_instances: {
        '*': {
          texture: 'aster_crop_' + i,
          render_method: 'alpha_test_single_sided',
          ambient_occlusion: 0,
          face_dimming: false,
        },
      },
    });
  bp('blocks/crop.json', {
    format_version: '1.26.70',
    'minecraft:block': {
      description: {
        identifier: 'aster:crop',
        menu_category: { category: 'none' },
        states: { 'aster:kind': CROPS.map((_, i) => i) },
      },
      components: {
        ...mc({
          geometry: 'geometry.aster.crop',
          collision_box: false,
          selection_box: false,
          map_color: '#8a9a3a',
          light_dampening: 0,
          ...solid,
        }),
        ...grow(0),
      },
      permutations: CROPS.map((_, i) => ({
        condition: `q.block_state('aster:kind') == ${i}`,
        components: grow(i),
      })).slice(1),
    },
  });
  // ---- 霧・言語 ----
  const fog = (id, c, s, e, wc) =>
    rp(`fogs/${id}.json`, {
      format_version: '1.16.100',
      'minecraft:fog_settings': {
        description: { identifier: 'aster:' + id },
        distance: {
          air: { fog_start: s, fog_end: e, fog_color: c, render_distance_type: 'render' },
          weather: { fog_start: s * 0.7, fog_end: e, fog_color: c, render_distance_type: 'render' },
        },
      },
    });
  fog('fog_plains', '#18203b', 0.82, 1);
  fog('fog_forest', '#4a6a4a', 0.45, 1);
  fog('fog_desert', '#e0b070', 0.55, 1);
  fog('fog_snow', '#b8cce0', 0.4, 0.95);
  fog('fog_volcano', '#5a2a1e', 0.35, 0.9);
  fog('fog_castle', '#2a1a48', 0.3, 0.85);
  fog('fog_dungeon', '#0c0a14', 0.5, 1);
  fog('fog_dawn', '#ffd8a0', 0.8, 1);
  for (const c in CLASSES) lang['aster.class.' + c] = CLASSES[c].name;
  const L =
    Object.entries(lang)
      .map(([k, v]) => k + '=' + v)
      .join('\n') + '\n';
  for (const f of [bp, rp]) {
    f('texts/languages.json', ['ja_JP', 'en_US']);
    f('texts/ja_JP.lang', L);
    f('texts/en_US.lang', L);
  }
  // ---- 音 ----
  const md = path.join(ROOT, 'assets/music');
  const snd = {};
  if (fs.existsSync(md))
    for (const f of fs.readdirSync(md).filter(f => f.endsWith('.ogg'))) {
      const n = f.slice(0, -4);
      w(path.join(RP, 'sounds/aster', f), fs.readFileSync(path.join(md, f)));
      snd['aster.' + n] = { category: 'music', sounds: [{ name: 'sounds/aster/' + n, stream: true, volume: 0.55 }] };
    }
  rp('sounds/sound_definitions.json', { format_version: '1.20.20', sound_definitions: snd });
  checkIcons(GLYPH, glyphSheet);
  if (!test) checkText([path.join(BP, 'scripts'), path.join(ROOT, 'src/debug')], [BP, RP], GLYPH);
  return { files, BP, RP, sounds: Object.keys(snd) };
}
export function packIcon(size = 256) {
  const n = 64,
    c = new Canvas(n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const t = y / n;
      c.set(
        x,
        y,
        t < 0.62
          ? blend('#120c2e', '#d8703a', Math.max(0, (t - 0.15) / 0.47) ** 1.8)
          : blend('#3a2a3a', '#120e1c', (t - 0.62) / 0.38),
      );
    }
  for (const [x, y] of [
    [6, 7],
    [14, 18],
    [22, 5],
    [50, 9],
    [57, 20],
    [44, 4],
    [9, 28],
    [55, 31],
    [30, 12],
    [38, 20],
  ])
    c.set(x, y, '#fff6d8');
  c.poly(
    [
      [0, 44],
      [12, 36],
      [24, 42],
      [36, 34],
      [50, 41],
      [64, 37],
      [64, 64],
      [0, 64],
    ],
    '#1c1428',
  ).poly(
    [
      [24, 48],
      [28, 30],
      [31, 24],
      [34, 30],
      [40, 48],
    ],
    '#120c1c',
  );
  c.disc(32, 26, 15, (x, y, d) => blend(c.get(x, y), '#ffd24a', 0.55 * (1 - d / 15)));
  const L = ICONS.light_desert;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const p = L.get(x, y);
      if (p[3]) c.rect((20 + x * 1.5) | 0, (13 + y * 1.6) | 0, 2, 2, p);
    }
  for (const [x, y, k] of [
    [8, 50, 'forest'],
    [22, 53, 'desert'],
    [36, 53, 'snow'],
    [50, 50, 'volcano'],
  ])
    c.disc(x + 3, y + 3, 4, (a, b, d) =>
      blend(
        { forest: '#5ae06a', desert: '#ffc83a', snow: '#7ad8ff', volcano: '#ff6a3a' }[k],
        '#ffffff',
        d < 1.6 ? 0.8 : 0,
      ),
    );
  const o = c.scale(size / n);
  return encodePng(o.w, o.h, o.d);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = buildPacks({
    test: process.argv.includes('--test'),
    ...(process.argv.includes('--out') ? { out: process.argv[process.argv.indexOf('--out') + 1] } : {}),
  });
  console.log(r);
}
