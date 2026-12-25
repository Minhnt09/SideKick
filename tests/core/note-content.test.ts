import { test, expect } from 'vitest';
import { readNote, writeNote, noteText, type Part } from '../../src/core/lib/note-content';
import { searchNotes } from '../../src/core/db/queries';

test('Ghi chú văn bản giữ nguyên, không diễn giải mã hoặc ảnh ngoài', () => {
  for (const text of [
    'Ghi chú\nabc',
    '[SideKick:note:1]\n["",{"kind":"image","src":"https://example.org"},""]',
    '[SideKick:note:1]\n["",{"kind":"table","rows":[["a"],[]]},""]',
    '[SideKick:note:1]\n{',
  ]) {
    expect(readNote(text)).toEqual([text]);
    expect(readNote(writeNote([text]))).toEqual([text]);
  }
});
test('Giữ nguyên bảng, cột, ảnh và chỉ tìm theo nội dung hiển thị', () => {
  const parts: Part[] = [
    'A',
    {
      kind: 'table',
      rows: [
        ['Mã hàng', 'Giá'],
        ['Hạt điều', '100'],
      ],
    },
    '',
    { kind: 'image', src: 'data:image/png;base64,AAAA' },
    '',
    { kind: 'columns', rows: [['Trái', 'Phải']] },
    'B',
  ];
  const body = writeNote(parts);
  expect(readNote(body)).toEqual(parts);
  expect(noteText(body)).not.toContain('base64');
  const notes = [{ title: 'Danh sách', body, updatedAt: '', id: '1' }];
  expect(searchNotes(notes, 'hat dieu')).toEqual(notes);
  expect(searchNotes(notes, 'base64')).toHaveLength(0);
});
