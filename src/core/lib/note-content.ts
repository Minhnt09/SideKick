// Plain notes remain plain. Structured notes alternate paragraphs and inserts.
export type Grid = { kind: 'table' | 'columns'; rows: string[][] };
export type Photo = { kind: 'image'; width?: number; src: string };
export type Part = string | Grid | Photo;
const prefix = '[SideKick:note:1]\n';
export const noteLimit = 50000;

function validInsert(value: unknown): value is Grid | Photo {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  if (value.kind === 'image')
    return (
      (!('width' in value) || (typeof value.width === 'number' && value.width >= 15 && value.width <= 100)) &&
      'src' in value &&
      typeof value.src === 'string' &&
      /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(value.src)
    );
  if (
    (value.kind !== 'table' && value.kind !== 'columns') ||
    !('rows' in value) ||
    !Array.isArray(value.rows)
  )
    return false;
  const rows = value.rows;
  const width = rows[0]?.length;
  return (
    rows.length > 0 &&
    rows.length <= 100 &&
    width >= 1 &&
    width <= 12 &&
    (value.kind === 'table' || (rows.length === 1 && width >= 2 && width <= 4)) &&
    rows.every(
      (row) =>
        Array.isArray(row) && row.length === width && row.every((cell) => typeof cell === 'string'),
    )
  );
}

export function readNote(body: string): Part[] {
  if (body.startsWith(prefix)) {
    try {
      const parts: unknown = JSON.parse(body.slice(prefix.length));
      if (
        Array.isArray(parts) &&
        parts.length % 2 &&
        parts.length <= 101 &&
        parts.every((part, i) => (i % 2 ? validInsert(part) : typeof part === 'string'))
      )
        return parts;
    } catch {
      /* Unrecognized content stays editable as text. */
    }
  }
  return [body];
}

export function writeNote(parts: Part[]): string {
  const first = parts[0];
  return parts.length === 1 && typeof first === 'string' && !first.startsWith(prefix)
    ? first
    : prefix + JSON.stringify(parts);
}

export function noteText(body: string): string {
  if (!body.startsWith(prefix)) return body;
  return readNote(body)
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part.kind === 'image') return 'Ảnh';
      return (
        part.rows
          .flat()
          .filter((cell) => cell.trim())
          .join(' · ') || (part.kind === 'columns' ? 'Chia cột' : 'Bảng')
      );
    })
    .filter(Boolean)
    .join('\n');
}
