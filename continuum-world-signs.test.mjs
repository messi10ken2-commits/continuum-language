import test from 'node:test';import assert from 'node:assert/strict';
import {signLettering,readableSignInk,signContrast} from './continuum-world-signs.mjs';
const measure=(text,size)=>[...text].length*size*.57;
test('long multilingual shop signs wrap without squashing characters',()=>{
 for(const name of ['Hudson Coffee & Bagels','Biblioteca de São Paulo','朝日ビル地域交流センター','Estación de Barcelona']){
  const fit=signLettering(name,measure);assert.ok(fit.lines.length<=2);assert.ok(fit.size>20);
  for(const line of fit.lines)assert.ok(measure(line,fit.size)<=470.001);
  assert.equal(fit.lines.join(' ').replace(/\s/g,''),name.replace(/\s/g,''));
 }
 assert.deepEqual(signLettering('HUDSON',measure).lines,['HUDSON']);
 assert.deepEqual(signLettering('SUPERMERCADO',measure).lines,['SUPERMERCADO']);
});
test('poor sign contrast is repaired while readable brand colours are retained',()=>{
 for(const [bg,fg] of [['#2b4944','#faf4e5'],['#eee','#ddd'],['#193b37','#444'],['#9e583d','#d3aa91']])assert.ok(signContrast(bg,readableSignInk(bg,fg))>=4.5);
 assert.equal(readableSignInk('#2b4944','#faf4e5'),'#faf4e5');
 assert.equal(readableSignInk('#00000000','#faf4e5'),'#faf4e5');
});
