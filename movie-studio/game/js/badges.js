// Achievement badges as SVG. Used in the game and by tools/steam-icons.mjs, which turns them into Steam's icon files.
import { LIST } from './achievements.js';
const Y = '#ffc27a', C = '#ff7059', W = '#fff1e2', G = '#7fe0bd', K = '#2a0b12';
const GLYPH = { // drawn on a 64 by 64 square
  ticket: `<path d="M8 20h48v8a5 5 0 0 0 0 10v8H8v-8a5 5 0 0 0 0-10z" fill="${Y}"/><path d="M40 20v26" stroke="${K}" stroke-width="2.500" stroke-dasharray="3 3"/><path d="M24 25l2.700 5.500 6 .8-4.400 4.200 1.100 6L24 38.600l-5.400 2.900 1.100-6-4.400-4.200 6-.8z" fill="${C}"/>`,
  coin: `<circle cx="32" cy="32" r="21" fill="#c9822c"/><circle cx="32" cy="31" r="18" fill="${Y}"/><path d="M38 25c-1.500-2.500-4-3-6-3-4 0-6.500 2-6.500 5 0 7 13 3 13 9.500 0 3-3 5-6.500 5-3 0-5.500-1-7-3.500M32 18v26" fill="none" stroke="${K}" stroke-width="3.200" stroke-linecap="round"/>`,
  star: `<path d="M32 9l7 14.500 16 2-11.700 11 3 15.800L32 44.600l-14.300 7.700 3-15.800L9 25.500l16-2z" fill="${Y}"/>`,
  heart: `<path d="M32 52C12 38 10 28 12 22c3-9 15-10 20 0 5-10 17-9 20 0 2 6 0 16-20 30z" fill="${C}"/>`,
  crash: `<path d="M9 14l14 12 9-5 9 16 6-3 6 14" fill="none" stroke="${C}" stroke-width="6" stroke-linejoin="round"/><path d="M57 54l-14-2 11-10z" fill="${C}"/><path d="M8 54h34" stroke="${W}" stroke-width="4"/>`,
  climb: `<path d="M8 38l12 10 10-8 10-14 8-6" fill="none" stroke="${G}" stroke-width="6" stroke-linejoin="round"/><path d="M58 10l-4 16-11-11z" fill="${G}"/><path d="M8 32h48" stroke="${W}" stroke-width="2.500" stroke-dasharray="5 4"/>`,
  envelope: `<path d="M8 18h48v30H8z" fill="${W}"/><path d="M8 18l24 18 24-18" fill="none" stroke="${C}" stroke-width="4"/><circle cx="32" cy="36" r="6" fill="${C}"/>`,
  trophy: `<path d="M20 10h24v14a12 12 0 0 1-24 0z" fill="${Y}"/><path d="M20 14h-9c0 9 4 13 10 13M44 14h9c0 9-4 13-10 13" fill="none" stroke="${Y}" stroke-width="4"/><path d="M29 35h6v9h-6z" fill="#c9822c"/><path d="M20 44h24v9H20z" fill="${C}"/>`,
  reels: `<circle cx="24" cy="26" r="16" fill="${W}"/><circle cx="24" cy="17" r="4" fill="${K}"/><circle cx="16" cy="28" r="4" fill="${K}"/><circle cx="32" cy="28" r="4" fill="${K}"/><circle cx="44" cy="42" r="12" fill="${C}"/><circle cx="44" cy="36" r="3" fill="${K}"/><circle cx="39" cy="45" r="3" fill="${K}"/><circle cx="49" cy="45" r="3" fill="${K}"/>`,
  globe: `<circle cx="24" cy="32" r="16" fill="${C}"/><circle cx="40" cy="32" r="16" fill="${G}" fill-opacity=".85"/><path d="M32 18.200a16 16 0 0 1 0 27.600 16 16 0 0 1 0-27.600z" fill="${W}"/>`,
  pen: `<path d="M12 10h32v44H12z" fill="${W}"/><path d="M18 20h20M18 27h20M18 34h12" stroke="#a98aa6" stroke-width="3"/><path d="M29 44l22-24 6 6-22 23-8 2z" fill="${C}"/>`,
  gate: `<path d="M8 54V24h10v30zM46 54V24h10v30z" fill="${W}"/><path d="M6 14h52v11H6z" fill="${C}"/><path d="M22 54V36a10 10 0 0 1 20 0v18z" fill="${Y}"/><path d="M12 19.500h40" stroke="${W}" stroke-width="3" stroke-dasharray="4 3"/>`,
  tv: `<path d="M8 14h48v32H8z" fill="${W}"/><path d="M12 18h40v24H12z" fill="#8f57a6"/><path d="M28 23l11 7-11 7z" fill="${Y}"/><path d="M22 52h20" stroke="${W}" stroke-width="5"/>`,
  crown: `<path d="M8 20l12 12 12-19 12 19 12-12-5 30H13z" fill="${Y}"/><path d="M13 45h38v6H13z" fill="#c9822c"/><circle cx="32" cy="36" r="4" fill="${C}"/>`,
  medal: `<path d="M18 6h11l5 20h-10zM46 6H35l-5 20h10z" fill="${C}"/><circle cx="32" cy="40" r="16" fill="#c9822c"/><circle cx="32" cy="39" r="13.500" fill="${Y}"/><path d="M32 30l2.700 5.600 6.200.8-4.500 4.300 1.100 6.100-5.500-3-5.500 3 1.100-6.100-4.500-4.300 6.200-.8z" fill="#c9822c"/>`,
};
export function badge(id, { size = 48, won = true } = {}) {
  const a = LIST.find((x) => x.id === id), hue = { ticket: '#5a2140', coin: '#5b3a1e', star: '#3d2a66', heart: '#4a1c4d', crash: '#3a1a31', climb: '#173f3d', envelope: '#6a2547', trophy: '#51408c', reels: '#4a2a86', globe: '#231252', pen: '#5a2140', gate: '#7a3550', tv: '#33203a', crown: '#51408c', medal: '#35152a' }[a.icon];
  const label = a.label ? `<rect x="${64 - 9 - a.label.length * 8.500}" y="47" width="${a.label.length * 8.500 + 7}" height="15" rx="4" fill="${K}"/><text x="${64 - 5.500 - a.label.length * 4.250}" y="59" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="600" font-size="14" fill="${W}">${a.label}</text>` : '';
  return `<svg class="badge" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" ${won ? '' : 'style="filter:grayscale(1) brightness(.62)"'}><rect width="64" height="64" fill="${hue}"/>${GLYPH[a.icon]}${label}</svg>`;
}
