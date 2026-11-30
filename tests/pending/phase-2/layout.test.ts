import {expect,test} from 'vitest';
import {layoutTasks} from '../../src/core/calendar/layout';
import type {Task} from '../../src/core/db/schemas';
const task=(id:string,start:number,end:number):Task=>({id,title:id,date:'2026-11-29',start,end,status:'todo',color:'blue',createdBy:'manual',createdAt:'2026-11-29T00:00:00Z',updatedAt:'2026-11-29T00:00:00Z',rev:1});
test('cụm chồng lấn giới hạn cột và chạm đầu mút tái dùng cột',()=>{
 const rows=layoutTasks([task('a',0,60),task('b',0,30),task('c',0,15),task('d',30,60),task('e',60,61)],2);
 expect(rows.find(row=>row.task.id==='c')?.hidden).toBe(true);
 expect(rows.find(row=>row.task.id==='d')?.column).toBe(1);
 expect(rows.find(row=>row.task.id==='e')?.columns).toBe(1);
 expect(rows.find(row=>row.task.id==='e')?.height).toBe(20);
});
