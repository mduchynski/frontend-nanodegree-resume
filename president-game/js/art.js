/* Title-screen illustration: the north front of the White House at dusk. Original drawing, no outside files. */
(function (root) {
  const PG = (root.PG = root.PG || {});
  const r = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`;
  const wall = '#e9e6dd', shade = '#c5c6c8', deep = '#8f98a5', glow = '#ffd98a', dark = '#2c3a4c';
  const win = (x, y, w, h, lit) => r(x - 3, y - 3, w + 6, h + 6, '#f7f5ee') + r(x, y, w, h, lit ? glow : '#53657c') + r(x + w / 2 - 1, y, 2, h, '#f7f5ee') + r(x, y + h / 2 - 1, w, 2, '#f7f5ee');
  let o = '';
  // Sky and stars
  o += '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16263f"/><stop offset=".45" stop-color="#3a5478"/><stop offset=".72" stop-color="#d99a72"/><stop offset=".84" stop-color="#f3c691"/></linearGradient></defs>';
  o += r(0, 0, 1200, 675, 'url(#sky)');
  for (let i = 0; i < 46; i++) o += `<circle cx="${(i * 271) % 1200}" cy="${(i * 97) % 230}" r="${i % 5 ? 0.9 : 1.6}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`;
  // Distant tree line
  for (let i = 0; i < 34; i++) o += `<ellipse cx="${i * 38 - 20}" cy="${538 - ((i * 53) % 22)}" rx="38" ry="${44 + ((i * 31) % 26)}" fill="#33465a"/>`;
  // Low colonnades running to the East and West Wings
  [[96, 214], [890, 214]].forEach(([x, w]) => {
    o += r(x, 482, w, 66, shade) + r(x - 4, 474, w + 8, 9, wall) + r(x, 466, w, 8, shade);
    for (let i = 0; i < 9; i++) o += r(x + 9 + i * 23, 492, 13, 44, i % 3 === 1 ? glow : '#6d7d91') + r(x + 3 + i * 23, 484, 4, 60, wall);
  });
  // Main house
  [[385, 1], [790, 1]].forEach(([x]) => { o += r(x, 268, 26, 44, shade) + r(x - 3, 264, 32, 6, wall); });
  o += r(345, 296, 510, 22, deep) + r(300, 330, 600, 218, wall);
  o += r(292, 322, 616, 10, '#f7f5ee') + r(296, 332, 608, 4, shade);
  o += r(300, 304, 600, 4, '#f7f5ee'); for (let i = 0; i < 75; i++) o += r(302 + i * 8, 308, 3, 14, '#f0ede4');
  for (let i = 0; i < 12; i++) o += r(297 + i * 54.2, 302, 9, 22, '#f7f5ee');
  o += r(300, 488, 600, 5, shade);
  [322, 372, 422, 472, 706, 756, 806, 856].forEach((x, i) => {
    o += win(x, 350, 22, 38, i % 3 !== 1) + win(x, 418, 22, 56, i % 4 !== 2) + win(x, 506, 22, 24, i % 2 === 0);
    // Alternating triangular and curved hoods
    o += i % 2 ? `<path d="M${x - 7} 411Q${x + 11} 396 ${x + 29} 411Z" fill="#f7f5ee"/>` : `<path d="M${x - 7} 411L${x + 11} 399L${x + 29} 411Z" fill="#f7f5ee"/>`;
  });
  // Portico
  o += r(512, 346, 176, 200, '#d6d3ca');
  [533, 589, 645].forEach(x => { o += win(x, 360, 22, 36, true); });
  o += win(533, 430, 22, 62, true) + win(645, 430, 22, 62, true);
  o += r(576, 424, 48, 116, '#f7f5ee') + '<path d="M576 440Q600 408 624 440Z" fill="#ffe7b0"/>' + r(582, 444, 36, 96, '#fff0c9') + r(599, 444, 2, 96, '#c9a75c');
  o += '<path d="M600 440V478" stroke="#3b2f1b" stroke-width="1.5"/><path d="M592 478h16l-3 20h-10z" fill="#ffcf66"/>';
  [514, 566, 618, 670].forEach(x => { o += r(x, 352, 16, 186, '#fbf9f3') + r(x + 11, 352, 5, 186, '#d0cec7') + r(x - 4, 346, 24, 7, '#fff') + r(x - 3, 536, 22, 8, '#fff'); });
  o += r(500, 324, 200, 22, '#f7f5ee') + r(500, 342, 200, 4, shade) + '<path d="M494 324L600 272L706 324Z" fill="#f7f5ee"/><path d="M522 319L600 281L678 319Z" fill="#d9d6cd"/>';
  o += r(488, 544, 224, 7, '#f7f5ee') + r(476, 551, 248, 7, shade);
  // Flag
  o += r(598.5, 176, 3, 98, '#e9e6dd') + '<circle cx="600" cy="174" r="3.5" fill="#d9b45a"/><g transform="translate(602 180) skewY(4)">';
  for (let i = 0; i < 7; i++) o += r(0, i * 5, 62, 5, i % 2 ? '#fff' : '#b83a35');
  o += r(0, 0, 26, 20, '#2b4a7d'); for (let i = 0; i < 12; i++) o += `<circle cx="${4 + (i % 4) * 6}" cy="${4 + Math.floor(i / 4) * 6}" r="1.1" fill="#fff"/>`;
  o += '</g>';
  // Lawn, drive and fountain
  o += '<path d="M0 552Q600 538 1200 552V675H0Z" fill="#3f6a47"/><path d="M0 604Q600 574 1200 604V675H0Z" fill="#2f5539"/><path d="M330 562Q600 548 870 562Q1010 580 940 600Q600 566 260 600Q190 580 330 562Z" fill="#a9a79f" opacity=".75"/>';
  o += '<ellipse cx="600" cy="622" rx="118" ry="17" fill="#dcdad2"/><ellipse cx="600" cy="620" rx="106" ry="12" fill="#6f93b3"/>';
  for (let i = -3; i <= 3; i++) o += `<path d="M600 618Q${600 + i * 13} ${572 + Math.abs(i) * 7} ${600 + i * 26} 619" stroke="#e8f1f7" stroke-width="2" fill="none" opacity=".8"/>`;
  for (let i = 0; i < 23; i++) { const x = 480 + i * 11; o += `<circle cx="${x}" cy="${642 - ((x - 600) / 40) ** 2 * 0.9}" r="5" fill="${i % 2 ? '#c9413b' : '#e7685a'}"/>`; }
  // Hedges and framing trees
  [[300, 176], [724, 176]].forEach(([x, w]) => { o += r(x, 534, w, 20, '#294b34', 'rx="9"'); });
  [[70, 1], [1130, 1], [205, .7], [1000, .7]].forEach(([x, k]) => { o += r(x - 7 * k, 470, 14 * k, 100, '#2a2620'); [[0, 400, 74], [-46, 438, 56], [46, 436, 58], [0, 456, 64]].forEach(([dx, y, q]) => { o += `<ellipse cx="${x + dx * k}" cy="${560 - (560 - y) * k}" rx="${q * k}" ry="${q * 0.84 * k}" fill="${dx ? '#1f3a2c' : '#26473400'.slice(0, 7)}"/>`; }); });
  PG.whiteHouse = `<svg class="art" viewBox="0 0 1200 675" preserveAspectRatio="xMidYMax slice" role="img" aria-label="The White House at dusk, seen from the north lawn">${o}</svg>`;
  /* Small pictures for the newspaper, in one ink on newsprint. Original drawings. */
  const ink = '#3b3a35', mid = '#8d897d', pale = '#d9d4c5';
  const pic = body => `<svg viewBox="0 0 320 150" role="img" aria-hidden="true"><defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="${pale}"/><rect width="1.4" height="4" fill="${mid}"/></pattern></defs><rect width="320" height="150" fill="${pale}"/>${body}</svg>`;
  const cols = (x, y, w, h, n, f) => Array.from({ length: n }, (_, i) => r(x + i * w / n + 2, y, w / n - 5, h, f)).join('');
  const ground = r(0, 128, 320, 22, 'url(#hatch)') + r(0, 127, 320, 2, ink);
  PG.press = {
    capitol: pic(ground + r(30, 88, 260, 40, '#f3efe2') + cols(34, 94, 252, 34, 21, mid) + r(26, 84, 268, 5, ink) + r(112, 70, 96, 58, '#f3efe2') + cols(116, 86, 88, 42, 8, ink) + '<path d="M108 84 L160 64 L212 84 Z" fill="#f3efe2" stroke="' + ink + '" stroke-width="2"/>' + r(130, 46, 60, 22, '#f3efe2') + cols(132, 48, 56, 20, 9, mid) + '<path d="M128 46 Q132 16 160 14 Q188 16 192 46 Z" fill="#f3efe2" stroke="' + ink + '" stroke-width="2"/><path d="M160 14 Q174 18 178 46 H160 Z" fill="url(#hatch)"/>' + r(154, 4, 12, 12, ink)),
    house: pic(ground + r(50, 62, 220, 66, '#f3efe2') + r(46, 56, 228, 7, ink) + cols(58, 72, 60, 18, 4, ink) + cols(202, 72, 60, 18, 4, ink) + cols(58, 100, 60, 20, 4, ink) + cols(202, 100, 60, 20, 4, ink) + '<path d="M118 60 L160 36 L202 60 Z" fill="#f3efe2" stroke="' + ink + '" stroke-width="2"/><path d="M160 41 L192 58 H160 Z" fill="url(#hatch)"/>' + r(122, 60, 76, 68, mid) + cols(122, 62, 76, 66, 4, '#f3efe2') + r(159, 14, 2, 24, ink) + r(161, 14, 24, 13, 'url(#hatch)', `stroke="${ink}"`)),
    court: pic(ground + '<path d="M66 62 L160 22 L254 62 Z" fill="#f3efe2" stroke="' + ink + '" stroke-width="2"/><path d="M96 56 L160 29 L224 56 Z" fill="url(#hatch)"/>' + r(66, 62, 188, 8, ink) + r(74, 70, 172, 48, mid) + cols(74, 70, 172, 48, 8, '#f3efe2') + r(62, 118, 196, 5, '#f3efe2', `stroke="${ink}"`) + r(54, 123, 212, 5, '#f3efe2', `stroke="${ink}"`)),
    world: pic(`<circle cx="160" cy="75" r="62" fill="#f3efe2" stroke="${ink}" stroke-width="2"/><path d="M118 40 q20 -18 44 -14 q6 14 -8 20 q4 16 -14 20 q-6 18 -20 8 q-14 -14 -2 -34Z M170 62 q22 -10 40 4 q6 26 -14 46 q-12 4 -14 -14 q-18 -10 -12 -36Z M120 96 q14 -4 20 10 q-2 16 -10 18 q-12 -12 -10 -28Z" fill="url(#hatch)" stroke="${ink}"/><g fill="none" stroke="${mid}"><ellipse cx="160" cy="75" rx="28" ry="62"/><path d="M98 75 H222 M107 45 H213 M107 105 H213"/></g>`),
    town: pic(ground + '<g fill="url(#hatch)"><path d="M0 30 q30 -24 62 -8 q30 -22 62 -2 q36 -20 66 2 q34 -18 62 4 q30 -10 68 6 V0 H0Z"/></g>' + [[28, 74, 40], [76, 52, 46], [130, 84, 34], [172, 40, 40], [220, 68, 44], [272, 80, 30]].map(([x, y, w]) => r(x, y, w, 128 - y, '#f3efe2', `stroke="${ink}" stroke-width="2"`) + cols(x + 4, y + 10, w - 6, 9, 3, ink) + cols(x + 4, y + 28, w - 6, 9, 3, mid)).join('') + `<g stroke="${ink}" stroke-width="1.5">${Array.from({ length: 26 }, (_, i) => `<path d="M${i * 13 + 4} ${36 + (i * 37) % 40} l-6 16"/>`).join('')}</g>`),
    rally: pic(ground + r(120, 82, 80, 46, '#f3efe2', `stroke="${ink}" stroke-width="2"`) + r(112, 76, 96, 7, ink) + r(158, 60, 3, 17, ink) + `<circle cx="160" cy="58" r="4" fill="${ink}"/><path d="M160 90 l4 9 h10 l-8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 h10Z" fill="url(#hatch)" stroke="${ink}"/>` + [[40, 40], [66, 26], [92, 46], [228, 44], [256, 24], [284, 42]].map(([x, y], i) => `<path d="M${x} ${y + 14} q4 30 -4 74" stroke="${mid}" fill="none"/><ellipse cx="${x}" cy="${y}" rx="12" ry="15" fill="${i % 2 ? 'url(#hatch)' : '#f3efe2'}" stroke="${ink}" stroke-width="1.5"/>`).join(''))
  };
})(window);
