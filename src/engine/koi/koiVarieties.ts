import type { KoiGenes, KoiGroup, KoiPatternType, KoiRarity } from '../types';

/**
 * Koi varieties and the genes behind them.
 *
 * Each gene is stored as the number of copies (0, 1 or 2) a fish carries. The model is a playable simplification of
 * what breeders report and what crossing studies found: red/white/patched broods from Kohaku, Bekko black as a single
 * dominant gene, Utsuri black coming only from Utsuri parents, German scales as a recessive, and Koromo and Goshiki as
 * crosses with Asagi.
 */

export type Locus = keyof KoiGenes;

export const LOCI: Locus[] = ['red', 'yellow', 'bekko', 'utsuri', 'metal', 'net', 'bare', 'ginrin'];

export const LOCUS_LABEL: Record<Locus, string> = {
  red: 'Sắc đỏ',
  yellow: 'Sắc vàng',
  bekko: 'Đốm mực Bekko',
  utsuri: 'Mảng mực Utsuri',
  metal: 'Ánh kim',
  net: 'Lưới vảy Asagi',
  bare: 'Da trơn Doitsu',
  ginrin: 'Vảy bạc Ginrin',
};

export const GROUPS: Array<{ id: KoiGroup; label: string; note: string }> = [
  { id: 'gosanke', label: 'Gosanke', note: 'Ba dòng danh giá nhất' },
  { id: 'tancho', label: 'Tancho', note: 'Chỉ một chấm đỏ trên đầu' },
  { id: 'bekko', label: 'Bekko', note: 'Nền trơn, đốm mực nhỏ' },
  { id: 'utsurimono', label: 'Utsurimono', note: 'Mảng mực lớn ôm thân' },
  { id: 'asagi', label: 'Asagi & Shusui', note: 'Lưng xanh, bụng cam' },
  { id: 'koromo', label: 'Koromo & Goshiki', note: 'Mảng đỏ khoác lưới xanh' },
  { id: 'hikariMuji', label: 'Hikari Muji', note: 'Ánh kim một màu' },
  { id: 'hikariMoyo', label: 'Hikari Moyo', note: 'Ánh kim có hoa văn' },
  { id: 'hikariUtsuri', label: 'Hikari Utsuri', note: 'Ánh kim với mảng mực' },
  { id: 'kawarimono', label: 'Kawarimono', note: 'Các giống độc đáo khác' },
];

export interface KoiBreedInfo {
  type: KoiPatternType;
  label: string;
  jpName: string;
  group: KoiGroup;
  description: string;
  baseRarity: KoiRarity;
  /** The genes that make this variety; genes left out are 0. */
  genes: Partial<KoiGenes>;
  /** A pair of parents that can produce it. */
  recipe: [KoiPatternType, KoiPatternType];
}

const breed = (
  type: KoiPatternType,
  label: string,
  jpName: string,
  group: KoiGroup,
  baseRarity: KoiRarity,
  genes: Partial<KoiGenes>,
  recipe: [KoiPatternType, KoiPatternType],
  description: string,
): KoiBreedInfo => ({ type, label, jpName, group, description, baseRarity, genes, recipe });

const LIST: KoiBreedInfo[] = [
  breed('kohaku', 'Kohaku', '紅白', 'gosanke', 'common', { red: 1 }, ['shiroMuji', 'benigoi'], 'Thân trắng, mảng đỏ son. Giống nền tảng của mọi cuộc lai.'),
  breed('sanke', 'Taisho Sanke', '大正三色', 'gosanke', 'common', { red: 1, bekko: 1 }, ['kohaku', 'shiroBekko'], 'Kohaku điểm thêm đốm mực nhỏ trên lưng, đầu không có mực.'),
  breed('showa', 'Showa Sanshoku', '昭和三色', 'gosanke', 'rare', { red: 1, utsuri: 1 }, ['kohaku', 'kiUtsuri'], 'Mảng mực lớn ôm cả đầu và thân, xen đỏ và trắng.'),

  breed('tancho', 'Tancho', '丹頂', 'tancho', 'rare', { red: 1 }, ['kohaku', 'kohaku'], 'Một chấm đỏ tròn trên đầu, thân trắng. Dễ ra hơn khi bố mẹ ít sắc đỏ.'),
  breed('tanchoSanke', 'Tancho Sanke', '丹頂三色', 'tancho', 'epic', { red: 1, bekko: 1 }, ['tancho', 'sanke'], 'Chấm đỏ trên đầu, lưng điểm đốm mực.'),
  breed('tanchoShowa', 'Tancho Showa', '丹頂昭和', 'tancho', 'epic', { red: 1, utsuri: 1 }, ['tancho', 'showa'], 'Chấm đỏ nổi giữa những mảng mực lớn.'),

  breed('shiroBekko', 'Shiro Bekko', '白別甲', 'bekko', 'common', { bekko: 1 }, ['sanke', 'sanke'], 'Trắng tinh với vài đốm mực dọc lưng.'),
  breed('akaBekko', 'Aka Bekko', '赤別甲', 'bekko', 'common', { red: 2, bekko: 1 }, ['sanke', 'benigoi'], 'Đỏ toàn thân, đốm mực dọc lưng.'),
  breed('kiBekko', 'Ki Bekko', '黄別甲', 'bekko', 'rare', { red: 2, yellow: 2, bekko: 1 }, ['akaBekko', 'kigoi'], 'Vàng chanh, đốm mực dọc lưng. Ngày nay rất ít gặp.'),

  breed('utsuri', 'Shiro Utsuri', '白写り', 'utsurimono', 'rare', { utsuri: 1 }, ['showa', 'showa'], 'Trắng và đen như tranh thuỷ mặc. Cùng gốc với Showa, chỉ thiếu sắc đỏ.'),
  breed('hiUtsuri', 'Hi Utsuri', '緋写り', 'utsurimono', 'rare', { red: 2, utsuri: 1 }, ['showa', 'benigoi'], 'Mảng mực lớn trên nền đỏ rực.'),
  breed('kiUtsuri', 'Ki Utsuri', '黄写り', 'utsurimono', 'epic', { red: 2, yellow: 2, utsuri: 1 }, ['hiUtsuri', 'kigoi'], 'Mảng mực trên nền vàng, dạng Utsuri cổ nhất.'),

  breed('asagi', 'Asagi', '浅黄', 'asagi', 'rare', { net: 2 }, ['koromo', 'asagi'], 'Lưng xanh lơ với lưới vảy đều, bụng và má cam.'),
  breed('shusui', 'Shusui', '秋翠', 'asagi', 'epic', { net: 2, bare: 2 }, ['asagi', 'asagi'], 'Asagi da trơn, chỉ còn hàng vảy gương chạy dọc sống lưng.'),

  breed('koromo', 'Ai Goromo', '藍衣', 'koromo', 'rare', { red: 1, net: 1 }, ['kohaku', 'asagi'], 'Kohaku có viền vảy xanh chàm phủ lên mảng đỏ.'),
  breed('goshiki', 'Goshiki', '五色', 'koromo', 'epic', { red: 1, bekko: 1, net: 1 }, ['sanke', 'asagi'], 'Năm sắc: mảng đỏ nổi trên nền lưới xanh xám.'),
  breed('showaKoromo', 'Koromo Showa', '衣昭和', 'koromo', 'epic', { red: 1, utsuri: 1, net: 1 }, ['showa', 'asagi'], 'Showa với mảng đỏ khoác lưới chàm.'),

  breed('ogon', 'Yamabuki Ogon', '山吹黄金', 'hikariMuji', 'rare', { red: 2, yellow: 2, metal: 1 }, ['orenji', 'kigoi'], 'Vàng kim toàn thân, sáng bóng từ đầu tới đuôi.'),
  breed('platinum', 'Platinum Ogon', '白金黄金', 'hikariMuji', 'rare', { metal: 1 }, ['sakuraOgon', 'shiroMuji'], 'Trắng bạch kim không tì vết.'),
  breed('orenji', 'Orenji Ogon', '橙黄金', 'hikariMuji', 'rare', { red: 2, metal: 1 }, ['ogon', 'benigoi'], 'Cam ánh kim toàn thân.'),
  breed('kinMatsuba', 'Kin Matsuba', '金松葉', 'hikariMuji', 'epic', { red: 2, yellow: 2, metal: 1, net: 1 }, ['ogon', 'chagoi'], 'Vàng kim, tâm vảy sẫm như quả thông.'),
  breed('ginMatsuba', 'Gin Matsuba', '銀松葉', 'hikariMuji', 'epic', { metal: 1, net: 1 }, ['platinum', 'asagi'], 'Bạch kim với vảy sẫm như quả thông.'),

  breed('hariwake', 'Yamabuki Hariwake', '山吹張分', 'hikariMoyo', 'epic', { red: 1, yellow: 2, metal: 1 }, ['ogon', 'platinum'], 'Mảng vàng kim trên nền bạch kim.'),
  breed('sakuraOgon', 'Sakura Ogon', '桜黄金', 'hikariMoyo', 'rare', { red: 1, metal: 1 }, ['kohaku', 'platinum'], 'Kohaku phủ ánh kim.'),
  breed('yamato', 'Yamato Nishiki', '大和錦', 'hikariMoyo', 'epic', { red: 1, bekko: 1, metal: 1 }, ['sanke', 'platinum'], 'Sanke phủ ánh kim.'),
  breed('kujaku', 'Kujaku', '孔雀', 'hikariMoyo', 'legendary', { red: 1, metal: 1, net: 1 }, ['sakuraOgon', 'asagi'], 'Con công: nền bạch kim, mảng cam, lưới vảy thông phủ khắp thân.'),
  breed('ginBekko', 'Gin Bekko', '銀別甲', 'hikariMoyo', 'rare', { bekko: 1, metal: 1 }, ['shiroBekko', 'platinum'], 'Shiro Bekko phủ ánh bạch kim.'),

  breed('kinShowa', 'Kin Showa', '金昭和', 'hikariUtsuri', 'legendary', { red: 1, utsuri: 1, metal: 1 }, ['showa', 'platinum'], 'Showa phủ ánh kim.'),
  breed('ginShiro', 'Gin Shiro', '銀白写り', 'hikariUtsuri', 'epic', { utsuri: 1, metal: 1 }, ['utsuri', 'platinum'], 'Shiro Utsuri phủ ánh bạch kim.'),
  breed('kinKiUtsuri', 'Kin Ki Utsuri', '金黄写り', 'hikariUtsuri', 'legendary', { red: 2, yellow: 2, utsuri: 1, metal: 1 }, ['kiUtsuri', 'ogon'], 'Vàng kim với mảng mực đậm.'),

  breed('shiroMuji', 'Shiro Muji', '白無地', 'kawarimono', 'common', {}, ['kohaku', 'kohaku'], 'Trắng trơn. Giản dị nhưng rất hữu ích khi lai.'),
  breed('benigoi', 'Benigoi', '紅鯉', 'kawarimono', 'common', { red: 2 }, ['kohaku', 'kohaku'], 'Đỏ trơn toàn thân.'),
  breed('kigoi', 'Kigoi', '黄鯉', 'kawarimono', 'rare', { red: 2, yellow: 2 }, ['kiKohaku', 'kiKohaku'], 'Vàng chanh toàn thân.'),
  breed('kiKohaku', 'Ki Kohaku', '黄白', 'kawarimono', 'rare', { red: 1, yellow: 2 }, ['kigoi', 'shiroMuji'], 'Kohaku với mảng vàng thay cho đỏ.'),
  breed('chagoi', 'Chagoi', '茶鯉', 'kawarimono', 'common', { red: 2, net: 1 }, ['benigoi', 'koromo'], 'Màu trà ấm, nổi tiếng hiền và quấn người.'),
  breed('soragoi', 'Soragoi', '空鯉', 'kawarimono', 'common', { net: 1 }, ['shiroMuji', 'asagi'], 'Xám xanh màu trời.'),
  breed('ochiba', 'Ochiba Shigure', '落葉時雨', 'kawarimono', 'epic', { red: 1, yellow: 2, net: 1 }, ['kiKohaku', 'asagi'], 'Lá thu rơi trên mặt nước: mảng nâu đồng trên nền xám xanh.'),
  breed('kumonryu', 'Kumonryu', '九紋竜', 'kawarimono', 'epic', { utsuri: 1, bare: 2 }, ['utsuri', 'shusui'], 'Rồng chín vằn: da trơn, mực cuộn như mây.'),
  breed('beniKumonryu', 'Beni Kumonryu', '紅九紋竜', 'kawarimono', 'legendary', { red: 1, utsuri: 1, bare: 2 }, ['kumonryu', 'showa'], 'Kumonryu có thêm sắc đỏ.'),
  breed('kikokuryu', 'Kikokuryu', '輝黒竜', 'kawarimono', 'legendary', { utsuri: 1, metal: 1, bare: 2 }, ['kumonryu', 'ginShiro'], 'Kumonryu phủ ánh bạch kim.'),
  breed('kinKikokuryu', 'Kin Kikokuryu', '金輝黒竜', 'kawarimono', 'legendary', { red: 1, utsuri: 1, metal: 1, bare: 2 }, ['kikokuryu', 'beniKumonryu'], 'Đỉnh cao lai tạo: ánh kim, mực cuộn và sắc đỏ trên da trơn.'),
  breed('karasu', 'Karasugoi', '烏鯉', 'kawarimono', 'rare', { utsuri: 1, net: 2 }, ['showaKoromo', 'asagi'], 'Đen tuyền như quạ.'),
];

export const KOI_BREEDS = Object.fromEntries(LIST.map((b) => [b.type, b])) as Record<KoiPatternType, KoiBreedInfo>;

export const ALL_PATTERN_TYPES: KoiPatternType[] = LIST.map((b) => b.type);

/** The variety a set of genes shows. A Tancho has its red gathered into one spot on the head. */
export function classify(genes: KoiGenes, tancho = false): KoiPatternType {
  const { red, net } = genes;
  const yellow = genes.yellow === 2;
  const bare = genes.bare === 2;
  const metal = genes.metal > 0;

  if (genes.utsuri > 0) {
    if (net === 2) return 'karasu';
    if (bare && metal) return red ? 'kinKikokuryu' : 'kikokuryu';
    if (bare) return red ? 'beniKumonryu' : 'kumonryu';
    if (metal) return !red ? 'ginShiro' : red === 1 && !yellow ? 'kinShowa' : 'kinKiUtsuri';
    if (!red) return 'utsuri';
    if (yellow) return 'kiUtsuri';
    if (red === 2) return 'hiUtsuri';
    if (net === 1) return 'showaKoromo';
    return tancho ? 'tanchoShowa' : 'showa';
  }
  if (metal) {
    if (net) return !red ? 'ginMatsuba' : red === 1 ? 'kujaku' : 'kinMatsuba';
    if (genes.bekko) return red ? 'yamato' : 'ginBekko';
    if (!red) return 'platinum';
    if (red === 1) return yellow ? 'hariwake' : 'sakuraOgon';
    return yellow ? 'ogon' : 'orenji';
  }
  if (net === 2) return bare ? 'shusui' : 'asagi';
  if (genes.bekko) {
    if (!red) return 'shiroBekko';
    if (net === 1) return 'goshiki';
    if (yellow) return 'kiBekko';
    if (red === 2) return 'akaBekko';
    return tancho ? 'tanchoSanke' : 'sanke';
  }
  if (net === 1) return !red ? 'soragoi' : red === 2 ? 'chagoi' : yellow ? 'ochiba' : 'koromo';
  if (!red) return 'shiroMuji';
  if (red === 2) return yellow ? 'kigoi' : 'benigoi';
  if (yellow) return 'kiKohaku';
  return tancho ? 'tancho' : 'kohaku';
}

export function genesOf(type: KoiPatternType): KoiGenes {
  return { red: 0, yellow: 0, bekko: 0, utsuri: 0, metal: 0, net: 0, bare: 0, ginrin: 0, ...KOI_BREEDS[type].genes };
}

const NAMED_BARE = new Set<KoiPatternType>(['shusui', 'kumonryu', 'beniKumonryu', 'kikokuryu', 'kinKikokuryu']);

/** Full show name, such as "Doitsu Ginrin Kohaku". */
export function varietyName(genome: { patternType: KoiPatternType; genes: KoiGenes }): string {
  const { patternType, genes } = genome;
  const parts = [KOI_BREEDS[patternType].label];
  if (genes.ginrin > 0) parts.unshift('Ginrin');
  if (genes.bare === 2 && !NAMED_BARE.has(patternType)) parts.unshift('Doitsu');
  return parts.join(' ');
}

/** How to breed a variety, for the Koi Dex. */
export function recipeHint(type: KoiPatternType): string {
  const { recipe, genes } = KOI_BREEDS[type];
  const pair = recipe.map((p) => KOI_BREEDS[p].label).join(' × ');
  // A recessive the parents do not show has to be carried unseen by both.
  const hidden = (['yellow', 'bare'] as Locus[]).filter((l) => genes[l] === 2 && recipe.some((p) => !genesOf(p)[l]));
  return hidden.length ? `${pair}, cần gen ẩn ${hidden.map((l) => LOCUS_LABEL[l].toLowerCase()).join(' và ')}` : pair;
}

/** Genes a fish carries without showing them, which can surface in its young. */
export function hiddenGenes(genes: KoiGenes): Locus[] {
  return (['yellow', 'bare'] as Locus[]).filter((l) => genes[l] === 1);
}
