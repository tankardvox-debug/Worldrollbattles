// MATCHING: turns what a viewer typed into a country. Pure, no clock, no DOM. Order of attempts (the first that fits wins, and every step is "only if unambiguous"):
//   1. the exact name or an alias ("Brazil", "Brasil", "Holland", "UK", "USA")           -> how: 'exact'
//   2. a flag emoji (the Irish flag is Ireland), or a :flag_ie: shortcode                  -> how: 'flag'
//   3. a short code or nickname: ISO codes (JPN, NZ, UAE), "the States", Scotland and Wales (the UK)  -> how: 'code'
//      EVERY code the screen shows can be typed. The few codes that are also ordinary English words (CAN, DOM, ARE, PER, MAR...) are read when typed in CAPITALS exactly as shown, or after !vote ("!vote can").
//   4. a near miss ("Germeny", "Phillipines", "Austrailia"): one edit on names of 5 to 8 letters, two on longer ones,
//      the same first letter, ONE country at the best distance, and never an ordinary word ("male" is not Mali)  -> how: 'fuzzy'
//   5. (v12) a stretched spelling ("spaaain", "japannn", "chaaad"): a run of three or more of one letter is squeezed back, and the result must be a real NAME of 4 letters or more (never a code), so "cooool" is not Colombia   -> how: 'stretch'
//   6. (v12) leading "the" ("the ukraine", "the united states", "the philippines") and a few more names people really type ("nippon", "burkina", "oz")
// COMMANDS (v12, from the real chat logs of 12, 16 and 17 Dec, where 10 to 40 % of the messages were ignored): !vote !boost !pick !predict !revive are read with
//   * loose spacing: "! boost spain", "!  vote   japan", "!boost:spain", "!vote,japan", "!BOOST Spain"
//   * a one-letter typo in the command: "!bosst", "!voat", "!bost", "!boots", "!votes" (same first letter; ONE edit; two for the 7 letters of predict), never another word
//   * the country stuck on: "!boostspain", "!votejapan"
//   * a polite word: "!vote for spain", "!boost spain please"
//   * the command word without the bang, when it is the whole message: "boost spain", "vote for japan"  (vote, boost and pick only)
// Only a message that is nothing but the country (or "!vote <country>") is read, so ordinary chat can never vote by accident.
export const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// nicknames and short forms the roster's own aliases do not already have. Each one points at exactly one country.
const NICK = {
  scotland: 'GBR', wales: 'GBR', nz: 'NZL', 'n z': 'NZL', uk: 'GBR', 'u k': 'GBR', gb: 'GBR', 'the uk': 'GBR', us: 'USA', 'u s': 'USA', 'u s a': 'USA', 'the us': 'USA', 'the usa': 'USA', 'the states': 'USA', merica: 'USA',
  uae: 'ARE', 'u a e': 'ARE', 'the emirates': 'ARE', ksa: 'SAU', saudi: 'SAU', rsa: 'ZAF', png: 'PNG', drc: 'COD', 'dr congo': 'COD', zaire: 'COD', prc: 'CHN', eire: 'IRL', 'republic of ireland': 'IRL',
  czech: 'CZE', siam: 'THA', ceylon: 'LKA', 'the netherlands': 'NLD', nederland: 'NLD', espana: 'ESP', italia: 'ITA', polska: 'POL', sverige: 'SWE', norge: 'NOR', osterreich: 'AUT', schweiz: 'CHE', suisse: 'CHE',
  'new zeland': 'NZL', 'the gambia': 'GMB', 'the bahamas': 'BHS', 'north macedonia': 'MKD', 'timor': 'TLS', 'st vincent and the grenadines': 'VCT', 'antigua and barbuda': 'ATG', 'trinidad': 'TTO', 'tobago': 'TTO',
};
// v12: more names people really type, each pointing at exactly one country (only added when the country is in the roster, and never over a name the roster already has)
const MORE = {
  'united kingdom of great britain': 'GBR', 
  'united states of america': 'USA', 'united states america': 'USA', murica: 'USA', oz: 'AUS', straya: 'AUS', aotearoa: 'NZL', nippon: 'JPN', nihon: 'JPN', bharat: 'IND', hellas: 'GRC', burkina: 'BFA', 'upper volta': 'BFA',
  'rep of congo': 'COG', 'congo republic': 'COG', 'congo rep': 'COG', 'dem rep of congo': 'COD', 'dr of congo': 'COD', byelorussia: 'BLR', belorussia: 'BLR', pilipinas: 'PHL', 'cote divoire': 'CIV', 'ivory coast': 'CIV', 'sao tome and principe': 'STP',
  'korea south': 'KOR', 'korea north': 'PRK', 'north korea dprk': 'PRK', 'bosnia herzegovina': 'BIH', 'bosnia and herzegovina': 'BIH', 'st kitts': 'KNA', 'st kitts and nevis': 'KNA', 'saint kitts': 'KNA', 'st lucia': 'LCA', 'trinidad and tobago': 'TTO',
};
// two-letter codes people really type, one country each (the rest, such as "is", "it", "no", "in", "de", "fr", are words in someone's language and are NOT read as countries)
const CODE2 = ['au', 'br', 'ca', 'ch', 'cn', 'eg', 'gr', 'ie', 'jp', 'kr', 'mx', 'ng', 'nl', 'nz', 'ph', 'pl', 'pt', 'tr', 'ua', 'za'];
// three-letter ISO codes that are ordinary English words are NOT read as countries
const STOP3 = new Set(['and', 'ago', 'arm', 'bra', 'can', 'com', 'dom', 'fin', 'gin', 'guy', 'hun', 'jam', 'ken', 'lie', 'mar', 'nam', 'nic', 'pan', 'per', 'pol', 'ton', 'are', 'ben', 'mus', 'cub', 'mal', 'sur', 'gab', 'tog']);
// words that sit one edit away from a country and are far more likely to be chat than a vote
const STOP = new Set(['male', 'mail', 'child', 'cube', 'iron', 'pure', 'nice', 'hello', 'great', 'thanks', 'thank', 'lets', 'look', 'what', 'this', 'that', 'with', 'from', 'have', 'cool', 'good', 'nope', 'okay', 'haha', 'hahaha',
  'whales', 'real', 'game', 'dice', 'roll', 'vote', 'boost', 'next', 'fight', 'wins', 'lose', 'lost', 'gang', 'king', 'chat', 'stream', 'live', 'play', 'more', 'less', 'come', 'here', 'there', 'when', 'love', 'like', 'hate', 'fire',
  'fast', 'slow', 'again', 'quiet', 'noise', 'crazy', 'insane', 'chase', 'chose', 'peruse', 'cuban', 'iraqi', 'nigel', 'omen', 'omar', 'chill', 'chilli', 'chilly', 'frank', 'wales', 'swede', 'polar', 'lover', 'grease',
  'nigger', 'niggers', 'niggas', 'nigga', 'greek', 'dutch', 'french', 'spanish', 'german', 'british', 'sudden', 'tonne', 'sweet', 'wheel', 'sword', 'lucky', 'first', 'final', 'round', 'ready', 'start', 'again', 'wrong', 'right', 'power', 'sorry']);

// the best an edit distance can be: insert, delete, replace, swap two neighbours (the typos real fingers make)
export function editDistance(a, b, cap = 3) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1; const la = a.length, lb = b.length; let p2 = null, p1 = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= lb; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && p2) v = Math.min(v, p2[j - 2] + 1);
      cur.push(v); if (v < best) best = v;
    }
    if (best > cap) return cap + 1; p2 = p1; p1 = cur;
  }
  return p1[lb];
}

// the matcher is a Map (name or alias -> id) with the extras this file needs hung on it, so older callers that only use .get() keep working
export function buildMatcher(roster) {
  const m = new Map(), add = (alias, id) => { const k = norm(alias); if (k && !m.has(k)) m.set(k, id); }, ids = new Set(roster.map((c) => c.id));
  for (const c of roster) { add(c.name, c.id); for (const a of (c.aliases || [])) add(a, c.id); }
  const nick = new Map(); for (const [k, id] of Object.entries(NICK)) if (ids.has(id) && !m.has(k)) nick.set(k, id);
  for (const [k, id] of Object.entries(MORE)) if (ids.has(id) && !m.has(k) && !nick.has(k)) nick.set(k, id);   // v12
  for (const c of roster) { const k = c.id.toLowerCase(); if (!STOP3.has(k) && !m.has(k) && !nick.has(k)) nick.set(k, c.id); }            // JPN, ESP, NZL, ...
  const stopCodes = new Map(); for (const c of roster) { const k = c.id.toLowerCase(); if (STOP3.has(k) && !m.has(k) && !nick.has(k)) stopCodes.set(k, c.id); }   // CAN, DOM, ARE...: only in CAPITALS, or after !vote
  const by2 = new Map(); for (const c of roster) if (c.iso2) by2.set(c.iso2.toLowerCase(), c.id);
  for (const k of CODE2) if (by2.has(k) && !m.has(k) && !nick.has(k)) nick.set(k, by2.get(k));
  const keys = []; for (const [k, id] of m) if (k.length >= 5) keys.push([k, id]);
  for (const [k, id] of nick) if (k.length >= 5) keys.push([k, id]);
  m.nick = nick; m.stopCodes = stopCodes; m.iso2 = by2; m.fuzzyKeys = keys; m.ids = ids; return m;
}

// flag emoji in the text: two regional-indicator letters make a country code; the England flag is a black flag plus tag letters. -> the id, or null (none, or two different flags)
const RI_A = 0x1f1e6, RI_Z = 0x1f1ff;
export function flagId(text, matcher) {
  const s = String(text); if (!matcher.iso2) return null;
  const sc = s.match(/^\s*:flag[-_ ]?([a-z]{2}|scotland|wales|england):\s*$/i); if (sc) { const k = sc[1].toLowerCase(); return k.length > 2 ? (matcher.ids.has('GBR') ? 'GBR' : null) : matcher.iso2.get(k) || null; }
  const cps = Array.from(s).map((c) => c.codePointAt(0)), found = new Set(); let rest = '';
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i];
    if (c >= RI_A && c <= RI_Z && cps[i + 1] >= RI_A && cps[i + 1] <= RI_Z) { const code = String.fromCharCode(97 + c - RI_A, 97 + cps[i + 1] - RI_A); found.add(code === 'gb' ? 'gbr' : code); i++; continue; }
    if (c === 0x1f3f4) { let tag = ''; let j = i + 1; while (j < cps.length && cps[j] >= 0xe0061 && cps[j] <= 0xe007a) { tag += String.fromCharCode(cps[j] - 0xe0000); j++; } if (cps[j] === 0xe007f) j++; if (tag === 'gbeng' || tag === 'gbsct' || tag === 'gbwls') found.add('gbr'); i = j - 1; continue; }   // England, Scotland and Wales flags are votes for the UK
    if (c === 0xfe0f || c === 0x200d || c === 0x20e3 || c <= 0x20) continue;
    rest += String.fromCodePoint(c);
  }
  if (found.size !== 1 || norm(rest) !== '') return null;
  const code = [...found][0]; return code === 'gbr' ? (matcher.ids.has('GBR') ? 'GBR' : null) : matcher.iso2.get(code) || null;
}

export function fuzzyId(k, matcher) {
  if (!matcher.fuzzyKeys || k.length < 5 || k.length > 34 || k.split(' ').length > 5 || STOP.has(k)) return null;
  const maxD = k.length >= 9 ? 2 : 1; let best = maxD + 1, hit = new Set();
  for (const [key, id] of matcher.fuzzyKeys) {
    if (key[0] !== k[0] || Math.abs(key.length - k.length) > maxD) continue;
    const d = editDistance(k, key, maxD); if (d > maxD) continue;
    if (d < best) { best = d; hit = new Set([id]); } else if (d === best) hit.add(id);
  }
  return hit.size === 1 && best <= maxD ? [...hit][0] : null;
}

// the text of a vote (without any "!vote") -> { id, how } | null
export function matchCountry(body, matcher, { explicit = false } = {}) {
  const k = norm(body), exact = k ? matcher.get(k) : null; if (exact) return { id: exact, how: 'exact' };
  const fl = flagId(body, matcher); if (fl) return { id: fl, how: 'flag' };
  if (!k) return null;
  const nk = matcher.nick && matcher.nick.get(k); if (nk) return { id: nk, how: 'code' };
  const sk = matcher.stopCodes && matcher.stopCodes.get(k); if (sk && (explicit || /^[A-Z]{3}$/.test(String(body).trim()))) return { id: sk, how: 'code' };   // the code as the screen shows it (DOM), or after !vote
  if (/^the /.test(k)) { const k2 = k.slice(4), e2 = matcher.get(k2) || (matcher.nick && matcher.nick.get(k2)); if (e2) return { id: e2, how: 'exact' }; }   // v12: "the ukraine", "the united states", "the philippines"
  const st = stretchId(body, matcher); if (st) return st;                                                                                           // v12: "spaaain", "japannn"
  const fz = fuzzyId(k, matcher); return fz ? { id: fz, how: 'fuzzy' } : null;
}

// v12: A STRETCHED SPELLING. A run of three or more of one letter ("spaaain", "chaaad", "japannn", "bisssau") is squeezed to one or two letters and looked up as a NAME (a name or alias of 4 letters or more, a nickname of 5 or more):
// never a code and never a stop word, so "cooool" (col, Colombia), "noooo", "chaaat" and "niceee" read as chat. A word with a doubled g can never become Niger ("niggger").
// It does not guess across a typo as well: "spaaian" is left to the near-miss reader, which already catches that.
const RUN3 = /([a-z])\1{2,}/, RUN3G = /([a-z])\1{2,}/g;
export function stretchId(body, matcher) {
  const typed = norm(body); if (!RUN3.test(typed) || typed.length > 34 || typed.split(' ').length > 4) return null;
  const runs = typed.match(RUN3G).length; if (runs > 3) return null;
  const hits = new Set(); let n = 0;
  for (let mask = 0; mask < (1 << runs) && n < 16; mask++, n++) {   // each run becomes 1 letter (bit 0) or 2 letters (bit 1)
    let r = 0; const k = typed.replace(RUN3G, (_m, ch) => ch.repeat(((mask >> r++) & 1) + 1));
    if (k.length < 4 || STOP.has(k)) continue;
    const id = matcher.get(k) || (k.length >= 5 && matcher.nick && matcher.nick.get(k)); if (id) hits.add(id);
  }
  if (hits.size !== 1) return null; const id = [...hits][0];
  if (id === 'NER' && /gg/.test(typed)) return null;
  return { id, how: 'stretch' };
}

// THE COMMAND OF A MESSAGE (v12). -> { cmd, body, how } where how is 'exact' | 'typo' | 'glued' | 'bare', or null when the message does not start with a command (a plain country name is read as 'name' by the callers).
// Pure. The country is NOT looked at here, so a message that is not a vote (nothing after the command, or chat) simply finds no country afterwards.
export const COMMANDS = ['vote', 'boost', 'pick', 'predict', 'revive'];
const BARE = ['vote', 'boost', 'pick'];                                   // the command word without a bang, only when it is the whole message ("boost spain")
const LEAD_FILLER = /^(?:for|on|to|go|with)\b[\s:,]*/i, CMD_ALIAS = { voat: 'vote', vota: 'vote', vot: 'vote', pik: 'pick', pikc: 'pick' }, TAIL_FILLER = /[\s,!.]+(?:please|pls|plz|thanks|thx|ty|now|again|lol|haha|too)[\s!.]*$/i;
const swapsTo = (a, b) => { for (let i = 0; i < a.length - 1; i++) if (a[i] !== a[i + 1] && a.slice(0, i) + a[i + 1] + a[i] + a.slice(i + 2) === b) return true; return false; };
export function nearCommand(tok) {
  tok = String(tok).toLowerCase(); if (CMD_ALIAS[tok]) return CMD_ALIAS[tok]; if (tok.length < 4 || tok.length > 9) return null;   // 3 letters is only read from the list above ("!pic" is a picture, not a pick)
  let best = null;
  for (const c of COMMANDS) {
    if (tok[0] !== c[0] || Math.abs(tok.length - c.length) > 1) continue;
    const cap = c.length >= 7 ? 2 : 1, d = editDistance(tok, c, cap);
    if (d > cap) continue;
    if (c.length === 4 && tok.length === 4 && !swapsTo(tok, c)) continue;   // a 4-letter command (vote, pick) is only read with a letter missing, one too many or two swapped: "!pack" and "!puck" are not "!pick"
    if (!best || d < best.d) best = { c, d };
  }
  return best ? best.c : null;
}
// what follows the command: the separators, "for" and a polite word at the end are not part of the country
export function cleanBody(body) {
  let b = String(body).replace(/^[\s:;,=>\-–—.]+/, '');
  for (let i = 0; i < 3; i++) { const m = b.match(LEAD_FILLER); if (!m) break; const r = b.slice(m[0].length); if (!norm(r)) break; b = r; }
  for (let i = 0; i < 3; i++) { const r = b.replace(TAIL_FILLER, ''); if (r === b || !norm(r)) break; b = r; }
  return b;
}
export function readCommand(text) {
  const raw = String(text).trim();
  let m = raw.match(/^!\s*([a-z]+)([\s\S]*)$/i);
  if (m) {
    const tok = m[1].toLowerCase(), rest = m[2];
    if (COMMANDS.includes(tok)) return { cmd: tok, body: cleanBody(rest), how: 'exact' };
    const near = nearCommand(tok); if (near) return { cmd: near, body: cleanBody(rest), how: 'typo' };
    for (const c of COMMANDS) if (tok.length >= c.length + 2 && tok.startsWith(c)) return { cmd: c, body: cleanBody(tok.slice(c.length) + rest), how: 'glued' };   // "!boostspain", "!votejapan"
    return null;
  }
  m = raw.match(/^(vote|boost|pick)\b([\s\S]*)$/i);
  if (m && /^[\s:,]/.test(m[2]) && norm(m[2])) return { cmd: m[1].toLowerCase(), body: cleanBody(m[2]), how: 'bare' };
  return null;
}

// MORE THAN ONE COUNTRY IN A MESSAGE (v11). "🇯🇵🇵🇪🇹🇩", "usa uk", "japan, peru and chad", "south africa & new zealand": every DISTINCT country counts once, in reading order, and the same country repeated counts once.
// A message with several countries is read only when EVERY piece of it is a country (a flag, a name, a code) or a joining word (and, &, +, a comma), so "i love japan and peru" is chat and never a vote.
// The guards of the single-country reader stay: stop words, 3-letter codes only in CAPITALS (or after !vote), near-miss spelling only for words of 5 letters or more. -> [{ id, how }, ...] in reading order, distinct
const JOIN = new Set(['and', '&', '+', 'plus']);
function pieces(body, matcher) {
  const out = [], cps = Array.from(String(body)); let w = '';
  const flush = () => { if (w) out.push({ w }); w = ''; };
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i], cp = c.codePointAt(0);
    if (cp >= RI_A && cp <= RI_Z && cps[i + 1] && cps[i + 1].codePointAt(0) >= RI_A && cps[i + 1].codePointAt(0) <= RI_Z) {
      flush(); const code = String.fromCharCode(97 + cp - RI_A, 97 + cps[i + 1].codePointAt(0) - RI_A), id = code === 'gb' ? (matcher.ids.has('GBR') ? 'GBR' : null) : matcher.iso2 && matcher.iso2.get(code) || null; out.push({ flag: id, bad: id == null }); i++; continue;
    }
    if (cp === 0x1f3f4) { flush(); let tag = '', j = i + 1; while (j < cps.length && cps[j].codePointAt(0) >= 0xe0061 && cps[j].codePointAt(0) <= 0xe007a) { tag += String.fromCharCode(cps[j].codePointAt(0) - 0xe0000); j++; } if (j < cps.length && cps[j].codePointAt(0) === 0xe007f) j++; const ok = (tag === 'gbeng' || tag === 'gbsct' || tag === 'gbwls') && matcher.ids.has('GBR'); out.push({ flag: ok ? 'GBR' : null, bad: !ok }); i = j - 1; continue; }
    if (cp === 0xfe0f || cp === 0x200d || cp === 0x20e3) continue;
    if (/[\s,;+&]/.test(c)) { flush(); if (c === '+' || c === '&') out.push({ w: c }); continue; }
    w += c;
  }
  flush(); return out;
}
export function parseAll(text, matcher) {
  const raw = String(text).trim(), m = readCommand(raw), cmd = m ? m.cmd : 'name', body = m ? m.body : raw;
  const whole = matchCountry(body, matcher, { explicit: !!m }); if (whole) return { cmd, items: [{ id: whole.id, how: whole.how }], ...(m && m.how !== 'exact' ? { cmdHow: m.how } : {}) };
  const ps = pieces(body, matcher); if (ps.length < 2 || ps.length > 12) return null;
  const items = []; let i = 0;
  while (i < ps.length) {
    const p = ps[i];
    if (p.flag !== undefined) { if (p.bad) return null; items.push({ id: p.flag, how: 'flag' }); i++; continue; }
    if (JOIN.has(p.w.toLowerCase())) { i++; continue; }
    let hit = null;
    for (let len = Math.min(4, ps.length - i); len >= 1 && !hit; len--) {
      const run = ps.slice(i, i + len); if (run.some((x) => x.flag !== undefined || JOIN.has(x.w.toLowerCase()))) continue;
      const txt = run.map((x) => x.w).join(' ');
      if (len === 1) { const h = matchCountry(txt, matcher, { explicit: !!m }); if (h && h.how !== 'flag') hit = { h, len }; }
      else { const k = norm(txt), id = matcher.get(k) || (matcher.nick && matcher.nick.get(k)); if (id) hit = { h: { id, how: 'exact' }, len }; }   // a run of words: a name or a nickname only, no guessing
    }
    if (!hit) return null;                                                      // something that is not a country: this is chat, not a vote
    items.push({ id: hit.h.id, how: hit.h.how }); i += hit.len;
  }
  const seen = new Set(), uniq = items.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
  return uniq.length ? { cmd, items: uniq, ...(m && m.how !== 'exact' ? { cmdHow: m.how } : {}) } : null;
}

// "Spain" | "!vote Spain" | "!boost Spain" | "🇪🇸" | "Spian"  ->  { cmd: 'name'|'vote'|'boost'|..., id, how } | null
export function parse(text, matcher) {
  const raw = String(text).trim(), m = readCommand(raw), hit = matchCountry(m ? m.body : raw, matcher, { explicit: !!m });
  return hit ? { cmd: m ? m.cmd : 'name', id: hit.id, how: hit.how } : null;
}
