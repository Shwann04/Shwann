// This bridge is inserted only into the desktop copy of the private canvas closure.
 if(desk)window.shwannClipping=async function(kind,item,body){
  const source=new URL(item.source).hostname+' · '+item.stamp.slice(0,10);
  if(kind==='book'){
   await go('shelf');if(view!=='shelf'||!mine())return;
   const b=novel(Date.now(),item.title,source,books.length%5,[[item.title,body+'\n\n来源　'+item.source+'\n采集时间　'+item.stamp]]);
   b.key='harvest-'+item.id;b.local=true;confirmImport(b);return
  }
  await go('canvas');if(view!=='canvas'||!mine())return;
  const layerId='clip-'+item.id;
  if(board.layers.some(v=>v.id===layerId)){notify('当前画布已收录这份素材');return}
  add({...word(body,source),id:layerId,y:.34})
 };
