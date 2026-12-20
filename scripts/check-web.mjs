import fs from 'node:fs';
import path from 'node:path';
const output=path.resolve('docs/app'),version=JSON.parse(fs.readFileSync('together-config.json','utf8')).webVersion||JSON.parse(fs.readFileSync('manifest.json','utf8')).version;
const read=file=>fs.readFileSync(file,'utf8');
const html=read(path.join(output,'index.html'));
if(!html.includes('name="stillroom-edition" content="web"')||!html.includes(`name="stillroom-version" content="${version}"`))throw new Error('Online edition metadata is stale. Run scripts/build-web.ps1.');
if(!read(path.join(output,'discord-activity.js')).includes('1584285450447622186'))throw new Error('Missing Discord Activity client.');
const expected=new Set(['discord-activity.js','index.html','manifest.json','update-config.json','together-config.json','icon-16.png','icon-48.png','icon-128.png']);
if(read('together-config.json').replaceAll('\r\n','\n')!==read(path.join(output,'together-config.json')).replaceAll('\r\n','\n'))throw new Error('Together configuration is stale.');
for(const directory of ['js','css','assets','fonts','vendor'])for(const name of fs.readdirSync(directory,{recursive:true})){
  const relative=path.join(directory,name);if(!fs.statSync(relative).isFile())continue;
  expected.add(relative.replaceAll('\\','/'));
  const source=fs.readFileSync(relative),published=fs.readFileSync(path.join(output,relative));
  const textFile=/\.(?:js|css|svg|txt|json)$/i.test(relative)||/license/i.test(path.basename(relative));
  const expectedSource=relative.endsWith('.js')?source.toString().replace(/((?:from\s+|import\s*)['"])(\.[^'"]+\.js)(['"])/g,`$1$2?v=${version}$3`):source.toString();
  if(textFile?expectedSource.replaceAll('\r\n','\n')!==published.toString().replaceAll('\r\n','\n'):!source.equals(published))throw new Error(`Stale online file: ${relative}`);
}
const sceneNames=[...read('js/video.js').matchAll(/\['([^']+\.mp4)',/g)].map(match=>match[1]);
for(const name of sceneNames){const relative='wallpapers/'+name;expected.add(relative);const size=fs.statSync(path.join(output,relative)).size;if(size<=0||size>10*1024*1024)throw new Error('Online scenes must be prepared as lightweight files: '+name);}
for(const name of fs.readdirSync(output,{recursive:true})){const file=path.join(output,name);if(fs.statSync(file).isFile()&&!expected.has(name.replaceAll('\\','/')))throw new Error('Unexpected file in public app: '+name);}
for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)){if(/^(https?:|data:)/.test(match[1]))continue;if(!fs.existsSync(path.resolve(output,match[1].split('?')[0])))throw new Error('Missing web asset: '+match[1]);}
for(const relative of expected){if(!relative.endsWith('.js'))continue;for(const match of read(path.join(output,relative)).matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)){if(match[1].startsWith('.')&&!fs.existsSync(path.resolve(output,path.dirname(relative),match[1].split('?')[0])))throw new Error('Missing online module: '+match[1]);}}
console.log(`Online ${version}: ${expected.size} files, relative asset paths, runtime source matching, and ${sceneNames.length} lightweight scenes checked.`);
