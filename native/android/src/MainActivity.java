package studio.shwann.mobile;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static boolean isGalleryPage(Uri uri){
        String url=uri.toString(), page="https://prompt.qqsrc.com/gallery?seed=5622029109";
        return url.equals(page) || url.startsWith(page+"&q=") || url.startsWith(page+"&cat=");
    }
    static final String HOST="appassets.androidplatform.net", START="https://"+HOST+"/index.html";
    static final String UA="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
    WebView web; ValueCallback<Uri[]> pending;
    final Save bridge=new Save();
    static boolean pageHost(String name){
       if(name==null)return false;
       return name.toLowerCase(Locale.US).matches("([a-z0-9-]+\\.)*(douyin|iesdouyin|xiaohongshu|xhslink|rednote|gifshow|kuaishou|chenzhongtech)\\.com");
    }
    static boolean valid(Uri u){
       return "https".equals(u.getScheme()) && u.getUserInfo()==null && u.getHost()!=null && u.getPort()==-1;
    }
    static boolean modelRequest(Uri uri,String method){
       if(!valid(uri)||uri.getQuery()!=null||uri.getPath()==null)return false;
       String host=uri.getHost(),path=uri.getPath(),op;
       if("tongyi-mai-z-image-turbo.hf.space".equals(host)){
          if("GET".equals(method)&&path.matches("/gradio_api/file=/tmp/gradio/[a-f0-9]{32,128}/image\\.(png|webp|jpg)"))return true;
          op="generate";
       }else if("hugging-apps-qwen-image-2-1-prompt-enhancer.hf.space".equals(host))op="enhance";
       else if("prithivmlmods-qwen3-vl-outpost.hf.space".equals(host))op="run_router";
       else return false;
       String endpoint="/gradio_api/call/"+op;
       return ("POST".equals(method)||"OPTIONS".equals(method))&&endpoint.equals(path)
          ||"GET".equals(method)&&path.matches(endpoint+"/[a-f0-9]{32}");
    }
    static boolean mediaHost(String host){
       if("v5-dy-ov-experiment.zjcdn.com".equals(host))return true;
       return host!=null && host.matches("([a-zA-Z0-9-]+\\.)*(douyinpic|douyinvod|douyin|iesdouyin|snssdk|bytecdn|byteimg|ixigua|365yg|xhscdn|xiaohongshu|kwimgs|yximgs|gifshow|kuaishou|kwai|ksapisrv|kwaicdn|kwaivideo|kspkg|douyincdn|bytevcloud|douyinstatic|rednote)\\.(com|net|cn)");
    }
    @Override public void onCreate(Bundle saved){
       super.onCreate(saved);
       web=new WebView(this);web.setBackgroundColor(0xfff5f5fb);
       setContentView(web);getWindow().setStatusBarColor(0xff25223f);
       if(Build.VERSION.SDK_INT>=35){
          web.setOnApplyWindowInsetsListener((v,ins)->{
             android.graphics.Insets pad=ins.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
             v.setPadding(pad.left,pad.top,pad.right,pad.bottom);return ins;
          });
       }
       WebSettings st=web.getSettings();
       st.setJavaScriptEnabled(true);st.setDomStorageEnabled(true);st.setMediaPlaybackRequiresUserGesture(false);
       st.setAllowFileAccess(false);st.setAllowContentAccess(false);st.setGeolocationEnabled(false);
       st.setSafeBrowsingEnabled(true);
       android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
       st.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
       android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
       web.addJavascriptInterface(bridge,"Mobile");
       web.setWebViewClient(new WebViewClient(){
          @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
              Uri uri=req.getUrl();
              if(!req.isForMainFrame()&&"GET".equals(req.getMethod())&&"https".equals(uri.getScheme())
                      &&uri.getUserInfo()==null&&"vbbhbguhvujhid.jspcdn.cn".equals(uri.getHost())
                      &&(uri.getPort()==-1||uri.getPort()==443||uri.getPort()==20443)
                      &&uri.getEncodedPath()!=null&&uri.getEncodedPath().matches("/[a-zA-Z0-9-]+\\.douyinvod\\.com/.*"))return null;
              if(!valid(uri))return response(403,"blocked");
              if(!req.isForMainFrame() && "GET".equals(req.getMethod()) &&
                 ("https://shwann.neighborlyhatch10.chatgpt.site/books/24264.txt".equals(uri.toString()) ||
                  "https://api.github.com/repos/Shwann04/Shwann/releases/latest".equals(uri.toString())))return null;
              if(!req.isForMainFrame() && modelRequest(uri,req.getMethod()))return null;
              if(!HOST.equals(uri.getHost())){
                 return !req.isForMainFrame()&&mediaHost(uri.getHost())?null:response(403,"blocked");
              }
              if(!req.getMethod().equals("GET"))return response(405,"method");
              String path=uri.getPath();
              try{
                 if("/fetch".equals(path)&&!req.isForMainFrame())return response(200,loadPage(uri.getQueryParameter("url")));
                 if(path==null || !path.matches("/(index\\.html|hub\\.js|hub\\.css|studio\\.css|studio\\.js|pocket\\.js|cut\\.js|cloud\\.css|install\\.png|links\\.js|library\\.js|mobile\\.css|mobile\\.js|parser\\.js|coast\\.svg|mark\\.svg|touch\\.png|icon192\\.png|icon512\\.png|manifest\\.webmanifest)"))return response(404,"missing");
                 String mime=path.endsWith(".html")?"text/html":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".png")?"image/png":"application/manifest+json";
                 Map<String,String> headers=new HashMap<>();
                 headers.put("Content-Security-Policy","default-src 'self'; img-src 'self' https: blob: data:; style-src 'self'; media-src https: blob:; connect-src 'self' https://tongyi-mai-z-image-turbo.hf.space https://hugging-apps-qwen-image-2-1-prompt-enhancer.hf.space https://prithivmlmods-qwen3-vl-outpost.hf.space https://shwann.neighborlyhatch10.chatgpt.site https://api.github.com/repos/Shwann04/Shwann/releases/latest; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
                 headers.put("Referrer-Policy","no-referrer");
                 return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,getAssets().open(path.substring(1)));
              }catch(Exception ex){return response(502,"failed");}
          }
          @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
              Uri u=req.getUrl();if(START.equals(u.buildUpon().fragment(null).build().toString()))return false;
              if(req.isForMainFrame()&&req.hasGesture()&&valid(u)&&(pageHost(u.getHost())||isGalleryPage(u)||"https://github.com/Shwann04/Shwann/releases/latest".equals(u.toString())||"https://www.gutenberg.org/ebooks/24264".equals(u.toString())||"https://www.qidian.com/book/1209977/".equals(u.toString())||"https://www.zongheng.com/detail/672340?tabsName=catalogue".equals(u.toString())||("cleverutils.com".equals(u.getHost())&&u.getPath()!=null&&u.getPath().matches("/(image-to-text|remove-background|enhance-photo|upscale-image|colorize-photo|restore-old-photo|noise-reduction|vocal-remover|speech-to-text|audio-converters|video-converters|merge-videos)"))))try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
              return true;
          }
          @Override public void onPageFinished(WebView v,String url){
              Intent i=getIntent();
              if(START.equals(url)&&Intent.ACTION_SEND.equals(i.getAction())){
                 String text=i.getStringExtra(Intent.EXTRA_TEXT);
                 if(text!=null)v.evaluateJavascript("(function(text){const s=document.getElementById('share');s.value=text;s.dispatchEvent(new Event('input',{bubbles:true}));})("+JSONObject.quote(text.substring(0,Math.min(12000,text.length())))+")",null);
                 i.removeExtra(Intent.EXTRA_TEXT);
              }
          }
       });
       web.setWebChromeClient(new WebChromeClient(){
          @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams args){
             if(pending!=null)pending.onReceiveValue(null);
             pending=cb;
             Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
             intent.setType("*/*");intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/*","video/*","audio/*","application/json","application/epub+zip","text/plain","application/octet-stream"});
             if(args.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
             ArrayList<String> types=new ArrayList<>();
             for(String accept:args.getAcceptTypes())for(String token:accept.split(",")){
               String value=token.trim();
               if(value.equals("image/*")||value.equals("video/*")||value.equals("audio/*"))types.add(value);
             }
             if(types.size()==1){intent.setType(types.get(0));intent.removeExtra(Intent.EXTRA_MIME_TYPES);}
             else if(types.size()>1)intent.putExtra(Intent.EXTRA_MIME_TYPES,types.toArray(new String[0]));
             try{startActivityForResult(intent,20);}catch(Exception e){pending.onReceiveValue(null);pending=null;}
             return true;
          }
       });
       web.loadUrl(START);
    }
    @Override public void onActivityResult(int code,int result,Intent data){
       super.onActivityResult(code,result,data);
       if(code!=20||pending==null)return;
       ArrayList<Uri> files=new ArrayList<>();
       if(result==RESULT_OK&&data!=null){
          ClipData many=data.getClipData();
          if(many!=null){for(int n=0;n<many.getItemCount();n++)addFile(files,many.getItemAt(n).getUri());}
          else addFile(files,data.getData());
       }
       pending.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));pending=null;
    }
    void addFile(List<Uri> files,Uri u){if(u!=null&&"content".equals(u.getScheme()))files.add(u);}
    @Override public void onBackPressed(){web.evaluateJavascript("typeof mobileBack==='function'&&mobileBack()",answer->{if(!"true".equals(answer))finish();});}
    @Override protected void onDestroy(){bridge.abort();if(pending!=null)pending.onReceiveValue(null);web.removeJavascriptInterface("Mobile");web.destroy();super.onDestroy();}
    static WebResourceResponse response(int code,String body){
       return new WebResourceResponse("application/json","UTF-8",code,code==200?"OK":"Error",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }
    static String loadPage(String target)throws Exception {
       if(target==null||target.length()>8192)throw new IOException();
       URL url=new URL(target);
       for(int n=0;n<6;n++){
          if(!url.getProtocol().equals("https")||url.getUserInfo()!=null||url.getPort()!=-1||!pageHost(url.getHost()))throw new IOException();
          HttpURLConnection c=(HttpURLConnection)url.openConnection();
          c.setRequestProperty("Accept","*/*");c.setRequestProperty("User-Agent",UA);c.setRequestProperty("Accept-Encoding","identity");
          c.setInstanceFollowRedirects(false);c.setReadTimeout(18000);c.setConnectTimeout(9000);
          try{
            int code=c.getResponseCode();
            if(code>=300&&code<400){url=new URL(url,c.getHeaderField("Location"));if("http".equals(url.getProtocol()))url=new URL("https"+url.toString().substring(4));continue;}
            if(code!=200)throw new IOException();
            ByteArrayOutputStream buf=new ByteArrayOutputStream();
            try(InputStream stream=c.getInputStream()){
               byte[] block=new byte[8192];int read;
               while((read=stream.read(block))!=-1){if(buf.size()+read>4000000)throw new IOException();buf.write(block,0,read);}
            }
            return new JSONObject().put("url",url.toString()).put("html",buf.toString("UTF-8")).toString();
          }finally{c.disconnect();}
       }
       throw new IOException();
    }
    static String safeName(String n){return n.replaceAll("[^a-zA-Z0-9_\\u4e00-\\u9fff. -]","_").replaceAll("^\\.+","_");}
    public final class Save {
       OutputStream stream; Uri current; int written;
       @JavascriptInterface public synchronized void begin(String name,String type)throws IOException{
           abort();
           if(name==null||type==null)throw new IOException();
           boolean attachment="application/octet-stream".equals(type)&&name.matches("Shwann-[0-9]{13}\\.bin");
           boolean backup="application/json".equals(type)&&("Shwann-Backup.json".equals(name)||"Shwann-Collection.json".equals(name)||name.matches("Shwann-[0-9]{13}\\.shwann\\.json"));
           if(!attachment&&!backup&&!type.matches("(image|audio|video)/[a-zA-Z0-9.+_-]+"))throw new IOException();
           ContentValues values=new ContentValues();
           values.put(MediaStore.MediaColumns.DISPLAY_NAME,safeName(name));
           values.put(MediaStore.MediaColumns.MIME_TYPE,type);values.put(MediaStore.MediaColumns.IS_PENDING,1);
           current=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
           if(current==null)throw new IOException();
           stream=getContentResolver().openOutputStream(current);written=0;
       }
       @JavascriptInterface public synchronized void chunk(String base64)throws IOException {
           if(stream==null||base64.length()>300000||written>80*1024*1024)throw new IOException();
           byte[] part=Base64.decode(base64,Base64.DEFAULT);if(written+part.length>80*1024*1024)throw new IOException();stream.write(part);written+=part.length;
       }
       @JavascriptInterface public synchronized boolean finish(){
          try{
             if(written==0||stream==null){abort();return false;}
             stream.close();stream=null;ContentValues values=new ContentValues();values.put(MediaStore.MediaColumns.IS_PENDING,0);
             if(getContentResolver().update(current,values,null,null)<1){abort();return false;}
             current=null;return true;
          }catch(Exception ex){abort();return false;}
       }
       @JavascriptInterface public synchronized void abort(){
           try{if(stream!=null)stream.close();}catch(Exception ignored){}stream=null;
           try{if(current!=null)getContentResolver().delete(current,null,null);}catch(Exception ignored){}current=null;
       }
       private long lastStart=0;private int starts=0;
       private final Set<Long> sessionDownloads=new LinkedHashSet<>();
       @JavascriptInterface public synchronized boolean download(String url,String name){
           return !enqueueDownload(url,name).isEmpty();
       }
       @JavascriptInterface public synchronized String enqueueDownload(String url,String name){
             long now=android.os.SystemClock.elapsedRealtime();
             if(now-lastStart>=60000){lastStart=now;starts=0;}
             if(++starts>40)return "";
           try{
             Uri src=Uri.parse(url);if(!valid(src)||!mediaHost(src.getHost()))return "";
             DownloadManager.Request req=new DownloadManager.Request(src);
             String label=System.currentTimeMillis()+"-"+safeName(name);
             req.addRequestHeader("User-Agent",UA);
             req.setTitle(label).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
             req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,label);
             String h=src.getHost();req.addRequestHeader("Referer",h.contains("xhscdn")?"https://www.xiaohongshu.com/":h.contains("imgs")?"https://www.kuaishou.com/":"https://www.douyin.com/");
             long id=((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(req);
             if(id<0)return "";
             sessionDownloads.add(id);
             if(sessionDownloads.size()>160)sessionDownloads.remove(sessionDownloads.iterator().next());
             return Long.toString(id);
           }catch(Exception err){return "";}
       }
       // Expose progress only for files submitted by this instance, never system paths or URLs.
       @JavascriptInterface public synchronized String downloadUpdates(){
           if(sessionDownloads.isEmpty())return "{}";
           long[] ids=new long[sessionDownloads.size()];int i=0;
           for(Long id:sessionDownloads)ids[i++]=id;
           DownloadManager dm=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
           JSONObject updates=new JSONObject();
           try(android.database.Cursor cur=dm.query(new DownloadManager.Query().setFilterById(ids))){
               if(cur==null)return "{}";
               int key=cur.getColumnIndexOrThrow(DownloadManager.COLUMN_ID);
               int state=cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS);
               int received=cur.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
               int total=cur.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
               while(cur.moveToNext()){
                   long id=cur.getLong(key);
                   if(!sessionDownloads.contains(id))continue;
                   int status=cur.getInt(state);
                   String value;
                   if(status==DownloadManager.STATUS_SUCCESSFUL)value="saved";
                   else if(status==DownloadManager.STATUS_FAILED)value="failed";
                   else if(status==DownloadManager.STATUS_PAUSED)value="paused";
                   else if(status==DownloadManager.STATUS_RUNNING&&cur.getLong(total)>0)
                       value="running:"+Math.min(99,Math.round(100.0*cur.getLong(received)/cur.getLong(total)));
                   else value="pending";
                   updates.put(Long.toString(id),value);
               }
               for(long id:ids){
                   String keyString=Long.toString(id);
                   if(!updates.has(keyString))updates.put(keyString,"unknown");
                   String value=updates.optString(keyString);
                   if("saved".equals(value)||"failed".equals(value)||"unknown".equals(value))sessionDownloads.remove(id);
               }
               return updates.toString();
           }catch(Exception err){return "{}";}
       }
    }
}
