const vm=require('vm'),fs=require('fs'),assert=require('assert'),cd=__dirname+'/common/';
const html=fs.readFileSync(cd+'index.html','utf8');
async function test(os){
 const elem=()=>({children:[],dataset:{},style:{},classList:{toggle(){},remove(){},add(){}},setAttribute(){},addEventListener(){},appendChild(x){this.children.push(x)},append(x){this.children.push(x)},replaceChildren(){this.children=[]},insertAdjacentHTML(){},getContext(){},close(){},showModal(){}});
 let dom=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],elem()])),listener;
 const doc={getElementById(id){assert(dom[id],id);return dom[id]},querySelectorAll(){return []},querySelector(){return elem()},body:elem(),documentElement:elem(),createElement:elem,addEventListener(name,cb){if(name==='DOMContentLoaded')listener=cb}};
 const page={url:'https://www.iesdouyin.com/share/video/1234567890987654321/',html:'<script>window._ROUTER_DATA='+JSON.stringify({loaderData:{video:{videoInfoRes:{item_list:[{aweme_id:'1234567890987654321',desc:'ok',video:{play_addr:{url_list:['https://test.douyinvod.com/sample.mp4']}}}]}}}})+'</script>'};
 const box={document:doc,location:{hash:''},navigator:{onLine:true},window:{addEventListener(){},scrollTo(){},Mobile:os==='Android'?{}:null,webkit:{messageHandlers:{shwann:{postMessage:async()=>page}}}},fetch:async()=>({ok:true,json:async()=>page}),console,URL,AbortController,Blob,clearTimeout,setTimeout};
 vm.createContext(box);
 for(const x of ['links','parser','mobile','library'])vm.runInContext(fs.readFileSync(cd+x+'.js','utf8'),box,{filename:x+'.js'});
 listener();dom.language.onclick();assert.strictEqual(doc.documentElement.lang,'en');dom.theme.onclick();dom.tips.onclick();
 assert(dom.deviceName.textContent.includes(os));const result=await box.nativeParse(page.url);assert.equal(result.video_url,'https://test.douyinvod.com/sample.mp4');
 dom.share.value=page.url;await dom.links.onsubmit({preventDefault(){}});assert(dom.results.children.length===1 && !dom.toast.textContent,dom.toast.textContent||'render');console.log(os,'startup, language, theme, help, public post sample and preview OK');
}
test('Android').then(()=>test('macOS')).catch(e=>{console.error(e);process.exitCode=1});
