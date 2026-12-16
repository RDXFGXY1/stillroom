import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneHue,sceneHues,palette,DEFAULT_HUE} from '../js/theme.js';

function frame(...colors){return new Uint8ClampedArray(colors.flatMap(rgb=>[...rgb,255]));}
test('warm and cool scenes produce different matching accent hues',()=>{
  const warm=sceneHue(frame([240,120,40],[230,100,30],[210,90,20]));
  const cool=sceneHue(frame([40,90,240],[30,80,230],[30,100,220]));
  assert.ok(warm>=15&&warm<=40);assert.ok(cool>=210&&cool<=245);
  assert.notEqual(palette(warm)['--peach'],palette(cool)['--peach']);
});
test('gray and white pixels cannot overwhelm a colorful video accent',()=>{
  const data=frame(...Array.from({length:50},()=>[210,210,210]),...Array.from({length:50},()=>[255,255,255]),[240,120,40],[240,100,30]);
  assert.ok(sceneHue(data)<45);
});
test('unusable frames get a safe palette and hue angles wrap correctly',()=>{
  assert.equal(sceneHue(frame([0,0,0],[250,250,250],[128,128,128])),DEFAULT_HUE);
  assert.equal(palette(NaN)['--scene-hue'],String(DEFAULT_HUE));
  assert.equal(palette(380)['--scene-hue'],'20');
  assert.equal(palette(DEFAULT_HUE,true)['--peach'],'#ffd9c7');
});

test('glow uses a distinct secondary wallpaper hue and ignores isolated highlights',()=>{
 const warm=Array.from({length:30},()=>[245,116,42]);
 const [main,second]=sceneHues(frame(...warm,...Array.from({length:10},()=>[60,110,230])));
 assert.ok(main>12&&main<35);
 assert.ok(second>205&&second<242);
 assert.deepEqual(sceneHues(frame(...warm,[60,110,230])),[main,main]);
 const [red,other]=sceneHues(frame([255,0,11],[255,11,0]));
 assert.equal(red,other);
});
