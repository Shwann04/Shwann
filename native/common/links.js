function splitLinks(text){
  const clean=text.replace(/\\([:./?&=_#%+~-])/g,'$1').replace(/&amp;/gi,'&').replace(/[\u200b\ufeff]/g,'');
  const arr=clean.match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com\/[a-z0-9_./?=&%+#~!$*:@-]+/gi)||[];
  return [...new Set(arr.map(u=>'https://'+u.replace(/^https?:\/\//i,'').replace(/[.!]+$/,'')))];
}
