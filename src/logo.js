// 30Dcs⁺ — eski ekranların yatay tarama çizgilerinden kurulan harfler.
const FONT = {
  3: ['.####.', '##..##', '....##', '..###.', '....##', '##..##', '.####.'],
  0: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  D: ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##', '#####.'],
  c: ['.....', '.....', '.####', '##...', '##...', '##...', '.####'],
  s: ['.....', '.....', '.####', '##...', '.###.', '...##', '####.'],
  '+': ['.#.', '###', '.#.', '...', '...', '...', '...'],
};
// Her satırın kesintisiz parçaları: [x, y, uzunluk]
export function bars(word, gap = 1) {
  const out = []; let x0 = 0;
  for (const [i, c] of [...word].entries()) {
    const g = FONT[c]; if (c === 'D' && i) x0 += 1; // sıfır ile D birbirine karışmasın
    g.forEach((row, y) => { for (const m of row.matchAll(/#+/g)) out.push([x0 + m.index, y, m[0].length, c]); });
    x0 += g[0].length + gap;
  }
  return { bars: out, width: x0 - gap, height: 7 };
}
// Satırların rengi style.css içindedir (.l0 … .l6): kâğıt beyazından dersin rengine, oradan gölgeye iner.
export function logo(word = '30Dcs+', { h = .74 } = {}) {
  const b = bars(word), rects = b.bars.map(([x, y, w, c]) => `<rect class="l${y}${c === '+' ? ' plus' : ''}" x="${x}" y="${y + (1 - h) / 2}" width="${w}" height="${h}" rx="${h * .36}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} ${b.height}" aria-hidden="true">${rects}</svg>`;
}
