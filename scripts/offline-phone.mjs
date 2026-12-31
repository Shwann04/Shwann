import fs from 'node:fs';
import worker from '../dist/server/index.js';
const page=async path=>(await worker.fetch(new Request('https://preview.invalid'+path))).text();
let text=await page('/app');
text=text.replace('</head>',()=>'<template id="hubContents"><style id="hubSheet">'+fs.readFileSync('client/hub.css','utf8')+'</style></template></head>');
const image=name=>'data:image/'+(name.endsWith('svg')?'svg+xml':name.endsWith('webp')?'webp':'png')+';base64,'+fs.readFileSync('client/'+name).toString('base64');
const asset=async path=>page(path);
for(const [,path] of text.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)){
 let css=await asset(path);
 css=css.replace(/url\(['"]?\/?coast\.svg['"]?\)/g,()=> 'url('+image('coast.svg')+')');
 text=text.replace('<link rel="stylesheet" href="'+path+'">',()=>'<style>'+css+'</style>');
}
for(const [,path] of text.matchAll(/<script src="([^"]+)"><\/script>/g)){
 let js=path.endsWith('gate.js')?'':await asset(path);
 if(path.endsWith('/hub.js'))js=js.replace(/'\/assets\/[a-f\d]+\/gallery\.webp'/,()=>"'"+image('gallery.webp')+"'");
 js=js.replace("if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});","")
  .replace("if($('accessLabel')&&location.protocol!=='file:')","if(false)")
  .replace("authorize:()=>window.allowCloud?.()??false","authorize:()=>false")
  .replace("indexedDB.open('shwann-mobile',1)","indexedDB.open('shwann-file-library',1)")
  .replace("indexedDB.open('shwann-pocket',1)","indexedDB.open('shwann-file-profiles',1)");
 text=text.replace('<script src="'+path+'"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
}
text=text.replace('<form id="links"','<form data-offline="true" id="links"').replace(/<link rel="(?:manifest|apple-touch-icon|icon)"[^>]+>/g,'').replace(/src="\/(mark.svg|install.png)"/g,(_,file)=>'src="'+image(file)+'"')
 .replace('2.4.7 云端版','2.4.7 离线工具').replace('CLOUD 2.4.7','OFFLINE 2.4.7')
 .replace('<div class="card float" id="workarea"', '<div class="card" id="offlineIntro"><b data-en="Offline edition">离线工具版</b><p>可直接使用下方创作工具。链接解析需要联网访问官网。建议立即导出作品，文件预览器可能不保留本地数据。</p><a href="https://shwann.neighborlyhatch10.chatgpt.site/app">访问官方工作台</a></div><div class="card float" id="workarea"')
 .replace('</head>', '<style>#install,#get,#legal,#workarea,.direct,#compat,#more .card:first-of-type,#more .card:last-of-type{display:none!important}</style></head>')
 .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src blob:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">');
if(/<script src=|<link rel="stylesheet"|<img src="\//.test(text))throw Error('Incomplete bundle');
fs.writeFileSync('dist/phone.html',text);
console.log('Offline workspace',Buffer.byteLength(text));
