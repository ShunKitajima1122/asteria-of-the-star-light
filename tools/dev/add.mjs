// 編集途中の表を壊さないよう、重複と挿入先、構文をすべて確かめてから書く。
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { main, write } from './common.mjs';
import { NPCS } from '../../src/scripts/data/npcs.js';
import { SUBS } from '../../src/scripts/data/quests.js';
import { ENEMIES, BOSSES } from '../../src/scripts/data/enemies.js';
import { ITEMS, MATS, ACCS } from '../../src/scripts/data/items.js';
import { DUNGEONS } from '../../src/scripts/data/world.js';

const data = 'src/scripts/data/';
const types = {
  npc: NPCS,
  quest: SUBS,
  enemy: ENEMIES,
  boss: BOSSES,
  item: { ...ITEMS, ...MATS, ...ACCS },
  building: {},
  dungeon: DUNGEONS,
};
const hint = {
  npc: '役割、顔と服、居場所、日課、朝の並び、立ち話を確認。generator/homes.mjs などで居場所を作る。試験は npcs life- town voices',
  quest: '依頼人、目的、会話、お礼、終えた街の変化を確認。試験は asks home reload',
  enemy: 'generator/art/enemies.mjs に姿を描き、SPAWNS と図鑑、ドロップを確認。試験は enemies- field',
  boss: 'generator/art/bosses.mjs に姿を描き、bosses/ にこのボスのファイルを足して技を書き、moves.js に登録する。迷宮に戦う場所を作る。試験は boss- moves- party',
  item: 'generator/art/icons.mjs に絵を描き、効果、店、入手先を確認。試験は town hotbar field',
  building: '場所、向き、居場所、道を確認。既存の建物を壊さない座標に変更。試験は npcs life- walk-',
  dungeon:
    'generator/layout.mjs と generator/dungeons.mjs、入口、帰り道、扉、ボスを確認。試験は dungeon- walk- again- once-',
};
export async function scaffold(type, raw) {
  if (
    !Object.hasOwn(types, type) ||
    !raw ||
    !/^[a-z][a-z0-9_]{0,30}$/.test(raw) ||
    /^(?:con|prn|aux|nul|com\d|lpt\d|constructor|prototype)$/.test(raw)
  )
    throw Error('種類と識別子を確認してください。例 npm run add:npc -- baker');
  const id = type === 'boss' && !raw.startsWith('boss_') ? 'boss_' + raw : raw;
  if (Object.hasOwn(types[type], id)) throw Error('登録済みです ' + id);
  const original = new Map(),
    files = new Map();
  function change(file, edit) {
    const s = files.get(file) ?? fs.readFileSync(file, 'utf8');
    if (!original.has(file)) original.set(file, s);
    const t = edit(s);
    if (s === t) throw Error('挿入位置を見つけられません ' + file);
    files.set(file, t);
  }
  const draft = '// @asteria-draft ' + hint[type] + '\n';
  function create(file, body) {
    if (fs.existsSync(file)) throw Error('同名のファイルがあります ' + file);
    files.set(file, draft + body);
  }
  function register(file, name, value, imports = '') {
    change(file, s => {
      const re = new RegExp('(export const ' + name + ' = \\{[\\s\\S]*?)\\n\\};');
      if (!re.test(s)) throw Error('登録先を確認してください ' + name);
      return imports + s.replace(re, (_, body) => body.trimEnd().replace(/,?$/, ',') + '\n' + value + '\n};');
    });
  }
  if (type === 'npc') {
    const art = 'generator/art/people.mjs',
      models = fs
        .readFileSync(art, 'utf8')
        .match(/export const NPCS = \[([\s\S]*?)\n\];/)?.[1]
        .match(/'[\w]+'/g);
    if (!models || models.includes("'" + id + "'")) throw Error('住人の見た目の番号を確認してください');
    const at = id + '_post';
    create(
      data + 'npcs/' + id + '.js',
      [
        "import {STEP as S} from '../steps.js';",
        'export const npc={v:' +
          models.length +
          ",name:'名前',title:'仕事',talk:[[S.WAKE,'こんにちは。']],news:[],now:{go:'行ってきます。'},chat:['今日の話。'],hi:['おはよう。','こんにちは。','ご飯だね。','おやすみ。'],zzz:'眠っている。',wake:'もう朝かな。',away:'出かけています。',memo:[[null,'街の人。']],dawn:'朝だね。'};",
        'export const pitch=1;',
        "export const life={post:'" + at + "',day:" + JSON.stringify(Array.from({ length: 4 }, () => [[at, 0]])) + '};',
      ].join('\n'),
    );
    const src = "'./npcs/" + id + ".js';\n";
    register(data + 'npcs.js', 'NPCS', id + ': n_' + id + '.npc,', 'import * as n_' + id + ' from ' + src);
    register(data + 'npcs.js', 'PITCH', id + ': n_' + id + '.pitch,');
    register(data + 'life.js', 'LIFE', id + ': l_' + id + ',', 'import {life as l_' + id + '} from ' + src);
    change(art, s =>
      s.replace(
        /(export const NPCS = \[[\s\S]*?)\n\];/,
        (_, body) =>
          "person('" +
          id +
          "',{body:'#497783',head:SKIN,leg:'#514443',arm:'#544336',hx:[hair('#603b30',7,2)]});\n" +
          body +
          "\n'" +
          id +
          "',\n];",
      ),
    );
  } else if (type === 'quest') {
    create(
      data + 'quests/' + id + '.js',
      "import { STEP } from '../steps.js';\nexport const quest={npc:'smith',name:'頼みごと',need:STEP.CLASS,type:'mat',mat:'gel',n:1,ask:'何を頼むか。',wait:'どこで見つかるか。',done:'その後の話。',reward:{gold:10,exp:10}};",
    );
    register(
      data + 'quests.js',
      'SUBS',
      id + ':q_' + id + ',',
      'import {quest as q_' + id + "} from './quests/" + id + ".js';\n",
    );
  } else if (type === 'building') {
    const file = 'generator/buildings/' + id + '.mjs';
    create(
      file,
      "import {Site} from '../kit.mjs';\nimport {Room} from '../rooms.mjs';\nimport {TOWN} from '../layout.mjs';\nimport {timber,ROOF} from '../timber.mjs';\nexport function build(w,MD){\nconst x=null,z=null;\nif(x===null||z===null)throw Error('建物の位置を決めてください " +
        id +
        "');\nconst s=new Site(w,x,TOWN.y,z,0);timber(s,{w:9,d:9,h:5,floors:1,infill:'calcite',frame:'dark_oak_log',roof:ROOF.teal,ridge:'x',seed:23});new Room(MD,s,'建物').spot('" +
        id +
        "_post',0,1,-4,'s');}",
    );
    change('generator/homes.mjs', s =>
      s.replace(
        'export function buildHomes(w, MD) {',
        'import {build as home_' +
          id +
          "} from './buildings/" +
          id +
          ".mjs';\nexport function buildHomes(w, MD) {\n home_" +
          id +
          '(w,MD);',
      ),
    );
  } else {
    const [file, name, value] = {
      item: ['items', 'ITEMS', "{name:'道具',price:30,stack:16,hp:0.2,flat:0,desc:'HPを20%回復'}"],
      enemy: [
        'enemies',
        'ENEMIES',
        "{name:'魔物',lv:1,region:'plains',hp:1,atk:1,box:[0.8,0.8],sp:0.22,drops:{gel:0.3},snd:'slime',note:'行動の手がかり。'}",
      ],
      boss: [
        'enemies',
        'BOSSES',
        "{name:'主',title:'二つ名',lv:6,dungeon:'forest',maxHp:1200,box:[1.8,3.6],scale:1,sp:0.24,snd:'wither',exp:120,gold:100}",
      ],
      dungeon: [
        'world',
        'DUNGEONS',
        "{name:'迷宮',lv:6,tint:'§a',waves:[[['wolf',2]],[['mushroom',3]],[['wolf',3]],[['treant',2]]]}",
      ],
    }[type];
    register(data + file + '.js', name, draft + id + ':' + value + ',');
  }
  for (const [f, s] of files) files.set(f, await format(s, { ...(await resolveConfig(f)), filepath: f }));
  return { files, original };
}

if (path.resolve(process.argv[1] ?? '') === path.resolve('tools/dev/add.mjs'))
  main(async () => {
    const {
      positionals: [type, id, ...extra],
      values,
    } = parseArgs({ allowPositionals: true, options: { 'dry-run': { type: 'boolean' } } });
    if (extra.length) throw Error('識別子は1つだけ指定してください');
    const { files, original } = await scaffold(type, id);
    for (const f of files.keys()) console.log(f);
    if (!values['dry-run']) {
      for (const [f, s] of original) if (fs.readFileSync(f, 'utf8') !== s) throw Error('編集が重なりました ' + f);
      for (const [f, s] of files)
        if (!original.has(f)) {
          fs.mkdirSync(path.dirname(f), { recursive: true });
          fs.writeFileSync(f, s, { flag: 'wx' });
        }
      for (const [f, s] of files) if (original.has(f)) write(f, s);
    }
    console.log(hint[type] + '。必要な編集を済ませたら、下書きの印を消して npm run verify');
  });
