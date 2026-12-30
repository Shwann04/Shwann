"""Parse public work pages, without credentials or a third-party parsing service."""
import html
import json
import re
import socket
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit, urlencode
from urllib.request import Request

HOSTS = {"douyin":"抖音","iesdouyin":"抖音","xiaohongshu":"小红书","xhslink":"小红书","rednote":"小红书",
         "kuaishou":"快手","gifshow":"快手","chenzhongtech":"快手"}
URL = re.compile(r"(?<![A-Za-z0-9_./@-])(?:https?://)?(?:[A-Za-z0-9-]+\.)*("
                 + "|".join(HOSTS) + r")\.com/[a-zA-Z0-9_./?=&%+#~!$*:@-]+", re.I)
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"
MARKER = re.compile(r"(?:window\.)?(__INITIAL_STATE__|INIT_STATE|_ROUTER_DATA|__INITIAL_DATA__)\s*=\s*")
UNDEF = re.compile(r'("(?:[^"\\]|\\.)*")|\bundefined\b')
MAX_HTML = 4_000_000


class ShareError(ValueError):
    pass


def link(text):
    clean = html.unescape(re.sub(r"\\([:./?&=_#%+~-])",r"\1",text)).replace("\u200b","").replace("\ufeff","")
    m = URL.search(clean)
    if not m:
        raise ShareError("请粘贴抖音、小红书或快手的完整公开作品链接。")
    url = "https://" + re.sub("^https?://","",m[0],flags=re.I).rstrip(".!")
    if len(url)>8192:
        raise ShareError("链接过长，请重新复制单条作品的分享链接。")
    return HOSTS[m[1].lower()],url


def obj(v):
    return v if isinstance(v,dict) else {}


def seq(v):
    return v if isinstance(v,list) else []


def marked_media(parts):
    return re.search(r"/(?:playwm|watermark)(?:/|$)",parts.path,re.I) or any(
        k.lower() in ("watermark","wm","water_mark") and any(x.lower() in ("1","true") for x in v)
        for k,v in parse_qs(parts.query).items())


def original_note_image(entry):
    raw=address(entry)
    key=obj(entry).get("fileId") or obj(entry).get("traceId")
    if not raw or not isinstance(key,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{16,100}",key):
        return raw
    parts=urlsplit(raw)
    if parts.hostname.endswith(".xhscdn.com") and parts.path.split("!",1)[0].rsplit("/",1)[-1]==key:
        return "https://sns-img-qc.xhscdn.com/"+key
    return raw


def address(value,depth=0,inspect_marked=False):
    if depth>7:
        return ""
    if isinstance(value,str):
        value = value.strip()
        if value.startswith("//"):
            value = "https:" + value
        if not value.startswith(("http://","https://")) or re.search(r'[\x00-\x20\\]',value):
            return ""
        try:
            parts=urlsplit(value)
            if not parts.hostname or parts.username is not None or parts.port not in (None,80,443):
                return ""
            if not inspect_marked and marked_media(parts):
                return ""
            if parts.scheme=="http" and parts.hostname.endswith((".xhscdn.com",".yximgs.com",".kwimgs.com",".douyinpic.com")):
                return "https:" + value[5:]
            return value
        except ValueError:
            return ""
    if isinstance(value,dict):
        value=[value.get(k) for k in ("masterUrl","master_url","urlDefault","url","urlPre","url_list","urlList","infoList","backupUrls","backupUrl")]
    for part in seq(value):
        url=address(part,depth+1,inspect_marked)
        if url:
            return url
    return ""


def result(platform,title,author,video,images,cover):
    images=list(dict.fromkeys(u for u in images if u))
    if not video and not images:
        return None
    return dict(platform=platform,title=str(title or "")[:2000],author=str(author or "")[:160],
                video_url=video,cover_url=cover or (images[0] if images else ""),image_list=images)


def states(page):
    for match in MARKER.finditer(page):
        text=page[match.end():]
        try:
            data=json.JSONDecoder().raw_decode(text)[0]
        except (ValueError,RecursionError):
            if "undefined" not in text:
                continue
            try:
                data=json.JSONDecoder().raw_decode(UNDEF.sub(lambda m:m[1] or "null",text))[0]
            except (ValueError,RecursionError):
                continue
        if isinstance(data,dict):
            yield data


def douyin_id(url):
    parts=urlsplit(url)
    m=re.search(r"/(?:video|note|slides|item)/(\d{10,22})(?:/|$)",parts.path,re.I)
    if m:
        return m[1]
    query=parse_qs(parts.query)
    for key in ("modal_id","aweme_id","item_id","item_ids"):
        value=(query.get(key) or [""])[0]
        if re.fullmatch(r"\d{10,22}",value):
            return value
    return ""


def preferred_playback(video):
    """Prefer an explicitly supplied playback stream. Never fall back to playwm."""
    entry = video.get("play_addr")
    options = [entry] + [obj(x).get("play_addr") for x in seq(video.get("bit_rate"))[:12]]
    normal = ""
    for playback in options:
        refs = seq(obj(playback).get("url_list")) or [playback]
        for ref in refs[:16]:
            raw = address(ref,inspect_marked=True)
            if not raw:
                continue
            url = urlsplit(raw)
            q = parse_qs(url.query, keep_blank_values=True)
            if not marked_media(url):
                return raw
            if (normal or url.scheme != "https" or url.netloc.lower() != "aweme.snssdk.com"
                    or url.path not in ("/aweme/v1/playwm", "/aweme/v1/playwm/")
                    or not set(q).issubset({"video_id","line","ratio","logo_name","wm","watermark","water_mark"})
                    or len(q.get("video_id",[])) != 1):
                continue
            ident = q["video_id"][0]
            if not re.fullmatch(r"[A-Za-z0-9_-]{8,128}", ident) or obj(playback).get("uri") not in (None,"",ident):
                continue
            args = {"video_id":ident}
            for name,pattern in (("ratio",r"\d{3,4}p"), ("line",r"\d{1,2}")):
                val = q.get(name, [""])[0]
                if re.fullmatch(pattern,val,re.ASCII):
                    args[name]=val
            normal = "https://aweme.snssdk.com/aweme/v1/play/?" + urlencode(args)
    return normal


def douyin(page,ident):
    # Decode the entire array, including an empty array on unavailable posts.
    for match in re.finditer(r'"item_list"\s*:\s*(?=\[)',page):
        try:
            items=seq(json.JSONDecoder().raw_decode(page[match.end():])[0])
        except (ValueError,RecursionError):
            continue
        for item in items:
            if not isinstance(item,dict) or (item.get("aweme_id") and str(item["aweme_id"])!=ident):
                continue
            video=obj(item.get("video"))
            images=[address(x) for x in seq(item.get("images"))]
            if images and not all(images):
                raise ShareError("这条抖音图集缺少部分图片地址，请重新复制作品链接。")
            found=result("抖音",item.get("desc"),obj(item.get("author")).get("nickname"),
                         "" if images else preferred_playback(video),images,address(video.get("cover")))
            if found:
                return found
    return None


def xhs(state,ident):
    notes=obj(state.get("note"))
    mapping=obj(notes.get("noteDetailMap"))
    key=ident or notes.get("firstNoteId")
    entry=obj(mapping.get(key))
    if not key and len(mapping)==1:
        entry=obj(next(iter(mapping.values())))
    mobile=obj(state.get("noteData"))
    data=obj(mobile.get("data"))
    for note in (entry.get("note"),data.get("noteData"),data.get("note"),mobile.get("note"),state.get("noteData")):
        if not isinstance(note,dict):
            continue
        if ident and note.get("noteId") and ident!=str(note["noteId"]):
            continue
        info=obj(note.get("video"))
        streams=obj(obj(info.get("media")).get("stream") or info.get("stream"))
        video=address([streams.get(k) for k in ("h264","h265","av1")]+[info.get("masterUrl"),info.get("url")])
        images=[original_note_image(i) for i in seq(note.get("imageList") or note.get("images"))]
        if not video and (note.get("type")=="video" or not images):
            continue
        user=obj(note.get("user"))
        found=result("小红书",note.get("title") or note.get("desc"),user.get("nickname") or user.get("nickName"),
                     video,[] if video else images,next(iter(images),"") or address(note.get("cover")))
        if found:
            return found
    return None


def as_object(data):
    if isinstance(data,str):
        try:
            data=json.loads(data)
        except (ValueError,RecursionError):
            return {}
    return obj(data)


def kuaishou(state,ident):
    for entry in [state,*state.values()]:
        if not isinstance(entry,dict):
            continue
        nested=obj(entry.get("data"))
        for raw in (entry.get("photo"),nested.get("photo"),obj(entry.get("visionVideoDetail")).get("photo")):
            photo=obj(raw)
            if not photo:
                continue
            vid=str(photo.get("photoId") or photo.get("id") or "")
            if ident and vid.startswith("3x") and vid!=ident:
                continue
            extra=as_object(photo.get("ext_params") or photo.get("extParams"))
            atlas=as_object(extra.get("atlas") or photo.get("atlas") or entry.get("atlas"))
            hosts=seq(atlas.get("cdn")) or seq(atlas.get("cdnList"))
            host=next((h for h in hosts if isinstance(h,str) and re.fullmatch(r"[\w.-]+",h)),"")
            images=[]
            for path in seq(atlas.get("list")):
                url=address(path)
                if not url and host and isinstance(path,str):
                    url=address("https://"+host+"/"+path.lstrip("/"))
                if url:
                    images.append(url)
            video=address([photo.get("mainMvUrls"),photo.get("photoUrl"),photo.get("playUrl")])
            found=result("快手",photo.get("caption"),photo.get("userName") or obj(entry.get("author")).get("name"),
                         "" if images else video,images,address([photo.get("coverUrls"),photo.get("coverUrl")]))
            if found:
                return found
    return None


def parse(text,opener,validate):
    platform,url=link(text)
    def fetch(target,retry=True):
        try:
            request=Request(validate(target),headers={"User-Agent":UA,"Accept":"*/*","Accept-Language":"zh-CN,zh;q=0.9"})
            with opener.open(request,timeout=10 if retry else 14) as response:
                final=response.geturl()
                parts=urlsplit(final)
                dest=parts.path.lower()
                if "webcast" in (parts.hostname or "") or dest.startswith("/livestream"):
                    raise ShareError("这是直播间链接，请复制已发布的视频或图集链接。")
                if dest.startswith(("/404","/notfound","/error/404")):
                    raise ShareError(platform+"分享页已失效或不可见，请从原作品重新复制完整链接。")
                if dest.startswith(("/login","/captcha","/verify","/security/")):
                    raise ShareError(platform+"要求登录或验证，当前无法从公开页面解析。")
                data=response.read(MAX_HTML+1)
                if len(data)>MAX_HTML:
                    raise ShareError(platform+"分享页过大，请改用 App 的作品分享链接。")
                return final,data.decode("utf8","replace")
        except ShareError:
            raise
        except HTTPError as e:
            e.close()
            if retry and e.code in (502,503,504):return fetch(target,False)
            if e.code in (401,403):
                raise ShareError(platform+"限制访问，请确认作品可公开查看。") from None
            if e.code in (404,410):
                raise ShareError(platform+"未找到作品，请检查链接是否过期。") from None
            if e.code==429:
                raise ShareError(platform+"访问频繁，请稍后重试。") from None
            raise ShareError(platform+"分享页暂不可用，请稍后再试。") from None
        except (TimeoutError,socket.timeout):
            if retry:return fetch(target,False)
            raise ShareError(platform+"连接超时，请检查网络后重试。") from None
        except (OSError,HTTPException,URLError,ValueError):
            raise ShareError("无法连接"+platform+"公开分享页，请检查网络或链接。") from None
    if platform=="抖音":
        ident=douyin_id(url)
        page=final=""
        if not ident:
            final,page=fetch(url)
            ident=douyin_id(final)
        if not ident:
            raise ShareError("请复制抖音单条作品的分享链接，暂不支持主页或直播间。")
        canonical=f"https://www.iesdouyin.com/share/video/{ident}/"
        found=douyin(page,ident)
        if not found and final.split("?")[0]!=canonical:
            _,page=fetch(canonical)
            found=douyin(page,ident)
        if found:
            return found
    else:
        final,page=fetch(url)
        red=platform=="小红书"
        pattern=r"/(?:explore|discovery/item|notes)/([a-zA-Z0-9_-]+)" if red else r"/(?:short-video|photo)/([a-zA-Z0-9_-]+)"
        match=re.search(pattern,urlsplit(final).path)
        ident=match[1] if match else ""
        for state in states(page):
            found=(xhs if red else kuaishou)(state,ident)
            if found:
                return found
    raise ShareError(platform+"未提供可用的公开作品数据。请确认内容仍公开，并重新复制完整分享链接。")
