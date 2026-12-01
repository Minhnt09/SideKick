import type { Command } from '../db/database';
import { encode } from './transport';

export const MAX_COMMAND_CHANGES = 2000;
// Leave room for PostgreSQL jsonb spacing and the RPC envelope below its 10 MB limit.
export const MAX_COMMAND_BYTES = 9_000_000;
export function commandChanges(images: Command['images']) {
  return images.map((i) => ({
    table: i.table,
    id: i.id,
    expectedRev: i.before?.rev ?? 0,
    after: i.after ? encode(i.after) : null,
  }));
}
function imageBytes(image: Command['images'][number]): number {
  return new TextEncoder().encode(JSON.stringify(commandChanges([image])[0])).length;
}
export function partitionImages(images: Command['images']): Command['images'][] {
  const groups: Command['images'][] = [];
  let group: Command['images'] = [],
    bytes = 2;
  for (const image of images) {
    const size = imageBytes(image);
    if (size + 2 > MAX_COMMAND_BYTES)
      throw new Error('Một bản ghi vượt giới hạn đồng bộ. Rút gọn nội dung trước khi thử lại.');
    if (
      group.length &&
      (group.length >= MAX_COMMAND_CHANGES || bytes + size + 1 > MAX_COMMAND_BYTES)
    ) {
      groups.push(group);
      group = [];
      bytes = 2;
    }
    bytes += size + (group.length ? 1 : 0);
    group.push(image);
  }
  if (group.length) groups.push(group);
  return groups;
}
export function assertCommandFits(images: Command['images']): void {
  if (partitionImages(images).length > 1)
    throw new Error(
      'Bản nhập vượt giới hạn đồng bộ mỗi lần (2.000 bản ghi hoặc 9 MB dữ liệu gửi). Chia nhỏ bản sao rồi nhập lại; chưa có dữ liệu nào được thay đổi.',
    );
}
