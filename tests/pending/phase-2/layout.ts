import type { Task } from '../db/schemas';

export type PlacedTask = { task: Task; column: number; columns: number; hidden: boolean; hiddenCount: number; top: number; height: number };
export function layoutTasks(tasks: Task[], limit: number): PlacedTask[] {
  const sorted = tasks.filter((task): task is Task & {start:number;end:number} => task.start !== undefined && task.end !== undefined)
    .sort((a,b)=>a.start-b.start || b.end-a.end || a.id.localeCompare(b.id));
  const groups: typeof sorted[] = [];
  let end = -1;
  for (const task of sorted) {
    if (task.start >= end) { groups.push([]); end = task.end; }
    groups[groups.length-1].push(task);
    end = Math.max(end,task.end);
  }
  return groups.flatMap(group => {
    const ends: number[] = [];
    let count = 0;
    const placed = group.map(task => {
      let column = ends.findIndex(value=>value<=task.start);
      if (column < 0) column = ends.length;
      const hidden = column >= limit;
      if (!hidden) ends[column] = task.end;
      else count++;
      return {task,column,columns:0,hidden,hiddenCount:0,top:task.start*.8,height:Math.max(20,(task.end-task.start)*.8)};
    });
    return placed.map(row=>({...row,columns:Math.max(1,ends.length),hiddenCount:count}));
  });
}
