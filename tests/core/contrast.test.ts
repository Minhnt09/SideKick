import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

function luminance(hex: string): number {
  const rgb = hex.match(/../g);
  if (!rgb || rgb.length !== 3) throw new Error('Màu sai');
  const values = rgb.map(channel => parseInt(channel, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
function contrast(foreground: string, background: string): number {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05);
}
test('hai token Chủ nhật tối đạt ngưỡng số lớn và nhỏ trên ba nền', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8').split(':root[data-theme="dark"]')[1];
  const token = (name: string) => {
    const result = new RegExp('--' + name + ': #([a-f0-9]{6});', 'i').exec(css);
    if (!result) throw new Error('Thiếu token ' + name);
    return result[1].toLowerCase();
  };
  expect(token('sunday-large-text')).toBe('e2a798');
  expect(token('sunday-small-text')).toBe('e2a798');
  for (const name of ['calendar-background','surface-background','selected-date-background']) {
    expect(contrast(token('sunday-large-text'), token(name))).toBeGreaterThanOrEqual(3);
    expect(contrast(token('sunday-small-text'), token(name))).toBeGreaterThanOrEqual(4.5);
  }
});
