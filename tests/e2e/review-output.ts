import { test } from '@playwright/test';
import { join } from 'node:path';

export function reviewPath(relativePath: string): string {
  return process.env['CAPTURE_REVIEW'] === '1'
    ? join('docs', 'reviews', relativePath)
    : test.info().outputPath('reviews', relativePath);
}
