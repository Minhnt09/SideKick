// The current account API exposes only a 2000-character description. Keep the
// note readable and append a validated, versioned trailer at the wire boundary.
export type TaskFields = {
  color?: 'blue' | 'green' | 'orange' | 'purple' | 'cyan' | 'slate' | 'lavender' | 'rose';
  progress?: number;
  job?: number;
  priority?: number;
  stage?: number;
  due?: string;
  focusDay?: string;
  description?: string;
};
const marker = '\n[SideKick:todo:1:';
export function wireDescription(t: TaskFields) {
  const { job, priority, stage, due, focusDay, description, progress } = t;
  const extra = t.color === 'lavender' || t.color === 'rose' ? t.color : undefined;
  if (
    [extra, job, priority, stage, due, focusDay, progress].every((x) => x === undefined) &&
    !description?.includes(marker)
  )
    return description;
  return (
    (description ?? '') +
    marker +
    [job, priority, stage, due, focusDay, description === undefined ? '0' : '1'].join('|') +
    (extra ? '|' + (progress ?? '') + '|' + extra : progress === undefined ? '' : '|' + progress) +
    ']'
  );
}
export function readFields(text: string): TaskFields | null {
  const at = text.lastIndexOf(marker);
  if (at < 0) return null;
  const parts =
    /^([012]?)\|([012]?)\|([012]?)\|(\d{4}-\d{2}-\d{2}|)\|(\d{4}-\d{2}-\d{2}|)\|([01])(?:\|(\d{1,2}|)(?:\|(lavender|rose))?)?\]$/.exec(
      text.slice(at + marker.length),
    );
  if (!parts || (parts[7] === '' && !parts[8]) || (parts[6] === '0' && at !== 0)) return null;
  const [, job, priority, stage, due, focusDay, hasNote, progress] = parts;
  return {
    description: hasNote === '1' ? text.slice(0, at) : undefined,
    ...(parts[8] === 'lavender' || parts[8] === 'rose' ? { color: parts[8] } : {}),
    ...(progress && { progress: +progress }),
    ...(job && { job: +job }),
    ...(priority && { priority: +priority }),
    ...(stage && { stage: +stage }),
    ...(due && { due }),
    ...(focusDay && { focusDay }),
  };
}
