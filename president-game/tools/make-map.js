/* Builds js/map.js, the state outlines. Only needed to change the map: the result is committed.
   Usage: npm install us-atlas@3 topojson-client@3 topojson-simplify@3 in a spare folder, then
          node tools/make-map.js <that folder>/node_modules */
const fs = require('fs'), path = require('path'), at = p => path.join(path.resolve(process.argv[2]), p);
const client = require(at('topojson-client/dist/topojson-client.js')), simp = require(at('topojson-simplify/dist/topojson-simplify.js'));
const raw = JSON.parse(fs.readFileSync(at('us-atlas/counties-albers-10m.json')));
const topo = simp.simplify(simp.presimplify(raw), 1.1);
const FIPS = '01AL02AK04AZ05AR06CA08CO09CT10DE11DC12FL13GA15HI16ID17IL18IN19IA20KS21KY22LA23ME24MD25MA26MI27MN28MS29MO30MT31NE32NV33NH34NJ35NM36NY37NC38ND39OH40OK41OR42PA44RI45SC46SD47TN48TX49UT50VT51VA53WA54WV55WI56WY'.match(/\d\d\D\D/g).map(x => [x.slice(0, 2), x.slice(2)]);
// Districts that award their own electoral vote, drawn along whole counties. The real lines split a few counties.
const M1 = ['005', '011', '013', '015', '023', '031'].map(x => '23' + x), N2 = ['055', '155'].map(x => '31' + x);
const N1 = ['021', '023', '025', '037', '039', '053', '109', '119', '141', '143', '153', '159', '167', '177'].map(x => '31' + x);
const counties = raw.objects.counties.geometries.map(g => g.id), pickC = ids => client.merge(topo, topo.objects.counties.geometries.filter(g => ids.includes(g.id)));
const rest = (st, used) => counties.filter(id => id.startsWith(st) && !used.includes(id));
const shapes = Object.fromEntries(FIPS.map(([id, st]) => [st, client.feature(topo, topo.objects.states.geometries.find(g => g.id === id)).geometry]));
Object.assign(shapes, { M1: pickC(M1), M2: pickC(rest('23', M1)), N1: pickC(N1), N2: pickC(N2), N3: pickC(rest('31', [...N1, ...N2])) });

const area = r => Math.abs(r.reduce((n, p, i) => { const q = r[(i + 1) % r.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
// Where a wide label fits best: the point farthest from the outline, counting sideways room as worth less.
function spot(r) {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); let best = [-1];
  for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
    const x = a + (b - a) * i / 40, y = c + (d - c) * j / 40; if (!inside(x, y, r)) continue;
    let m = 1e9; r.forEach((p, k) => { const q = r[(k + 1) % r.length]; for (let t = 0; t <= 1; t += 0.25) m = Math.min(m, Math.hypot((p[0] + (q[0] - p[0]) * t - x) * 0.7, p[1] + (q[1] - p[1]) * t - y)); });
    if (m > best[0]) best = [m, x, y];
  }
  return [Math.round(best[1]), Math.round(best[2])];
}
const out = {};
for (const [k, g] of Object.entries(shapes)) {
  let rings = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0].slice(0, -1)).sort((a, b) => area(b) - area(a));
  rings = rings.filter((r, i) => !i || area(r) > 4);
  const d = rings.map(r => { let px = 0, py = 0; return r.map(([x, y], i) => { const X = Math.round(x * 10), Y = Math.round(y * 10), t = `${i ? 'l' : 'M'}${(X - px) / 10},${(Y - py) / 10}`; px = X; py = Y; return t; }).join('') + 'Z'; }).join('').replace(/,-/g, '-').replace(/(^|[^\d])0\./g, '$1.');
  out[k] = [d, ...spot(rings[0])];
}
fs.writeFileSync(path.join(__dirname, '../js/map.js'), `/* State outlines: path, then where the label goes. Made by tools/make-map.js, not edited by hand.
   Shapes: US Census Bureau cartographic boundary files (public domain), through the us-atlas package
   (ISC license, copyright 2013-2019 Michael Bostock). Drawn on a 975 by 610 Albers map with Alaska and Hawaii inset. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  PG.MAP = {
${Object.entries(out).map(([k, v]) => `    ${k}: ${JSON.stringify(v).replace(/"/g, "'")}`).join(',\n')}
  };
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
`);
console.log(Object.keys(out).length, 'shapes', fs.statSync(path.join(__dirname, '../js/map.js')).size, 'bytes');
