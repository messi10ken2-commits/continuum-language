// Optional companion to QA_CAMERA=ride|cafe|steps|alley|corner in district-inputs.
// Operates the real portal and canvas, never teleports a live actor.
import assert from 'node:assert/strict';
import {worldFloorHeight} from '../continuum-world-model.mjs';

export function cameraFixture(kind,district){
  if(!kind||kind==='ride')return null;
  if(kind==='steps'&&district==='lisboa')return {position:{x:17,z:21.18},yaw:Math.PI,reduced:true};
  if(kind==='cafe'&&district==='tokyo')return {position:{x:-17,z:-5}};
  if(kind==='corner'&&district==='tokyo')return {position:{x:-8,z:-3.2},yaw:.55};
  if(kind==='alley'&&district==='tokyo')return {position:{x:21.55,z:101.8},yaw:-.069,time:'night',weather:'rain'};
  return false;
}

export async function checkCamera({kind,page,mobile,first,nav,state,host,save,touch,middle,gesture,ready}){
  const button=page.locator('.cw-view-toggle');
  const wait=mode=>page.waitForFunction(mode=>document.querySelector('.cw-renderer')?.dataset.cameraMode===mode,mode);
  const switchLens=async mode=>{
    if(mobile)await button.tap();
    else{await host.focus();await page.keyboard.press('v');}
    await wait(mode);
    assert.equal(await button.getAttribute('aria-pressed'),String(mode==='body'));
    const result=await state();
    assert.equal(result.rendererCreates,first.rendererCreates,'switch must not re-create WebGL');
    assert.equal(result.scene,first.scene);
    assert.equal(result.position,first.position,'lens cannot move learner');
    return result;
  };
  function eye(d){
    const p=JSON.parse(d.position);
    assert.equal(d.cameraMode,'body');assert.equal(d.playerVisible,'false');
    assert.equal(+d.cameraX,p.x);assert.equal(+d.cameraZ,p.z);
    assert.ok(Math.abs(+d.cameraDistance-1)<1e-5);
    assert.ok(+d.cameraFov>55&&+d.cameraFov<=84);
    assert.ok(+d.triangles<300000&&+d.drawCalls<500,'camera rendering budget');
  }
  assert.equal(first.cameraMode,'follow');
  const box=await button.boundingBox();
  assert.ok(box.width>=44&&box.height>=44&&box.y>=0);
  assert.equal(await button.getAttribute('aria-keyshortcuts'),'V');
  assert.equal(await button.getAttribute('aria-pressed'),'false');
  const header=await page.locator('.cw-header').evaluate(el=>[...el.children].map(c=>{
    const b=c.getBoundingClientRect();return [b.x,b.right];
  }).sort((a,b)=>a[0]-b[0]));
  assert.ok(header.every((b,i)=>!i||b[0]>=header[i-1][1]),'header collision');
  const activeTask=async()=>{
    if(kind!=='alley')return;
    const active=page.locator('.cw-objective');
    assert.equal(await active.locator('strong').textContent(),'はじめての注文');
    assert.equal(await active.locator('.cw-objective-kicker').textContent(),'Current mission');
    assert.ok(await active.evaluate(button=>{
      const b=button.getBoundingClientRect();
      return b.left>=0&&b.right<=innerWidth&&b.height>=44&&
        document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')===button&&
        [...document.querySelectorAll('.cw-stick,.cw-action-panel,.cw-navigation,.cw-header')].every(other=>{
          const a=other.getBoundingClientRect();
          return b.right<=a.left||a.right<=b.left||b.bottom<=a.top||a.bottom<=b.top;
        });
    }),'mission stays tappable and clear of navigation and controls');
  };
  await activeTask();await save('-follow');
  const body=await switchLens('body');eye(body);
  const ground=worldFloorHeight(nav,JSON.parse(body.position));
  assert.ok(Math.abs(+body.cameraY-ground-1.58)<.07,'correct resting eye height');
  await activeTask();await save('-body');
  const back=await switchLens('follow');
  assert.equal(back.cameraFov,first.cameraFov);
  assert.equal(back.playerVisible,first.playerVisible);
  eye(await switchLens('body'));
  const data={cameraY:+body.cameraY,bodyFov:+body.cameraFov,thirdFov:+first.cameraFov,
    calls:+body.drawCalls,triangles:+body.triangles};
  if(kind==='ride')return data;
  async function advance(full=true) {
    if(mobile){
      const pad=await middle('.cw-stick',1);
      await touch('touchStart',[pad]);
      await touch('touchMove',[{...pad,y:pad.y-(full?50:30)}]);
    }else{
      await host.focus();if(full)await page.keyboard.down('Shift');
      await page.keyboard.down('w');
    }
  }
  async function stop(){
    if(mobile)await touch('touchEnd',[]);
    else{await page.keyboard.up('w');await page.keyboard.up('Shift');}
    await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.heldKeys==='0');
  }
  if(kind==='corner'){
    // From the public footway, sprint diagonally at the real east corner of
    // the café. Its facade is z=-6.50 and player radius is 40 cm.
    await advance();
    await page.waitForFunction(()=>JSON.parse(document.querySelector('.cw-renderer').dataset.position).z<-5.87);
    await stop();
    const wall=await state();eye(wall);
    const p=JSON.parse(wall.position);
    assert.ok(p.z>=-6.1001,'player capsule cannot cross the glazing');
    // Vertical FoV ≤84°, near=.08. Even the furthest near-plane corner
    // remains inside the 40 cm footprint with arbitrary pitch or yaw.
    const near=.08,hh=near*Math.tan(+wall.cameraFov*Math.PI/360);
    const v=page.viewportSize(),diagonal=Math.hypot(near,hh,hh*v.width/v.height);
    assert.ok(p.z-diagonal>-6.5);
    data.clearance=p.z+6.5-diagonal;
    await save('-corner');
  }
  if(kind==='cafe'){
    await gesture();
    await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.scene==='tokyo_cafe');
    await ready();await wait('body');
    const room=await state();eye(room);
    assert.ok(Math.abs(+room.cameraY-1.58)<.001);
    await save('-room');
    await advance();
    await page.waitForFunction(()=>JSON.parse(document.querySelector('.cw-renderer').dataset.position).z<-2.17);
    await stop();
    const counter=await state();eye(counter);
    assert.ok(JSON.parse(counter.position).z>=-2.5001,'counter collision');
    await gesture();await wait('conversation');
    const close=page.locator('.cw-conversation-header .cw-close');
    await close.waitFor();
    assert.equal(await button.isVisible(),false,'no toggle over an NPC conversation');
    if(!mobile)await page.keyboard.press('v');
    assert.equal((await state()).cameraMode,'conversation');
    await save('-conversation');
    if(mobile)await close.tap();else await close.click();
    await wait('body');eye(await state());
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    data.dialogueRestored=true;
    const exit=page.locator('.cw-leave');
    if(mobile)await exit.tap();else await exit.click();
    await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.scene==='outdoors');
    await ready();await wait('body');eye(await state());
    await save('-out');
  }
  if(kind==='steps'){
    await advance(false);
    await page.waitForFunction(()=>Number(document.querySelector('.cw-renderer').dataset.cameraY)>2.115);
    await stop();
    const top=await state();eye(top);data.stepTop=+top.cameraY;
    assert.ok(Math.abs(+top.cameraY-2.12)<.0001);
    assert.ok(JSON.parse(top.position).z>21.65);
    await save('-climbed');
  }
  if(kind==='alley'){
    const {width,height}=page.viewportSize();
    const x=width/2,y=height*.52;
    const drag=async(dx,dy)=>{
      if(mobile){
        await touch('touchStart',[{x,y,id:2}]);
        await touch('touchMove',[{x:x+dx,y:y+dy,id:2}]);await touch('touchEnd',[]);
      }else{
        await page.mouse.move(x,y);await page.mouse.down();
        await page.mouse.move(x+dx,y+dy,{steps:4});await page.mouse.up();
      }
    };
    await drag(67,-62);
    // Publication is throttled; wait for both axes to include *all* steps.
    await page.waitForFunction(yaw=>{
      const d=document.querySelector('.cw-renderer').dataset;
      return +d.pitch<-.17&&Number(d.yaw)<yaw-.38;
    },Number(body.yaw));
    const turned=await state();eye(turned);
    assert.equal(turned.position,body.position);
    await save('-look');
    await drag(-67,117);
    await page.waitForFunction(yaw=>{
      const d=document.querySelector('.cw-renderer').dataset;
      return +d.pitch>.25&&Math.abs(Number(d.yaw)-yaw)<.012;
    },Number(body.yaw));
    const down=await state();eye(down);assert.equal(down.position,body.position);
    data.pitchRange=[+turned.pitch,+down.pitch];
    await save('-down');
    await host.focus();
    await page.keyboard.down('d');
    await page.keyboard.down('v');await wait('follow');
    await page.keyboard.down('v'); // auto-repeat must not toggle back
    await page.keyboard.up('v');await page.keyboard.up('d');
    await page.waitForFunction(()=>document.querySelector('.cw-renderer').dataset.heldKeys==='0');
    assert.equal((await state()).cameraMode,'follow');
    await page.keyboard.press('v');await wait('body');eye(await state());
    data.released=true;
  }
  return data;
}
