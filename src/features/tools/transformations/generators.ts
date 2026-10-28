/*
 * Secure generators: passwords, ULIDs, Nano IDs, random numbers and picks.
 * Every function takes an injectable source of random bytes so it can be
 * tested deterministically; the default is the Web Crypto CSPRNG.
 */

export type RandomBytes = (length: number) => Uint8Array;

export const cryptoBytes: RandomBytes = (length) => {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
};

/**
 * Unbiased random integer in [0, max) using rejection sampling, so every
 * value is equally likely (a plain modulo would favour small values).
 */
export function randomIndex(max: number, bytes: RandomBytes = cryptoBytes): number {
  if (!Number.isInteger(max) || max <= 0) throw new RangeError("max must be a positive integer");
  if (max === 1) return 0;
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  for (;;) {
    const b = bytes(4);
    const n = ((b[0]! << 24) >>> 0) + (b[1]! << 16) + (b[2]! << 8) + b[3]!;
    if (n < limit) return n % max;
  }
}

/* --------------------------------- Passwords --------------------------------- */

export const CHARSETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
} as const;

const AMBIGUOUS = /[Il1O0o]/g;

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export function passwordAlphabet(o: Omit<PasswordOptions, "length">): string[] {
  const sets = (["lower", "upper", "digits", "symbols"] as const).filter((k) => o[k]).map((k) => (o.excludeAmbiguous ? CHARSETS[k].replace(AMBIGUOUS, "") : CHARSETS[k]));
  return sets;
}

/**
 * Generates a password containing at least one character from every
 * selected set, then shuffles it so the guaranteed characters are not in
 * predictable positions.
 */
export function generatePassword(o: PasswordOptions, bytes: RandomBytes = cryptoBytes): string {
  const sets = passwordAlphabet(o);
  if (sets.length === 0) throw new Error("Choose at least one character set.");
  if (o.length < sets.length) throw new Error(`Length must be at least ${sets.length} to include every selected set.`);
  if (o.length > 1024) throw new Error("Length must be 1024 or less.");
  const all = sets.join("");
  const chars = sets.map((s) => s[randomIndex(s.length, bytes)]!);
  while (chars.length < o.length) chars.push(all[randomIndex(all.length, bytes)]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, bytes);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

/** Entropy in bits for a uniformly random string. */
export function entropyBits(length: number, alphabetSize: number): number {
  if (length <= 0 || alphabetSize <= 1) return 0;
  return length * Math.log2(alphabetSize);
}

export function strengthLabel(bits: number): { label: string; score: 0 | 1 | 2 | 3 | 4 } {
  if (bits < 28) return { label: "Very weak", score: 0 };
  if (bits < 36) return { label: "Weak", score: 1 };
  if (bits < 60) return { label: "Reasonable", score: 2 };
  if (bits < 128) return { label: "Strong", score: 3 };
  return { label: "Very strong", score: 4 };
}

/** Diceware-style passphrase from a small embedded word list. */
const WORDS =
  "able acid aged also area army away baby back ball band bank base bath bear beat bell belt best bird blow blue boat body bone book boot born boss both bowl bulk burn bush busy cafe cake calm came camp card care cart case cash cast cell chat chip city clay club coal coat code cold come cook cool cope copy core corn cost crew crop dark data date dawn deal dear deep deer desk dial diet disk dock door dose down draw drop drum dual duke dust duty each earn ease east easy edge else even ever exam exit face fact fail fair fall farm fast fate fear feed feel file film find fine fire firm fish five flat flow folk food foot form fort four free from fuel full fund gain game gate gear gift girl give glad goal gold golf good grab gray grew grid grow gulf hair half hall hand hang hard harm hate have head hear heat held hell help here hero high hill hint hire hold hole holy home hope horn host hour huge hung hunt idea inch into iron item jazz join jump jury just keen keep kept kick kind king kiss knee knew know lack lady laid lake lamp land lane last late lead leaf lean left lend lens less life lift like lime line link list live load loan lock loft long look loop lord lose loss lost loud love luck made mail main make male mall many mark mask mass mate maze meal mean meat meet melt menu mere mild mile milk mill mind mine mint miss mode mood moon more most move much must myth name navy near neat neck need nest news next nice nine node none noon norm nose note noun oath obey odds okay once only onto open oval oven over pace pack page paid pain pair palm park part pass past path peak pick pile pine pink pipe plan play plot plug plus poem poet pole poll pond pool poor port pose post pour pray pure push quit race rack rain rank rare rate read real rear rely rent rest rice rich ride ring rise risk road rock role roll roof room root rope rose rule rush safe sage said sail salt same sand save scan seal seat seed seek seem self sell send ship shoe shop shot show shut sick side sign silk sing sink site size skin slip slow snow soap sock soft soil sold sole some song soon sort soul spot star stay stem step stir stop such suit sure swim tail take tale talk tall tank tape task team tear tell tend tent term test text than that thin tide tile time tiny tone tool tour town tree trip true tube tune turn twin type unit upon used user vast verb very view vote wage wait wake walk wall want warm wash wave weak wear week well went west wide wife wild will wind wine wing wire wise wish wood wool word work yard yarn year yoga zero zone".split(
    " ",
  );

export function generatePassphrase(words: number, separator: string, capitalize: boolean, bytes: RandomBytes = cryptoBytes): string {
  if (!Number.isInteger(words) || words < 2 || words > 20) throw new Error("Use between 2 and 20 words.");
  return Array.from({ length: words }, () => {
    const w = WORDS[randomIndex(WORDS.length, bytes)]!;
    return capitalize ? w[0]!.toUpperCase() + w.slice(1) : w;
  }).join(separator);
}

export const PASSPHRASE_WORD_COUNT = WORDS.length;

/* ----------------------------------- ULID ------------------------------------ */

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** ULID: 48-bit millisecond timestamp + 80 bits of randomness, Crockford Base32. */
export function ulid(now = Date.now(), bytes: RandomBytes = cryptoBytes): string {
  if (!Number.isInteger(now) || now < 0 || now > 2 ** 48 - 1) throw new RangeError("Timestamp out of ULID range");
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const rand = bytes(16);
  let random = "";
  for (let i = 0; i < 16; i++) random += CROCKFORD[rand[i]! % 32];
  return time + random;
}

/** Decodes the timestamp of a ULID, or null when it is not a valid ULID. */
export function ulidTimestamp(id: string): number | null {
  const s = id.trim().toUpperCase();
  if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(s)) return null;
  let t = 0;
  for (let i = 0; i < 10; i++) t = t * 32 + CROCKFORD.indexOf(s[i]!);
  return t;
}

/* ---------------------------------- Nano ID ---------------------------------- */

export const NANOID_ALPHABET = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";

export function nanoid(size = 21, alphabet = NANOID_ALPHABET, bytes: RandomBytes = cryptoBytes): string {
  if (!Number.isInteger(size) || size < 2 || size > 256) throw new Error("Size must be between 2 and 256.");
  const chars = [...new Set(alphabet)];
  if (chars.length < 2) throw new Error("The alphabet needs at least two distinct characters.");
  let out = "";
  for (let i = 0; i < size; i++) out += chars[randomIndex(chars.length, bytes)];
  return out;
}

/** Expected number of IDs before a 1% chance of a collision (birthday bound). */
export function idsForOnePercentCollision(size: number, alphabetSize: number): number {
  const bits = size * Math.log2(alphabetSize);
  return Math.sqrt(2 * 2 ** bits * Math.log(1 / (1 - 0.01)));
}

/* ------------------------------ Random numbers ------------------------------- */

export interface RandomNumberOptions {
  min: number;
  max: number;
  count: number;
  unique: boolean;
  sort: boolean;
}

export function randomIntegers(o: RandomNumberOptions, bytes: RandomBytes = cryptoBytes): number[] {
  const { min, max, count } = o;
  if (![min, max, count].every(Number.isSafeInteger)) throw new Error("Use whole numbers.");
  if (min > max) throw new Error("Minimum must be less than or equal to maximum.");
  if (count < 1 || count > 10_000) throw new Error("Count must be between 1 and 10,000.");
  const span = max - min + 1;
  if (span > 2 ** 32) throw new Error("The range is too large (max 4,294,967,296 values).");
  if (o.unique && count > span) throw new Error(`Only ${span} unique values exist in that range.`);
  const out: number[] = [];
  const seen = new Set<number>();
  while (out.length < count) {
    const n = min + randomIndex(span, bytes);
    if (o.unique) {
      if (seen.has(n)) continue;
      seen.add(n);
    }
    out.push(n);
  }
  return o.sort ? out.sort((a, b) => a - b) : out;
}

/** Picks `count` distinct entries (or fewer if the list is shorter). */
export function pickRandom<T>(items: readonly T[], count: number, bytes: RandomBytes = cryptoBytes): T[] {
  const pool = [...items];
  const n = Math.max(0, Math.min(count, pool.length));
  for (let i = 0; i < n; i++) {
    const j = i + randomIndex(pool.length - i, bytes);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, n);
}

export function shuffle<T>(items: readonly T[], bytes: RandomBytes = cryptoBytes): T[] {
  return pickRandom(items, items.length, bytes);
}
