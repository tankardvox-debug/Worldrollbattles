// Builds content/countries.json (the 195 UN countries) from the project's map data. Run from the project root:  node live/tools/build-roster.mjs
import fs from 'node:fs';
const w = JSON.parse(fs.readFileSync(new URL('../../data/world-full.json', import.meta.url), 'utf8'));
const ALIAS = {
  USA: ['USA', 'US', 'America', 'United States of America', 'The States'], GBR: ['UK', 'Britain', 'Great Britain', 'England'], RUS: ['Russian Federation'], KOR: ['ROK', 'Korea', 'Republic of Korea'], PRK: ['DPRK', 'Democratic Peoples Republic of Korea'],
  COD: ['Congo Kinshasa', 'DRC', 'Democratic Republic of the Congo', 'Congo DR'], COG: ['Congo Brazzaville', 'Republic of the Congo'], ARE: ['United Arab Emirates', 'Emirates'], CIV: ['Cote dIvoire', 'Cote d Ivoire'],
  CZE: ['Czech Republic'], BIH: ['Bosnia and Herzegovina', 'Bosnia Herzegovina'], CPV: ['Cabo Verde'], SWZ: ['Swaziland'], TLS: ['Timor-Leste', 'Timor Leste'], MMR: ['Burma'], MKD: ['Macedonia'], NLD: ['Holland', 'The Netherlands'],
  VAT: ['Vatican City', 'Holy See'], PSE: ['State of Palestine'], FSM: ['Federated States of Micronesia'], KNA: ['Saint Kitts and Nevis', 'Saint Kitts', 'St Kitts'], LCA: ['Saint Lucia'], VCT: ['Saint Vincent', 'Saint Vincent and the Grenadines'],
  STP: ['Sao Tome and Principe'], TUR: ['Turkiye'], CHN: ['PRC', 'Peoples Republic of China'], IRN: ['Persia'], DEU: ['Deutschland'], BHS: ['The Bahamas'], GMB: ['The Gambia'], ATG: ['Antigua'], TTO: ['Trinidad'], PNG: ['Papua New Guinea'],
  SLB: ['Solomons'], NZL: ['Aotearoa'], MDV: ['Maldive Islands'], LAO: ['Lao'], SYR: ['Syrian Arab Republic'], VNM: ['Viet Nam'], MDA: ['Moldova'],
};
const NOTABLE = 'USA CHN IND RUS BRA GBR FRA DEU JPN ITA CAN AUS MEX ESP KOR TUR EGY NGA ZAF ARG SAU IDN IRN ISR UKR POL NLD SWE NOR CHE IRL GRC PRT PAK VNM THA CUB COL PER CHL NZL KEN ETH PHL PRK'.split(' ');
const fc = JSON.parse(fs.readFileSync(new URL('../../data/flag-colors.json', import.meta.url), 'utf8'));
const colourName = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, d = mx - mn; if (mx < 70) return 'black'; if (d < 40) return l > 0.75 ? 'white' : l < 0.3 ? 'black' : 'grey';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return l > 0.72 ? 'pink' : 'red'; if (h < 42) return l < 0.32 ? 'brown' : 'orange'; if (h < 70) return 'yellow'; if (h < 165) return 'green'; if (h < 200) return 'turquoise'; if (h < 262) return 'blue'; return 'purple'; };
const colours = (id) => { const names = []; for (const c of (fc[id] || { dom: [] }).dom) { const n = colourName(c); if (!names.includes(n)) names.push(n); } return names.slice(0, 3); };
const un = w.countries.filter((c) => c.un);
const out = un.map((c) => ({
  id: c.id, iso2: c.iso2, name: c.name, colours: colours(c.id), aliases: ALIAS[c.id] || [], cont: c.cont.startsWith('Seven') ? (c.id === 'MDV' ? 'Asia' : 'Africa') : c.cont, pop: c.pop, notable: NOTABLE.includes(c.id),
  island: !c.land.length, nbrs: [...new Set([...(c.land || []), ...(c.sea || [])])].filter((id) => un.some((u) => u.id === id)).sort(),
}));
fs.writeFileSync(new URL('../content/countries.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'countries,', out.filter((c) => c.notable).length, 'notable,', out.filter((c) => c.island).length, 'islands');
const miss = NOTABLE.filter((id) => !out.some((c) => c.id === id)); if (miss.length) console.log('MISSING notable ids', miss);
