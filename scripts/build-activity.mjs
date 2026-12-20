import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
await build({
 absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),
 entryPoints:['activity/client.js'],loader:{'.css':'text'},bundle:true,minify:true,format:'esm',
 outfile:'docs/app/discord-activity.js',legalComments:'eof'
});
