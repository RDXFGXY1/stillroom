import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const files=fs.readdirSync('js',{recursive:true}).filter(p=>p.endsWith('.js')).map(p=>path.join('js',p));files.push('background.js');
let errors=0;
for(const file of files){
  const source=fs.readFileSync(file,'utf8');
  const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
  if(result.status!==0){console.error(file,result.stderr);errors++;}
  for(const match of source.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)){if(match[1].startsWith('.')&&!fs.existsSync(path.resolve(path.dirname(file),match[1]))){console.error('Missing import',file,match[1]);errors++;}}
}
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
for(const file of [manifest.background.service_worker,...Object.values(manifest.icons),'fonts/Outfit.ttf','fonts/Manrope.ttf','vendor/js-yaml.min.js','assets/dusk.svg'])if(!fs.existsSync(file)){console.error('Missing asset',file);errors++;}
console.log(`${files.length} modules, imports, manifest, and bundled assets checked.`);process.exitCode=errors?1:0;
