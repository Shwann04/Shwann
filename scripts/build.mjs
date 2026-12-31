import fs from 'node:fs';
import {createHash} from 'node:crypto';
const types={jpg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',svg:'image/svg+xml',webmanifest:'application/manifest+json'};
const files={};
// The hosted deployer provides a pinned tag and commit. Local builds use the version in sw.js.
const original=fs.readFileSync('client/sw.js','utf8').match(/releaseVersion='([0-9.]+)'/)?.[1];
const state=fs.existsSync('web-deployment.json')?JSON.parse(fs.readFileSync('web-deployment.json','utf8')):null;
const version=state?.version||original;
if(!original||!/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(version)||
 (state&&(!/^[a-f0-9]{40}$/.test(state.commit)||!Number.isSafeInteger(state.releaseId)||
 (state.tag!=='v'+version&&state.tag!==version))))throw Error('Invalid web version');
const buildInfo={version,tag:state?.tag||null,commit:state?.commit||null,releaseId:state?.releaseId||null};

const packages=JSON.parse(fs.readFileSync('releases.json','utf8').replace(/^\uFEFF/,''));
const baseVersion=packages.android?.name?.match(/^Shwann-(\d+\.\d+(?:\.\d+){0,2})-Android\.apk$/)?.[1];
if(!baseVersion)throw Error('Invalid bundled version');
for(const [os,ext] of Object.entries({windows:'exe',android:'apk',mac:'dmg'})){
 const f=packages[os];
 if(!/^[a-f\d]{64}$/.test(f.sha256)||!Number.isSafeInteger(f.size)||f.size<=0||!f.name.startsWith('Shwann-'+baseVersion+'-')||!/^Shwann-[\d.]+-[\w-]+\.\w+$/.test(f.name)||!f.name.endsWith('.'+ext))throw Error('Invalid package '+os);
}
// This small signed installer is bundled on the server only. Never include it in FILES or SW.
const apk=fs.readFileSync('release-files/'+packages.android.name);
if(apk.length!==packages.android.size||createHash('sha256').update(apk).digest('hex')!==packages.android.sha256)throw Error('Android manifest mismatch');
const releaseSource=fs.readFileSync('worker/releases.js','utf8').replace("/* PRIVATE_APK */''",()=>JSON.stringify(apk.toString('base64')));
const addPackages=s=>s.replace('/* RELEASES */{}',()=>JSON.stringify(packages));
for(const name of ['home.html','home.js','home.css','hub.js','hub.css','android.css','folder.webp','gallery.webp','folder-legacy.jpg','Shwann-2.4-cover.webp','Shwann-2.4-wide.jpg','Shwann-2.4-poster.webp','Shwann-2.3-wide.webp','Shwann-2.3-poster.webp','Shwann-2.3.pdf','index.html','admin.html','admin.js','admin.css','gate.js','gate.css','coast.svg','mark.svg','mobile.css','cloud.css','links.js','mobile.js','library.js','cut.js','pocket.js','studio.js','studio.css','icon192.png','icon512.png','touch.png','install.png','manifest.webmanifest','sw.js']){
 const suffix=name.split('.').at(-1);
 const data=fs.readFileSync('client/'+name),binary=['png','jpg','webp','pdf'].includes(suffix);
 files['/'+name]=[types[suffix],binary?data.toString('base64'):data.toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n'),binary];
}
const catalog=fs.readFileSync('client/catalog.js','utf8').replace(/\r\n/g,'\n');
files['/mobile.js'][1]=addPackages(files['/mobile.js'][1].replace('/* DOWNLOAD UI */',()=>fs.readFileSync('client/release-ui.js','utf8').replace(/\r\n/g,'\n')));
// Share exactly the same device detection with the installed web app.
const platform=files['/mobile.js'][1].match(/function detectPlatform\(nav\)\{[\s\S]+?\n\}/)?.[0];
if(!platform)throw Error('Missing application device detection');
files['/home.js'][1]=addPackages(files['/home.js'][1].replace('/* PLATFORM */',()=>platform));
for(const name of ['/mobile.js','/home.js'])files[name][1]=files[name][1].replace('/* LIVE CATALOG */',()=>catalog);
const access=fs.readFileSync('client/access.js','utf8').replace(/\r\n/g,'\n');
for(const name of ['/gate.js','/home.js'])files[name][1]=files[name][1].replace('/* READ ACCESS */',()=>access);
for(const name of ['/studio.css','/mobile.css','/cloud.css'])files[name][1]=files[name][1].replaceAll('url(coast.svg)','url(/coast.svg)');
const gallery=fs.readFileSync('client/gallery.js','utf8').replace(/\r\n/g,'\n');
files['/hub.js'][1]=files['/hub.js'][1].replace('// GALLERY_MODULE',()=>gallery);
files['/hub.js'][1]=files['/hub.js'][1].replace('// AI_MODULE',()=>fs.readFileSync('client/ai.js','utf8').replace('// AI_ONLINE_MODULE',()=>fs.readFileSync('client/ai-online.js','utf8')).replace(/\r\n/g,'\n'));
files['/hub.js'][1]=files['/hub.js'][1].replace('// MUSE_MODULE',()=>fs.readFileSync('client/muse.js','utf8').replace(/\r\n/g,'\n'));
const workbench=fs.readFileSync('client/workbench.js','utf8').replace(/\r\n/g,'\n').replace('WORKBENCH_ART',fs.readFileSync('client/workbench.webp').toString('base64'));
files['/hub.js'][1]=files['/hub.js'][1].replace('// WORKBENCH_MODULE',()=>workbench);
const shared=name=>fs.readFileSync('client/'+name,'utf8').replace(/\r\n/g,'\n');
files['/hub.js'][1]=shared('local-similarity.js')+'\n;'+shared('collect.js')+'\n;'+files['/hub.js'][1].replace('// COLLECT_BRIDGE',()=>shared('collect-bridge.js'));
files['/links.js'][1]=files['/links.js'][1].replace('// TRANSFERS_MODULE',()=>shared('transfers.js'));
files['/studio.css'][1]+='\n'+fs.readFileSync('client/workbench.css','utf8').replace(/\r\n/g,'\n').replaceAll("url('coast.svg')","url('/coast.svg')");
files['/studio.css'][1]+='\n'+shared('transfers.css')+'\n'+shared('collect.css');
// Stamp only application labels and update checks, never historical notes, installer URLs or parser literals.
for(const name of ['/sw.js','/hub.js','/gate.js','/index.html','/admin.html']){
 files[name][1]=files[name][1].replace(/(releaseVersion='|buildVersion='|Shwann |SHWANN　\/　|CLOUD |小帅子　\/　|小帅子 · |<small>)(\d+\.\d+\.\d+(?:\.\d+)?)/g,
   (_,prefix)=>prefix+version);
}
const hash=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,14);
files['/hub.js'][1]=files['/hub.js'][1].replace("'/gallery.webp'", "'/assets/"+hash+"/gallery.webp'");
// Old PWA clients fetch fresh HTML but cache scripts by pathname. Give each
// release its own asset paths, retaining the original paths for existing pages.
const aliases={};
for(const name of ['home.js','home.css','hub.js','hub.css','gallery.webp','folder-legacy.jpg','gate.js','gate.css','mobile.js','cloud.css','mobile.css','library.js','cut.js','pocket.js','studio.js','studio.css','links.js']){
 const path='/'+name,versioned='/assets/'+hash+path;
 aliases[versioned]=path;
 for(const html of ['/index.html','/home.html'])files[html][1]=files[html][1].replaceAll('"'+path+'"','"'+versioned+'"');
}
files['/sw.js'][1]=files['/sw.js'][1].replace('REVISION',hash).replace('/*LIST*/[]',JSON.stringify(['/','/app',...Object.keys(aliases),...Object.keys(files).filter(n=>n!=='/sw.js'&&n!=='/folder.webp'&&n!=='/android.css'&&!n.startsWith('/Shwann-')&&n!=='/home.html'&&!n.startsWith('/admin')&&!Object.values(aliases).includes(n))]));
const worker=fs.readFileSync('worker/index.js','utf8').replace(/^\uFEFF/,'').replace('/* WEB_DEPLOYMENT */{}',()=>JSON.stringify({...buildInfo,revision:hash})).replace('/* ALIASES */{}',()=>JSON.stringify(aliases)).replace('/* ASSETS */{}',()=>JSON.stringify(files)).replace('/* PARSER */',()=>fs.readFileSync('worker/parser.js','utf8'));
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.cpSync('drizzle','dist/drizzle',{recursive:true});
fs.writeFileSync('dist/server/index.js',(worker+'\n'+fs.readFileSync('worker/security.js','utf8')+'\n'+addPackages(releaseSource)+'\n'+fs.readFileSync('worker/android.js','utf8')).replace(/\r\n/g,'\n'));
console.log('Shwann',version,hash,Buffer.byteLength(worker));
