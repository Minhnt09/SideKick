// Bản thử kỹ thuật dùng một lần; không thuộc đặc tả hoặc bundle ứng dụng.
import { bootstrapApplication } from '@angular/platform-browser';
import { Component, signal } from '@angular/core';
import { CdkDrag, CdkDragHandle, type DragConstrainPosition, type CdkDragEnd } from '@angular/cdk/drag-drop';
import { PointerDrag, type PointerGesture } from '../../../../src/app/components/pointer-drag';
@Component({
  selector:'app-root', imports:[CdkDrag,CdkDragHandle,PointerDrag],
  template:`<h1>Thử CDK và Pointer Events</h1><p>Chỉ thử kỹ thuật, không thuộc đặc tả.</p>
  <div class="lab-scroll"><div class="lab-board">
    <div class="lab-card cdk-card" cdkDrag [cdkDragStartDelay]="delay" [cdkDragConstrainPosition]="snap" (cdkDragEnded)="cdkEnd($event)">
      @if(handles){<button cdkDragHandle class="lab-handle">Kéo CDK</button>}
      <p>CDK: bước 12 px = 15 phút</p>
    </div>
    <div class="lab-card pointer-card" appPointerDrag (gesture)="pointer($event)" [style.transform]="'translateY('+position()+'px)'" [style.height.px]="height()">
      <button class="lab-handle" data-drag-mode="move">Kéo Pointer</button><p class="task-open">Pointer Events</p>
      <button class="lab-handle" data-drag-mode="resize">Mép dưới</button>
    </div>
  </div></div><output>{{ result() }}</output>`,
  styles:[`.lab-scroll{height:400px;width:600px;overflow:auto;margin:24px;border:1px solid var(--control-border);touch-action:pan-y}.lab-board{height:1152px;position:relative}.lab-card{position:absolute;top:100px;width:220px;height:160px;border:1px solid var(--control-border);background:var(--surface-background);padding:8px}.cdk-card{left:20px}.pointer-card{left:300px}.lab-handle{touch-action:none;min-height:44px}.task-open{touch-action:pan-y}`]
})
class Lab {
  readonly handles=new URLSearchParams(location.search).get('handles')!=='0';
  readonly delay={touch:150,mouse:0};
  readonly position=signal(0); readonly height=signal(160);readonly result=signal('');
  readonly snap:DragConstrainPosition=(point,_drag,rect,pickup)=>({x:point.x-pickup.x,y:rect.top+Math.round((point.y-pickup.y-rect.top)/12)*12});
  private origin=0;private originalHeight=160;
  cdkEnd(event:CdkDragEnd):void {this.result.set(JSON.stringify({kind:'cdk',position:event.source.getFreeDragPosition()}));}
  pointer(event:PointerGesture):void {
    if(event.phase==='start'){this.origin=this.position();this.originalHeight=this.height();}
    if(event.phase==='move'||event.phase==='drop') {
      const delta=Math.round((event.y-event.startY)/12)*12;
      if(event.mode==='move')this.position.set(this.origin+delta);
      else this.height.set(Math.max(20,this.originalHeight+delta));
      this.result.set(JSON.stringify({kind:'pointer',position:this.position(),height:this.height()}));
    }
  }
}
bootstrapApplication(Lab).catch((error:unknown)=>console.error(error));
