// Extension installs have different IDs when loaded from different folders.
// CORS enables the client transport; accounts, activation and room permissions
// remain mandatory. Extension pages never get browser access to owner routes.
export function allowedOrigin(origin,env,{owner=false}={}){
 if(!origin)return true;
 if(new Set((env.ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean)).has(origin))return true;
 if(!owner&&(env.CLIENT_ORIGINS||'').split(',').some(value=>value.trim()===origin))return true;
 return !owner&&env.ALLOW_EXTENSION_ORIGINS==='true'&&/^chrome-extension:\/\/[a-p]{32}$/.test(origin);
}
