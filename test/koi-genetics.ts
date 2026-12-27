/** Checks the breeding rules: `npm run test:koi`. */
import { breedClutch, breedGenome, previewBreedingOdds } from '../src/engine/koi/koiBreeding';
import {
  ADULT, FULL_GROWN, generateRandomGenome, growByMeal, growByTime, koiLength, koiScore, makeGenome, upgradeKoiRecord,
} from '../src/engine/koi/koiGenetics';
import { ALL_PATTERN_TYPES, classify, genesOf, KOI_BREEDS } from '../src/engine/koi/koiVarieties';
import type { KoiGenome, KoiPatternType, KoiRecord } from '../src/engine/types';

let failed = 0;
const check = (name: string, ok: boolean, note: unknown = '') => {
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
};
const fish = (genome: KoiGenome): KoiRecord => ({ id: 'x', name: 'x', genome, growth: 1, bornAt: 0, mealsEaten: 0 });

const wrong = ALL_PATTERN_TYPES.filter((t) => classify(genesOf(t), KOI_BREEDS[t].group === 'tancho') !== t);
check('every variety is what its genes show', wrong.length === 0, wrong.length ? wrong : ALL_PATTERN_TYPES.length);

// The hint in the Koi Dex must be able to work, at least from parents carrying a hidden gene.
const carriers = (type: KoiPatternType) =>
  [0, 1].flatMap((yellow) =>
    [0, 1].map((bare) => {
      const genes = genesOf(type);
      if (yellow && !genes.yellow) genes.yellow = 1;
      if (bare && !genes.bare) genes.bare = 1;
      return fish({ ...generateRandomGenome(type, 5), genes });
    }),
  );
const hints = ALL_PATTERN_TYPES.map((type) => {
  const [a, b] = KOI_BREEDS[type].recipe;
  const chance = (x: KoiRecord, y: KoiRecord) =>
    previewBreedingOdds(x, y).varieties.find((v) => v.type === type)?.chance ?? 0;
  const plain = chance(carriers(a)[0], carriers(b)[0]);
  const best = Math.max(...carriers(a).flatMap((x) => carriers(b).map((y) => chance(x, y))));
  return { type, plain, best };
});
check('every hint can work', hints.every((h) => h.best > 0), hints.filter((h) => h.best === 0).map((h) => h.type));
console.log(
  '     only with hidden genes:',
  hints.filter((h) => h.plain === 0 && h.best > 0).map((h) => `${h.type} ${(h.best * 100).toFixed(1)}%`).join(', '),
);

// Odds shown to the player against what really hatches.
for (const [a, b] of [['kohaku', 'asagi'], ['showa', 'platinum'], ['sanke', 'sanke'], ['tancho', 'kohaku']] as const) {
  const [x, y] = [fish(generateRandomGenome(a, 11)), fish(generateRandomGenome(b, 12))];
  const odds = previewBreedingOdds(x, y).varieties;
  const n = 6000;
  const count = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const t = breedGenome(x.genome, y.genome).patternType;
    count.set(t, (count.get(t) ?? 0) + 1);
  }
  const gap = Math.max(...odds.map((o) => Math.abs(o.chance - (count.get(o.type) ?? 0) / n)));
  const total = odds.reduce((s, o) => s + o.chance, 0);
  const top = odds.slice(0, 4).map((o) => `${o.type} ${Math.round(o.chance * 100)}%`).join(', ');
  check(`${a} x ${b}: odds hold`, gap < 0.04 && Math.abs(total - 1) < 1e-9, `${top}; largest gap ${(gap * 100).toFixed(1)}%`);
}

// Keeping the best of each clutch must make better fish.
const runs = Array.from({ length: 40 }, () => {
  let pair = [fish(generateRandomGenome('kohaku')), fish(generateRandomGenome('kohaku'))];
  return Array.from({ length: 9 }, () => {
    const score = (koiScore(pair[0].genome) + koiScore(pair[1].genome)) / 2;
    pair = pair.map(
      () => breedClutch(pair[0], pair[1]).sort((p, q) => koiScore(q.genome) - koiScore(p.genome))[0],
    );
    return score;
  });
});
const byGeneration = runs[0].map((_, g) => Math.round(runs.reduce((s, r) => s + r[g], 0) / runs.length));
check('selection improves the line', byGeneration[8] > byGeneration[0] + 20, byGeneration.join(' '));

// Ponds saved before genes existed.
const oldGenome = {
  baseColor: 1, secondaryColor: 2, accentColor: 3, patternType: 'ogon',
  spotSeed: 42, metallicSheen: 0.9, finLength: 1.2, rarity: 'epic',
};
const old = fish(oldGenome as unknown as KoiGenome);
const up = upgradeKoiRecord(old);
check(
  'old fish keep variety, fins and rarity',
  up.genome.patternType === 'ogon' && up.genome.finLength === 1.2 && ['epic', 'legendary'].includes(up.genome.rarity),
);
check('upgrade is stable', upgradeKoiRecord(up) === up && JSON.stringify(upgradeKoiRecord(old)) === JSON.stringify(up));

// Adults keep growing, slower than the young and slower still with age, and time away counts like time spent here.
const DAY = 86_400_000;
const days = [0, 1, 7, 30, 365].map((d) => growByTime(ADULT, d * DAY));
check('adults grow on, ever more slowly', days.every((g, i) => i === 0 || (g > days[i - 1] && g <= FULL_GROWN)),
  days.map((g) => `${koiLength({ ...up, growth: g })} cm`).join(' '));
check('young grow faster than adults on food', growByMeal(0.4) - 0.4 > 4 * (growByMeal(ADULT) - ADULT) && growByMeal(1.7) > 1.7);
check('young do not grow unfed', growByTime(0.5, 30 * DAY) === 0.5);
let stepped = ADULT;
for (let i = 0; i < 720; i++) stepped = growByTime(stepped, DAY / 720);
check('many short visits equal one long one', Math.abs(stepped - days[1]) < 1e-9);
check('a clock set back does no harm', growByTime(1, -DAY) === 1);

const t0 = performance.now();
for (let i = 0; i < 200; i++) makeGenome(genesOf('sanke'), up.genome.traits, false, i, 1);
console.log(`     judging a fish takes ${((performance.now() - t0) / 200).toFixed(2)} ms`);

if (failed) throw new Error(`${failed} failed`);
