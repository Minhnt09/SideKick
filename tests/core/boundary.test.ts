import { ESLint } from 'eslint';
import { expect, test } from 'vitest';
test('eslint chặn Angular trong lõi kể cả import type', async () => {
  const eslint = new ESLint();
  for (const code of ["import { signal } from '@angular/core'; export { signal };", "import type { Signal } from '@angular/core'; export type { Signal };"]) {
    const [result] = await eslint.lintText(code, { filePath: 'src/core/probe.ts' });
    expect(result.messages.some(message => message.ruleId === 'no-restricted-imports')).toBe(true);
  }
});
