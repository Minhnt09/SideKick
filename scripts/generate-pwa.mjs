import { readFile, writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
const css = await readFile('src/styles/tokens.css', 'utf8');
const blocks = [css.slice(0, css.indexOf(':root[data-theme=')), css.slice(css.indexOf(':root[data-theme='))];
await mkdir('public/icons', { recursive: true });
for (const [index, theme] of ['light', 'dark'].entries()) {
  const token = (name) => {
    const value = new RegExp('--' + name + ':\\s*(#[0-9a-f]{6})', 'i').exec(blocks[index])?.[1];
    if (!value) throw new Error('Thiếu token ' + name);
    return value;
  };
  const background = token('calendar-background'),
    surface = token('surface-background'),
    ink = token('text-primary'),
    red = token('sunday-small-text'),
    line = token('divider');
  for (const mask of [false, true]) {
    const drawing = `<rect x="80" y="72" width="352" height="368" rx="12" fill="${surface}" stroke="${ink}" stroke-width="10"/><path d="M80 156H432M168 56V96M344 56V96" stroke="${ink}" stroke-width="12"/><path d="M248 110C220 99 220 143 248 132M260 138V106L282 138V106" fill="none" stroke="${ink}" stroke-width="7"/><path d="M112 192H400" stroke="${line}" stroke-width="4"/><path d="M178 230H326L230 374" stroke="${red}" stroke-width="32" stroke-linejoin="round" fill="none"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${background}"/>${mask ? '<g transform="translate(51.2 51.2) scale(.8)">' : ''}${drawing}${mask ? '</g>' : ''}</svg>`;
    for (const size of [192, 512, ...(mask ? [] : [180])])
      await sharp(Buffer.from(svg))
        .resize(size, size)
        .png()
        .toFile(`public/icons/${theme}-${mask ? 'maskable-' : ''}${size}.png`);
    if (!mask) await writeFile(`public/icons/${theme}.svg`, svg);
  }
  const manifest = {
    id: '/',
    name: 'SideKick',
    short_name: 'SideKick',
    description: 'Lịch cá nhân, chi tiêu và ghi chú tiếng Việt',
    lang: 'vi',
    dir: 'ltr',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    theme_color: background,
    background_color: background,
    icons: [
      ...['192', '512'].map((size) => ({
        src: `/icons/${theme}-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
        purpose: 'any',
      })),
      ...['192', '512'].map((size) => ({
        src: `/icons/${theme}-maskable-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
        purpose: 'maskable',
      })),
    ],
  };
  await writeFile(`public/manifest-${theme}.webmanifest`, JSON.stringify(manifest, null, 2) + '\n');
  if (theme === 'light')
    await writeFile('public/manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
}
