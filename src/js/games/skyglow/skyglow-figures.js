// The drawings the groups turn into: one stroke path each on a 100x100 square, and the four places on
// it where the group's stars end up. figuresFor() picks them from the groups' names, so puzzles need no
// drawing of their own (a group may name one: { name, words, figure: 'fish' }).

export const FIGURES = {
    crown: ['M15 75L10 30L32 52L50 20L68 52L90 30L85 75ZM15 86H85', [[10, 30], [50, 20], [90, 30], [50, 75]]],
    bird: ['M8 38Q28 18 46 46Q60 14 92 16Q82 44 62 56L78 70L58 66Q40 74 30 60L12 62L26 52Q14 48 8 38Z', [[8, 38], [92, 16], [78, 70], [12, 62]]],
    boat: ['M12 66H88L76 86H24ZM48 66V10M48 14L82 58H48M44 20L18 58H44', [[48, 10], [82, 58], [18, 58], [76, 86]]],
    harp: ['M28 88L24 18Q40 6 52 20Q66 34 84 22Q86 56 44 88ZM36 16V88M46 17V86M56 25V78M66 28V68', [[24, 18], [84, 22], [28, 88], [66, 68]]],
    tree: ['M50 6L74 38H62L84 66H56V90H44V66H16L38 38H26Z', [[50, 6], [84, 66], [16, 66], [50, 90]]],
    hammer: ['M20 18H66Q80 18 86 34H66V40H20ZM38 40V90H50V40', [[20, 18], [86, 34], [44, 90], [66, 18]]],
    cup: ['M18 34H72V62Q72 84 45 84Q18 84 18 62ZM72 42Q92 42 90 56Q88 68 71 68M34 24Q28 16 36 8M54 24Q48 16 56 8', [[18, 34], [72, 34], [90, 56], [45, 84]]],
    fish: ['M8 50Q34 18 66 44L90 24V76L66 56Q34 82 8 50ZM52 40Q44 50 52 60M24 46V47', [[8, 50], [90, 24], [90, 76], [37, 32]]],
    brush: ['M84 10L92 18L54 62L42 50ZM42 50L54 62Q50 84 14 88Q28 78 26 66Q30 50 42 50Z', [[88, 14], [54, 62], [42, 50], [14, 88]]],
    leaf: ['M14 88Q8 26 86 12Q92 78 28 76M14 88L66 34M34 68V46M46 55H66', [[86, 12], [14, 88], [28, 76], [20, 44]]],
    shoe: ['M14 24H42V46Q56 58 80 60Q92 64 90 80H14ZM14 70H90M42 46L34 52M52 53L45 60', [[14, 24], [42, 24], [90, 74], [14, 80]]],
    note: ['M36 76V20L82 10V66M36 34L82 24M36 76Q34 88 20 86Q10 80 20 70Q30 66 36 76M82 66Q80 78 66 76Q56 70 66 60Q76 56 82 66', [[36, 20], [82, 10], [16, 78], [82, 66]]],
    apple: ['M50 32Q28 18 16 40Q10 70 36 90Q50 84 64 90Q90 70 84 40Q72 18 50 32ZM50 32Q50 18 58 8M58 16Q74 4 82 14Q72 26 58 16', [[58, 8], [84, 44], [16, 44], [50, 87]]],
    clock: ['M50 10A40 40 0 1 1 49.900 10ZM50 26V50L68 62', [[50, 10], [90, 50], [50, 90], [10, 50]]],
    star: ['M50 8L62 38L94 40L69 60L78 92L50 74L22 92L31 60L6 40L38 38Z', [[50, 8], [94, 40], [78, 92], [6, 40]]],
    moon: ['M62 10Q20 16 20 52Q24 88 66 90Q84 88 90 74Q50 78 48 44Q48 22 62 10ZM74 26V38M68 32H80', [[62, 10], [90, 74], [66, 90], [20, 52]]],
    comet: ['M72 14L77 26L90 27L80 36L83 48L72 41L61 48L64 36L54 27L67 26ZM54 40L12 74M62 54L30 88M44 34L16 54', [[72, 14], [90, 27], [30, 88], [12, 74]]],
    rocket: ['M50 6Q72 28 68 64H32Q28 28 50 6ZM32 48L16 72L32 68M68 48L84 72L68 68M42 64L50 90L58 64M50 32A7 7 0 1 1 49.900 32Z', [[50, 6], [84, 72], [50, 90], [16, 72]]],
    planet: ['M50 24A26 26 0 1 1 49.900 24ZM27 62Q4 74 10 82Q24 88 60 66Q94 42 90 30Q84 24 70 34', [[50, 24], [90, 30], [50, 76], [10, 82]]],
    kite: ['M54 6L84 38L46 68L22 30ZM54 6L46 68M22 30L84 38M46 68Q34 74 40 82Q46 88 30 94', [[54, 6], [84, 38], [46, 68], [22, 30]]],
    key: ['M28 14A18 18 0 1 1 27.900 14ZM41 45L86 90M70 74L82 62M58 62L68 52', [[28, 14], [10, 32], [82, 62], [86, 90]]],
    book: ['M50 26Q30 12 8 20V78Q30 70 50 84Q70 70 92 78V20Q70 12 50 26ZM50 26V84M20 36Q30 34 38 38M20 50Q30 48 38 52M62 38Q70 34 80 36M62 52Q70 48 80 50', [[8, 20], [92, 20], [92, 78], [8, 78]]],
    house: ['M8 48L50 12L92 48M20 40V88H80V40M42 88V60H58V88M66 24V14H76V33', [[50, 12], [92, 48], [80, 88], [8, 48]]],
    cloud: ['M26 56Q8 54 10 38Q14 24 30 26Q38 8 58 14Q72 18 72 32Q92 32 90 48Q86 58 74 56ZM30 68L24 84M50 68L44 90M70 68L64 84', [[58, 14], [90, 48], [44, 90], [10, 38]]],
    cat: ['M16 14L38 28H62L84 14L86 56Q78 86 50 88Q22 86 14 56ZM34 48V56M66 48V56M44 66L50 72L56 66M8 60L28 64M92 60L72 64', [[16, 14], [84, 14], [50, 88], [14, 56]]],
    cow: ['M30 30Q18 28 16 12M70 30Q82 28 84 12M30 30H70L66 60Q74 84 50 86Q26 84 34 60ZM30 34L10 42L32 48M70 34L90 42L68 48M42 72V74M58 72V74', [[16, 12], [84, 12], [50, 86], [10, 42]]],
    ball: ['M50 10A40 40 0 1 1 49.900 10ZM20 24Q48 50 22 78M80 24Q52 50 78 78M50 10V90', [[50, 10], [90, 50], [50, 90], [10, 50]]],
    car: ['M8 66V50L24 46L34 26H66L80 46L92 52V66H84M68 66H34M18 66H8M26 58A9 9 0 1 1 25.900 58ZM76 58A9 9 0 1 1 75.900 58ZM24 46H80M50 26V46', [[34, 26], [66, 26], [92, 66], [8, 66]]],
    plane: ['M8 46L92 10L62 88L46 58ZM92 10L46 58M46 58L34 80L56 72', [[92, 10], [62, 88], [34, 80], [8, 46]]],
    flower: ['M50 28A11 11 0 1 1 49.900 28ZM42 30Q30 8 50 8Q70 8 58 30Q80 20 82 38Q80 54 61 44Q70 66 50 64Q30 66 39 44Q20 54 18 38Q20 20 42 30ZM50 64V94M50 82Q68 82 72 68M50 88Q32 88 28 74', [[50, 8], [82, 38], [50, 94], [18, 38]]],
    fork: ['M26 8V30Q26 42 34 42V92M42 8V30Q42 42 34 42M34 8V42M70 8Q54 14 56 44H68V92M70 8V44', [[26, 8], [70, 8], [68, 92], [34, 92]]],
    ring: ['M50 36A27 27 0 1 1 49.900 36ZM36 16H64L72 26L50 40L28 26ZM36 16L50 40L64 16', [[36, 16], [72, 26], [50, 90], [23, 63]]],
    pencil: ['M72 10L90 28L34 84L10 90L16 66ZM60 22L78 40M16 66L34 84M66 34L28 72', [[72, 10], [90, 28], [10, 90], [16, 66]]],
    chair: ['M26 8V92M26 8H34V52H74V92M26 60H74M66 60V52M34 20H26M34 34H26', [[26, 8], [74, 52], [74, 92], [26, 92]]],
    coin: ['M50 10A40 40 0 1 1 49.900 10ZM50 20A30 30 0 1 1 49.900 20ZM60 38Q42 30 40 42Q42 50 50 50Q60 52 60 58Q56 70 40 62M50 28V72', [[50, 10], [90, 50], [50, 90], [10, 50]]],
    bulb: ['M36 68Q36 58 26 48Q16 26 34 14Q50 4 66 14Q84 26 74 48Q64 58 64 68ZM38 78H62M42 88H58M42 44L50 52L58 44M50 52V68', [[50, 8], [79, 34], [50, 88], [21, 34]]],
    heart: ['M50 88Q6 54 10 30Q18 8 38 14Q48 20 50 30Q52 20 62 14Q82 8 90 30Q94 54 50 88Z', [[26, 12], [74, 12], [90, 34], [50, 88]]],
    flag: ['M22 6V94M22 12Q40 2 56 12Q72 22 88 12V52Q72 62 56 52Q40 42 22 52', [[22, 6], [88, 12], [88, 52], [22, 94]]],
    cards: ['M12 22L52 10L68 70L28 82ZM52 14L80 20L88 26L76 86L36 82M40 30Q24 44 34 52Q40 54 42 48Q48 54 52 46Q54 36 40 30ZM42 48L46 60', [[12, 22], [88, 26], [76, 86], [28, 82]]],
    eye: ['M6 52Q50 10 94 52Q50 92 6 52ZM50 34A17 17 0 1 1 49.900 34ZM50 44V52M24 26L16 14M50 20V6M76 26L84 14', [[6, 52], [84, 14], [94, 52], [16, 14]]],
    speech: ['M10 14H90V66H50L30 88V66H10ZM26 32H74M26 48H60', [[10, 14], [90, 14], [90, 66], [30, 88]]],
    mountain: ['M4 84L36 20L56 58L68 38L96 84ZM36 20L26 44L36 38L46 44', [[36, 20], [68, 38], [96, 84], [4, 84]]],
    bread: ['M14 40Q10 20 32 20H68Q90 20 86 40Q84 46 78 48V82H22V48Q16 46 14 40ZM36 34L44 46M54 34L62 46', [[24, 20], [78, 20], [78, 82], [22, 82]]],
    cake: ['M14 54H86V88H14ZM24 54V36H76V54M50 36V20M50 6Q42 14 50 20Q58 14 50 6M14 66Q26 78 38 66Q50 78 62 66Q74 78 86 66', [[50, 6], [86, 54], [86, 88], [14, 88]]],
    hat: ['M4 74H96M22 74L28 26Q50 14 72 26L78 74M25 56H75M4 74Q50 92 96 74', [[28, 26], [72, 26], [96, 74], [4, 74]]],
    bag: ['M14 34H86V86H14ZM36 34V16H64V34M14 54H86M44 48H56V62H44Z', [[36, 16], [86, 34], [86, 86], [14, 86]]],
    bee: ['M34 40H66Q84 44 84 58Q84 74 66 76H34Q16 74 16 58Q16 44 34 40ZM38 40V76M52 40V76M66 40V76M46 40Q26 10 44 8Q56 12 52 40M52 40Q66 8 78 18Q82 32 60 40M16 58L6 58M84 50L94 40', [[44, 8], [78, 18], [94, 40], [6, 58]]],
    tooth: ['M20 22Q34 8 50 18Q66 8 80 22Q88 42 74 62L68 90Q58 92 56 70Q50 58 44 70Q42 92 32 90L26 62Q12 42 20 22Z', [[20, 22], [80, 22], [68, 90], [32, 90]]],
    ruler: ['M8 66L66 8L92 34L34 92ZM22 52L32 62M36 38L50 52M50 24L60 34', [[8, 66], [66, 8], [92, 34], [34, 92]]],
    snowflake: ['M50 6V94M12 28L88 72M88 28L12 72M40 14L50 24L60 14M40 86L50 76L60 86M14 42L26 36L24 22M86 58L74 64L76 78M86 42L74 36L76 22M14 58L26 64L24 78', [[50, 6], [88, 28], [50, 94], [12, 72]]],
    mask: ['M8 26Q50 10 92 26Q92 64 64 70Q50 70 50 56Q50 70 36 70Q8 64 8 26ZM22 38Q32 30 42 42Q30 50 22 38ZM78 38Q68 30 58 42Q70 50 78 38Z', [[8, 26], [92, 26], [70, 68], [30, 68]]],
    dog: ['M32 24H68Q84 14 92 38Q92 58 78 56L70 78Q50 92 30 78L22 56Q8 58 8 38Q16 14 32 24ZM38 46V52M62 46V52M42 64H58L50 72ZM50 72V80', [[32, 24], [68, 24], [92, 44], [8, 44]]],
    gem: ['M28 16H72L92 40L50 90L8 40ZM8 40H92M28 16L38 40L50 90L62 40L72 16M38 40L50 16L62 40', [[28, 16], [72, 16], [92, 40], [50, 90]]],
};

// First match wins, so the more exact words come first. Matched from the start of a word.
const BY_NAME = [
    [/\b(planet|space|galax)/, 'planet'], [/\b(dog)/, 'dog'], [/\b(pet\b|pets|cat\b)/, 'cat'], [/\b(farm|deer|hidden animal)/, 'cow'],
    [/\b(bird|bill\b)/, 'bird'], [/\b(insect)/, 'bee'], [/\b(ocean|sea|fish|beach|shell)/, 'fish'], [/\b(boat|ship|bank of|river|bodies of water)/, 'boat'],
    [/\b(pasta|kitchen|utensil|cook|soup|sauce|restaurant)/, 'fork'], [/\b(breakfast|bread)/, 'bread'], [/\b(cake|party|sweet|melt)/, 'cake'],
    [/\b(drink|dairy|coffee)/, 'cup'], [/\b(fruit|berry|salad)/, 'apple'], [/\b(flower|garden|plant)/, 'flower'], [/\b(tree|trunk)/, 'tree'], [/\b(herb)/, 'leaf'],
    [/\b(colou?r|shade|paint)/, 'brush'], [/\b(music|instrument|string|dance|danc)/, 'note'], [/\b(tool)/, 'hammer'], [/\b(shoe|foot|feet)/, 'shoe'],
    [/\b(hats?\b|clothes|cloth|fabric)/, 'hat'], [/\b(luggage|container)/, 'bag'], [/\b(sport|ball|spun|rolled)/, 'ball'], [/\b(transport|wheel|car\b|road)/, 'car'],
    [/\b(fly|plane)/, 'plane'], [/\b(weather|water)/, 'cloud'], [/\b(cold|ice|snow)/, 'snowflake'], [/\b(time|clock|delay|short rest)/, 'clock'],
    [/\b(theat)/, 'mask'], [/\b(book|spine|page)/, 'book'], [/\b(school|classroom|writ|write)/, 'pencil'], [/\b(measur|degrees|limit)/, 'ruler'],
    [/\b(key)/, 'key'], [/\b(card game|playing card)/, 'cards'], [/\b(board game|chess|royal|king|charge)/, 'crown'], [/\b(money|currenc|bank)/, 'coin'], [/\b(ring|spher|shape)/, 'ring'],
    [/\b(gem|jewel)/, 'gem'], [/\b(furniture|chair|board)/, 'chair'], [/\b(house|room|bathroom)/, 'house'], [/\b(light)/, 'bulb'], [/\b(look|examine|reveal)/, 'eye'],
    [/\b(sound|letter|homophone|argument|reprimand|imitate|name)/, 'speech'], [/\b(mountain|stone|narrow|map|direction)/, 'mountain'],
    [/\b(love|praise|affection)/, 'heart'], [/\b(tooth|teeth|body|head)/, 'tooth'], [/\b(golf|army|rank)/, 'flag'], [/\b(rush|hurry|evade|run away)/, 'comet'],
];
// For everything else: things that belong in a night sky.
const SKY = ['star', 'moon', 'rocket', 'kite', 'comet', 'planet', 'crown', 'heart'];

/** One different drawing for each group. */
export function figuresFor(groups) {
    const used = new Set();
    const take = (figure) => { used.add(figure); return figure; };
    const exact = groups.map((g) => {
        const figure = FIGURES[g.figure] ? g.figure : BY_NAME.find(([pattern, id]) => !used.has(id) && pattern.test(g.name.toLowerCase()))?.[1];
        return figure && !used.has(figure) ? take(figure) : null;
    });
    return exact.map((figure) => figure ?? take(SKY.find((id) => !used.has(id))));
}
