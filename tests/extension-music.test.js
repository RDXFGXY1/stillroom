import test from 'node:test';
import assert from 'node:assert/strict';
import {videoRows} from '../js/extension-music.js';

test('extension reads valid public video metadata once and ignores invalid IDs',()=>{
 for(const kind of ['videoRenderer','playlistPanelVideoRenderer']){
  const row=id=>({[kind]:{videoId:id,title:{runs:[{text:'Song'}]}}});
  const data={contents:[row('09R8_2nJtjg'),row('09R8_2nJtjg'),row('bad&url=1')]};
  const html='var ytInitialData = '+JSON.stringify(data)+';</script>';
  assert.deepEqual(videoRows(html,kind),[{id:'09R8_2nJtjg',name:'Song'}]);
  assert.deepEqual(videoRows('consent',kind),[]);
 }
});
