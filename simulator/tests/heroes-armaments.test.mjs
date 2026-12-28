// Run: node --test tests/heroes-armaments.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../js/battle-engine.js');
const H = require('../js/heroes.js');

function blankStats() {
  return {
    typed: {
      inf: { atk: 0, def: 0, hp: 0 },
      rng: { atk: 0, def: 0, hp: 0 },
      cav: { atk: 0, def: 0, hp: 0 },
      siege: { atk: 0, def: 0, hp: 0 }
    },
    army: { atk: 0, def: 0, hp: 0 }
  };
}

function cavArmy(n) {
  const t = E.emptyTroops();
  t.cav[5] = n;
  return t;
}

function infArmy(n) {
  const t = E.emptyTroops();
  t.inf[5] = n;
  return t;
}

function survivingBattleInput() {
  return {
    attacker: { troops: cavArmy(1000000), formation: 'cav_phalanx', stats: blankStats() },
    defender: { troops: infArmy(2000000), formation: 'inf_phalanx', stats: { typed: { inf: { atk: 150, def: 150, hp: 150 } }, army: { atk: 0, def: 0, hp: 0 } }, infirmaryCapacity: 3000000 },
    params: { rounds: 14 }
  };
}

const BLOODRUSH = {
  name: '[Cavalry] Bloodrush Halberd',
  rating: 950,
  lines: [
    { stat: 'Cavalry ATK', pct: 6.44 },
    { stat: 'Cavalry ATK', pct: 6.48 },
    { stat: 'Cavalry Max HP', pct: 5.8 }
  ],
  totals: { 'Cavalry ATK': 12.92, 'Cavalry Max HP': 5.8 },
  summary: '[Cavalry] Bloodrush Halberd (950) · Cav ATK +12.92%, Cav HP +5.8%'
};

function scoutV1613Profile() {
  return {
    version: 1,
    stats: {
      typed: {
        inf: { atk: 561.56, def: 732.89, hp: 616.72 },
        rng: { atk: 956.81, def: 629.61, hp: 676.09 },
        cav: { atk: 1287.48, def: 654.67, hp: 848.63 },
        siege: { atk: 0, def: 0, hp: 0 }
      },
      army: { atk: 609.7, def: 541.7, hp: 864.16 }
    },
    heroes: [
      { id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 60, armament: BLOODRUSH },
      { id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60 },
      { id: 'child_of_light', name: 'Child of Light', type: 'cav', grade: 5, level: 60 }
    ]
  };
}

test('Scout v1.6.13 JSON import preserves Bloodrush duplicate Cav ATK rows and sums 6.44 + 6.48 = 12.92', () => {
  const profile = H.parseProfile(JSON.stringify(scoutV1613Profile()));
  assert.equal(profile.version, 1);
  assert.equal(profile.stats.typed.cav.atk, 1287.48);
  assert.equal(profile.stats.army.atk, 609.7);
  const lore = profile.heroes.find((h) => h.id === 'lore_weaver');
  assert.ok(lore);
  assert.equal(lore.armament.name, '[Cavalry] Bloodrush Halberd');
  assert.equal(lore.armament.rating, 950);
  assert.equal(lore.armament.lines.length, 3);
  assert.deepEqual(lore.armament.lines.map((l) => l.stat), ['Cavalry ATK', 'Cavalry ATK', 'Cavalry Max HP']);
  assert.equal(lore.armament.lines[0].pct, 6.44);
  assert.equal(lore.armament.lines[1].pct, 6.48);
  assert.equal(lore.armament.totals['Cavalry ATK'], 12.92);
  assert.equal(lore.armament.totals['Cavalry Max HP'], 5.8);
  const edited = H.normalizeArmament({ name: lore.armament.name, rating: lore.armament.rating, lines: lore.armament.lines.slice(1), summary: lore.armament.summary });
  assert.equal(edited.totals['Cavalry ATK'], 6.48);
  assert.match(edited.summary, /Cav ATK \+6\.48%/);
  assert.doesNotMatch(edited.summary, /12\.92/);
  const arm = H.heroArmamentBonuses(lore);
  assert.equal(arm.typed.cav.atk, 12.92);
  assert.equal(arm.typed.cav.hp, 5.8);
  assert.equal(arm.army.atk, 0);
});

test('Scout #profile= base64url URL import matches the JSON profile', () => {
  const json = JSON.stringify(scoutV1613Profile());
  const hash = H.profileToHash(JSON.parse(json));
  assert.match(hash, /^#profile=/);
  const fromHash = H.parseProfileHash(hash);
  const lore = fromHash.heroes.find((h) => h.id === 'lore_weaver');
  assert.equal(lore.armament.totals['Cavalry ATK'], 12.92);
  assert.equal(lore.armament.totals['Cavalry ATK'], 12.92);
  assert.equal(Math.round((lore.armament.lines[0].pct + lore.armament.lines[1].pct) * 100) / 100, 12.92);
  const fromLink = H.parseProfile('https://epicnerf.github.io/Onlylords-site/simulator/' + hash);
  assert.equal(fromLink.heroes[0].armament.totals['Cavalry Max HP'], 5.8);
});

test('legacy Scout profile without armament still imports and simulates', () => {
  const legacy = {
    version: 1,
    stats: blankStats(),
    heroes: [
      { id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 60 },
      { id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60 }
    ]
  };
  const profile = H.parseProfile(legacy);
  assert.equal(profile.heroes.length, 2);
  assert.equal(profile.heroes[0].armament, undefined);
  const skills = H.heroSkillBonuses(profile.heroes[0]);
  assert.equal(skills.army.atk, 20);
  assert.equal(skills.army.hp, 25);
  assert.equal(skills.army.def, 25);
  const input = survivingBattleInput();
  const withHero = H.simulateWithLineup(input, [profile.heroes[0]], { includeHeroSkills: true });
  const skillsOnly = H.applyLineupToStats(blankStats(), [profile.heroes[0]], { includeHeroSkills: true });
  assert.equal(skillsOnly.stats.army.atk, 20);
  assert.ok(withHero.defender.losses.total > 0);
});

test('non-combat Armament rows are kept for display and ignored in rally math', () => {
  const arm = H.normalizeArmament({
    name: 'Mixed piece',
    lines: [
      { stat: 'Cav ATK', pct: 4 },
      { stat: 'Training Speed', pct: 12 },
      { stat: 'Trap Max HP', pct: 8 },
      { stat: 'Army Travel Speed', pct: 5 },
      { stat: 'Army ATK', pct: 3 }
    ]
  });
  assert.equal(arm.lines.length, 5);
  const bon = H.bonusesFromTotals(arm.totals);
  assert.equal(bon.typed.cav.atk, 4);
  assert.equal(bon.army.atk, 3);
  assert.equal(bon.ignored.length, 3);
});

test('Army Armament stats apply to every troop type; typed stats stay on their type', () => {
  const applied = H.applyLineupToStats(blankStats(), [{
    id: 'lore_weaver', name: 'Lore Weaver', grade: 5, level: 60,
    armament: { name: 'Test', lines: [{ stat: 'Army ATK', pct: 5 }, { stat: 'Cavalry ATK', pct: 7 }, { stat: 'Infantry Max HP', pct: 2 }] }
  }], { includeHeroSkills: false });
  const eff = E.effectiveBonuses(applied.stats);
  assert.equal(eff.cav.atk, 12);
  assert.equal(eff.inf.atk, 5);
  assert.equal(eff.rng.atk, 5);
  assert.equal(eff.inf.hp, 2);
  assert.equal(eff.cav.hp, 0);
});

test("Nerf's mix-hero scenario: Gold Lore Weaver + two 10% Cav ATK beats traditional 30% Cav leaders", () => {
  const lore = H.normalizeHero({
    id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 60,
    armament: H.twoTenCavAtkArmament()
  });
  const guapo = H.normalizeHero({ id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60 });
  const child = H.normalizeHero({ id: 'child_of_light', name: 'Child of Light', type: 'cav', grade: 5, level: 60 });

  const loreSkills = H.heroSkillBonuses(lore);
  assert.equal(loreSkills.army.atk, 20);
  assert.equal(loreSkills.army.hp, 25);
  assert.equal(loreSkills.army.def, 25);
  assert.equal(lore.armament.lines.length, 2);
  assert.equal(lore.armament.totals['Cavalry ATK'], 20);

  const loreApplied = H.applyLineupToStats(blankStats(), [lore], { includeHeroSkills: true });
  const guapoApplied = H.applyLineupToStats(blankStats(), [guapo], { includeHeroSkills: true });
  const childApplied = H.applyLineupToStats(blankStats(), [child], { includeHeroSkills: true });
  const loreEff = E.effectiveBonuses(loreApplied.stats);
  const guapoEff = E.effectiveBonuses(guapoApplied.stats);
  const childEff = E.effectiveBonuses(childApplied.stats);
  assert.equal(loreEff.cav.atk, 40);
  assert.equal(guapoEff.cav.atk, 30);
  assert.equal(childEff.cav.atk, 30);
  assert.ok(loreEff.cav.atk > guapoEff.cav.atk);
  assert.ok(loreEff.cav.atk > childEff.cav.atk);

  const input = survivingBattleInput();
  const loreFight = H.simulateWithLineup(input, [lore], { includeHeroSkills: true });
  const guapoFight = H.simulateWithLineup(input, [guapo], { includeHeroSkills: true });
  const childFight = H.simulateWithLineup(input, [child], { includeHeroSkills: true });
  assert.equal(loreFight.endedBy, 'time');
  assert.equal(guapoFight.endedBy, 'time');
  assert.equal(childFight.endedBy, 'time');
  assert.ok(loreFight.defender.losses.total > guapoFight.defender.losses.total, 'Lore Weaver should kill more defenders than Don Guapo');
  assert.ok(loreFight.defender.losses.total > childFight.defender.losses.total, 'Lore Weaver should kill more defenders than Child of Light');
  assert.ok(loreFight.log[0].defenderKilled > guapoFight.log[0].defenderKilled);

  const roster = [
    lore,
    guapo,
    child,
    H.normalizeHero({ id: 'tracker', name: 'Tracker', type: 'rng', grade: 5, level: 60 }),
    H.normalizeHero({ id: 'scarlet_bolt', name: 'Scarlet Bolt', type: 'inf', grade: 5, level: 60 }),
    H.normalizeHero({ id: 'demon_slayer', name: 'Demon Slayer', type: 'inf', grade: 5, level: 60 }),
    H.normalizeHero({ id: 'snow_queen', name: 'Snow Queen', type: 'rng', grade: 5, level: 60 })
  ];
  const soloRanked = [lore, guapo, child].map((hero) => {
    const result = H.simulateWithLineup(input, [hero], { includeHeroSkills: true });
    return { id: hero.id, losses: result.defender.losses.total, cavAtk: result.effectiveAttacker.cav.atk };
  }).sort((a, b) => b.losses - a.losses || b.cavAtk - a.cavAtk);
  assert.equal(soloRanked[0].id, 'lore_weaver');

  const ranked = H.suggestLineups(roster, input, { includeHeroSkills: true });
  assert.ok(ranked.length > 1);
  assert.ok(ranked[0].ids.includes('lore_weaver'), 'best 5-hero lineup should include Lore Weaver');
  assert.equal(ranked[0].ids.includes('lore_weaver'), true);
});

test('backward compatibility: no selected heroes leaves battle math unchanged', () => {
  const input = survivingBattleInput();
  input.attacker.stats = {
    typed: { inf: { atk: 100, def: 100, hp: 100 }, rng: { atk: 100, def: 100, hp: 100 }, cav: { atk: 300, def: 200, hp: 200 }, siege: { atk: 0, def: 0, hp: 0 } },
    army: { atk: 50, def: 40, hp: 60 }
  };
  const baseline = E.simulate(input);
  const none = H.simulateWithLineup(input, [], { includeHeroSkills: true });
  assert.equal(none.defender.losses.total, baseline.defender.losses.total);
  assert.equal(none.attacker.losses.total, baseline.attacker.losses.total);
  assert.equal(none.verdict, baseline.verdict);
  assert.deepEqual(none.attacker.bonuses, baseline.attacker.bonuses);

  const applied = H.applyLineupToStats(input.attacker.stats, [], { includeHeroSkills: true });
  assert.deepEqual(applied.stats.typed.cav, H.normalizeStats(input.attacker.stats).typed.cav);
  assert.deepEqual(applied.stats.army, H.normalizeStats(input.attacker.stats).army);
});

test('Boost Info hero-skill toggle skips deployed skills and still adds Armaments', () => {
  const lore = H.normalizeHero({
    id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 60,
    armament: H.twoTenCavAtkArmament()
  });
  const withSkills = H.applyLineupToStats(blankStats(), [lore], { includeHeroSkills: true });
  const statsOnly = H.applyLineupToStats(blankStats(), [lore], { includeHeroSkills: false, boostInfoIncludesHeroSkills: true });
  assert.equal(E.effectiveBonuses(withSkills.stats).cav.atk, 40);
  assert.equal(E.effectiveBonuses(statsOnly.stats).cav.atk, 20);
  assert.equal(statsOnly.stats.army.atk, 0);
});

test('grade scales deployed skill percentages; gold Lore Weaver is 20/25/25', () => {
  const gold = H.heroSkillBonuses({ id: 'lore_weaver', grade: 5, level: 60 });
  const purple = H.heroSkillBonuses({ id: 'lore_weaver', grade: 4, level: 60 });
  assert.equal(gold.army.atk, 20);
  assert.equal(purple.army.atk, 8);
  assert.equal(purple.army.hp, 10);
  const guapo = H.heroSkillBonuses({ id: 'don_guapo', grade: 5, level: 60 });
  assert.equal(guapo.typed.cav.atk, 30);
});

test('lineup optimizer finishes a full roster quickly', () => {
  const roster = Object.keys(H.HERO_CATALOG).map((id) => H.normalizeHero({ id, grade: 5, level: 60 }));
  roster[0].armament = H.twoTenCavAtkArmament();
  const t0 = Date.now();
  const ranked = H.suggestLineups(roster, survivingBattleInput(), { includeHeroSkills: true });
  const ms = Date.now() - t0;
  assert.ok(ranked.length > 0);
  assert.ok(ranked[0].ids.length <= 5);
  assert.ok(ms < 2000, 'optimizer took ' + ms + 'ms');
});

const SCOUT_48 = [
  'barbarian', 'berserker', 'black_crow', 'bombin_goblin', 'boommeister', 'chaos_dragon',
  'child_of_light', 'chronicler', 'cursed_hunter', 'dark_follower', 'dark_magister', 'death_archer',
  'death_knight', 'demon_slayer', 'don_guapo', 'dream_witch', 'elementalist', 'ethereal_guide',
  'femme_fatale', 'grim_wolf', 'grove_guardian', 'incinerator', 'lore_weaver', 'mastercook',
  'night_raven', 'oath_keeper', 'petite_devil', 'prima_donna', 'prince_of_thieves', 'rose_knight',
  'sage_of_storms', 'scarlet_bolt', 'sea_squire', 'shade', 'shape_shifter', 'snail_princess',
  'snow_queen', 'songstress_of_the_sea', 'soul_forger', 'steambot', 'storm_fox', 'big_guy',
  'tracker', 'trickster', 'twilight_priestess', 'vengeful_centaur', 'watcher', 'witch_doll'
];

test('all 48 Scout LeadRosterStore hero IDs resolve in HERO_CATALOG', () => {
  assert.equal(SCOUT_48.length, 48);
  assert.deepEqual(H.SCOUT_HERO_IDS.slice().sort(), SCOUT_48.slice().sort());
  for (const id of SCOUT_48) {
    const cat = H.HERO_CATALOG[id];
    assert.ok(cat, id + ' missing from HERO_CATALOG');
    assert.equal(cat.id, id);
    const hero = H.normalizeHero({ id, grade: 5, level: 60 });
    assert.equal(hero.id, id);
    assert.equal(H.lookupCatalog(hero).id, id);
    const bonuses = H.heroSkillBonuses(hero);
    assert.ok(bonuses && bonuses.army && bonuses.typed);
  }
  const alias = H.normalizeHero({ id: 'the_big_guy', name: 'The Big Guy', grade: 5, level: 60 });
  assert.equal(alias.id, 'big_guy');
  assert.equal(H.heroSkillBonuses(alias).typed.inf.atk, 30);
  assert.equal(H.heroSkillBonuses(alias).typed.inf.def, 50);
});

test('P2P and 11K heroes use verified deployed skill tables, including special scales', () => {
  const gold = (id) => H.heroSkillBonuses({ id, grade: 5, level: 60 });
  const purple = (id) => H.heroSkillBonuses({ id, grade: 4, level: 60 });

  const berserker = gold('berserker');
  assert.equal(berserker.army.atk, 20);
  assert.equal(berserker.army.hp, 25);
  assert.equal(berserker.army.def, 25);
  assert.equal(H.HERO_CATALOG.berserker.type, 'inf');

  const boom = gold('boommeister');
  assert.equal(boom.army.atk, 0);
  assert.equal(boom.army.def, 0);
  assert.equal(boom.army.hp, 0);

  const cook = gold('mastercook');
  assert.equal(cook.typed.rng.hp, 50);
  assert.equal(cook.army.def, 25);
  assert.equal(cook.typed.rng.atk, 30);

  const chaos = gold('chaos_dragon');
  assert.equal(chaos.army.def, 30);
  assert.equal(chaos.army.atk, 25);
  assert.equal(purple('chaos_dragon').army.def, 12);
  assert.equal(purple('chaos_dragon').army.atk, 10);

  const magister = gold('dark_magister');
  assert.equal(magister.army.hp, 30);
  assert.equal(magister.typed.cav.atk, 60);
  assert.equal(magister.typed.rng.atk, 60);
  assert.equal(purple('dark_magister').army.hp, 12);
  assert.equal(purple('dark_magister').typed.cav.atk, 24);

  const shifter = gold('shape_shifter');
  assert.equal(shifter.army.hp, 30);
  assert.equal(shifter.typed.inf.atk, 60);
  assert.equal(shifter.typed.cav.atk, 60);

  const wolf = gold('grim_wolf');
  assert.equal(wolf.army.hp, 25);
  assert.equal(wolf.typed.inf.def, 50);
  assert.equal(wolf.typed.inf.atk, 30);

  const priestess = gold('twilight_priestess');
  assert.equal(priestess.typed.inf.hp, 50);
  assert.equal(priestess.typed.inf.def, 50);
  assert.equal(priestess.typed.inf.atk, 30);

  const barb = gold('barbarian');
  assert.equal(barb.typed.cav.hp, 50);
  assert.equal(barb.army.def, 25);
  assert.equal(barb.typed.cav.atk, 30);

  const ethereal = gold('ethereal_guide');
  assert.equal(ethereal.army.hp, 25);
  assert.equal(purple('ethereal_guide').army.hp, 12);
  assert.equal(ethereal.typed.rng.def, 50);
  assert.equal(ethereal.typed.rng.atk, 30);

  const watcher = gold('watcher');
  assert.equal(watcher.army.hp, 25);
  assert.equal(watcher.army.atk, 20);

  const song = gold('songstress_of_the_sea');
  assert.equal(song.army.atk, 20);
  assert.equal(song.army.hp, 25);
  assert.equal(song.army.def, 25);
});

test('audited catalog troop types and siege deployed skills match Lords Mobile', () => {
  assert.equal(H.HERO_CATALOG.scarlet_bolt.type, 'inf');
  assert.equal(H.heroSkillBonuses({ id: 'scarlet_bolt', grade: 5, level: 60 }).typed.inf.def, 50);
  assert.equal(H.HERO_CATALOG.night_raven.type, 'cav');
  assert.equal(H.heroSkillBonuses({ id: 'night_raven', grade: 5, level: 60 }).typed.cav.atk, 30);
  assert.equal(H.heroSkillBonuses({ id: 'sage_of_storms', grade: 5, level: 60 }).typed.cav.def, 50);

  const incinerator = H.heroSkillBonuses({ id: 'incinerator', grade: 5, level: 60 });
  assert.equal(incinerator.typed.siege.hp, 75);
  assert.equal(incinerator.typed.siege.atk, 50);
  const elementalist = H.heroSkillBonuses({ id: 'elementalist', grade: 5, level: 60 });
  assert.equal(elementalist.typed.siege.def, 75);
  assert.equal(elementalist.typed.siege.atk, 50);
  const prima = H.heroSkillBonuses({ id: 'prima_donna', grade: 5, level: 60 });
  assert.equal(prima.typed.siege.hp, 75);
  assert.equal(prima.typed.siege.def, 75);
  assert.equal(prima.typed.siege.atk, 50);
});

test('suggestLineups on a P2P/meta Cav roster ranks real leads above Don Guapo and Tracker', () => {
  const roster = [
    'dark_magister', 'shape_shifter', 'lore_weaver', 'berserker', 'barbarian', 'steambot',
    'chaos_dragon', 'rose_knight', 'don_guapo', 'tracker', 'child_of_light', 'snow_queen'
  ].map((id) => H.normalizeHero({ id, grade: 5, level: 60 }));
  const input = survivingBattleInput();
  const ranked = H.suggestLineups(roster, input, { includeHeroSkills: true });
  assert.ok(ranked.length > 1);
  const top = ranked[0];
  assert.ok(top.ids.includes('dark_magister') || top.ids.includes('shape_shifter') || top.ids.includes('lore_weaver'));
  assert.equal(top.ids.includes('tracker'), false, 'Tracker should not beat P2P Cav/mix leads');
  const guapoTracker = H.simulateWithLineup(input, [
    H.normalizeHero({ id: 'don_guapo', grade: 5, level: 60 }),
    H.normalizeHero({ id: 'tracker', grade: 5, level: 60 })
  ], { includeHeroSkills: true });
  const meta = H.simulateWithLineup(input, top.heroes, { includeHeroSkills: true });
  assert.ok(meta.defender.losses.total > guapoTracker.defender.losses.total);
  assert.ok(meta.effectiveAttacker.cav.atk > guapoTracker.effectiveAttacker.cav.atk);
});

test('Scout array Armament rows with label/value survive import and keep per-hero totals', () => {
  const profile = H.parseProfile({
    version: 1,
    stats: blankStats(),
    heroes: [
      { name: 'Lore Weaver', grade: 'gold', level: 60, armament: [{ label: 'Cav ATK', value: 12.5 }, { label: 'Cav Max HP', value: 5.8 }] },
      { id: 'don_guapo', name: 'Don Guapo', grade: 5, level: 60, armament: { name: 'Inf piece', lines: [{ label: 'Infantry ATK', value: 7.25 }] } },
      { id: 'child_of_light', name: 'Child of Light', grade: 5, level: 60, armaments: { totals: { 'Army ATK': 3, 'Cavalry DEF': 4 } } }
    ]
  });
  const lore = profile.heroes.find((h) => h.id === 'lore_weaver');
  const guapo = profile.heroes.find((h) => h.id === 'don_guapo');
  const child = profile.heroes.find((h) => h.id === 'child_of_light');
  assert.equal(lore.grade, 5);
  assert.equal(lore.armament.totals['Cav ATK'], 12.5);
  assert.equal(lore.armament.totals['Cav Max HP'], 5.8);
  assert.equal(H.heroArmamentBonuses(lore).typed.cav.atk, 12.5);
  assert.equal(H.heroArmamentBonuses(lore).typed.cav.hp, 5.8);
  assert.equal(H.heroArmamentBonuses(guapo).typed.inf.atk, 7.25);
  assert.equal(H.heroArmamentBonuses(child).army.atk, 3);
  assert.equal(H.heroArmamentBonuses(child).typed.cav.def, 4);
  assert.equal(H.heroSkillBonuses(lore).army.atk, 20);
});

test('BattleSimDll attacker stats use selected imported Armaments and skip hero skill percentages', () => {
  const profile = H.parseProfile(JSON.stringify({
    version: 1,
    stats: {
      typed: {
        inf: { atk: 100, def: 100, hp: 100 },
        rng: { atk: 100, def: 100, hp: 100 },
        cav: { atk: 200, def: 150, hp: 150 },
        siege: { atk: 0, def: 0, hp: 0 }
      },
      army: { atk: 50, def: 40, hp: 60 }
    },
    heroes: [
      { id: 'lore_weaver', name: 'Lore Weaver', grade: 5, level: 60, armament: BLOODRUSH },
      { id: 'don_guapo', name: 'Don Guapo', grade: 5, level: 60, armament: [{ label: 'Cavalry ATK', value: 8 }] },
      { id: 'tracker', name: 'Tracker', grade: 5, level: 60, armament: [{ label: 'Ranged ATK', value: 11 }] }
    ]
  }));
  const selected = H.lineupHeroes(profile.heroes, ['lore_weaver', 'don_guapo']);
  const dllStats = H.attackerStatsForBattleSim(profile.stats, selected);
  const jsStats = H.applyLineupToStats(profile.stats, selected, { includeHeroSkills: true }).stats;
  assert.equal(Math.round(dllStats.typed.cav.atk * 100) / 100, 220.92);
  assert.equal(Math.round(dllStats.typed.cav.hp * 100) / 100, 155.8);
  assert.equal(dllStats.typed.rng.atk, 100);
  assert.equal(dllStats.army.atk, 50);
  assert.equal(dllStats.army.hp, 60);
  assert.equal(jsStats.army.atk, 70);
  assert.equal(Math.round(jsStats.typed.cav.atk * 100) / 100, 250.92);

  const hashProfile = H.parseProfileHash(H.profileToHash({
    version: 1,
    stats: profile.stats,
    heroes: [
      { id: 'lore_weaver', grade: 5, armament: [{ label: 'Cav ATK', value: 12.5 }] },
      { id: 'don_guapo', grade: 5, armament: BLOODRUSH }
    ]
  }));
  const fromHash = H.attackerStatsForBattleSim(hashProfile.stats, H.lineupHeroes(hashProfile.heroes, ['lore_weaver']));
  assert.equal(Math.round(fromHash.typed.cav.atk * 100) / 100, 212.5);
  assert.equal(fromHash.typed.cav.hp, 150);

  const wrapped = H.parseProfile({
    ok: true,
    profile: {
      version: 1,
      stats: profile.stats,
      heroes: [{ id: 'lore_weaver', grade: 5, armament: [{ label: 'Cavalry ATK', value: 9.5 }] }]
    }
  });
  assert.equal(wrapped.heroes[0].armament.totals['Cavalry ATK'], 9.5);
});


test('hasBoostStats returns false for all-zero Scout stats and true when any war stat is set', () => {
  const zeroStats = H.parseBoostInfoStats({
    infAtk: 0, rngAtk: 0, cavAtk: 0, armyAtk: 0,
    armyHp: 0, infHp: 0, rngHp: 0, cavHp: 0,
    infDef: 0, rngDef: 0, cavDef: 0, armyDef: 0
  });
  assert.equal(H.hasBoostStats(zeroStats), false);
  const nonZero = H.parseBoostInfoStats({ cavAtk: 723.77 });
  assert.equal(H.hasBoostStats(nonZero), true);
  assert.equal(H.hasBoostStats(null), false);
});

test('heroArmamentStatus distinguishes combat, non-combat/Darknest-only, and missing armaments', () => {
  const combat = H.normalizeHero({
    id: 'barbarian', name: 'Barbarian', grade: 5, level: 0,
    armament: { name: '[Cavalry] Bloodrush Halberd', lines: [{ stat: 'Cavalry ATK', pct: 9.32 }, { stat: 'Cavalry ATK', pct: 9.62 }, { stat: 'Cavalry Max HP', pct: 8.52 }] }
  });
  const stCombat = H.heroArmamentStatus(combat);
  assert.equal(stCombat.state, 'combat');
  assert.equal(stCombat.combatTotal, 27.46);
  assert.ok(stCombat.summary.includes('Cav ATK +18.94%'));
  assert.ok(stCombat.summary.includes('Cav HP +8.52%'));

  const darknestOnly = H.normalizeHero({
    id: 'oath_keeper', name: 'Oath Keeper', grade: 5, level: 0,
    armament: { name: '[Infantry] Mightguard Shield', lines: [{ stat: 'Army ATK (Darknest)', pct: 0.82 }, { stat: 'Training Speed', pct: 2.5 }] }
  });
  const stDn = H.heroArmamentStatus(darknestOnly);
  assert.equal(stDn.state, 'non_combat');
  assert.equal(stDn.combatTotal, 0);
  assert.equal(stDn.ignoredCount, 2);

  const missing = H.normalizeHero({ id: 'berserker', name: 'Berserker', grade: 5, level: 60 });
  const stMiss = H.heroArmamentStatus(missing);
  assert.equal(stMiss.state, 'missing');
  assert.equal(stMiss.combatTotal, 0);
});

test('inspectProfile and selectDefaultLineup audit missing/zero fields and prefer combat armaments', () => {
  const profile = H.parseProfile({
    version: 1,
    stats: { infAtk: 0, rngAtk: 0, cavAtk: 0, armyAtk: 0, armyHp: 0, infHp: 0, rngHp: 0, cavHp: 0, infDef: 0, rngDef: 0, cavDef: 0, armyDef: 0 },
    heroes: [
      { id: 'berserker', name: 'Berserker', grade: 5, level: 60 },
      { id: 'black_crow', name: 'Black Crow', grade: 0, level: 0 },
      { id: 'boommeister', name: 'Boommeister', grade: 3, level: 0, armament: { name: 'Bow', lines: [{ stat: 'Training Speed', pct: 2.89 }] } },
      { id: 'barbarian', name: 'Barbarian', grade: 5, level: 0, armament: { name: 'Halberd', lines: [{ stat: 'Cavalry ATK', pct: 18.94 }] } },
      { id: 'lore_weaver', name: 'Lore Weaver', grade: 5, level: 60, armament: { name: 'Halberd', lines: [{ stat: 'Cavalry ATK', pct: 15.54 }, { stat: 'Cavalry Max HP', pct: 7.56 }] } },
      { id: 'watcher', name: 'Watcher', grade: 5, level: 0, armament: { name: 'Shield', lines: [{ stat: 'Cavalry ATK', pct: 18.52 }, { stat: 'Army ATK', pct: 6.52 }] } }
    ]
  });
  const audit = H.inspectProfile(profile);
  assert.equal(audit.heroCount, 6);
  assert.equal(audit.withArmamentCount, 4);
  assert.equal(audit.withCombatArmamentCount, 3);
  assert.deepEqual(audit.missingArmamentHeroes, ['Berserker', 'Black Crow']);
  assert.deepEqual(audit.nonCombatOnlyHeroes, ['Boommeister']);
  assert.deepEqual(audit.gradeZeroHeroes, ['Black Crow']);
  assert.equal(audit.hasBoostStats, false);

  const lineup = H.selectDefaultLineup(profile.heroes, []);
  // Top 3 must be Watcher (+25.04), Lore Weaver (+23.10), Barbarian (+18.94), then Boommeister (non-combat), then Berserker
  assert.deepEqual(lineup.slice(0, 3), ['watcher', 'lore_weaver', 'barbarian']);
  assert.equal(lineup[3], 'boommeister');
  assert.equal(lineup[4], 'berserker');
});


test('level 0 does not disable deployed hero skills and saved levels (including Soul Forger lv 6) are preserved', () => {
  const barb0 = H.normalizeHero({ id: 'barbarian', name: 'Barbarian', type: 'cav', grade: 5, level: 0 });
  const barb60 = H.normalizeHero({ id: 'barbarian', name: 'Barbarian', type: 'cav', grade: 5, level: 60 });
  assert.equal(barb0.level, 0, 'saved level 0 must not be rewritten');
  assert.equal(barb60.level, 60);
  assert.equal(H.heroSkillsActive(barb0), true);
  assert.deepEqual(H.heroSkillBonuses(barb0), H.heroSkillBonuses(barb60));
  assert.equal(H.heroSkillBonuses(barb0).typed.cav.atk, 30);
  assert.equal(H.heroSkillBonuses(barb0).typed.cav.hp, 50);
  assert.equal(H.heroSkillBonuses(barb0).army.def, 25);

  const sf6 = H.normalizeHero({ id: 'soul_forger', name: 'Soul Forger', type: 'inf', grade: 5, level: 6 });
  const sf0 = H.normalizeHero({ id: 'soul_forger', name: 'Soul Forger', type: 'inf', grade: 5, level: 0 });
  const sf60 = H.normalizeHero({ id: 'soul_forger', name: 'Soul Forger', type: 'inf', grade: 5, level: 60 });
  assert.equal(sf6.level, 6, 'Soul Forger level 6 must be preserved');
  assert.deepEqual(H.heroSkillBonuses(sf6), H.heroSkillBonuses(sf60));
  assert.deepEqual(H.heroSkillBonuses(sf6), H.heroSkillBonuses(sf0));
});

test('Don Guapo is excluded from wonder-fight suggestions even on a small roster, while still manually selectable', () => {
  const smallRoster = [
    H.normalizeHero({ id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60, armament: H.twoTenCavAtkArmament() }),
    H.normalizeHero({ id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'barbarian', name: 'Barbarian', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'steambot', name: 'Steambot', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'child_of_light', name: 'Child of Light', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'watcher', name: 'Watcher', type: 'inf', grade: 5, level: 0 })
  ];
  const input = survivingBattleInput();
  const wonderRanked = H.suggestLineups(smallRoster, input, { includeHeroSkills: true, mode: 'wonder' });
  assert.ok(wonderRanked.length > 0);
  for (const row of wonderRanked) {
    assert.ok(!row.ids.includes('don_guapo'), 'Don Guapo must never appear in wonder suggestions');
  }
  // Manual selection of Don Guapo still works
  const manual = H.lineupHeroes(smallRoster, ['don_guapo', 'lore_weaver', 'barbarian', 'steambot', 'child_of_light']);
  assert.equal(manual[0].id, 'don_guapo');
  const sim = H.simulateWithLineup(input, manual, { includeHeroSkills: true });
  assert.ok(sim.defender.losses.total > 0);
});

test('realistic filter excludes single-typed-skill, zero-skill, siege-only, and off-type heroes (e.g. Tracker in Cav blast)', () => {
  const cavInput = survivingBattleInput(); // pure Cav attacker
  const tracker = H.normalizeHero({ id: 'tracker', name: 'Tracker', type: 'rng', grade: 5, level: 60 });
  const trickster = H.normalizeHero({ id: 'trickster', name: 'Trickster', type: 'rng', grade: 5, level: 60 });
  const incinerator = H.normalizeHero({ id: 'incinerator', name: 'Incinerator', type: 'siege', grade: 5, level: 60 });
  const guapo = H.normalizeHero({ id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60 });
  const barb = H.normalizeHero({ id: 'barbarian', name: 'Barbarian', type: 'cav', grade: 5, level: 0 });

  assert.equal(H.isRealisticRallyHero(guapo, { mode: 'wonder', attackerTroops: cavInput.attacker.troops }), false);
  assert.equal(H.isRealisticRallyHero(guapo, { mode: 'campo', attackerTroops: cavInput.attacker.troops }), false);
  assert.equal(H.isRealisticRallyHero(tracker, { mode: 'campo', attackerTroops: cavInput.attacker.troops }), false);
  assert.equal(H.isRealisticRallyHero(trickster, { mode: 'campo', attackerTroops: cavInput.attacker.troops }), false);
  assert.equal(H.isRealisticRallyHero(incinerator, { mode: 'campo', attackerTroops: cavInput.attacker.troops }), false);
  assert.equal(H.isRealisticRallyHero(barb, { mode: 'wonder', attackerTroops: cavInput.attacker.troops }), true);

  const cavBlastTroops = E.emptyTroops();
  cavBlastTroops.cav[5] = 1425000;
  cavBlastTroops.cav[4] = 949990;
  cavBlastTroops.inf[1] = 5;
  cavBlastTroops.rng[1] = 5;
  assert.equal(H.isRealisticRallyHero(tracker, { mode: 'campo', attackerTroops: cavBlastTroops }), false, 'T1 ranged buffers must not make Tracker realistic on Cav blast');
});

test('saved grade 0 stays unknown and ranks as Common, matching live BattleSimDll', () => {
  const unknown = H.normalizeHero({ id: 'songstress_of_the_sea', name: 'Songstress of the Sea', grade: 0, level: 0 });
  const common = H.normalizeHero({ id: 'songstress_of_the_sea', name: 'Songstress of the Sea', grade: 1, level: 60 });
  const gold = H.normalizeHero({ id: 'songstress_of_the_sea', name: 'Songstress of the Sea', grade: 5, level: 60 });
  assert.equal(unknown.grade, 0);
  assert.equal(unknown.gradeUnknown, true);
  assert.equal(unknown.level, 0);
  assert.equal(H.heroSkillsActive(unknown), true);
  assert.deepEqual(H.heroSkillBonuses(unknown), H.heroSkillBonuses(common));
  assert.equal(H.heroSkillBonuses(unknown).army.atk, 1);
  assert.equal(H.heroSkillBonuses(gold).army.atk, 20);
  assert.equal(H.battleSimGrade(unknown), 1);
  assert.equal(H.battleSimGrade(gold), 5);
});

test('rankLineupsWithBattleSim evaluates realistic candidates through BattleSimDll and sorts by DLL outcome', async () => {
  const roster = [
    H.normalizeHero({ id: 'don_guapo', name: 'Don Guapo', type: 'cav', grade: 5, level: 60, armament: H.twoTenCavAtkArmament() }),
    H.normalizeHero({ id: 'barbarian', name: 'Barbarian', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'lore_weaver', name: 'Lore Weaver', type: 'cav', grade: 5, level: 60 }),
    H.normalizeHero({ id: 'steambot', name: 'Steambot', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'child_of_light', name: 'Child of Light', type: 'cav', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'watcher', name: 'Watcher', type: 'inf', grade: 5, level: 0 }),
    H.normalizeHero({ id: 'storm_fox', name: 'Storm Fox', type: 'cav', grade: 5, level: 0 })
  ];
  const calls = [];
  const mockSimClient = {
    async simulateRemote(simInput, simOpts) {
      calls.push({ mode: simOpts.mode, heroes: simOpts.attacker.heroes.map((h) => h.slug) });
      const hasWatcher = simOpts.attacker.heroes.some((h) => h.slug === 'watcher');
      return {
        result: {
          engine: 'BattleSimDll',
          isLordsSim: true,
          mode: simOpts.mode,
          seed: 1,
          winner: 'attacker',
          verdict: 'BURN',
          attacker: { losses: { total: hasWatcher ? 15000 : 18000 } },
          defender: { losses: { total: 2000000 } }
        }
      };
    }
  };
  const out = await H.rankLineupsWithBattleSim(
    roster,
    survivingBattleInput(),
    mockSimClient,
    { mode: 'wonder', seed: 1, attacker: { leader: true }, defender: { leader: true } },
    { includeHeroSkills: true, maxDllCandidates: 6 }
  );
  assert.equal(out.engine, 'BattleSimDll');
  assert.equal(out.mode, 'wonder');
  assert.equal(out.evaluatedCount, 6);
  assert.equal(calls.length, 6);
  for (const c of calls) {
    assert.equal(c.mode, 'wonder');
    assert.ok(!c.heroes.includes('don_guapo'), 'BattleSimDll must never be asked to rank Don Guapo in wonder mode');
  }
  assert.ok(out.ranked[0].ids.includes('watcher'), 'DLL ranking must pick the combo with lower DLL attacker losses');
  assert.equal(out.ranked[0].attackerLosses, 15000);
});

test('rankLineupsWithBattleSim pre-screens real combat heroes even when boostInfoIncludesHeroSkills is true', async () => {
  const roster = [
    { id: 'prima_donna', name: 'Prima Donna', grade: 5, level: 60 },
    { id: 'tracker', name: 'Tracker', grade: 5, level: 60 },
    { id: 'bombin_goblin', name: "Bombin' Goblin", grade: 5, level: 60 },
    { id: 'snow_queen', name: 'Snow Queen', grade: 5, level: 60 },
    { id: 'demon_slayer', name: 'Demon Slayer', grade: 5, level: 60 },
    { id: 'rose_knight', name: 'Rose Knight', grade: 5, level: 60 },
    { id: 'songstress_of_the_sea', name: 'Songstress of the Sea', grade: 5, level: 60 },
    { id: 'berserker', name: 'Berserker', grade: 5, level: 60 },
    { id: 'child_of_light', name: 'Child of Light', grade: 5, level: 60 },
    { id: 'barbarian', name: 'Barbarian', grade: 5, level: 60 },
    { id: 'lore_weaver', name: 'Lore Weaver', grade: 5, level: 60 },
    { id: 'storm_fox', name: 'Storm Fox', grade: 5, level: 60 }
  ];
  const input = {
    attacker: {
      troops: { inf: { 1: 0, 2: 0, 3: 0, 4: 4, 5: 0 }, rng: { 1: 0, 2: 0, 3: 0, 4: 4, 5: 0 }, cav: { 1: 0, 2: 0, 3: 0, 4: 800000, 5: 1200000 }, siege: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      formation: 'rng_phalanx',
      stats: { army: { atk: 400, def: 200, hp: 300 }, typed: { inf: { atk: 100, def: 100, hp: 100 }, rng: { atk: 100, def: 100, hp: 100 }, cav: { atk: 500, def: 100, hp: 100 }, siege: { atk: 0, def: 0, hp: 0 } } }
    },
    defender: {
      troops: { inf: { 1: 0, 2: 2000000, 3: 0, 4: 500000, 5: 0 }, rng: { 1: 0, 2: 2000000, 3: 0, 4: 500000, 5: 0 }, cav: { 1: 0, 2: 2000000, 3: 0, 4: 500000, 5: 0 }, siege: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
      formation: 'inf_phalanx',
      stats: { army: { atk: 300, def: 200, hp: 300 }, typed: { inf: { atk: 200, def: 100, hp: 100 }, rng: { atk: 200, def: 100, hp: 100 }, cav: { atk: 200, def: 100, hp: 100 }, siege: { atk: 0, def: 0, hp: 0 } } }
    }
  };
  let seenIncludeSkills = null;
  const seenCombos = [];
  const fakeClient = {
    async simulateRemote(simIn, opts) {
      seenIncludeSkills = opts.attacker.includeHeroSkills;
      const slugs = opts.attacker.heroes.map(h => h.slug);
      seenCombos.push(slugs);
      const cavCount = slugs.filter(s => ['rose_knight', 'songstress_of_the_sea', 'berserker', 'child_of_light', 'barbarian'].includes(s)).length;
      return {
        result: {
          winner: 'attacker',
          verdict: 'BURN',
          mode: opts.mode,
          seed: 1,
          attacker: { losses: { total: 500000 - cavCount * 10000 } },
          defender: { losses: { total: 2000000 + cavCount * 100000 } }
        }
      };
    }
  };
  const out = await H.rankLineupsWithBattleSim(
    roster,
    input,
    fakeClient,
    { mode: 'campo', attacker: { includeHeroSkills: false } },
    { includeHeroSkills: false, boostInfoIncludesHeroSkills: true, maxDllCandidates: 5 }
  );
  assert.equal(seenIncludeSkills, false, 'preserves caller includeHeroSkills=false on BattleSimDll calls');
  assert.ok(seenCombos.some(c => c.includes('rose_knight') && c.includes('child_of_light')), 'pre-screens Cav combat heroes rather than arbitrary roster order');
  assert.equal(out.ranked.length, 5);
});

test('HERO_CATALOG includes IGG deployed heroes Pegasus (Inf) and Stellina Unicorno (Cav)', () => {
  const peg = H.heroSkillBonuses({ id: 'pegasus', grade: 5 });
  assert.equal(peg.army.hp, 25);
  assert.equal(peg.typed.inf.def, 50);
  assert.equal(peg.typed.inf.atk, 30);
  const stel = H.heroSkillBonuses({ id: 'stellina_unicorno', grade: 5 });
  assert.equal(stel.army.def, 25);
  assert.equal(stel.typed.cav.hp, 50);
  assert.equal(stel.typed.cav.atk, 30);
});
