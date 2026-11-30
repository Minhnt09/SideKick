import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome'});
const results=[];
for(const handles of [true,false]){
 const context=await browser.newContext({viewport:{width:1180,height:820},hasTouch:true,isMobile:false});
 const page=await context.newPage();await page.goto('http://127.0.0.1:43178/?handles='+(handles?'1':'0'));
 await page.waitForTimeout(250);
 const cdk=page.locator(handles?'.cdk-card .lab-handle':'.cdk-card');
 const box=await cdk.boundingBox();if(!box)throw new Error('CDK chưa render');
 await page.mouse.move(box.x+25,box.y+20);await page.mouse.down();await page.mouse.move(box.x+25,box.y+68,{steps:12});await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('output')?.textContent?.includes('cdk'));
 const mouseCDK=await page.locator('output').innerText();
 const p=await page.locator('.pointer-card .lab-handle').first().boundingBox();if(!p)throw new Error('Pointer chưa render');
 await page.mouse.move(p.x+20,p.y+20);await page.mouse.down();await page.mouse.move(p.x+20,p.y+68,{steps:12});await page.mouse.up();
 const mousePointer=await page.locator('output').innerText();
 const resize=await page.locator('.pointer-card [data-drag-mode="resize"]').boundingBox();if(!resize)throw new Error('Không có mép dưới');
 await page.mouse.move(resize.x+20,resize.y+20);await page.mouse.down();await page.mouse.move(resize.x+20,resize.y+44,{steps:8});await page.mouse.up();
 const customResize=await page.locator('output').innerText();
 const cdp=await context.newCDPSession(page);
 async function swipe(selector,hold=0){
  await page.locator('.lab-scroll').evaluate(el=>el.scrollTop=0);
  const b=await page.locator(selector).boundingBox();if(!b)throw new Error('Không có vùng cảm ứng');
  const x=b.x+b.width/2,y=b.y+Math.min(b.height-10,120);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  if(hold)await new Promise(resolve=>setTimeout(resolve,hold));
  for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*8}]});await new Promise(resolve=>setTimeout(resolve,20));}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  return {scroll:await page.locator('.lab-scroll').evaluate(el=>el.scrollTop),result:await page.locator('output').innerText()};
 }
 const cdkBody=await swipe('.cdk-card',0);
 const pointerBody=await swipe('.pointer-card .task-open',0);
 const cdkHold=await swipe('.cdk-card',200);
 const cdkHandle=handles?await swipe('.cdk-card .lab-handle',200):null;
 const pointerHandle=await swipe('.pointer-card [data-drag-mode="move"]',0);
 results.push({handles,mouseCDK,mousePointer,customResize,cdkBody,pointerBody,cdkHold,cdkHandle,pointerHandle});
 await context.close();
}
await writeFile('docs/reviews/phase-3/experiment/results.json',JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));await browser.close();
