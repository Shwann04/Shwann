'use strict';
(()=>{
const dict={"画布":"Canvas","记忆":"Memories","伙伴":"Companion","截帧":"Frame","书架":"Books","创意":"Create","我的":"Me","查找书籍和作品":"Find books and cards","工作台":"Home","素材库":"Library","任务中心":"Tasks","生成记录":"History","链接解析":"Share links","图片工具":"Photo tools","视频工具":"Video tools","音频工具":"Audio tools","拼图成片":"Collage & reels","相册管理":"Albums","纪念卡片":"Keepsakes","双人空间":"Together","代码心动":"Creative code","图片":"Photo","视频":"Video","音频":"Audio","处理中":"Processing","等待中":"Queued","失败":"Failed","已取消":"Canceled","已完成":"Done","关闭":"Close","请重新登录":"Please sign in again.","未能完成操作":"Could not complete this action.","操作未完成":"Action incomplete","素材预览":"Preview","超过 6000 字，请先导出，再缩短文字保存。":"More than 6,000 characters. Export, then shorten your notes.","点「保存信息」可将文字和时间点存入素材。":"Save details to keep notes and timestamps.","正在本机识别，请保留预览窗口…":"Transcribing locally. Keep this preview open…","无法读取素材":"Cannot open this file","已添加识别文字。系统未提供时间点，可手动标记。":"Transcript added. The system did not provide timestamps. You can mark them manually.","浅色模式":"Light mode","深色模式":"Dark mode","切换主题":"Switch theme","偏好暂未保存到账号":"Preferences could not be saved","搜索工具和素材":"Search tools & files","工作区":"Workspace","创作工具":"Create","我的空间":"Personal","本地工作区":"On this device","请等待当前操作结束，或先取消":"Wait for this task to finish or cancel it first.","搜索工具、文件、标签、文字记录…":"Search tools, files, tags and notes…","素材":"File","固定或取消固定":"Pin or unpin","没有找到匹配的工具或素材":"No matching tools or files","图片转换":"Convert photo","提取音频":"Extract audio","视频裁剪":"Trim video","本地听写":"Local dictation","提取文字":"Extract text","夜深了":"Good evening","早上好":"Good morning","下午好":"Good afternoon","晚上好":"Good evening","直接粘贴分享文案，支持批量解析，无需 API Key。":"Paste one or more public links. No API key needed.","抖音、小红书、快手分享链接":"Douyin, Xiaohongshu or Kuaishou","分享链接":"Share link","解析链接":"Parse links","从本地素材开始，完成今天的创作。":"Start a project with local files.","添加素材":"Add files","常用工具":"Quick tools","自定义":"Customize","最近素材":"Recent files","查看全部 →":"View all →","后台任务":"Background tasks","批量处理 →":"Batch tools →","第一份素材，从这里开始":"Add your first file","上传本机文件，或将处理好的成品存进相册。":"Import local files or save a finished project to an album.","导入素材":"Import files","收藏或取消收藏":"Toggle favorite","未发现内容完全相同的文件":"No exact duplicates found","往年的今天没有入库记录":"No memories from this day","暂无匹配的素材":"No matching files","我的素材":"My library","搜索文件、相册、日期、标签或文字":"Search files, albums, dates, tags or notes","最近加入":"Newest first","最早加入":"Oldest first","按名称":"By name","全部":"All","收藏":"Favorites","往年今日":"On this day","重复检测":"Duplicates","加载更多":"Load more","检测中…":"Checking…","单个文件不超过 80 MB。默认存放到自己的私密相册。":"Up to 80 MB each. Your private album is the default.","保存到":"Save to","我的收件箱 · 私密":"My inbox · Private","选择照片、视频或音频":"Choose photos, videos or audio","开始导入":"Import","请先选择文件":"Choose files first","我的收件箱":"My inbox","素材已移除":"File removed","标签，例如 旅行、海边":"Tags, e.g. travel, beach","备注或文字稿，保存后可搜索":"Searchable notes or transcript","保存信息":"Save details","下载":"Download","本机转换":"Convert locally","用工具打开":"Open in editor","备注、听写文字或时间点，例如 [00:08.500] 出发":"Notes or timestamps, e.g. [00:08.500] Departure","片段与字幕":"Clips & subtitles","标记此刻":"Mark time","听写到备注":"Transcribe","导出 SRT":"Export SRT","标记播放位置后在备注中输入文字。点击句子可跳转。本机听写限 10 分钟。":"Mark a point and type a note. Click any line to seek. Local dictation supports up to 10 minutes.","查找字幕中的文字":"Search captions","备注超过 6000 字，请先导出字幕并缩短文字。":"Export the subtitles and shorten your notes to 6,000 characters.","已保存 ✓":"Saved ✓","已保存到素材库，可按 Ctrl+K 搜索。":"Saved. Press Ctrl+K to search.","文件不可用":"File unavailable","批量处理":"Batch processing","刷新":"Refresh","拖入图片、视频、音频，或点击选择":"Drop photos, videos or audio here, or browse","本机":"Local","输出格式":"Output format","开始（秒）":"Start (s)","结束（秒）":"End (s)","至末尾":"To the end","加入队列":"Add to queue","成品自动归入私密相册「工作台成品」。关闭主窗口后可在托盘继续处理。":"Results go to the private Studio exports album. Tasks continue in the system tray.","任务列表":"Task list","清理记录":"Clear history","清除已完成、已取消和失败的记录及临时源文件？已入库成品不受影响。":"Clear finished, canceled and failed tasks and their temporary files? Saved results will be kept.","请先添加文件":"Add files first","单批最多 50 个文件":"Up to 50 files per batch","时间范围无效":"Invalid time range","添加":"Add","继续添加素材":"Add more files","继续队列":"Resume queue","暂停后续任务":"Pause queue","查看":"View","已移除":"Removed","取消":"Cancel","重试":"Retry","队列空闲，支持多文件转换、提取音频和裁剪。":"Queue empty. Convert files, extract audio or trim clips.","已完成处理，成品已存入素材库":"Done. Results are in your library.","两个人的时间线":"Our timeline","同一安装中的两个账号，只共享主动发布的内容。":"Two accounts on this installation share only what they post here.","制作纪念卡 →":"Make a card →","邀请另一半":"Invite your partner","对方需要先在这台电脑的同一份 Shwann 中注册，并登录接受邀请。":"Your partner needs an account on this installation to accept your invitation.","对方的账号名":"Partner’s username","发送邀请":"Send invite","共同记录":"Shared moments","接受邀请":"Accept","解除绑定":"Disconnect","撤回邀请":"Withdraw","拒绝":"Decline","回忆":"Memory","心愿":"Wish","纪念日":"Anniversary","不附素材":"No attachment","记录一件小事，或一起想做的事…":"Share a memory or a wish…","发布给两个人":"Post to our timeline","重新开启":"Reopen","标为完成":"Mark done","删除":"Delete","从双方的时间线移除这条记录？":"Remove this entry from both timelines?","解绑会删除双方时间线和心愿，原相册文件不变。确定解绑？":"Disconnecting removes your shared timeline and wishes. Original files stay in your albums. Continue?","取消这条邀请？":"Cancel this invitation?","账号密码":"Password","一次性登录码":"One-time code","登录码":"Login code","在本机已登录的浏览器里点击「登录码」，两分钟内有效。":"Select Login code in a signed-in window on this PC. Codes expire in two minutes.","仅供本人在本机另一个浏览器登录，请勿转发。":"Use only in your own browser on this PC. Do not share.","复制登录码":"Copy code","关闭并撤销":"Close and revoke","每一帧，":"Every frame","都值得收藏。":"is worth keeping.","影像　 ·　 声音　 ·　 私人相册":"Video　 ·　 Audio　 ·　 Albums","后台":"Admin","新手指引":"Quick tour","手机端":"Mobile","手机安装":"Get mobile","管理中心":"Admin center","返回前台":"Back to studio","用户":"Users","日志":"Logs","输出":"Output","前台展示":"Workspace","账号":"Accounts","名字":"Name","密码":"Password","普通用户":"User","管理员":"Admin","操作日志":"Activity log","用户名、动作或日期":"User, action or date","搜索操作日志":"Search activity logs","查询":"Search","最新记录":"Latest","每 10 秒刷新":"Refresh every 10 seconds","上一页":"Previous","下一页":"Next","输出日志":"Server output","正在读取…":"Loading…","公告":"Announcement","留空则不显示":"Leave blank to hide","每人每天次数":"Daily limit per user","显示链接":"Show links","显示图片":"Show photo tools","显示视频":"Show video tools","显示音频":"Show audio tools","显示情侣":"Show Together","显示代码心动":"Show Creative code","代码心动里的例子。勾上的才会出现在左侧，自己写一直都在。":"Checked examples appear in Creative code. The draft editor stays available.","保存前台":"Save settings","还没有":"Nothing here yet","没有权限":"Access denied","操作失败":"Action failed","角色":"Role","今日":"Today","单独额度":"Custom quota","状态":"Status","最近登录":"Last sign-in","新密码":"New password","跟随全局":"Use default","停用":"Disabled","不改就留空":"Leave blank to keep","保存":"Save","时间":"Time","谁":"User","动作":"Action","详情":"Details","还没有输出":"No output yet","前台已保存。刷新前台页面即可看到。":"Saved. Refresh the workspace to see changes.","系统版本":"Version","有效登录账号":"Signed-in users","素材总数":"Library items","运行中":"Running","磁盘可用":"Free space","本机组件":"Dependencies","正常":"Ready","检查安装":"Check installation","登录":"Log in","用自己的账号登录，在手机或电脑上体验内置动画。":"Log in to explore the built-in animations.","记住登录（14 天内免登录）":"Keep me signed in for 14 days","没有账号，去注册":"Create an account","已有账号，去登录":"Already registered? Log in","返回":"Back","退出":"Log out","动态作品集":"Gallery","把心动写成动画":"Create an animation","登录后即可运行内置作品":"Log in to run built-in examples","自写 Python 仅在本机可信模式开放。":"Custom Python requires trusted local mode.","代码":"Code","拖动调节代码框高度":"Resize editor","拖动调节高度":"Drag to resize","松开后放入代码":"Drop code here","播放作品":"Play","还原例子":"Reset","下载视频":"Download video","运行出来的动画":"Rendered animation","注册":"Register","文件太大了":"File too large","正在生成画面…":"Rendering…","竖屏成片好了，可以下载发抖音":"Portrait video ready to download","动画出来了":"Animation ready","文字出来了":"Text ready","相册":"Albums","这个短码打不开":"Invalid share code","只能看":"View only","这个相册还是空的。":"This album is empty.","打不开":"Unable to open","欢迎使用 Shwann / 小帅子":"Welcome to Shwann","给「管理员」设置一个至少 8 位的密码。设好后，可以开始使用或进入后台。":"Set a password of at least 8 characters for the account “管理员” to start using Shwann.","管理员密码":"Admin password","再输入一次":"Confirm password","保存并登录":"Save and log in","开始使用":"Open workspace","进入后台":"Open admin center","请退出并重新启动 Shwann，打开首次设置页面。":"Quit and reopen Shwann to complete setup.","两次输入的密码不一致。":"Passwords do not match.","设置完成，已登录。":"Setup complete. You are signed in.","设置未完成，请重试。":"Setup failed. Please retry.","MP4 · 压缩至 1280 宽以内":"MP4 · Up to 1280 px","MP4 · 保留分辨率":"MP4 · Original dimensions","WAV · 立体声源保留":"WAV · Keep stereo","GIF · 最长 12 秒":"GIF · Up to 12 seconds","JPEG · 原尺寸":"JPEG · Original size","JPEG · 1600 宽以内":"JPEG · Up to 1600 px","PNG · 原尺寸":"PNG · Original size","WebP · 轻量":"WebP · Compact","本机处理  ·  素材不会上传至外部服务":"Local processing · No external upload","公开分享页  ·  支持批量粘贴，重复链接自动合并":"Public posts · Batch input with automatic deduplication","在线工具  ·  将文件发送到 CleverUtils，请勿提交私密素材":"Online tool · Sends files to CleverUtils. Keep private files local.","本机 FFmpeg · 单个输入最多 200 MB，成品最多 80 MB":"Local FFmpeg · 200 MB input / 80 MB output","工作台成品":"Studio exports","关闭指引":"Dismiss tour","分享链接解析":"Parse share links","只需三步，开始你的第一次创作":"A quick start in three steps","立即体验":"Show me","稍后":"Not now","密码不正确":"Incorrect password","登录码已复制":"Login code copied","登录码无效或已过期":"Invalid or expired login code","请先登录":"Please sign in first","等待":"Waiting","登录码已失效":"Code expired","今日剩余":"Remaining today","请登录":"Sign in","链接解析失败":"Unable to parse this link","请粘贴抖音、小红书或快手的完整公开作品链接。":"Paste a public Douyin, Xiaohongshu or Kuaishou link.","这是直播间链接，请复制已发布的视频或图集链接。":"Live streams are not supported. Copy a published post instead.","视频地址":"Video URL","收藏灵感，从这里开始":"Get started","演示一下":"Start tour","打开手机安装":"Get mobile","手机入口":"Mobile access","安装到手机":"Get Shwann on your phone","隐私和连接":"Privacy and connection","SHARED　 /　 两个人的时间线":"SHARED　 /　 Our timeline","程序报错和每次请求都会写进 data/server.log。后台打不开时，直接打开这个文件即可。":"Errors and requests are recorded in data/server.log. Open this file if the admin page is unavailable.","MOTION STUDIO / 动态作品集":"MOTION STUDIO / Collection","登录后即可运行内置作品；自写 Python 仅在本机可信模式开放。":"Sign in to run built-in scenes. Personal Python scripts require trusted local mode.","在这里写 Python，或把 .py 文件拖进来。可以 import pygame，也可以用 stage。print 的字会出现在画面下面。":"Write Python here or drop a .py file. Use pygame or stage. Printed text appears under the preview.","金框":"Gold","中文":"中文","请输入名称":"Enter a name","首次设置 · Shwann/小帅子":"First run · Shwann","后台 · Shwann/小帅子":"Admin · Shwann","相册 · Shwann/小帅子":"Albums · Shwann"};
let lang=(document.cookie.match(/(?:^|; )shwann_lang=(en|zh)\b/)?.[1]||localStorage.getItem("wanwan-lang"))==='en'?'en':'zh';
document.documentElement.lang=lang==='en'?'en':'zh-CN';
localStorage.setItem('wanwan-lang',lang);
Object.assign(dict,{'分享链接解析':'Share links','粘贴分享文案，支持批量解析，无需 API Key。':'Batch parsing · No API key required.','抖音、小红书、快手分享链接':'Douyin, Xiaohongshu or Kuaishou link','仅限公开作品 · 优先选用无平台水印的原始素材':'Public posts · Original media preferred','粘贴':'Paste','解析链接':'Parse links','智能采集':'Collect','分享链接':'Share link'});
const cache=new WeakMap(),attrCache=new WeakMap();
const english=s=>{
  if(Object.prototype.hasOwnProperty.call(dict,s))return dict[s];
  if(window.shwannTable?.[s])return window.shwannTable[s];
  let m;
  if(m=s.match(/^第 (\d+) 页 · (\d+) 条 · 更新于 (.+)$/))return 'Page '+m[1]+' · '+m[2]+' entries · Updated '+m[3];
  if(m=s.match(/^(早上好|下午好|晚上好|夜深了)，(.*)$/))return dict[m[1]]+', '+m[2];
  if(m=s.match(/^(\d+) 项待完成(.*)$/))return m[1]+' pending'+(m[2]?' · paused':'');
  if(m=s.match(/^(\d+) 项$/))return m[1]+' items';
  if(m=s.match(/^(\d+) 个文件(.*)$/))return m[1]+' files'+m[2];
  if(m=s.match(/^(\d+) \/ (\d+) 条$/))return m[1]+' / '+m[2]+' cues';
  if(m=s.match(/^(已添加|已导入) (\d+) 项(.*)$/))return (m[1]==='已添加'?'Added ':'Imported ')+m[2]+' items';
  if(m=s.match(/^等待 (.+) 接受邀请$/))return 'Waiting for '+m[1]+' to accept';
  if(m=s.match(/^(.+) 邀请你一起记录$/))return m[1]+' invited you to share a timeline';
  if(m=s.match(/^(抖音|小红书|快手)(?:分享页已失效|未提供可用的公开作品数据|未找到作品|限制访问|要求登录或验证)(.*)$/))return 'This post is unavailable. Check its visibility and copy a fresh link.';
  if(s.endsWith('← → 切换'))return s.slice(0,-6)+'← → Browse';
  if(m=s.match(/^(.*) · (公开|私密)$/))return m[1]+' · '+(m[2]==='公开'?'Public':'Private');
  return s;
};
function convert(text){
  if(lang!=='en'||typeof text!=='string'||text.length>650)return text;
  const key=text.trim().replace(/[ \t]+/g,' ');
  const value=english(text.trim());
  if(value!==text.trim())return text.replace(text.trim(),()=>value);
  if(english(key)!==key)return text.replace(text.trim(),()=>english(key));
  return text;
}
function translateText(n){
  const el=n.parentElement;
  if(!el || el.closest('script, style, textarea, pre, code, [data-raw], #who, #banner, .tile-open b, .tile-open small, .task-v b, .file-name, .file-meta, #viewer h3, #cue-list, .event-card p, .history-summary, .history-text, .admin tbody td:first-child, .album-name, #message-text, #ticket'))return;
  const value=n.data,prior=cache.get(n);
  const src=prior&&prior.last===value?prior.source:value;
  if(!/[\u3400-\u9fff]/.test(src)||src.length>650)return;
  const out=convert(src);
  if(value!==out)n.data=out;
  if(src!==out||prior)cache.set(n,{source:src,last:out});
}
function translateAttributes(el){
  if(!el.hasAttribute('title')&&!el.hasAttribute('placeholder')&&!el.hasAttribute('aria-label'))return;
  const map=attrCache.get(el)||{};
  for(const key of ['title','placeholder','aria-label']){
    const value=el.getAttribute(key);if(!value)continue;
    const src=map[key]?.last===value?map[key].source:value,out=convert(src);
    if(out!==value)el.setAttribute(key,out);
    map[key]={source:src,last:out};
  }
  attrCache.set(el,map);
}
function scan(el){
  if(el.nodeType===3)return translateText(el);
  if(el.nodeType!==1)return;
  translateAttributes(el);
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
  let n;while((n=walker.nextNode())){if(n.nodeType===3)translateText(n);else translateAttributes(n);}
}
function refresh(){
  document.documentElement.lang=lang==='en'?'en':'zh-CN';
  document.querySelectorAll('[data-toggle-language]').forEach(b=>b.textContent=lang==='en'?'中文':'EN');
  scan(document.body);
  const title=document.querySelector('title');
  if(title)scan(title);
}
window.languageUI={
  get lang(){return lang},translate:convert,
  set(value){
    lang=value==='en'?'en':'zh';localStorage.setItem('wanwan-lang',lang);
    document.cookie='shwann_lang='+lang+'; Max-Age=31536000; SameSite=Strict; Path=/';
    refresh();document.dispatchEvent(new CustomEvent('shwann-language',{detail:lang}));
  },refresh
};
document.addEventListener('DOMContentLoaded',()=>{
  refresh();
  new MutationObserver(list=>{
    for(const m of list){
      if(m.type==='attributes')translateAttributes(m.target);
      else if(m.type==='characterData')translateText(m.target);
      else for(const n of m.addedNodes)scan(n);
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','placeholder','aria-label']});
  document.addEventListener('click',e=>{if(e.target.closest('[data-toggle-language]'))window.languageUI.set(lang==='en'?'zh':'en')});
});
})();
