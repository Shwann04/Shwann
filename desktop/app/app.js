const BASE = "https://cleverutils.com/api/v1";

const KINDS = [
  { id: "link", label: "链接", hint: "免密钥解析公开作品，支持批量粘贴" },
  { id: "image", label: "图片", hint: "转换、压缩、裁剪、去背景、增强、转 GIF" },
  { id: "video", label: "视频", hint: "转码、压缩、截取、提取音频、转 GIF" },
  { id: "audio", label: "音频", hint: "提取音频、转码、裁剪、降噪、转成文字" },
  { id: "couple", label: "情侣", hint: "在一起的天数、纪念卡、双人拼图" },
];

const ACCEPT = {
  image: "image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.psd",
  "gif-image": ".png,.jpg,.jpeg,.webp,.gif,.bmp,.avif",
  video: "video/*,.mkv,.avi,.mov,.webm,.flv,.m4v,.ts",
  audio: "audio/*,.mp3,.wav,.flac,.m4a,.ogg,.aac,.opus",
  media: "audio/*,video/*,.mp3,.wav,.flac,.m4a,.ogg,.mp4,.mov,.webm,.mkv",
};

const TOOLS = [
  {
    id: "img-convert",
    kind: "image",
    title: "格式转换",
    desc: "在 JPG、PNG、WebP、GIF 之间互转，可顺便压一点质量。",
    path: "/convert",
    accept: "image",
    fields: [
      select("to_format", "目标格式", ["jpg", "png", "webp", "gif", "bmp"], "webp"),
      range("img_quality", "质量", 40, 100, 82),
    ],
  },
  {
    id: "img-gif",
    kind: "image",
    title: "转成 GIF",
    desc: "把一张图做成 GIF。原宽超过 1280 时会收到 1280 以内。",
    local: "gif",
    accept: "gif-image",
    fields: [
      select("width", "宽度", [
        ["0", "原宽，不超过 1280"],
        ["480", "480"],
        ["720", "720"],
        ["960", "960"],
      ], "0"),
    ],
  },
  {
    id: "img-compress",
    kind: "image",
    title: "压缩体积",
    desc: "降低图片质量以缩小文件，适合发给别人或放进网页。",
    path: "/tools/compress-image",
    accept: "image",
    fields: [range("img_quality", "质量", 30, 95, 70)],
  },
  {
    id: "img-resize",
    kind: "image",
    title: "调整尺寸",
    desc: "按像素改宽高。只填一边时，另一边按比例缩放。",
    path: "/tools/resize-image",
    accept: "image",
    fields: [
      number("img_resize_w", "宽度", "例如 1280", false),
      number("img_resize_h", "高度", "例如 720", false),
    ],
  },
  {
    id: "img-crop",
    kind: "image",
    title: "按像素裁剪",
    desc: "原点在左上角。宽和高决定保留的区域。",
    path: "/tools/crop-image",
    accept: "image",
    fields: [
      number("img_crop_x", "左边距", "0", true),
      number("img_crop_y", "上边距", "0", true),
      number("img_crop_w", "宽度", "像素", true),
      number("img_crop_h", "高度", "像素", true),
    ],
  },
  {
    id: "img-rotate",
    kind: "image",
    title: "旋转翻转",
    desc: "顺时针旋转，或做水平、垂直翻转。",
    path: "/tools/rotate-image",
    accept: "image",
    fields: [
      select("img_rotate", "方式", [
        ["90", "顺时针 90°"],
        ["180", "180°"],
        ["270", "顺时针 270°"],
        ["flip-h", "水平翻转"],
        ["flip-v", "垂直翻转"],
      ], "90"),
    ],
  },
  {
    id: "img-bg",
    kind: "image",
    title: "去掉背景",
    ai: true,
    desc: "用 rembg 抠成透明 PNG。人物和产品图效果最好。",
    path: "/tools/remove-background",
    accept: "image",
    fields: [],
  },
  {
    id: "img-enhance",
    kind: "image",
    title: "增强画质",
    ai: true,
    desc: "用 AI 补回细节、减轻噪点和压缩痕迹。精细会放大 4 倍，快速可以选 2 倍或 4 倍。大图请先压到 20MB 以内。",
    path: "/tools/upscale-image",
    accept: "image",
    fields: [
      select("enhance", "效果", [
        ["quality", "精细，放大 4 倍"],
        ["fast2", "快速，放大 2 倍"],
        ["fast4", "快速，放大 4 倍"],
      ], "quality"),
    ],
  },
  {
    id: "img-upscale",
    kind: "image",
    title: "放大清晰",
    ai: true,
    desc: "Real-ESRGAN 放大 2 到 4 倍。大图请先压到 20MB 以内。",
    path: "/tools/upscale-image",
    accept: "image",
    fields: [select("scale", "倍数", ["2", "3", "4"], "2")],
  },
  {
    id: "img-color",
    kind: "image",
    title: "黑白上色",
    ai: true,
    desc: "给黑白照片补上颜色。",
    path: "/tools/colorize-photo",
    accept: "image",
    fields: [],
  },
  {
    id: "img-restore",
    kind: "image",
    title: "老照片修复",
    ai: true,
    desc: "修复并上色，适合发黄、褪色的旧照片。",
    path: "/tools/restore-old-photo",
    accept: "image",
    fields: [],
  },
  {
    id: "img-gray",
    kind: "image",
    title: "转成灰度",
    desc: "去掉颜色，得到一张灰度图。",
    path: "/tools/grayscale-image",
    accept: "image",
    fields: [],
  },
  {
    id: "img-ocr",
    kind: "image",
    title: "识别文字",
    ai: true,
    desc: "用 Tesseract 把图里的字提取出来。中文请选简体。",
    path: "/tools/image-to-text",
    accept: "image",
    output: "text",
    fields: [
      select("ocr_lang", "语言", [
        ["chi_sim", "简体中文"],
        ["chi_tra", "繁体中文"],
        ["eng", "英文"],
        ["jpn", "日文"],
      ], "chi_sim"),
    ],
  },
  {
    id: "vid-convert",
    kind: "video",
    title: "格式转换",
    desc: "转成 MP4、WebM、MOV，或做成 GIF。",
    path: "/convert",
    accept: "video",
    fields: [select("to_format", "目标格式", ["mp4", "webm", "mov", "gif"], "mp4")],
  },
  {
    id: "vid-gif",
    kind: "video",
    title: "转成 GIF",
    desc: "把视频做成动图，从开头截一段。帧率和宽度越低，文件越小。单条不超过 80MB，成品不超过 40MB。",
    local: "gif",
    accept: "video",
    fields: [
      select("seconds", "时长", [
        ["0", "使用原片长度（最多 15 秒）"],
        ["3", "前 3 秒"],
        ["6", "前 6 秒"],
        ["10", "前 10 秒"],
        ["15", "前 15 秒"],
      ], "0"),
      select("fps", "帧率", [
        ["8", "8 帧"],
        ["12", "12 帧"],
        ["15", "15 帧"],
      ], "12"),
      select("width", "宽度", [
        ["320", "320"],
        ["480", "480"],
        ["640", "640"],
      ], "480"),
    ],
  },
  {
    id: "vid-enhance",
    kind: "video",
    title: "增强画质",
    desc: "分四档，默认最强。最强会放大到最长边 2560，并加重锐化、降噪和对比。档位越高越慢。单条不超过 80MB。",
    local: "enhance-video",
    accept: "video",
    fields: [
      select("level", "程度", [
        ["max", "最强"],
        ["strong", "强"],
        ["medium", "标准"],
        ["light", "轻度"],
      ], "max"),
    ],
  },
  {
    id: "vid-compress",
    kind: "video",
    title: "压缩体积",
    desc: "输出为更小的 MP4。均衡档适合大多数分享场景。",
    path: "/tools/compress-video",
    accept: "video",
    fields: [
      select("quality", "档位", [
        ["highest", "最高画质"],
        ["medium", "均衡"],
        ["good", "更小"],
        ["smallest", "最小"],
      ], "medium"),
    ],
  },
  {
    id: "vid-trim",
    kind: "video",
    title: "截取片段",
    desc: "按秒保留中间一段，存成 MP4。例如从第 5 秒到第 30 秒。结束时间要大于开始时间，一次最多 10 分钟。",
    local: "trim-video",
    accept: "video",
    fields: [
      number("start_time", "开始（秒）", "0", true, "0"),
      number("end_time", "结束（秒）", "10", true, "10"),
    ],
  },
  {
    id: "vid-audio",
    kind: "video",
    title: "提取音频",
    desc: "把视频里的声音拆成 MP3，可以单独下载。",
    local: "audio",
    accept: "video",
    fields: [],
  },
  {
    id: "vid-mute",
    kind: "video",
    title: "去掉声音",
    desc: "保留画面，去掉音轨。",
    path: "/tools/remove-audio-from-video",
    accept: "video",
    fields: [],
  },
  {
    id: "vid-reverse",
    kind: "video",
    title: "倒放",
    desc: "让视频从结尾播回开头。",
    path: "/tools/reverse-video",
    accept: "video",
    fields: [],
  },
  {
    id: "aud-extract",
    kind: "audio",
    title: "提取音频",
    desc: "上传视频，把里面的声音拆成 MP3，可以单独下载。",
    local: "audio",
    accept: "video",
    fields: [],
  },
  {
    id: "aud-convert",
    kind: "audio",
    title: "格式转换",
    desc: "在 MP3、WAV、FLAC、OGG、M4A 之间转换。",
    path: "/convert",
    accept: "audio",
    fields: [
      select("to_format", "目标格式", ["mp3", "wav", "flac", "ogg", "m4a"], "mp3"),
      select("mp3_bitrate", "MP3 码率", [
        ["", "默认"],
        ["128k", "128 kbps"],
        ["192k", "192 kbps"],
        ["320k", "320 kbps"],
      ], ""),
    ],
  },
  {
    id: "aud-trim",
    kind: "audio",
    title: "裁剪",
    desc: "按秒裁出一段，存成可以单独下载的 MP3。音频和带声音的视频都可以。结束时间要大于开始时间。",
    local: "trim",
    accept: "media",
    fields: [
      number("start_time", "开始（秒）", "0", true, "0"),
      number("end_time", "结束（秒）", "15", true, "15"),
    ],
  },
  {
    id: "aud-vocal",
    kind: "audio",
    title: "人声分离",
    ai: true,
    desc: "用 Demucs 把人声和伴奏拆开。歌曲效果比语音好。",
    path: "/tools/vocal-remover",
    accept: "audio",
    fields: [],
  },
  {
    id: "aud-denoise",
    kind: "audio",
    title: "降噪",
    ai: true,
    desc: "减弱环境噪声，适合访谈和语音备忘录。",
    path: "/tools/noise-reduction",
    accept: "audio",
    fields: [],
  },
  {
    id: "aud-offline",
    kind: "audio",
    title: "本地听写",
    desc: "使用 Windows 中文语音识别，不上传文件。支持 10 分钟内的普通话录音或视频，文字需要校对。",
    local: "dictate",
    accept: "media",
    output: "text",
    fields: [],
  },
  {
    id: "aud-stt",
    kind: "audio",
    title: "转成文字",
    ai: true,
    desc: "在线听写。普通话也可选择「本地听写」，无需上传。",
    path: "/tools/speech-to-text",
    accept: "media",
    output: "text",
    fields: [
      select("language", "语言", [
        ["zh", "中文"],
        ["en", "英文"],
        ["ja", "日文"],
        ["ko", "韩文"],
      ], "zh"),
      select("format", "字幕格式", [
        ["txt", "纯文本"],
        ["srt", "SRT 字幕"],
        ["vtt", "VTT 字幕"],
      ], "txt"),
    ],
  },
  {
    id: "link-parse",
    kind: "link",
    title: "分享链接解析",
    desc: "直接粘贴抖音、小红书或快手分享文案，无需 API Key。支持公开视频和图集，多个链接可一起解析。",
    input: "link",
    fields: [],
  },
  {
    id: "couple-card",
    kind: "couple",
    title: "纪念卡",
    desc: "用一张合照、两个名字和在一起的日子，做成可以发给对方的卡片。开始那天算第 1 天。",
    couple: true,
    mode: "card",
    accept: "image",
    fields: [
      select("layout", "版式", [
        ["story", "竖版"],
        ["wide", "横版"],
      ], "story"),
    ],
  },
  {
    id: "couple-stamp",
    kind: "couple",
    title: "日子印章",
    desc: "在照片角上盖一枚「在一起第 N 天」。原图还在，这里另存一张。",
    couple: true,
    mode: "stamp",
    accept: "image",
    fields: [],
  },
  {
    id: "couple-pair",
    kind: "couple",
    title: "双人拼图",
    desc: "两张照片拼在一起，下面写上名字和天数。第一张在左或在上，第二张再选一张。",
    couple: true,
    mode: "pair",
    slots: 2,
    accept: "image",
    fields: [
      select("layout", "排法", [
        ["side", "左右"],
        ["stack", "上下"],
      ], "side"),
    ],
  },
];

const $ = (id) => document.getElementById(id);

let kind = "link";
let toolId = "link-parse";
let file = null;
let fileB = null;
let busy = null;
let lang = localStorage.getItem("wanwan-lang") === "en" ? "en" : "zh";

const EN = {
  "搜索万物收藏":"Search collections",
  "星标":"Starred",
  "添加或移除星标":"Toggle star",
  "加入万物收藏":"Add to collections",
  "已加入万物收藏":"Added to collections",
  "已在万物收藏":"Already in collections",
  "已从回收站恢复":"Restored from trash",
  "正在收藏…":"Saving…",
  "收藏原帖":"Save original post",
  "查看原帖":"Open original",
  "重新解析此条":"Retry this post",
  "重新解析中…":"Retrying…",
  "按顺序打开原图，可用方向键切换":"Open images and navigate with the arrow keys",
  "选中此图":"Select image",
  "取消选中":"Deselect",
  "上一张":"Previous",
  "下一张":"Next",
  "查看大图":"Preview image",
  "下载此图":"Download image",
  "还原大小":"Fit to window",
  "查看原始尺寸":"Actual size",
  "预览失败，可重新解析原帖。":"Preview unavailable. Try parsing the post again.",
  "下载所选":"Download selected",
  "下载所选 ZIP":"Download ZIP",
  "所选放进相册":"Add selection to album",
  "整组放进相册":"Add full set to album",
  "已选":"Selected",
  "全选":"Select all",
  "取消全选":"Deselect all",
  "图集下载":"Gallery downloads",
  "图集下载记录":"Gallery download history",
  "下载中":"Downloading",
  "取消下载":"Cancel download",
  "已提交浏览器":"Sent to browser",
  "仅重试失败项":"Retry failed only",
  "未完成":"Unfinished",
  "重试未完成项":"Retry unfinished",
  "单批超过 80 MB，剩余图片请分批下载。":"80 MB batch limit. Save remaining images in smaller batches.",
  "清除记录":"Clear entry",
  "正在处理上一批，完成后可继续下载。":"Wait for the current batch to finish before starting another.",
  "复制失败，请选中标题手动复制。":"Could not copy. Select the title and copy it manually.",
  "无法收藏，请检查本机可用空间后重试。":"Could not save. Check available storage and retry.",
  "请粘贴 1–10 条公开作品链接":"Paste 1–10 public post links",
  "请检查系统下载记录":"Check your browser downloads",
  "请检查剩余未完成的链接。":"Check remaining posts below.",
  "下载失败":"Download failed",
  "图片": "Images",
  "视频": "Video",
  "音频": "Audio",
  "链接": "Link",
  "情侣": "Us",
  "在一起的天数、纪念卡、双人拼图": "Days together, cards, and side-by-side photos",
  "纪念卡": "Memory card",
  "用一张合照、两个名字和在一起的日子，做成可以发给对方的卡片。开始那天算第 1 天。": "Turn one photo, both names, and the day you started into a card you can send. That first day counts as day 1.",
  "版式": "Layout",
  "竖版": "Portrait",
  "横版": "Landscape",
  "日子印章": "Day stamp",
  "在照片角上盖一枚「在一起第 N 天」。原图还在，这里另存一张。": "Stamp “day N together” on a corner. The original stays, and this saves a new copy.",
  "双人拼图": "Two photos",
  "两张照片拼在一起，下面写上名字和天数。第一张在左或在上，第二张再选一张。": "Place two photos together and write your names and the day count. The first photo goes left or on top.",
  "排法": "Arrange",
  "左右": "Side by side",
  "上下": "Stacked",
  "再放一张在旁边": "Add the second photo",
  "第二张": "Second photo",
  "再选一张，两张一起拼。": "Choose a second photo so the two can sit together.",
  "先记下两个人的名字，和在一起的日子。": "Write both names and the day you got together first.",
  "两个名字都要写。": "Both names are needed.",
  "在一起的日子要选一个日期。": "Choose the day you got together.",
  "这一天还没到。": "That day has not arrived yet.",
  "日期要按日历来选。": "Choose the date from the calendar.",
  "写下这件事在哪一天。": "Choose the day for this plan.",
  "一张照片不超过 20MB": "Each photo must be 20MB or smaller.",
  "这张图片打不开。": "This picture could not be opened.",
  "已记下。": "Saved.",
  "先写下两个名字，和开始在一起的那一天。": "Write both names and the day you started.",
  "在一起": "Together",
  "第 N 天": "Day",
  "一起的周数": "Weeks together",
  "下一个整百天": "Next 100 days",
  "下一个周年": "Next anniversary",
  "我的生日": "My birthday",
  "TA 的生日": "Their birthday",
  "就是今天": "Today",
  "这天已经过去": "This day has passed",
  "下一件事": "Next plan",
  "记在这个账号里。另一半登录自己的账号时，要各自填一次。": "Saved on this account. Your partner fills it in on their own account.",
  "媒体类型": "Media",
  "转换、压缩、裁剪、去背景、增强、转 GIF": "Convert, compress, crop, cut out, enhance, GIF",
  "转码、压缩、截取、提取音频、转 GIF": "Convert, compress, trim, extract audio, GIF",
  "增强画质": "Enhance",
  "用 AI 补回细节、减轻噪点和压缩痕迹。精细会放大 4 倍，快速可以选 2 倍或 4 倍。大图请先压到 20MB 以内。": "AI restores detail and reduces noise and compression marks. Fine enlarges 4×. Fast can enlarge 2× or 4×. Keep large images under 20MB.",
  "效果": "Look",
  "精细，放大 4 倍": "Fine, 4× larger",
  "快速，放大 2 倍": "Fast, 2× larger",
  "快速，放大 4 倍": "Fast, 4× larger",
  "分四档，默认最强。最强会放大到最长边 2560，并加重锐化、降噪和对比。档位越高越慢。单条不超过 80MB。": "Four strengths, strongest by default. Strongest enlarges up to 2560 on the long side and pushes sharpening, denoise, and contrast. Higher strengths take longer. Each video must be under 80MB.",
  "最强": "Strongest",
  "强": "Strong",
  "标准": "Standard",
  "轻度": "Light",
  "程度": "Strength",
  "原尺寸更清晰": "Clearer, same size",
  "放大并变清晰": "Larger and clearer",
  "视频增强单条不超过 80MB。": "Each enhanced video must be under 80MB.",
  "转 GIF 单条不超过 80MB。": "Each GIF source must be under 80MB.",
  "转成 GIF": "Make a GIF",
  "把一张图做成 GIF。原宽超过 1280 时会收到 1280 以内。": "Turn a picture into a GIF. Widths over 1280 are brought down to 1280.",
  "原宽，不超过 1280": "Original width, up to 1280",
  "宽度": "Width",
  "把视频做成动图，从开头截一段。帧率和宽度越低，文件越小。单条不超过 80MB，成品不超过 40MB。": "Turn a video into a GIF, starting from the beginning. Lower frame rate and width make a smaller file. Each source must be under 80MB, and the GIF under 40MB.",
  "时长": "Length",
  "前 3 秒": "First 3 seconds",
  "使用原片长度（最多 15 秒）": "Use source length (up to 15 seconds)",
  "没有收到可用的处理结果。": "No usable result was returned.",
  "处理完成，但记录未保存，请现在下载。": "Processing finished, but history was not saved. Download now.",
  "已保存记录，部分文件太大，请现在下载。": "History saved, but some files were too large to keep. Download now.",
  "前 6 秒": "First 6 seconds",
  "前 10 秒": "First 10 seconds",
  "前 15 秒": "First 15 seconds",
  "帧率": "Frame rate",
  "8 帧": "8 fps",
  "12 帧": "12 fps",
  "15 帧": "15 fps",
  "正在做成 GIF…": "Making the GIF…",
  "请上传图片或视频": "Add a picture or a video.",
  "这台电脑还没装压缩组件，转 GIF 做不了。": "This computer has no encoder, so a GIF cannot be made.",
  "转 GIF 失败，换一个文件再试。": "The GIF failed. Try another file.",
  "GIF 超过 40MB。请缩短时长，或把宽度和帧率调低。": "The GIF is over 40MB. Shorten it, or lower the width and frame rate.",
  "视频增强单条不超过 80MB": "Each enhanced video must be under 80MB",
  "请上传视频": "Add a video.",
  "这台电脑还没装压缩组件，视频画质增强做不了。": "This computer has no encoder, so video cannot be enhanced.",
  "增强失败，换一个视频再试。": "Enhancement failed. Try another video.",
  "正在增强画质…": "Enhancing…",
  "增强这条？成品会另存一条，原片还在。": "Enhance this? The result is saved as a new item. The original stays.",
  "开始增强": "Enhance",
  "原片": "Original",
  "增强后": "Enhanced",
  "增强前后": "Before and after",
  "一起播放": "Play together",
  "增强后的成品已放进这个相册。": "The enhanced file is now in this album.",
  "这条不能增强画质": "This item cannot be enhanced.",
  "增强后的文件超过 80MB": "The enhanced file is over 80MB.",
  "图片增强没有返回成品。": "Enhancement did not return a file.",
  "图片增强失败，过一会儿再试。": "Image enhancement failed. Try again in a moment.",
  "增强失败，换一条再试。": "Enhancement failed. Try another item.",
  "从相册选": "From albums",
  "从生成记录选": "From history",
  "关闭": "Close",
  "正在读取…": "Loading…",
  "正在放入…": "Adding…",
  "这里还没有能用的文件。": "Nothing here matches this tool.",
  "清除": "Clear",
  "采用这条素材？": "Use this item?",
  "确认": "Confirm",
  "提取音频、转码、裁剪、降噪、转成文字": "Extract audio, convert, trim, denoise, transcribe",
  "免密钥解析公开作品，支持批量粘贴": "Parse public posts in batches without an API key",
  "格式转换": "Convert",
  "在 JPG、PNG、WebP、GIF 之间互转，可顺便压一点质量。": "Convert between JPG, PNG, WebP, and GIF, and lower the quality if you want.",
  "压缩体积": "Compress",
  "降低图片质量以缩小文件，适合发给别人或放进网页。": "Lower the quality to shrink the file for sharing or the web.",
  "调整尺寸": "Resize",
  "按像素改宽高。只填一边时，另一边按比例缩放。": "Set the width or height in pixels. Leave one blank to keep the ratio.",
  "按像素裁剪": "Crop",
  "原点在左上角。宽和高决定保留的区域。": "The origin is the top-left. Width and height set the kept area.",
  "旋转翻转": "Rotate",
  "顺时针旋转，或做水平、垂直翻转。": "Rotate clockwise, or flip horizontally or vertically.",
  "去掉背景": "Remove background",
  "用 rembg 抠成透明 PNG。人物和产品图效果最好。": "Cut out a transparent PNG with rembg. People and products work best.",
  "放大清晰": "Upscale",
  "Real-ESRGAN 放大 2 到 4 倍。大图请先压到 20MB 以内。": "Upscale 2× to 4× with Real-ESRGAN. Keep large images under 20MB.",
  "黑白上色": "Colorize",
  "给黑白照片补上颜色。": "Add color to a black-and-white photo.",
  "老照片修复": "Restore",
  "修复并上色，适合发黄、褪色的旧照片。": "Repair and colorize faded old photos.",
  "转成灰度": "Grayscale",
  "去掉颜色，得到一张灰度图。": "Remove color and make a grayscale image.",
  "识别文字": "Read text",
  "用 Tesseract 把图里的字提取出来。中文请选简体。": "Extract text with Tesseract. Choose Simplified Chinese for Chinese text.",
  "转成 MP4、WebM、MOV，或做成 GIF。": "Convert to MP4, WebM, MOV, or GIF.",
  "输出为更小的 MP4。均衡档适合大多数分享场景。": "Make a smaller MP4. Balanced is a good default for sharing.",
  "截取片段": "Trim",
  "按秒保留中间一段，存成 MP4。例如从第 5 秒到第 30 秒。结束时间要大于开始时间，一次最多 10 分钟。": "Keep a span in seconds and save an MP4, for example from 5 to 30. The end must be after the start, and one cut can be at most 10 minutes.",
  "一次最多截取 10 分钟。": "One cut can be at most 10 minutes.",
  "开始时间已经超过这段视频的长度。": "The start is past the end of the video.",
  "请上传视频。": "Add a video.",
  "这台电脑还没装压缩组件，截取视频做不了。": "This computer has no encoder, so the video cannot be cut.",
  "没有截出片段。换一个文件再试。": "No clip came out. Try another file.",
  "截取超时。把区间缩短一点再试。": "The cut took too long. Shorten the span and try again.",
  "正在截取片段…": "Cutting the clip…",
  "网络中断了，请再试一次。": "The network dropped. Try again.",
  "提取音频": "Extract audio",
  "把视频里的声音拆成 MP3，可以单独下载。": "Pull the soundtrack out as an MP3 you can download on its own.",
  "上传视频，把里面的声音拆成 MP3，可以单独下载。": "Upload a video and download its soundtrack as an MP3.",
  "下载音频": "Download audio",
  "正在提取音频…": "Extracting audio…",
  "已开始下载": "Download started",
  "这条没有声音。": "This one has no audio.",
  "没有提取出声音。换一个文件再试。": "No audio came out. Try another file.",
  "没有可提取的视频。": "There is no video to extract.",
  "去掉声音": "Mute",
  "保留画面，去掉音轨。": "Keep the picture and drop the audio.",
  "倒放": "Reverse",
  "让视频从结尾播回开头。": "Play the video backward.",
  "在 MP3、WAV、FLAC、OGG、M4A 之间转换。": "Convert between MP3, WAV, FLAC, OGG, and M4A.",
  "裁剪": "Trim",
  "按秒裁出一段，存成可以单独下载的 MP3。音频和带声音的视频都可以。结束时间要大于开始时间。": "Cut a span in seconds and save an MP3. Audio and video with sound both work. The end must be after the start.",
  "请填写开始和结束时间。": "Enter a start and an end.",
  "结束时间要大于开始时间。": "The end must be after the start.",
  "一次最多裁 60 分钟。": "One cut can be at most 60 minutes.",
  "时间请填秒数，比如 0 和 15。": "Enter the times in seconds, such as 0 and 15.",
  "时间要在 0 到 6 小时之间。": "The time must be between 0 and 6 hours.",
  "开始时间已经超过这段声音的长度。": "The start is past the end of the sound.",
  "请上传音频或带声音的视频。": "Add an audio file, or a video that has sound.",
  "这台电脑还没装压缩组件，裁剪音频做不了。": "This computer has no encoder, so audio cannot be cut.",
  "没有裁出声音。换一个文件再试。": "No sound was cut. Try another file.",
  "正在裁剪音频…": "Cutting the audio…",
  "请上传音频文件。": "Please add an audio file.",
  "单条不超过 80MB。": "Each file must be under 80MB.",
  "人声分离": "Split vocals",
  "用 Demucs 把人声和伴奏拆开。歌曲效果比语音好。": "Separate vocals and accompaniment with Demucs. Songs work better than speech.",
  "降噪": "Denoise",
  "减弱环境噪声，适合访谈和语音备忘录。": "Reduce room noise. Useful for interviews and voice notes.",
  "转成文字": "Transcribe",
  "Whisper 听写。音频和带声音的视频都可以。": "Transcribe with Whisper. Audio and video with sound both work.",
  "分享链接解析": "Parse share links",
  "直接粘贴抖音、小红书或快手分享文案，无需 API Key。支持公开视频和图集，多个链接可一起解析。": "Paste the full share text from the app. Works for Douyin, Xiaohongshu, and Kuaishou video and photo posts. No API key is needed.",
  "目标格式": "Format",
  "质量": "Quality",
  "宽度": "Width",
  "高度": "Height",
  "左边距": "Left",
  "上边距": "Top",
  "方式": "Direction",
  "倍数": "Scale",
  "语言": "Language",
  "档位": "Preset",
  "开始（秒）": "Start (sec)",
  "结束（秒）": "End (sec)",
  "MP3 码率": "MP3 bitrate",
  "字幕格式": "Captions",
  "例如 1280": "e.g. 1280",
  "例如 720": "e.g. 720",
  "像素": "pixels",
  "顺时针 90°": "90° clockwise",
  "顺时针 270°": "270° clockwise",
  "水平翻转": "Flip horizontal",
  "垂直翻转": "Flip vertical",
  "简体中文": "Simplified Chinese",
  "繁体中文": "Traditional Chinese",
  "英文": "English",
  "日文": "Japanese",
  "中文": "Chinese",
  "韩文": "Korean",
  "最高画质": "Highest",
  "均衡": "Balanced",
  "更小": "Smaller",
  "最小": "Smallest",
  "默认": "Default",
  "纯文本": "Plain text",
  "SRT 字幕": "SRT",
  "VTT 字幕": "VTT",
  "把文件拖到这里，或点击选择": "Drop a file here, or click to choose",
  "也可以直接粘贴截图": "You can also paste a screenshot",
  "解析链接": "Parse link",
  "开始处理": "Start",
  "取消": "Cancel",
  "正在上传…": "Uploading…",
  "小动物出发了…": "The little one is on the way…",
  "小动物正在把文件送去处理…": "The little one is carrying your file…",
  "小动物正在等结果…": "The little one is waiting for the result…",
  "小动物正在等结果，AI 可能要一两分钟…": "The little one is waiting. AI can take a minute or two…",
  "小动物正在拆这条链接…": "The little one is opening this link…",
  "正在读取今日额度…": "Loading today’s quota…",
  "额度暂时读不到": "Could not load today’s quota",
  "今天的免费次数用完了，或请求太密。稍后再试。": "Today’s free quota is used up, or requests are too close together.",
  "请求有点密，小动物等几秒再送…": "Requests are a bit close together. The little one will send it again in a few seconds…",
  "这段里没有听清人声。请换一段有说话的音频，并超过几秒。": "No speech was heard. Use a clip with someone talking, and make it longer than a few seconds.",
  "这段太短，转文字至少要几秒人声。": "This clip is too short. Transcription needs a few seconds of speech.",
  "文件太大。普通任务上限约 200MB，放大等 AI 任务更小。": "The file is too large. Most tasks allow about 200MB. AI upscaling allows less.",
  "这个格式接口不接受。": "This format is not accepted.",
  "目标格式不受支持。": "That target format is not supported.",
  "没有收到文件。": "No file was received.",
  "免费接口没收下这个文件。超过大约 8MB 时会先自动压小再传，这次没有压成功。": "The free service did not accept this file. Files over about 8MB are shrunk first; that step failed.",
  "文件超过免费接口的大小，小动物先帮它压小…": "This file is over the free limit. The little one is shrinking it first…",
  "处理失败。换一个文件，或把参数改简单一点再试。": "Processing failed. Try another file, or simpler settings.",
  "这个工具在免费接口里还没开通。": "This tool is not available on the free API yet.",
  "处理失败": "Processing failed",
  "处理失败。": "Processing failed.",
  "解析失败。": "Could not parse the link.",
  "今天的额度用完了": "Today’s quota is used up",
  "请先登录": "Log in first",
  "名字或密码不对": "Name or password is wrong",
  "这个名字已经有人用了": "That name is already taken",
  "这个账号已停用": "This account is disabled",
  "请填写名字，最多 20 个字": "Enter a name, up to 20 characters",
  "请填写密码": "Enter a password",
  "登录": "Log in",
  "注册": "Register",
  "超过 6 分钟还没完成。视频可以剪短后再试。": "Still unfinished after 6 minutes. Try a shorter video.",
  "查询进度失败": "Could not check progress",
  "先选择一个文件。": "Choose a file first.",
  "文件超过 200MB，免费接口收不了。": "Files over 200MB are not accepted.",
  "宽度和高度至少填一个。": "Enter a width or a height.",
  "正在上传。AI 任务可能要一两分钟…": "Uploading. AI tasks can take a minute or two…",
  "正在上传并处理…": "Uploading and processing…",
  "没有识别到文字。": "No text was found.",
  "完成。结果大约两小时后会从服务器消失，请先下载。": "Done. The result disappears from the server in about two hours, so download it now.",
  "已记入生成记录。": "Saved to your history.",
  "还没有生成记录": "No generations yet",
  "打开": "Open",
  "删除这条": "Delete",
  "复制文案": "Copy caption",
  "下载封面": "Download cover",
  "剪贴板里有分享文案": "A share caption is on the clipboard",
  "解析": "Parse",
  "忽略": "Dismiss",
  "直链已过期": "Direct link expired",
  "这条直链已经过期，请重新解析。": "This direct link has expired. Parse it again.",
  "已取消。": "Cancelled.",
  "处理完了，但没有可展示的内容": "Finished, but there is nothing to show",
  "如果是识字，可能是图里没有清晰文字。": "If this was text recognition, the picture may not contain clear text.",
  "这个结果不能在页面里预览，可以直接下载。": "This result cannot be previewed here. Download it instead.",
  "下载": "Download",
  "识别结果": "Text",
  "复制文字": "Copy text",
  "已复制": "Copied",
  "没有识别到文字": "No text found",
  "换一张字更清楚的图，或确认语言选对了。": "Try a clearer picture, or check the language.",
  "未命名": "Untitled",
  "下载视频": "Download video",
  "放进相册": "Save to album",
  "正在放进相册…": "Saving to album…",
  "直链已经过期，请重新解析后再放进相册。": "The direct link expired. Parse it again, then save it.",
  "素材下载失败": "The file could not be downloaded",
  "单条不超过 80MB": "Each file must be under 80MB",
  "先建一个相册，才能把结果放进去。": "Create an album before saving results there.",
  "已放入": "Saved",
  "拼一下": "Collage",
  "代码心动": "Code Pulse",
  "写一段 Python，手机和电脑都能看动画": "Write Python. Phones and computers can watch the animation.",
  "从自己的相册里选最多 9 张，拖动可以换顺序。同一批可以做成图片，或接成短片。": "Pick up to 9 items from your own albums and drag to reorder. The same picks can become a picture or a short reel.",
  "用最近 9 张": "Use the latest 9",
  "只下载，不放进相册": "Download only",
  "一张": "One",
  "四格": "Four",
  "九格": "Nine",
  "间距": "Gap",
  "放进相册": "Save to album",
  "做成图片": "Make the picture",
  "做成短片": "Make the reel",
  "先从相册里选照片。": "Pick photos from an album first.",
  "最多 9 张。": "Up to 9 items.",
  "九宫格要用照片。视频请做成短片。": "The grid needs photos. Use a video in the reel.",
  "只能用自己相册里的照片。": "Only photos from your own albums can be used.",
  "这些文件找不到了。": "Those files are missing.",
  "有一张照片打不开。": "One photo could not be opened.",
  "短片没有做成": "The reel was not made.",
  "短片超过 40MB。请少选几张。": "The reel is over 40MB. Use fewer items.",
  "短片做得太久，少选几条再试。": "The reel took too long. Try fewer items.",
  "这台电脑还没装压缩组件，短片做不了。": "This computer has no encoder, so a reel cannot be made.",
  "正在拼…": "Making it…",
  "已放进相册。": "Saved to the album.",
  "做好了，可以下载。": "Ready to download.",
  "自己的相册里还没有照片。先去相册放几张。": "Your albums have no photos yet. Add some first.",
  "视频只会进短片。": "Videos are used only in the reel.",
  "点一下去掉。拖到别的格子上可以换顺序。": "Click to remove. Drag onto another tile to reorder.",
  "相册里还没有照片": "This album has no photos yet.",
  "先把相册设为公开": "Make the album public first.",
  "生成短码": "Make a short link",
  "复制短码": "Copy link",
  "取消短码": "Remove link",
  "设为公开后，可以生成一个不用登录的短码。": "Make it public to create a link that works without logging in.",
  "这个短码打不开": "This link cannot be opened.",
  "短片没有做成": "The reel could not be made.",
  "这台电脑还没装压缩组件，短片做不了。": "This computer has no encoder, so the reel cannot be made.",
  "没有拿到可下载的文件": "No file to download",
  "链接可能失效，或这条内容设了权限。重新从 App 里复制一次再试。": "The link may have expired, or the post is private. Copy it again from the app.",
  "先粘贴分享链接。": "Paste a share link first.",
  "正在解析链接…": "Parsing the link…",
  "这条链接打不开。请从 App 里重新复制完整分享文案。": "This link could not be opened. Copy the full share text from the app again.",
  "解析失败": "Could not parse the link",
  "解析完成。直链会过期，请马上下载。": "Parsed. The direct link expires soon, so download it now.",
  "相册": "Albums",
  "返回工具": "Back to tools",
  "建相册": "New album",
  "全部相册": "All albums",
  "删除相册": "Delete album",
  "删掉": "Remove",
  "九宫格": "Grid",
  "拍立得": "Polaroid",
  "胶片": "Film",
  "时间轴": "Timeline",
  "还没有相册。建一个，再放进照片或视频。": "No albums yet. Create one, then add photos or videos.",
  "这个相册还是空的。": "This album is empty.",
  "先写相册名字": "Name the album first.",
  "请上传照片或视频": "Add a photo or video.",
  "单条不超过 80MB": "Each file must be 80MB or smaller.",
  "公开的相册，登录的人都能看。私密的只有自己和管理员能看。单条不超过 80MB。模板只改变看法，随时可换。": "Public albums are visible to anyone logged in. Private albums are visible only to you and admins. Each file can be up to 80MB. Templates only change how they look.",
  "公开": "Public",
  "私密": "Private",
  "我的相册": "My albums",
  "公开相册": "Public albums",
  "成员的私密相册": "Members’ private albums",
  "只读": "View only",
  "把照片或视频拖到这里，或点击选择": "Drop photos or videos here, or click to choose",
  "张": " items",
  "链接不可访问": "This link could not be opened. Copy the full share text from the app again.",
};

const COPY = {
  quota: ["正在读取今日额度…", "Loading today’s quota…"],
  pasteLabel: ["粘贴分享文案或链接", "Paste a share caption or link"],
  dropTitle: ["把文件拖到这里，或点击选择", "Drop a file here, or click to choose"],
  dropMeta: ["也可以直接粘贴截图", "You can also paste a screenshot"],
  start: ["开始处理", "Start"],
  cancel: ["取消", "Cancel"],
  emptyMark: ["待处理", "Waiting"],
  emptyTitle: ["结果会出现在这里", "Results show up here"],
  emptyBody: ["图片可预览，视频和音频可直接播放，文字可以复制。成品保留约两小时，请及时下载。", "Preview images, play video and audio, and copy text. Results stay for about two hours, so download them."],
  footer: ["默认直接读取公开分享页，媒体链接可能过期，请及时保存有权使用的内容。部分工具会将文件发送至 CleverUtils，请勿提交私密素材。", "Public share pages are read directly by default. Links can expire. Save only authorized content. Some tools send files to CleverUtils. Avoid uploading sensitive files."],
  mcpSummary: ["同一套能力也可以接到 Cursor 的 MCP", "The same tools can connect to Cursor over MCP"],
  mcpBody: ["在 Cursor 的 MCP 设置里加入下面这段。聊天里就可以直接说「把这张图去背景」或「把这段音频转成文字」。本项目已写入 .cursor/mcp.json。", "Add the block below in Cursor’s MCP settings. You can then ask to remove a background or transcribe audio. This project already includes .cursor/mcp.json."],
  historyTitle: ["生成记录", "History"],
  historyNote: ["只保存你自己的结果，别人看不到。每个账号保留最近 30 条。", "Only your results are saved. Each account keeps the latest 30."],
  kinds: ["媒体类型", "Media"],
  toolSlider: ["左右滑动查看工具", "Slide to see more tools"],
  pastePlaceholder: ["例如：7.68 复制打开抖音，看看…… https://v.douyin.com/……", "Example: copy this Douyin link… https://v.douyin.com/……"],
  clearLink: ["清空", "Clear"],
  pickAlbum: ["从相册选", "From albums"],
  pickHistory: ["从生成记录选", "From history"],
  sourceClose: ["关闭", "Close"],
  clearFile: ["清除", "Clear"],
  coupleMine: ["我的名字", "My name"],
  coupleTheirs: ["TA 的名字", "Their name"],
  coupleSince: ["在一起的日子", "The day we started"],
  coupleBirthMine: ["我的生日", "My birthday"],
  coupleBirthTheirs: ["TA 的生日", "Their birthday"],
  couplePlan: ["下一件要一起做的事", "Something we’ll do next"],
  couplePlanDate: ["哪一天", "Which day"],
  coverLink: ["链接", "Link"],
  coverImage: ["图片", "Images"],
  coverVideo: ["视频", "Video"],
  coverAudio: ["音频", "Audio"],
  coverHistory: ["记录", "History"],
  coupleOpen: ["情侣", "Us"],
  coupleSave: ["记下", "Save"],
  coupleHint: ["记在这个账号里。另一半登录自己的账号时，要各自填一次。", "Saved on this account. Your partner fills it in on their own account."],
  loginTitle: ["登录", "Log in"],
  registerTitle: ["注册", "Create account"],
  nameLabel: ["名字", "Name"],
  passwordLabel: ["密码", "Password"],
  passwordHint: ["名字必填。密码随意，能记住即可。", "A name is required. Any password is fine if you can remember it."],
  rememberLogin: ["记住登录（14 天内免登录）", "Keep me signed in for 14 days"],
  loginSubmit: ["登录", "Log in"],
  registerSubmit: ["注册", "Register"],
  toRegister: ["没有账号，去注册", "No account yet? Register"],
  toLogin: ["已有账号，去登录", "Already have an account? Log in"],
  logout: ["退出", "Log out"],
  adminLink: ["后台", "Admin"],
  spaceOpen: ["相册", "Albums"],
  collageOpen: ["拼一下", "Collage"],
  quota: ["请先登录", "Log in first"],
  quotaEmpty: ["今天的额度用完了", "Today’s quota is used up"],
};

window.shwannTable=EN;
function tr(text) {
  if (typeof text !== "string") return text ?? "";
  if (lang !== "en") return text;
  return EN[text] ?? window.languageUI.translate(text);
}

function applyLanguage() {
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  document.title = "Shwann/小帅子";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (file && (el.id === "drop-title" || el.id === "drop-meta")) return;
    const pair = COPY[el.dataset.i18n];
    if (pair) el.textContent = lang === "en" ? pair[1] : pair[0];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const pair = COPY[el.dataset.i18nPlaceholder];
    if (pair) el.placeholder = lang === "en" ? pair[1] : pair[0];
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const pair = COPY[el.dataset.i18nAria];
    if (pair) el.setAttribute("aria-label", lang === "en" ? pair[1] : pair[0]);
  });
  $("lang-zh").classList.toggle("active", lang === "zh");
  $("lang-en").classList.toggle("active", lang === "en");
  if ($("wait")?.hidden) $("wait-label").textContent = tr("小动物正在把文件送去处理…");
  paintAuth();
}

function setLang(next) {
  window.languageUI.set(next);
}
document.addEventListener("shwann-language", (event)=>{
  lang=event.detail;
  const prev=[...$("fields").querySelectorAll("input,select,textarea")].map(n=>[n.id,n.value]);
  applyLanguage();
  if(account){
    renderKinds();
    if(!busy){
      renderTools();
      for(const [id,value] of prev){
        const el=$(id);if(!el)continue;
        el.value=value;
        if(el.type==="range")el.dispatchEvent(new Event("input"));
      }
    }
    refreshQuota();
    paintHistory(historyItems);
    paintCoupleStats();
    if(!$("space").hidden){paintSpace();if(spaceAlbum)paintAlbumList();}
    if(!$("collage").hidden)paintCollageChrome();
  }
  window.languageUI.refresh();
});

function select(name, label, options, value) {
  const normalized = options.map((item) =>
    Array.isArray(item) ? { value: item[0], label: item[1] } : { value: item, label: item.toUpperCase() }
  );
  return { name, label, type: "select", options: normalized, value };
}

function range(name, label, min, max, value) {
  return { name, label, type: "range", min, max, value };
}

function number(name, label, placeholder, required, value) {
  return { name, label, type: "number", placeholder, required, min: 0, value: value ?? "" };
}

let display = {
  show_image: true,
  show_video: true,
  show_audio: true,
  show_link: true,
  show_couple: true,
  show_code: true,
  announcement: "",
};
let account = null;
let authMode = "login";

function visibleKinds() {
  return KINDS.filter((item) => display[`show_${item.id}`] !== false);
}

function currentTool() {
  return TOOLS.find((item) => item.id === toolId);
}

function paintCoverShortcuts() {
  const list = visibleKinds();
  const spaceOpen = $("space") && !$("space").hidden;
  document.querySelectorAll(".cover-shortcuts [data-jump]").forEach((button) => {
    const jump = button.dataset.jump;
    if (jump !== "space" && jump !== "history") button.hidden = !list.some((item) => item.id === jump);
    button.classList.toggle("active", spaceOpen ? jump === "space" : jump === kind);
  });
  const collage = $("open-collage");
  if (collage) collage.classList.toggle("active", $("collage") && !$("collage").hidden);
}

function showKind(next) {
  kind = next;
  if ($("collage") && !$("collage").hidden) closeCollage();
  if ($("space") && !$("space").hidden) closeSpace();
  file = null;
  fileB = null;
  $("file").value = "";
  if ($("file-b")) $("file-b").value = "";
  setFile(null);
  paintDropB();
  $("tools").scrollLeft = 0;
  renderKinds();
  renderTools();
}

function renderKinds() {
  const list = visibleKinds();
  if (!list.some((item) => item.id === kind) && list.length) kind = list[0].id;
  paintCoverShortcuts();
  const tones = { link: "red", image: "orange", video: "yellow", audio: "green", couple: "indigo" };
  const codeLink = display.show_code === false ? "" : `<a class="kind tone-rose code-link" href="/code" target="_blank" rel="noopener"><strong>${tr("代码心动")}</strong><span>${tr("写一段 Python，手机和电脑都能看动画")}</span></a>`;
  $("kinds").innerHTML = list.map(
    (item) => `<button class="kind tone-${tones[item.id] || "blue"} ${item.id === kind ? "active" : ""}" type="button" data-kind="${item.id}">
      <strong>${tr(item.label)}</strong><span>${tr(item.hint)}</span>
    </button>`
  ).join("") + codeLink;
}

let sliderQueued = false;

function syncToolSlider() {
  if (sliderQueued) return;
  sliderQueued = true;
  requestAnimationFrame(() => {
    sliderQueued = false;
    const row = $("tools");
    const slider = $("tool-slider");
    if (!row || !slider) return;
    const max = Math.max(0, row.scrollWidth - row.clientWidth);
    const hidden = max < 8;
    if (slider.hidden !== hidden) slider.hidden = hidden;
    const maxText = String(max);
    if (slider.max !== maxText) slider.max = maxText;
    const next = String(Math.min(row.scrollLeft, max));
    if (slider.value !== next) slider.value = next;
  });
}

function renderTools() {
  const list = TOOLS.filter((item) => item.kind === kind);
  if (!list.some((item) => item.id === toolId)) toolId = list[0].id;
  const row = $("tools");
  const left = row.scrollLeft;
  row.innerHTML = list
    .map(
      (item) => `<button class="tool ${item.id === toolId ? "active" : ""}" type="button" data-tool="${item.id}">
        ${tr(item.title)}${item.ai ? "<small>AI</small>" : ""}
      </button>`
    )
    .join("");
  row.scrollLeft = left;
  renderForm();
  syncToolSlider();
}

function renderForm() {
  const tool = currentTool();
  $("mode-hint").textContent = tool.local || tool.couple ? "本机处理  ·  素材不会上传至外部服务" : tool.input === "link" ? "公开分享页  ·  支持批量粘贴，重复链接自动合并" : "在线工具  ·  将文件发送到 CleverUtils，请勿提交私密素材";
  const linkMode = tool.input === "link";
  $("tool-kicker").textContent = tr(KINDS.find((item) => item.id === tool.kind).label);
  $("tool-title").textContent = tr(tool.title);
  $("tool-desc").textContent = tr(tool.desc);
  $("drop").hidden = linkMode;
  $("drop-b").hidden = tool.slots !== 2;
  paintDropB();
  $("source-picks").hidden = linkMode;
  $("couple-board").hidden = tool.kind !== "couple";
  paintCoverShortcuts();
  if (tool.kind === "couple") paintCoupleStats();
  closeSourceSheet();
  $("paste").hidden = !linkMode;
  $("clear-link").hidden = false;
  if (!linkMode) hideClipOffer();
  $("go").textContent = linkMode ? tr("解析链接") : tr("开始处理");
  if (!linkMode) $("file").accept = ACCEPT[tool.accept];
  $("fields").innerHTML = tool.fields
    .map((field) => {
      const wide = field.type === "range" ? " wide" : "";
      if (field.type === "select") {
        const options = field.options
          .map((option) => `<option value="${option.value}" ${option.value === field.value ? "selected" : ""}>${tr(option.label)}</option>`)
          .join("");
        return `<div class="field${wide}"><label for="f-${field.name}">${tr(field.label)}</label><select id="f-${field.name}" name="${field.name}">${options}</select></div>`;
      }
      if (field.type === "range") {
        return `<div class="field wide"><label for="f-${field.name}">${tr(field.label)} <output id="o-${field.name}">${field.value}</output></label>
          <input id="f-${field.name}" name="${field.name}" type="range" min="${field.min}" max="${field.max}" value="${field.value}" /></div>`;
      }
        const preset = field.value !== undefined && field.value !== "" ? ` value="${field.value}"` : "";
        return `<div class="field"><label for="f-${field.name}">${tr(field.label)}</label>
        <input id="f-${field.name}" name="${field.name}" type="number" min="0" step="any" placeholder="${tr(field.placeholder || "")}"${preset} ${field.required ? "required" : ""} /></div>`;
    })
    .join("");
  $("fields").querySelectorAll('input[type="range"]').forEach((input) => {
    input.addEventListener("input", () => {
      $(`o-${input.name}`).textContent = input.value;
    });
  });
  ["start_time", "end_time", "seconds"].forEach((name) => {
    const input = $(`f-${name}`);
    if (!input) return;
    input.addEventListener("input", () => {
      input.dataset.edited = "1";
      noteSpan();
    });
    input.addEventListener("change", noteSpan);
  });
  if ($("f-start_time") && $("f-end_time")) {
    const toolbar = document.createElement("div");
    toolbar.className = "trim-tools";
    toolbar.id = "trim-tools";
    toolbar.innerHTML = `<span id="trim-duration"></span>
      <button class="ghost" id="trim-start" type="button">${lang === "en" ? "Use playback as start" : "用当前播放位置作起点"}</button>
      <button class="ghost" id="trim-end" type="button">${lang === "en" ? "Use playback as end" : "用当前播放位置作终点"}</button>`;
    $("fields").append(toolbar);
    for (const [buttonId, fieldId] of [["trim-start", "f-start_time"], ["trim-end", "f-end_time"]]) {
      $(buttonId).addEventListener("click", () => {
        const media = trimPreview();
        if (!media || !Number.isFinite(media.currentTime)) return;
        const input = $(fieldId);
        input.value = secondsInput(Math.min(media.currentTime, sourceSeconds));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    updateTrimTools();
  }
  noteSpan();
}

let previewUrl = "";
let sourceSeconds = NaN;

function trimPreview() {
  return $("local-preview").querySelector("video, audio");
}

function secondsInput(seconds) {
  return String(Math.floor(seconds * 1000) / 1000);
}

function updateTrimTools() {
  if (!$("trim-tools")) return;
  const known = Number.isFinite(sourceSeconds) && sourceSeconds > 0;
  const media = trimPreview();
  $("trim-tools").hidden = !file;
  $("trim-duration").textContent = known
    ? (lang === "en" ? `Source duration: ${secondsInput(sourceSeconds)} s` : `原片时长：${secondsInput(sourceSeconds)} 秒`)
    : (lang === "en" ? "Source duration unavailable" : "暂未读到原片时长");
  $("trim-start").disabled = $("trim-end").disabled = !known || !media;
  const end = $("f-end_time");
  if (known && !end.dataset.edited) end.value = secondsInput(Math.min(sourceSeconds, currentTool().kind === "video" ? 600 : 3600));
}

function setFile(next) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = "";
  sourceSeconds = NaN;
  file = next;
  const drop = $("drop");
  const box = $("local-preview");
  drop.classList.toggle("has-file", Boolean(file));
  box.innerHTML = "";
  for (const input of [$("f-start_time"), $("f-end_time")]) {
    if (!input) continue;
    delete input.dataset.edited;
    input.value = input.defaultValue;
  }
  updateTrimTools();
  if (!file) {
    box.hidden = true;
    $("drop-title").textContent = tr("把文件拖到这里，或点击选择");
    $("drop-meta").textContent = tr("也可以直接粘贴截图");
    $("clear-file").hidden = true;
    noteSpan();
    return;
  }
  $("drop-title").textContent = file.name;
  $("drop-meta").textContent = formatBytes(file.size);
  $("clear-file").hidden = false;
  const kindOf = mediaKind({ type: file.type, filename: file.name });
  if (kindOf === "file") {
    box.hidden = true;
    readDuration(file).then((value) => {
      if (file !== next) return;
      sourceSeconds = value;
      updateTrimTools();
      noteSpan();
    });
    return;
  }
  previewUrl = URL.createObjectURL(file);
  const media = document.createElement(kindOf === "image" ? "img" : kindOf);
  media.src = previewUrl;
  if (kindOf === "image") media.alt = file.name;
  else {
    media.controls = true;
    media.preload = "metadata";
    media.addEventListener("loadedmetadata", () => {
      if (file !== next) return;
      sourceSeconds = media.duration;
      updateTrimTools();
      noteSpan();
    });
  }
  box.append(media);
  box.hidden = false;
}

function paintDropB() {
  const title = $("drop-b-title");
  const meta = $("drop-b-meta");
  if (!title || !meta) return;
  $("drop-b").classList.toggle("has-file", Boolean(fileB));
  if (!fileB) {
    title.textContent = tr("再放一张在旁边");
    meta.textContent = tr("第二张");
    return;
  }
  title.textContent = fileB.name;
  meta.textContent = formatBytes(fileB.size);
}

function setFileB(next) {
  fileB = next;
  paintDropB();
}

let sourceAbort = null;
let sourceToken = 0;

function hideDropBusy() {
  const busy = $("drop-busy");
  if (busy) busy.hidden = true;
}

function closeSourceSheet() {
  sourceAbort?.abort();
  sourceAbort = null;
  hideDropBusy();
  const sheet = $("source-sheet");
  if (!sheet) return;
  sheet.hidden = true;
  $("source-sheet-body").replaceChildren();
}

function kindMatches(tool, name, kind) {
  const got = kind || mediaKind({ filename: name });
  if (tool.accept === "media") return got === "audio" || got === "video";
  return got === tool.accept;
}

function sharePairs(data) {
  const videos = [];
  const seen = new Set();
  const pushVideo = (url) => {
    const full = absoluteMedia(url);
    if (!full || seen.has(full)) return;
    seen.add(full);
    videos.push(full);
  };
  pushVideo(data.video_url);
  for (const item of data.video_list || []) pushVideo(item.video_url || item.source_video_url);
  const images = [];
  for (const item of data.image_list || data.images || []) {
    const url = absoluteMedia(typeof item === "string" ? item : item?.url);
    if (url) images.push(url);
  }
  const cover = absoluteMedia(data.cover_url);
  const audio = absoluteMedia(data.audio_url);
  const title = safeTitle(data.title || "");
  const pairs = [];
  if (videos.length) {
    videos.forEach((url, index) => pairs.push({ url, name: `${title}-${index + 1}.mp4`, kind: "video", poster: cover }));
  } else if (images.length) {
    images.forEach((url, index) => pairs.push({ url, name: `${title}-${index + 1}.jpg`, kind: "image" }));
  } else if (cover) {
    pairs.push({ url: cover, name: "cover.jpg", kind: "image" });
  }
  if (audio) pairs.push({ url: audio, name: `${title}.mp3`, kind: "audio" });
  return pairs;
}

function sourceCard(label, preview, previewKind, onPick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "source-card";
  if (preview && (previewKind === "image" || previewKind === "video")) {
    const media = document.createElement(previewKind === "video" ? "video" : "img");
    media.src = preview;
    if (previewKind === "image") media.alt = label;
    else {
      media.muted = true;
      media.preload = "metadata";
    }
    button.append(media);
  }
  const text = document.createElement("span");
  text.textContent = label;
  button.append(text);
  button.addEventListener("click", onPick);
  return button;
}

function paintSourceCards(cards) {
  const body = $("source-sheet-body");
  body.replaceChildren();
  if (!cards.length) {
    const empty = document.createElement("p");
    empty.className = "source-empty";
    empty.textContent = tr("这里还没有能用的文件。");
    body.append(empty);
    return;
  }
  const grid = document.createElement("div");
  grid.className = "source-grid";
  cards.forEach((card) => grid.append(sourceCard(card.label, card.preview, card.previewKind, () => askAdopt(card))));
  body.append(grid);
}

function askAdopt(card) {
  const body = $("source-sheet-body");
  let ask = document.getElementById("source-ask");
  if (!ask) {
    ask = document.createElement("div");
    ask.id = "source-ask";
    ask.className = "source-ask";
    body.prepend(ask);
  }
  ask.classList.remove("busy");
  ask.replaceChildren();
  const text = document.createElement("p");
  text.textContent = `${tr("采用这条素材？")} ${card.name || card.label}`;
  const yes = document.createElement("button");
  yes.type = "button";
  yes.className = "go";
  yes.textContent = tr("确认");
  yes.addEventListener("click", () => takeSource(card));
  const no = document.createElement("button");
  no.type = "button";
  no.className = "ghost";
  no.textContent = tr("取消");
  no.addEventListener("click", () => ask.remove());
  ask.append(text, yes, no);
  ask.scrollIntoView({ block: "nearest" });
}

function paintAdoptProgress(loaded, total) {
  const text = document.getElementById("source-ask-text");
  const bar = document.querySelector("#source-ask .source-bar");
  const fill = bar?.querySelector("span");
  const busy = $("drop-busy");
  let label = tr("正在放入…");
  if (total > 0) {
    const pct = Math.min(99, Math.round((loaded / total) * 100));
    label = `${tr("正在放入…")} ${pct}%`;
    if (bar && fill) {
      bar.classList.remove("indeterminate");
      fill.style.width = `${pct}%`;
    }
  } else if (loaded > 0) {
    label = `${tr("正在放入…")} ${formatBytes(loaded)}`;
  }
  if (text) text.textContent = label;
  if (busy) busy.textContent = label;
  setStatus(label);
}

async function readTracked(response, onProgress, signal) {
  const total = Number(response.headers.get("Content-Length")) || 0;
  if (!response.body) {
    const blob = await response.blob();
    onProgress(blob.size, total || blob.size);
    return blob;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    if (signal.aborted) throw new DOMException("aborted", "AbortError");
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded, total);
  }
  onProgress(total || loaded, total || loaded);
  return new Blob(chunks, { type: response.headers.get("Content-Type") || "" });
}

async function takeSource(card) {
  sourceAbort?.abort();
  const controller = new AbortController();
  sourceAbort = controller;
  const token = ++sourceToken;
  const ask = document.getElementById("source-ask");
  if (ask) {
    ask.classList.add("busy");
    ask.replaceChildren();
    const text = document.createElement("p");
    text.id = "source-ask-text";
    text.textContent = tr("正在放入…");
    const bar = document.createElement("div");
    bar.className = "source-bar indeterminate";
    const fill = document.createElement("span");
    bar.append(fill);
    const stop = document.createElement("button");
    stop.type = "button";
    stop.className = "ghost";
    stop.textContent = tr("取消");
    stop.addEventListener("click", () => controller.abort());
    ask.append(text, bar, stop);
  }
  const busy = $("drop-busy");
  if (busy) {
    busy.hidden = false;
    busy.textContent = tr("正在放入…");
  }
  setStatus(tr("正在放入…"));
  try {
    const response = await fetch(card.fetchUrl, { signal: controller.signal, cache: "default" });
    if (token !== sourceToken) return;
    if (!response.ok) {
      hideDropBusy();
      setStatus(tr(card.remote ? "直链已过期" : "没有拿到可下载的文件"), true);
      if (!$("source-sheet").hidden) askAdopt(card);
      return;
    }
    const blob = await readTracked(response, (loaded, total) => {
      if (token === sourceToken) paintAdoptProgress(loaded, total);
    }, controller.signal);
    if (token !== sourceToken) return;
    const type = blob.type && blob.type !== "application/octet-stream"
      ? blob.type
      : card.kind === "image" ? "image/jpeg" : card.kind === "audio" ? "audio/mpeg" : "video/mp4";
    sourceAbort = null;
    setFile(new File([blob], card.name || "media", { type }));
    hideDropBusy();
    const sheet = $("source-sheet");
    sheet.hidden = true;
    $("source-sheet-body").replaceChildren();
    setStatus("");
  } catch (error) {
    if (token !== sourceToken) return;
    hideDropBusy();
    if (error.name === "AbortError") {
      setStatus("");
      if (!$("source-sheet").hidden) askAdopt(card);
      return;
    }
    setStatus(tr(card.remote ? "直链已过期" : "没有拿到可下载的文件"), true);
    if (!$("source-sheet").hidden) askAdopt(card);
  }
}

async function openAlbumPicker() {
  const tool = currentTool();
  $("source-sheet-title").textContent = tr("从相册选");
  $("source-sheet").hidden = false;
  $("source-sheet-body").textContent = tr("正在读取…");
  const response = await fetch("/api/albums");
  if (!response.ok) {
    $("source-sheet-body").textContent = tr("这里还没有能用的文件。");
    return;
  }
  const payload = await response.json();
  const cards = [];
  for (const album of payload.albums || []) {
    const itemsResponse = await fetch(`/api/albums/items?id=${album.id}`);
    if (!itemsResponse.ok) continue;
    const data = await itemsResponse.json();
    for (const item of data.items || []) {
      if (!kindMatches(tool, item.name, item.kind)) continue;
      const owner = album.mine ? album.name : `${album.owner} · ${album.name}`;
      cards.push({
        label: `${owner} · ${item.name}`,
        name: item.name,
        kind: item.kind,
        preview: item.kind === "audio" ? "" : item.url,
        previewKind: item.kind,
        fetchUrl: item.url,
      });
    }
  }
  paintSourceCards(cards);
}

async function openHistoryPicker() {
  const tool = currentTool();
  $("source-sheet-title").textContent = tr("从生成记录选");
  $("source-sheet").hidden = false;
  $("source-sheet-body").textContent = tr("正在读取…");
  await loadHistory();
  const cards = [];
  for (const item of historyItems) {
    for (const file of item.files || []) {
      if (!kindMatches(tool, file.name)) continue;
      const kind = mediaKind({ filename: file.name });
      cards.push({
        label: `${item.source || item.tool} · ${file.name}`,
        name: file.name,
        kind,
        preview: kind === "audio" ? "" : file.url,
        previewKind: kind,
        fetchUrl: file.url,
      });
    }
    if (!item.snapshot) continue;
    const left = item.expires_at ? Date.parse(item.expires_at) - Date.now() : 1;
    if (left <= 0) continue;
    let data;
    try {
      data = JSON.parse(item.snapshot);
    } catch {
      continue;
    }
    for (const pair of sharePairs(data)) {
      if (!kindMatches(tool, pair.name, pair.kind)) continue;
      cards.push({
        label: data.title || item.source || pair.name,
        name: pair.name,
        kind: pair.kind,
        preview: pair.kind === "video" && pair.poster ? mediaHref(pair.poster, "cover.jpg") : pair.kind === "image" ? mediaHref(pair.url, pair.name) : "",
        previewKind: pair.kind === "audio" ? "" : "image",
        fetchUrl: mediaHref(pair.url, pair.name),
        remote: true,
      });
    }
  }
  paintSourceCards(cards);
}

function formatBytes(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function readFields() {
  const data = {};
  for (const field of currentTool().fields) {
    const input = $(`f-${field.name}`);
    if (!input) continue;
    const value = input.value.trim();
    if (value === "") continue;
    data[field.name] = value;
  }
  return data;
}

async function refreshQuota() {
  if (!account) return;
  paintQuota(account.quota);
}

function paintQuota(quota) {
  if (!quota) return;
  account = { ...account, quota };
  $("quota").textContent = lang === "en"
    ? `${quota.remaining} / ${quota.daily} left today`
    : `今日剩余 ${quota.remaining} / ${quota.daily}`;
}

async function recordUse(action, detail) {
  const response = await fetch("/api/use", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, detail: detail || "" }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(tr(payload.message || "今天的额度用完了"));
  paintQuota(payload.quota);
  return payload.quota;
}

async function undoUse() {
  const response = await fetch("/api/use/undo", { method: "POST" });
  if (!response.ok) return;
  const payload = await response.json();
  paintQuota(payload.quota);
}

function setStatus(text, bad = false) {
  const node = $("status");
  node.textContent = text;
  node.classList.toggle("bad", bad);
  if (!$("wait").hidden && text && !bad) $("wait-label").textContent = text;
}

let waitTimer = null;
let waitValue = 0;

function paintWait() {
  const pct = Math.max(0, Math.min(100, Math.round(waitValue)));
  $("wait-fill").style.width = `${pct}%`;
  $("wait-pet").style.left = `${pct}%`;
  $("wait").setAttribute("aria-valuenow", String(pct));
}

function bumpWait(value) {
  waitValue = Math.max(waitValue, Math.min(96, value));
  paintWait();
}

function startWait(label) {
  for(const controller of activePostRetries)controller.abort();
  clearInterval(waitTimer);
  waitValue = 4;
  $("empty").hidden = true;
  $("output").hidden = true;
  $("output").innerHTML = "";
  $("wait").hidden = false;
  $("wait-label").textContent = label;
  paintWait();
  waitTimer = setInterval(() => bumpWait(waitValue + (waitValue < 48 ? 1.6 : 0.28)), 380);
}

function stopWait(restoreEmpty) {
  clearInterval(waitTimer);
  waitTimer = null;
  $("wait").hidden = true;
  if (restoreEmpty && $("output").hidden) $("empty").hidden = false;
}

function explainError(payload, status) {
  const code = payload?.error?.code || "";
  const message = payload?.error?.message || payload?.message || "";
  if (/no speech|too short|corrupted|failed to transcribe/i.test(message)) {
    return tr("这段里没有听清人声。请换一段有说话的音频，并超过几秒。");
  }
  if (/please upload an audio file/i.test(message)) {
    return tr("请上传音频文件。");
  }
  const known = {
    RATE_LIMITED: "今天的免费次数用完了，或请求太密。稍后再试。",
    FILE_TOO_LARGE: "文件太大。普通任务上限约 200MB，放大等 AI 任务更小。",
    UNSUPPORTED_MIME: "这个格式接口不接受。",
    INVALID_FORMAT: "目标格式不受支持。",
    NO_FILE: "免费接口没收下这个文件。超过大约 8MB 时会先自动压小再传，这次没有压成功。",
    CONVERSION_FAILED: "处理失败。换一个文件，或把参数改简单一点再试。",
    NOT_IMPLEMENTED: "这个工具在免费接口里还没开通。",
  };
  return tr(known[code] || message || "处理失败");
}

async function readError(response) {
  try {
    return explainError(await response.json(), response.status);
  } catch {
    return tr("处理失败");
  }
}

async function slimFile(source, signal) {
  if (source.size <= 7 * 1024 * 1024) return source;
  setStatus(tr("文件超过免费接口的大小，小动物先帮它压小…"));
  bumpWait(6);
  const response = await fetch(`/api/slim?name=${encodeURIComponent(source.name || "upload")}`, {
    method: "POST",
    headers: { "Content-Type": source.type || "application/octet-stream" },
    body: source,
    signal,
  });
  if (!response.ok) {
    let message = "文件太大，免费接口收不下。";
    try {
      message = (await response.json()).message || message;
    } catch {
      /* 压缩失败时按上面的句子提示 */
    }
    throw new Error(tr(message));
  }
  const blob = await response.blob();
  const kind = blob.type.startsWith("audio/") ? ".mp3" : blob.type.startsWith("image/") ? ".jpg" : ".mp4";
  const stem = (source.name || "upload").replace(/\.[^.]+$/, "") || "upload";
  return new File([blob], `${stem}${kind}`, { type: blob.type || "application/octet-stream" });
}

async function submitCouple(tool, source, extra, fields, signal) {
  const body = new FormData();
  body.append("mode", tool.mode);
  body.append("layout", fields.layout || "");
  body.append("file", source, source.name || "photo.jpg");
  if (extra) body.append("file_b", extra, extra.name || "photo-b.jpg");
  const response = await postForm("/api/couple/make", body, signal, (ratio) => {
    bumpWait(8 + ratio * 50);
    setStatus(tr("正在上传…"));
  });
  if (!response.ok) throw new Error(await readError(response));
  const blob = await response.blob();
  const filename = `${tr(tool.title)}.jpg`;
  return { files: [{ blob, filename, size: blob.size }] };
}

async function submitLocal(tool, source, fields, signal) {
  const body = new FormData();
  body.append("file", source, source.name || "upload.bin");
  if (tool.local === "dictate") {
    setStatus("正在本机识别普通话…");
    const response = await fetch("/api/dictate", {method:"POST",body,signal});
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    return result;
  }
  let url = "/api/enhance";
  let working = "正在增强画质…";
  if (tool.local === "gif") {
    url = "/api/gif";
    working = "正在做成 GIF…";
    body.append("fps", fields.fps || "12");
    body.append("width", fields.width || "0");
    body.append("seconds", fields.seconds || "6");
  } else if (tool.local === "audio") {
    url = "/api/extract-audio";
    working = "正在提取音频…";
  } else if (tool.local === "trim") {
    url = "/api/trim-audio";
    working = "正在裁剪音频…";
    body.append("start_time", fields.start_time || "0");
    body.append("end_time", fields.end_time || "");
  } else if (tool.local === "trim-video") {
    url = "/api/trim-video";
    working = "正在截取片段…";
    body.append("start_time", fields.start_time || "0");
    body.append("end_time", fields.end_time || "");
  } else {
    body.append("level", fields.level || "max");
  }
  const response = await postForm(url, body, signal, (ratio) => {
    bumpWait(8 + ratio * 50);
    setStatus(ratio > 0.98 ? tr(working) : tr("正在上传…"));
  });
  if (!response.ok) throw new Error(await readError(response));
  const blob = await response.blob();
  return { files: [{ blob, filename: guessName(source.name, tool), size: blob.size }] };
}

function speechResult(data,source,format) {
  const text = data.text || "";
  if (!['srt','vtt'].includes(format)) return {text};
  if (!data.segments?.length) throw Error("Windows 未提供时间点，请使用纯文本听写，或在素材库内手动标记。");
  const vtt = format==="vtt";
  const time=ms=>cueTime(ms,true).replace(",",vtt?".":",");
  const lines=data.segments.map((s,i)=>(i+1)+"\r\n"+time(s.start)+" --> "+time(s.stop)+"\r\n"+s.text+"\r\n").join("\r\n");
  const blob=new Blob([(vtt?"WEBVTT\r\n\r\n":"\ufeff")+lines],{type:vtt?"text/vtt;charset=utf-8":"application/x-subrip"});
  return {text,files:[{blob,filename:source.name.replace(/\.[^.]+$/,"")+"."+format,size:blob.size}]};
}

async function submitJob(tool,source,fields,signal) {
  if(tool.id!=="aud-stt" || fields.language!=="zh")return submitOnline(tool,source,fields,signal);
  try{
    const data=await submitOnline(tool,source,fields,signal);
    if(data?.text || data?.transcript || data?.files?.length || data?.url || data?.download_url)return data;
  }catch(err){if(signal.aborted || err.name==="AbortError")throw err;}
  setStatus("在线听写未返回文字，正在改用本机中文识别…");
  const transcript=await submitLocal({local:"dictate"},source,fields,signal);
  return speechResult(transcript,source,fields.format);
}

async function submitOnline(tool, source, fields, signal) {
  if (fields.enhance) {
    const choice = fields.enhance;
    delete fields.enhance;
    if (choice === "fast2") {
      fields.model = "fast";
      fields.scale = "2";
    } else if (choice === "fast4") {
      fields.model = "fast";
      fields.scale = "4";
    } else {
      fields.model = "quality";
      fields.scale = "4";
    }
  }
  const body = new FormData();
  const ext = ((source.name || "").match(/\.[a-z0-9]+$/i) || [".bin"])[0].toLowerCase();
  body.append("file", source, `upload${ext}`);
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  const response = await sendJob(tool, body, signal, (ratio) => {
    bumpWait(8 + ratio * 38);
    setStatus(tr("正在上传…"));
  });
  const type = response.headers.get("content-type") || "";
  if (!type.includes("json")) {
    if (!response.ok) throw new Error(await readError(response));
    const blob = await response.blob();
    const filename = filenameFrom(response.headers.get("content-disposition")) || guessName(source.name, tool, fields.to_format);
    return { files: [{ blob, filename, size: blob.size }] };
  }
  const payload = await response.json();
  if (!response.ok) throw new Error(explainError(payload, response.status));
  bumpWait(48);
  setStatus(tool.ai ? tr("小动物正在等结果，AI 可能要一两分钟…") : tr("小动物正在等结果…"));
  return follow(payload.data || payload, signal);
}

async function sendJob(tool, body, signal, onProgress) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await postForm(`${BASE}${tool.path}`, body, signal, onProgress);
    if (response.status !== 429 || attempt === 3) return response;
    let wait = 8;
    try {
      const payload = await response.json();
      wait = Number(payload?.error?.details?.retry_after) || wait;
    } catch {
      /* 没有给出等待秒数时，按 8 秒再送 */
    }
    setStatus(tr("请求有点密，小动物等几秒再送…"));
    await delay((wait + 1) * 1000, signal);
  }
  return null;
}

function postForm(url, body, signal, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = "blob";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onload = () => {
      signal.removeEventListener("abort", abort);
      const blob = xhr.response;
      const headers = {
        get(name) {
          return xhr.getResponseHeader(name);
        },
      };
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        headers,
        blob() { return Promise.resolve(blob); },
        async json() { return JSON.parse(await blob.text()); },
        async text() { return blob.text(); },
      });
    };
    xhr.onerror = () => reject(new Error(tr("处理失败")));
    xhr.onabort = () => reject(new DOMException("已取消", "AbortError"));
    xhr.send(body);
  });
}

async function follow(data, signal) {
  let current = data;
  let bursts = 0;
  const started = Date.now();
  while (current && (current.status === "processing" || current.status === "queued") && current.job_id) {
    if (Date.now() - started > 6 * 60 * 1000) throw new Error(tr("超过 6 分钟还没完成。视频可以剪短后再试。"));
    const seconds = Math.round((Date.now() - started) / 1000);
    bumpWait(50 + Math.min(42, seconds * 1.2));
    setStatus(lang === "en" ? `The little one is still waiting, ${seconds}s…` : `小动物还在等，已过 ${seconds} 秒…`);
    await delay(2000, signal);
    const response = await fetch(`${BASE}/jobs/${current.job_id}`, { signal });
    const payload = await response.json();
    if (response.status === 429) {
      bursts += 1;
      if (bursts > 4) throw new Error(tr("今天的免费次数用完了，或请求太密。稍后再试。"));
      const wait = Number(payload?.error?.details?.retry_after) || 8;
      setStatus(tr("请求有点密，小动物等几秒再送…"));
      await delay((wait + 1) * 1000, signal);
      continue;
    }
    if (!response.ok) throw new Error(tr(payload.error?.message || "查询进度失败"));
    current = payload.data || payload;
  }
  if (current?.status === "failed") throw new Error(tr(current.error || "处理失败"));
  return current;
}

function clockText(seconds) {
  const rounded = Math.round(seconds * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function spanMessage(fields) {
  if (!Number.isFinite(sourceSeconds) || sourceSeconds <= 0) return "";
  const length = clockText(sourceSeconds);
  const start = Number(fields.start_time);
  const end = Number(fields.end_time);
  const seconds = Number(fields.seconds);
  if (Number.isFinite(start) && start >= sourceSeconds - 0.05) {
    return lang === "en"
      ? `The start is past this clip. It is only ${length}s.`
      : `开始时间超过了原片时长，这段只有 ${length} 秒。`;
  }
  if (Number.isFinite(end) && end > sourceSeconds + 0.05) {
    return lang === "en"
      ? `The end is past this clip. It is only ${length}s.`
      : `结束时间超过了原片时长，这段只有 ${length} 秒。`;
  }
  if (Number.isFinite(seconds) && seconds > sourceSeconds + 0.05) {
    return lang === "en"
      ? `That length is past this clip. It is only ${length}s.`
      : `截取时长超过了原片时长，这段只有 ${length} 秒。`;
  }
  return "";
}

function markSpan(message) {
  ["start_time", "end_time", "seconds"].forEach((name) => {
    const input = $(`f-${name}`);
    if (!input) return;
    const value = Number(input.value);
    const over = message && Number.isFinite(value) && (
      (name === "start_time" && value >= sourceSeconds - 0.05)
      || (name !== "start_time" && value > sourceSeconds + 0.05)
    );
    input.setAttribute("aria-invalid", over ? "true" : "false");
  });
}

function noteSpan() {
  const message = spanMessage(readFields());
  const node = $("status");
  if (!node) return message;
  if (message) {
    setStatus(message, true);
    node.dataset.span = "1";
  } else if (node.dataset.span === "1") {
    setStatus("");
    delete node.dataset.span;
  }
  markSpan(message);
  return message;
}

function readDuration(source) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(source);
    const el = document.createElement(source.type && source.type.startsWith("video/") ? "video" : "audio");
    const finish = (value) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    el.preload = "metadata";
    el.onloadedmetadata = () => finish(el.duration);
    el.onerror = () => finish(NaN);
    el.src = url;
  });
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("已取消", "AbortError"));
    }, { once: true });
  });
}

async function prepareFile(item) {
  let blob = item.blob;
  let filename = item.filename || "result";
  let type = item.type || blob?.type || "";
  if (!blob) return item;
  if (mediaKind({ type, filename }) === "file") {
    const sniffed = await sniffBlob(blob);
    if (sniffed) {
      type = sniffed.type;
      if (!/\.[a-z0-9]+$/i.test(filename)) filename = `${filename}.${sniffed.ext}`;
      blob = new Blob([blob], { type });
    }
  } else if (type && blob.type !== type && !type.includes("octet-stream")) {
    blob = new Blob([blob], { type });
  }
  return { ...item, blob, filename, type };
}

async function sniffBlob(blob) {
  const head = new Uint8Array(await blob.slice(0, 32).arrayBuffer());
  const ascii = (start, end) => String.fromCharCode(...head.slice(start, end));
  if (head[0] === 0xff && head[1] === 0xd8) return { type: "image/jpeg", ext: "jpg" };
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return { type: "image/png", ext: "png" };
  if (ascii(0, 4) === "GIF8") return { type: "image/gif", ext: "gif" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { type: "image/webp", ext: "webp" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return { type: "audio/wav", ext: "wav" };
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (/^(M4A|M4B)/.test(brand)) return { type: "audio/mp4", ext: "m4a" };
    return { type: "video/mp4", ext: "mp4" };
  }
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { type: "video/webm", ext: "webm" };
  if (ascii(0, 3) === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) return { type: "audio/mpeg", ext: "mp3" };
  if (ascii(0, 4) === "OggS") return { type: "audio/ogg", ext: "ogg" };
  if (ascii(0, 4) === "fLaC") return { type: "audio/flac", ext: "flac" };
  return null;
}

function guessName(original, tool, format) {
  const stem = original.replace(/\.[^.]+$/, "");
  const ext = format && /^[a-z0-9]{2,5}$/i.test(format) ? format : outputExtension(tool);
  return ext ? `${stem}-${tool.id}.${ext}` : `${stem}-${tool.id}`;
}

function outputExtension(tool) {
  if (!tool) return "";
  if (tool.output === "text") return "txt";
  if (tool.id === "vid-audio") return "mp3";
  if (tool.local === "gif") return "gif";
  if (tool.kind === "video") return "mp4";
  if (tool.kind === "audio") return "mp3";
  if (tool.id === "img-bg") return "png";
  return "png";
}

function resultUrl(url) {
  if (typeof url !== "string" || !url) return "";
  const full = url.startsWith("/") ? `https://cleverutils.com${url}` : url;
  if (!/^https:\/\/([a-z0-9.-]+\.)?cleverutils\.com\//i.test(full)) return "";
  if (full.includes("/output") || full.includes("/downloads/")) return full;
  return "";
}

function harvest(data, sourceName, format) {
  const texts = [];
  const files = [];
  const seen = new Set();
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (typeof node.text === "string") texts.push(node.text);
    if (typeof node.transcript === "string") texts.push(node.transcript);
    const raw = typeof node.url === "string" ? node.url : typeof node.download_url === "string" ? node.download_url : "";
    const url = resultUrl(raw);
    if (url && !seen.has(url)) {
      seen.add(url);
      files.push({
        url,
        filename: node.filename || node.name || guessName(sourceName, currentTool(), format),
        size: node.size_human || "",
      });
    }
    if (Array.isArray(node)) node.forEach(walk);
    else Object.entries(node).forEach(([key,value])=>{if(key!=="segments"||!node.text)walk(value);});
  };
  walk(data);
  const clean = texts
    .map((item) => item.replace(/\f/g, "").trim())
    .filter(Boolean);
  return { texts: [...new Set(clean)], files };
}

async function materialize(entry) {
  let response = await fetch(entry.url);
  if (response.status === 429) {
    await delay(1200, new AbortController().signal);
    response = await fetch(entry.url);
  }
  if (!response.ok) throw new Error("结果下载失败，请再处理一次。");
  const blob = await response.blob();
  const named = filenameFrom(response.headers.get("content-disposition")) || entry.filename;
  return { blob, filename: named, size: entry.size || formatBytes(blob.size), type: blob.type };
}

function filenameFrom(header) {
  if (!header) return "";
  const star = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (star) {
    try { return decodeURIComponent(star[1]); } catch { /* use plain filename */ }
  }
  const plain = header.match(/filename="?([^";]+)"?/i);
  return plain ? plain[1] : "";
}

async function myAlbums() {
  const response = await fetch("/api/albums");
  if (!response.ok) return [];
  const payload = await response.json();
  return (payload.albums || []).filter((album) => album.mine);
}

async function uploadFilesToAlbum(albumId, files) {
  let saved = 0;
  for (const file of files) {
    if (file.size > 80 * 1024 * 1024) throw new Error(tr("单条不超过 80MB"));
    const body = new FormData();
    body.append("album_id", String(albumId));
    body.append("file", file, file.name || "upload");
    const response = await fetch("/api/albums/upload", { method: "POST", body });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(tr(payload.message || "请上传照片或视频"));
    saved += payload.saved || 0;
  }
  if (!saved) throw new Error(tr("请上传照片或视频"));
  return saved;
}

async function importUrlsToAlbum(albumId, pairs, progress) {
  let saved=0, error="";
  for(let i=0; i<pairs.length; i+=10) {
    progress?.(i,pairs.length);
    const items=pairs.slice(i,i+10).map(([url,name])=>({url,name}));
    try {
      const response = await fetch("/api/albums/import", {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({album_id:Number(albumId),items}),
      });
      const payload = await response.json().catch(()=>({}));
      saved+=Number(payload.saved)||0;
      if(!response.ok || payload.saved!==items.length){
        error=error||payload.message||tr("没有拿到可下载的文件");
        if(!response.ok && response.status!==400)break;
      }
    } catch(e){error=tr("素材下载失败");break;}
  }
  if(saved!==pairs.length)throw new Error(tr("已放入")+" "+saved+"/"+pairs.length+" · "+error);
  return saved;
}

async function albumSaveBar(getFiles, remote) {
  const bar = document.createElement("div");
  bar.className = "file-actions";
  const albums = await myAlbums();
  if (!albums.length) {
    const hint = document.createElement("span");
    hint.className = "file-meta";
    hint.textContent = tr("先建一个相册，才能把结果放进去。");
    bar.append(hint);
    return bar;
  }
  const select = document.createElement("select");
  albums.forEach((album) => {
    const option = document.createElement("option");
    option.value = String(album.id);
    option.textContent = album.name;
    select.append(option);
  });
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.textContent = tr("放进相册");
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = tr("正在放进相册…");
    try {
      const incoming = await getFiles();
      const count = remote
        ? await importUrlsToAlbum(select.value, incoming,(i,total)=>{button.textContent=tr("正在放进相册…")+" "+i+"/"+total;})
        : await uploadFilesToAlbum(select.value, incoming);
      button.textContent = `${tr("已放入")} ${count}`;
    } catch (error) {
      button.textContent = error.message;
    }
    button.disabled = false;
  });
  bar.append(select, button);
  return bar;
}

function compareFigure(label, item) {
  const figure = document.createElement("figure");
  const caption = document.createElement("figcaption");
  caption.textContent = label;
  const media = document.createElement(item.kind === "video" ? "video" : "img");
  media.src = item.src;
  if (item.kind === "video") {
    media.controls = true;
    media.playsInline = true;
  } else {
    media.alt = label;
  }
  figure.append(caption, media);
  return figure;
}

function mountCompare(parent, before, after) {
  const grid = document.createElement("div");
  grid.className = "compare";
  const left = compareFigure(tr("原片"), before);
  const right = compareFigure(tr("增强后"), after);
  grid.append(left, right);
  parent.append(grid);
  const first = left.querySelector("video");
  const second = right.querySelector("video");
  if (!first || !second) return;
  let linked = false;
  const tie = (from, to) => {
    from.addEventListener("play", () => { if (linked && to.paused) to.play(); });
    from.addEventListener("pause", () => { if (linked && !to.paused) to.pause(); });
    from.addEventListener("seeked", () => {
      if (linked && Math.abs(to.currentTime - from.currentTime) > 0.25) to.currentTime = from.currentTime;
    });
  };
  tie(first, second);
  tie(second, first);
  const together = document.createElement("button");
  together.type = "button";
  together.className = "ghost";
  together.textContent = tr("一起播放");
  together.addEventListener("click", () => {
    linked = true;
    first.currentTime = 0;
    second.currentTime = 0;
    first.play();
    second.play();
  });
  parent.append(together);
}

function showRoomCompare(original, result) {
  const box = $("room-compare");
  box.hidden = false;
  box.replaceChildren();
  const bar = document.createElement("div");
  bar.className = "compare-bar";
  const title = document.createElement("strong");
  title.textContent = tr("增强前后");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "ghost";
  close.textContent = tr("关闭");
  close.addEventListener("click", () => {
    box.hidden = true;
    box.replaceChildren();
  });
  bar.append(title, close);
  box.append(bar);
  mountCompare(
    box,
    { src: original.url, kind: original.kind },
    { src: result.url, kind: result.kind },
  );
  box.scrollIntoView({ block: "nearest" });
}

let albumBusy = false;

function askAlbumEnhance(item) {
  const box = $("room-compare");
  box.hidden = false;
  box.replaceChildren();
  const text = document.createElement("p");
  text.textContent = `${tr("增强这条？成品会另存一条，原片还在。")} ${item.name}`;
  const select = document.createElement("select");
  const choices = item.kind === "image"
    ? [["quality", "精细，放大 4 倍"], ["fast2", "快速，放大 2 倍"], ["fast4", "快速，放大 4 倍"]]
    : [["max", "最强"], ["strong", "强"], ["medium", "标准"], ["light", "轻度"]];
  choices.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = tr(label);
    select.append(option);
  });
  const go = document.createElement("button");
  go.type = "button";
  go.className = "go";
  go.textContent = tr("开始增强");
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ghost";
  cancel.textContent = tr("取消");
  cancel.addEventListener("click", () => {
    if (albumBusy) return;
    box.hidden = true;
    box.replaceChildren();
  });
  go.addEventListener("click", () => runAlbumEnhance(item, select.value, text, go, cancel));
  const actions = document.createElement("div");
  actions.className = "compare-actions";
  actions.append(select, go, cancel);
  box.append(text, actions);
  box.scrollIntoView({ block: "nearest" });
}

async function runAlbumEnhance(item, level, text, go, cancel) {
  if (albumBusy || !spaceAlbum) return;
  albumBusy = true;
  go.disabled = true;
  cancel.disabled = true;
  text.textContent = tr("正在增强画质…");
  $("space-status").textContent = tr("正在增强画质…");
  try {
    const response = await fetch("/api/albums/enhance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, level }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "增强失败，换一条再试。");
    const albumId = spaceAlbum.id;
    await openAlbum(albumId);
    showRoomCompare(payload.original, payload.result);
    $("space-status").textContent = tr("增强后的成品已放进这个相册。");
    refreshQuota();
  } catch (error) {
    text.textContent = tr(error.message || "增强失败，换一条再试。");
    $("space-status").textContent = tr(error.message || "增强失败，换一条再试。");
    go.disabled = false;
    cancel.disabled = false;
  } finally {
    albumBusy = false;
  }
}

function showResult({ texts, files }) {
  $("empty").hidden = true;
  const output = $("output");
  output.hidden = false;
  output.innerHTML = "";
  const savable = files.filter((item) => mediaKind(item) !== "file");
  if (savable.length) {
    const slot = document.createElement("div");
    output.append(slot);
    albumSaveBar(() => savable.map((item) => new File(
      [item.blob],
      item.filename || "result",
      { type: item.blob.type || "application/octet-stream" },
    ))).then((bar) => slot.replaceWith(bar));
  }

  if (!texts.length && !files.length) {
    output.innerHTML = `<div class="empty"><h2>${tr("处理完了，但没有可展示的内容")}</h2><p>${tr("如果是识字，可能是图里没有清晰文字。")}</p></div>`;
    return;
  }

  files.forEach((item, index) => {
    const url = URL.createObjectURL(item.blob);
    const card = document.createElement("div");
    card.className = "file-card";
    const kindOf = mediaKind(item);
    const enhanceIds = new Set(["img-enhance", "vid-enhance"]);
    const comparing = index === 0 && file && enhanceIds.has(currentTool().id) && (kindOf === "image" || kindOf === "video");
    if (!comparing) {
      const preview = document.createElement("div");
      preview.className = "preview-frame";
      if (kindOf === "image") {
        const img = document.createElement("img");
        img.src = url;
        img.alt = item.filename;
        preview.append(img);
      } else if (kindOf === "video") {
        const video = document.createElement("video");
        video.src = url;
        video.controls = true;
        video.playsInline = true;
        preview.append(video);
      } else if (kindOf === "audio") {
        const audio = document.createElement("audio");
        audio.src = url;
        audio.controls = true;
        preview.append(audio);
      } else {
        preview.textContent = tr("这个结果不能在页面里预览，可以直接下载。");
      }
      card.append(preview);
    }
    const actions = document.createElement("div");
    actions.className = "file-actions";
    const download = document.createElement("a");
    download.className = "go";
    download.href = url;
    download.download = item.filename;
    download.textContent = kindOf === "audio" ? tr("下载音频") : tr("下载");
    actions.append(download);
    if (comparing) {
      mountCompare(card, {
        src: URL.createObjectURL(file),
        kind: mediaKind({ type: file.type, filename: file.name }),
      }, { src: url, kind: kindOf });
    }
    const name = document.createElement("p");
    name.className = "file-name";
    name.textContent = item.filename;
    const meta = document.createElement("p");
    meta.className = "file-meta";
    meta.textContent = item.size || formatBytes(item.blob.size);
    card.append(name, meta, actions);
    if (index === 0) output.append(card);
    else output.append(card);
  });

  if (texts.length) {
    const box = document.createElement("div");
    box.className = "transcript";
    box.innerHTML = `<strong>${tr("识别结果")}</strong>`;
    const pre = document.createElement("pre");
    pre.textContent = texts.join("\n\n");
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "ghost";
    copy.textContent = tr("复制文字");
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = tr("已复制");
    });
    box.append(pre, copy);
    output.append(box);
  }
}

function mediaKind(item) {
  const type = item.type || item.blob?.type || "";
  const name = (item.filename || "").toLowerCase();
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/.test(name)) return "image";
  if (type.startsWith("video/") || /\.(mp4|webm|mov|mkv|avi)$/.test(name)) return "video";
  if (type.startsWith("audio/") || /\.(mp3|wav|flac|ogg|m4a|aac)$/.test(name)) return "audio";
  return "file";
}

let toolSizeObserver;

function bind() {
  $("lang-zh").addEventListener("click", () => setLang("zh"));
  $("lang-en").addEventListener("click", () => setLang("en"));
  function switchMethod(key) {
    $("key-field").hidden = !key;
    $("login-key").disabled = !key;
    $("password-fields").hidden = key;
    $("auth-name").disabled = $("auth-password").disabled = key;
    $("by-pass").setAttribute("aria-pressed", String(!key));
    $("by-key").setAttribute("aria-pressed", String(key));
    $("auth-status").textContent = $("login-key").value = $("auth-password").value = "";
    $(key ? "login-key" : "auth-name").focus();
  }
  $("by-key").onclick = () => switchMethod(true);
  $("by-pass").onclick = () => switchMethod(false);
  const dialog = $("key-dialog");
  let countdown;
  let currentTicket;
  async function ticketRequest(cancel) {
    const res = await fetch("/api/login/code", {method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify({cancel})});
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return data.code;
  }
  $("make-key").onclick = async () => {
    $("make-key").disabled = true;
    try {
      const code = await ticketRequest(false);
      currentTicket = code;
      $("ticket").textContent = code.match(/.{4}/g).join("-");
      $("copy-key").textContent = "复制登录码";
      dialog.showModal();
      const end = Date.now() + 120000;
      const tick = () => {
        const left = Math.ceil((end-Date.now()) / 1000);
        $("ticket-time").textContent = "剩余 " + left + " 秒 · 使用一次后失效";
        if (left <= 0) dialog.close();
      };
      tick();
      countdown = setInterval(tick, 1000);
    } catch (error) { alert(error.message); $("make-key").disabled = false; }
  };
  $("copy-key").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("ticket").textContent);
      $("copy-key").textContent = "已复制";
    } catch { $("copy-key").textContent = "请手动复制"; }
  };
  $("close-key").onclick = () => dialog.close();
  dialog.onclose = async () => {
    clearInterval(countdown);
    $("ticket").textContent = "";
    try { await ticketRequest(currentTicket); }
    catch { alert("无法确认撤销，登录码最迟两分钟后过期"); }
    finally { currentTicket = ""; $("make-key").disabled = false; }
  };
  $("auth-switch").addEventListener("click", () => {
    authMode = authMode === "login" ? "register" : "login";
    switchMethod(false);
    $("methods").hidden = authMode === "register";
    $("auth-password").autocomplete = authMode === "register" ? "new-password" : "current-password";
    $("auth-status").textContent = "";
    paintAuth();
  });
  $("auth-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    $("auth-status").textContent = "";
    if ($("auth-submit").disabled) return;
    $("auth-submit").disabled = true;
    try {
    const response = await fetch(authMode === "register" ? "/api/register" : "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...($("login-key").disabled ? {name: $("auth-name").value.trim(),
          password: $("auth-password").value} : {code: $("login-key").value}),
        remember: $("auth-remember").checked,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      $("auth-status").textContent = tr(payload.message || "名字或密码不对");
      return;
    }
    $("auth-password").value = "";
    $("login-key").value = "";
    applyAccount(payload);
    } catch { $("auth-status").textContent = "登录未完成，请检查本地服务后重试"; }
    finally { $("auth-submit").disabled = false; }
  });
  $("logout").addEventListener("click", async () => {
    try {
      const response = await fetch("/api/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      location.replace("/");
    } catch { alert("退出失败，请检查本地服务"); }
  });
  $("open-collage").addEventListener("click", () => {
    if ($("collage").hidden) openCollage();
    else closeCollage();
  });
  $("collage-back").addEventListener("click", () => window.studio.go("home"));
  $("collage-recent").addEventListener("click", useRecentCollage);
  $("collage-gap").addEventListener("input", () => {
    paintCollageChrome();
    paintCollagePreview();
  });
  $("collage-grid").addEventListener("click", () => runCollage("grid"));
  $("collage-reel").addEventListener("click", () => runCollage("reel"));
  $("collage-memory").addEventListener("click", () => runCollage("memory"));
  $("cover-shortcuts").addEventListener("click", (event) => {
    const button = event.target.closest("[data-jump]");
    if (!button || busy) return;
    const jump = button.dataset.jump;
    if (jump === "space") {
      if ($("collage") && !$("collage").hidden) closeCollage();
      if ($("space").hidden) openSpace();
      else closeSpace();
      return;
    }
    if (jump === "history") {
      if (!$("space").hidden) closeSpace();
      if ($("collage") && !$("collage").hidden) closeCollage();
      $("history-panel").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    showKind(jump);
    if (jump === "couple") $("couple-board").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  $("space-back").addEventListener("click", () => window.studio.go("home"));
  $("room-back").addEventListener("click", () => {
    spaceAlbum = null;
    paintSpace();
  });
  $("space-create").addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = $("space-name").value.trim();
    if (!name) return;
    const response = await fetch("/api/albums", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, template: spaceTemplate, visibility: spaceVisibility }),
    });
    const payload = await response.json();
    if (!response.ok) {
      $("space-status").textContent = tr(payload.message || "建相册失败");
      return;
    }
    $("space-name").value = "";
    await openAlbum(payload.id);
  });
  $("room-delete").addEventListener("click", async () => {
    if (!spaceAlbum) return;
    if (!confirm(`${tr("删除相册")} ${spaceAlbum.name}？`)) return;
    await fetch("/api/albums/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: spaceAlbum.id }),
    });
    spaceAlbum = null;
    paintSpace();
  });
  $("space-file").addEventListener("change", () => uploadAlbumFiles($("space-file").files));
  $("kinds").addEventListener("click", (event) => {
    const button = event.target.closest("[data-kind]");
    if (!button || busy) return;
    kind = button.dataset.kind;
    file = null;
    fileB = null;
    $("file").value = "";
    $("file-b").value = "";
    setFile(null);
    paintDropB();
    $("tools").scrollLeft = 0;
    renderKinds();
    renderTools();
  });

  $("tools").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tool]");
    if (!button || busy) return;
    toolId = button.dataset.tool;
    $("tools").querySelectorAll(".tool").forEach((item) => item.classList.toggle("active", item.dataset.tool === toolId));
    renderForm();
  });
  $("tools").addEventListener("scroll", syncToolSlider);
  const slider = $("tool-slider");
  const scrollToolsTo = (clientX) => {
    const rect = slider.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const next = Math.round(ratio * (Number(slider.max) || 0));
    slider.value = String(next);
    $("tools").scrollLeft = next;
  };
  slider.addEventListener("input", () => {
    $("tools").scrollLeft = Number(slider.value);
  });
  slider.addEventListener("pointerdown", (event) => {
    scrollToolsTo(event.clientX);
    const move = (e) => scrollToolsTo(e.clientX);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
  window.addEventListener("resize", syncToolSlider);
  toolSizeObserver = new ResizeObserver(() => syncToolSlider());
  toolSizeObserver.observe($("tools"));
  document.fonts?.ready.then(() => syncToolSlider());

  const drop = $("drop");
  ["dragenter", "dragover"].forEach((name) => drop.addEventListener(name, (event) => {
    event.preventDefault();
    drop.classList.add("hot");
  }));
  ["dragleave", "drop"].forEach((name) => drop.addEventListener(name, (event) => {
    event.preventDefault();
    drop.classList.remove("hot");
  }));
  drop.addEventListener("drop", (event) => {
    const next = event.dataTransfer.files?.[0];
    if (next) setFile(next);
  });
  $("file").addEventListener("change", () => setFile($("file").files[0] || null));
  const dropB = $("drop-b");
  ["dragenter", "dragover"].forEach((name) => dropB.addEventListener(name, (event) => {
    event.preventDefault();
    dropB.classList.add("hot");
  }));
  ["dragleave", "drop"].forEach((name) => dropB.addEventListener(name, (event) => {
    event.preventDefault();
    dropB.classList.remove("hot");
  }));
  dropB.addEventListener("drop", (event) => {
    const next = event.dataTransfer.files?.[0];
    if (next) setFileB(next);
  });
  $("file-b").addEventListener("change", () => setFileB($("file-b").files[0] || null));
  $("couple-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const note = $("couple-note");
    note.textContent = "";
    const response = await fetch("/api/couple", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name_a: $("couple-a").value.trim(),
        name_b: $("couple-b").value.trim(),
        since: $("couple-since").value,
        birthday_a: $("couple-birth-a").value,
        birthday_b: $("couple-birth-b").value,
        plan_title: $("couple-plan").value.trim(),
        plan_date: $("couple-plan-date").value,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      note.textContent = tr(payload.message || "处理失败");
      return;
    }
    coupleProfile = payload.profile;
    note.textContent = tr("已记下。");
    paintCoupleStats();
  });
  setInterval(() => {
    if (!$("couple-board").hidden) paintCoupleStats();
  }, 60000);

  window.addEventListener("paste", (event) => {
    if (!account || $("workspace").hidden || document.querySelector("dialog[open]")) return;
    const items = [...(event.clipboardData?.items || [])];
    const image = items.find((item) => item.type.startsWith("image/"));
    if (!image) return;
    const blob = image.getAsFile();
    if (!blob) return;
    const pasted = new File([blob], `paste-${Date.now()}.png`, { type: blob.type });
    const tool = currentTool();
    if (tool && tool.slots === 2 && file && !fileB) setFileB(pasted);
    else setFile(pasted);
  });

  $("clear-link").addEventListener("click", () => {
    if (currentTool().input === "link") {
      $("link-text").value = "";
      $("link-text").focus();
      return;
    }
    $("file").value = "";
    $("file-b").value = "";
    setFile(null);
    setFileB(null);
    closeSourceSheet();
  });
  $("clear-file").addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    $("file").value = "";
    setFile(null);
  });
  $("pick-album").addEventListener("click", () => openAlbumPicker());
  $("pick-history").addEventListener("click", () => openHistoryPicker());
  $("source-sheet-close").addEventListener("click", () => closeSourceSheet());
  $("work").addEventListener("submit", async (event) => {
    event.preventDefault();
    const tool = currentTool();
    if (tool.input === "link") {
      await parseLink();
      return;
    }
    if (!file) {
      setStatus(tr("先选择一个文件。"), true);
      return;
    }
    if (tool.slots === 2 && !fileB) {
      setStatus(tr("再选一张，两张一起拼。"), true);
      return;
    }
    if (tool.couple && (file.size > 20 * 1024 * 1024 || (fileB && fileB.size > 20 * 1024 * 1024))) {
      setStatus(tr("一张照片不超过 20MB"), true);
      return;
    }
    if (tool.local && file.size > 80 * 1024 * 1024) {
      const limit = tool.local === "gif"
        ? "转 GIF 单条不超过 80MB。"
        : tool.local === "audio" || tool.local === "trim" || tool.local === "trim-video"
          ? "单条不超过 80MB。"
          : "单条不超过 80MB。";
      setStatus(tr(limit), true);
      return;
    }
    const fields = readFields();
    if (tool.local === "trim" || tool.local === "trim-video") {
      const start = Number(fields.start_time);
      const end = Number(fields.end_time);
      if (!Number.isFinite(start) || !Number.isFinite(end)) {
        setStatus(tr("请填写开始和结束时间。"), true);
        return;
      }
      if (end <= start) {
        setStatus(tr("结束时间要大于开始时间。"), true);
        return;
      }
    }
    if (!Number.isFinite(sourceSeconds) && (fields.start_time !== undefined || fields.end_time !== undefined || fields.seconds !== undefined)) {
      sourceSeconds = await readDuration(file);
    }
    const over = noteSpan();
    if (over) return;
    if (file.size > 200 * 1024 * 1024) {
      setStatus(tr("文件超过 200MB，免费接口收不了。"), true);
      return;
    }
    if (tool.id === "aud-stt") {
      const duration = await readDuration(file);
      if (Number.isFinite(duration) && duration < 2) {
        setStatus(tr("这段太短，转文字至少要几秒人声。"), true);
        return;
      }
    }
    if (fields.to_format && fields.to_format !== "mp3") delete fields.mp3_bitrate;
    if (tool.id === "img-resize" && !fields.img_resize_w && !fields.img_resize_h) {
      setStatus(tr("宽度和高度至少填一个。"), true);
      return;
    }
    busy = new AbortController();
    $("go").disabled = true;
    $("cancel").hidden = false;
    startWait(tool.ai ? tr("小动物正在把文件送去处理…") : tr("小动物出发了…"));
    let spent = false;
    try {
      await recordUse(tool.title, file.name);
      spent = true;
      // Geometry and transparency depend on the original image bytes.
      const upload = tool.local || tool.couple || tool.kind === "image" ? file : await slimFile(file, busy.signal);
      const data = tool.couple
        ? await submitCouple(tool, upload, fileB, fields, busy.signal)
        : tool.local
          ? await submitLocal(tool, upload, fields, busy.signal)
          : await submitJob(tool, upload, fields, busy.signal);
      const harvested = harvest(data, file.name, fields.to_format);
      for (const entry of data.files || []) {
        if (entry.blob?.size) harvested.files.push(entry);
      }
      const ready = [];
      for (const entry of harvested.files) {
        const result = await prepareFile(entry.blob ? entry : await materialize(entry));
        if (result.blob?.size) ready.push(result);
      }
      if (tool.output === "text" && !harvested.texts.length && !ready.length) {
        stopWait(false);
        if (spent) {
          await undoUse();
          spent = false;
        }
        showResult({ texts: [], files: [] });
        $("output").innerHTML = `<div class="empty"><h2>${tr("没有识别到文字")}</h2><p>${tr("换一张字更清楚的图，或确认语言选对了。")}</p></div>`;
        setStatus(tr("没有识别到文字。"), true);
      } else {
        if (!harvested.texts.length && !ready.length) throw new Error(tr("没有收到可用的处理结果。"));
        stopWait(false);
        showResult({ texts: harvested.texts, files: ready });
        const saved = await saveHistory(tool.title, file.name, harvested.texts, ready);
        setStatus(tr(saved === "complete" ? "已记入生成记录。" : saved === "partial"
          ? "已保存记录，部分文件太大，请现在下载。" : "处理完成，但记录未保存，请现在下载。"), saved !== "complete");
      }
    } catch (error) {
      stopWait(true);
      if (spent) await undoUse();
      if (error.name === "AbortError") setStatus(tr("已取消。"));
      else if (error.message === "Failed to fetch") setStatus(tr("网络中断了，请再试一次。"), true);
      else setStatus(tr(error.message || "处理失败。"), true);
    } finally {
      busy = null;
      $("go").disabled = false;
      $("cancel").hidden = true;
      refreshQuota();
    }
  });

  $("cancel").addEventListener("click", () => busy?.abort());
  $("clip-go").addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!clipText) return;
    $("link-text").value = clipText;
    hideClipOffer();
    parseLink();
  });
  $("clip-skip").addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    hideClipOffer();
  });
  window.addEventListener("focus", watchClipboard);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") watchClipboard();
  });
  setInterval(() => {
    if (!account || document.hidden || $("history-panel").hidden) return;
    historyItems.forEach((item, index) => {
      if (!item.expires_at) return;
      const meta = $("history").children[index]?.querySelector("span");
      if (meta && !meta.classList.contains("history-dead")) updateHistoryTime(meta, item);
    });
  }, 30000);
}

function addAudioDownload(actions, audioUrl, videoUrl, filename) {
  if (audioUrl) {
    const link = document.createElement("a");
    link.className = "ghost";
    link.href = mediaHref(audioUrl, filename, true);
    link.textContent = tr("下载音频");
    actions.append(link);
    return;
  }
  if (!videoUrl) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.textContent = tr("下载音频");
  button.addEventListener("click", () => pullAudio(button, videoUrl, filename));
  actions.append(button);
}

async function pullAudio(button, url, filename) {
  button.disabled = true;
  const previous = button.textContent;
  button.textContent = tr("正在提取音频…");
  try {
    const response = await fetch("/api/extract-audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, name: filename }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || "没有提取出声音");
    }
    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    const player = document.createElement("audio");
    player.controls = true;
    player.src = href;
    button.parentElement.before(player);
    const link = document.createElement("a");
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    const again = document.createElement("a");
    again.className = "ghost";
    again.href = href;
    again.download = filename;
    again.textContent = tr("下载音频");
    button.replaceWith(again);
    setStatus(tr("已开始下载"));
  } catch (error) {
    button.disabled = false;
    button.textContent = previous;
    setStatus(tr(error.message || "没有提取出声音。"), true);
  }
}

function absoluteMedia(url) {
  if (!url) return "";
  if (url.startsWith("//")) return `https:${url}`;
  return /^https?:\/\//i.test(url) ? url : "";
}

function authorName(author) {
  if (!author) return "";
  if (typeof author === "string") return author;
  return author.nickname || author.name || author.uid || "";
}

function mediaHref(url, name, download) {
  const query = new URLSearchParams({ url, name });
  if (download) query.set("download", "1");
  return `/api/file?${query.toString()}`;
}

function safeTitle(title) {
  return (title || "media").replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 40) || "media";
}

// Keep batch downloads independent of the parser: updating #output must not
// abort a transfer. A single ZIP avoids browser blocking of multiple downloads.
const galleryLimit = 80 * 1024 * 1024;
const gallerySuffix = new Map([['image/jpeg','jpg'],['image/webp','webp'],['image/png','png'],
  ['image/gif','gif'],['image/avif','avif'],['image/bmp','bmp'],['image/heif','heif'],['image/heic','heic']]);
const galleryCrcTable = Uint32Array.from({length:256}, (_,v) => {
  for(let bit=0;bit<8;bit++)v=(v>>>1)^((v&1)?0xedb88320:0);
  return v>>>0;
});

// Store original media without recompression. Names are generated here from
// the ordinal and a known image type, never from a remote filename or path.
function galleryZip(entries) {
  const chunks=[],directory=[];
  let offset=0,dirSize=0;
  const now=new Date(),time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1;
  const date=(now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
  function record(length) {
    const view=new DataView(new ArrayBuffer(length));
    return {bytes:view.buffer,u16:(p,n)=>view.setUint16(p,n,true),u32:(p,n)=>view.setUint32(p,n,true)};
  }
  for(const item of entries){
    const name=new TextEncoder().encode(item.name);
    const head=record(30);
    head.u32(0,0x04034b50);head.u16(4,20);head.u16(6,0x800);
    head.u16(10,time);head.u16(12,date);head.u32(14,item.crc);
    head.u32(18,item.blob.size);head.u32(22,item.blob.size);head.u16(26,name.length);
    const cd=record(46);
    cd.u32(0,0x02014b50);cd.u16(4,20);
    new Uint8Array(cd.bytes).set(new Uint8Array(head.bytes,4),6);
    cd.u32(42,offset);
    chunks.push(head.bytes,name,item.blob);directory.push(cd.bytes,name);
    offset+=30+name.length+item.blob.size;dirSize+=46+name.length;
  }
  const end=record(22);
  end.u32(0,0x06054b50);end.u16(8,entries.length);end.u16(10,entries.length);
  end.u32(12,dirSize);end.u32(16,offset);
  return new Blob([...chunks,...directory,end.bytes],{type:'application/zip'});
}

async function getGalleryImage(item,remaining,parent) {
  const ctrl=new AbortController(),cancel=()=>ctrl.abort();
  parent.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,45000);
  try {
    const res=await fetch(mediaHref(item.url,'image'),{signal:ctrl.signal});
    const type=(res.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
    const ext=gallerySuffix.get(type);
    const expected=Number(res.headers.get('Content-Length'));
    if(res.status!==200||!ext||!res.body)throw Error(tr('素材下载失败'));
    if(expected>remaining)throw Error(tr('单批超过 80 MB，剩余图片请分批下载。'));
    const reader=res.body.getReader(),parts=[];
    let bytes=0,crc=-1;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.length;
      if(bytes>remaining)throw Error(tr('单批超过 80 MB，剩余图片请分批下载。'));
      parts.push(value);
      for(let i=0;i<value.length;i++)crc=galleryCrcTable[(crc^value[i])&255]^(crc>>>8);
    }
    if(!bytes||(expected&&bytes!==expected))throw Error(tr('素材下载失败'));
    return {name:String(item.n).padStart(2,'0')+'.'+ext,crc:(crc^-1)>>>0,blob:new Blob(parts,{type})};
  } finally {clearTimeout(timer);parent.removeEventListener('abort',cancel);ctrl.abort()}
}

function shareButton(label,action,style='sub') {
  const button=document.createElement('button');
  button.type='button';button.className=style;button.textContent=label;
  button.addEventListener('click',action);
  return button;
}

let activeGallery=null;
function galleryTransfer(title,items) {
  if(!items.length)return;
  if(activeGallery){
    activeGallery.group.open=true;
    activeGallery.row.scrollIntoView({block:'center'});
    activeGallery.hint.textContent='正在处理上一批，完成后可继续下载。';
    return;
  }
  let group=$('desktop-downloads');
  if(!group){
    group=document.createElement('details');group.id='desktop-downloads';
    const summary=document.createElement('summary');summary.textContent='图集下载记录';
    group.append(summary);$('app').querySelector('header.top').after(group);
  }
  group.open=true;
  const row=document.createElement('div'),desc=document.createElement('div');
  row.className='desk-download';desc.className='desk-progress';desc.setAttribute('role','status');
  const name=document.createElement('b'),hint=document.createElement('small');
  name.textContent=title;name.dataset.raw='';
  const state=document.createElement('div');
  desc.append(name,state,hint);
  const cancel=shareButton('取消下载',()=>ctrl.abort()),retry=shareButton('仅重试失败项',()=>{
    if(activeGallery)return;
    const pending=items.filter(i=>!sent.has(i.n));
    if(pending.length)run(pending);
  });
  const clear=shareButton('清除记录',()=>{row.remove();if(group.childElementCount===1)group.remove()},'quiet');
  row.append(desc,cancel,retry,clear);group.firstElementChild.after(row);
  // Keep unfinished entries available for retries, even after newer saves.
  for(const old of [...group.querySelectorAll('.desk-download[data-done]')].slice(9))old.remove();
  row.scrollIntoView({block:'nearest'});
  const sent=new Set();
  let ctrl;
  async function run(pending){
    activeGallery={group,row,hint};
    group.querySelectorAll('.desk-download button[data-retry]').forEach(b=>b.disabled=true);
    ctrl=new AbortController();cancel.hidden=false;clear.hidden=retry.hidden=true;
    hint.textContent='';
    const batch=[];
    let remaining=galleryLimit,error='';
    try{
      for(const [index,item] of pending.entries()){
        if(ctrl.signal.aborted)break;
        state.textContent=tr('下载中')+' '+(index+1)+' / '+pending.length;
        try{
          const file=await getGalleryImage(item,remaining,ctrl.signal);
          batch.push({...file,n:item.n});remaining-=file.blob.size;
        }catch(e){if(!ctrl.signal.aborted)error=e.name==='Error'?e.message:tr('素材下载失败')}
      }
      if(batch.length&&!ctrl.signal.aborted){
        const file=batch.length===1?batch[0].blob:galleryZip(batch);
        const suffix=batch.length===1?'-'+batch[0].name:'.zip';
        const href=URL.createObjectURL(file),a=document.createElement('a');
        a.download='Shwann-'+safeTitle(title).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'')+suffix;
        a.href=href;document.body.append(a);
        try{a.click();for(const image of batch)sent.add(image.n)}
        finally{a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000)}
      }
    }catch{error=tr('下载失败')}
    finally{
      const left=items.filter(i=>!sent.has(i.n));
      if(!left.length)row.dataset.done='';
      state.textContent=tr('已提交浏览器')+' '+sent.size+' / '+items.length+
        (left.length?' · '+tr('未完成')+' '+left.map(i=>'#'+i.n).join(', '):'');
      hint.textContent=ctrl.signal.aborted?tr('已取消。'):error||tr('请检查系统下载记录');
      cancel.hidden=true;clear.hidden=false;retry.hidden=!left.length;
      retry.textContent=ctrl.signal.aborted?'重试未完成项':'仅重试失败项';
      group.querySelectorAll('.desk-download button[data-retry]').forEach(b=>b.disabled=false);
      activeGallery=null;
    }
  }
  retry.dataset.retry='';run(items);
}

function showShareGallery(card,images,title) {
  const gallery=document.createElement('div'),bar=document.createElement('div');
  gallery.className='gallery desk-images';
  gallery.setAttribute('role','group');gallery.setAttribute('aria-label','按顺序打开原图，可用方向键切换');
  bar.className='desk-select';
  const count=document.createElement('span');count.setAttribute('role','status');
  const counter=document.createElement('span'),caption=document.createElement('span');
  caption.textContent='已选';count.append(caption,' ',counter);
  const all=shareButton('全选',()=>{
    const mark=chosen().length!==images.length;
    tiles.forEach(({check})=>check.checked=mark);refresh();
  },'quiet');
  const download=shareButton('下载所选',()=>galleryTransfer(title,chosen()),'primary');
  const items=images.map((url,i)=>({url,n:i+1}));
  const chosen=()=>items.filter((_,i)=>tiles[i].check.checked);
  let album=null;
  function refresh(){
    const n=chosen().length;
    counter.textContent=n+' / '+images.length;
    all.textContent=n===images.length?'取消全选':'全选';
    download.disabled=!n;
    download.textContent=n>1?'下载所选 ZIP':'下载所选';
    if(album&&!album.disabled)album.textContent=n?'所选放进相册':'整组放进相册';
  }
  const tiles=items.map(({url,n},i)=>{
    const tile=document.createElement('div'),label=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.setAttribute('aria-label',tr('选中此图')+' '+n);
    check.addEventListener('change',refresh);label.append(check);
    const open=shareButton('',()=>preview(i),'desk-open');
    open.setAttribute('aria-label',tr('查看大图')+' '+n);
    const img=document.createElement('img');
    img.loading='lazy';img.decoding='async';img.alt=title+' · '+n;
    img.src=mediaHref(url,'image-'+n+'.jpg');open.append(img);
    tile.append(open,label);gallery.append(tile);
    return {open,check};
  });
  function preview(i) {
    const original=tiles[i].open;
    const modal=document.createElement('dialog'),stage=document.createElement('div'),img=document.createElement('img');
    modal.className='desk-light';modal.setAttribute('aria-label',title);
    stage.className='desk-stage';
    const label=document.createElement('div');label.className='desk-caption';label.setAttribute('aria-live','polite');label.dataset.raw='';
    const dismiss=shareButton('×',()=>modal.close(),'flat');dismiss.setAttribute('aria-label','关闭');
    const prev=shareButton('上一张',()=>move(-1));
    const next=shareButton('下一张',()=>move(1));
    const choose=shareButton('',()=>{
      tiles[i].check.checked=!tiles[i].check.checked;refresh();paintChoice();
    });
    const save=shareButton('下载此图',()=>{modal.close();galleryTransfer(title,[items[i]])},'primary');
    const zoom=shareButton('查看原始尺寸',()=>magnify(!stage.classList.contains('natural')));
    function magnify(on){
      stage.classList.toggle('natural',on);zoom.textContent=on?'还原大小':'查看原始尺寸';
      stage.scrollTo(0,0);
    }
    function paintChoice(){
      const on=tiles[i].check.checked;
      choose.textContent=on?'取消选中':'选中此图';
      choose.setAttribute('aria-pressed',String(on));
    }
    const error=document.createElement('p');error.textContent='预览失败，可重新解析原帖。';
    img.onerror=()=>{img.hidden=true;error.hidden=false};
    function move(step){
      i=(i+step+items.length)%items.length;
      label.textContent=(i+1)+' / '+images.length+' · '+title;
      img.hidden=false;error.hidden=true;img.alt=label.textContent;
      img.src=tiles[i].open.firstChild.src;
      magnify(false);paintChoice();
    }
    if(images.length===1)prev.hidden=next.hidden=true;
    img.draggable=false;
    let swipe=null;
    stage.onpointerdown=e=>{swipe=stage.classList.contains('natural')?null:[e.clientX,e.clientY]};
    stage.onpointercancel=()=>swipe=null;
    stage.onpointerup=e=>{
      if(!swipe)return;
      const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1];swipe=null;
      if(Math.abs(dx)>48&&Math.abs(dx)>1.7*Math.abs(dy))move(dx<0?1:-1);
    };
    img.ondblclick=()=>zoom.click();
    const head=document.createElement('div'),controls=document.createElement('div');
    head.className='desk-controls';controls.className='desk-controls';
    head.append(label,dismiss);stage.append(img,error);
    controls.append(prev,next,zoom,choose,save);
    modal.append(head,stage,controls);document.body.append(modal);
    modal.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)&&!stage.classList.contains('natural')){
        e.preventDefault();e.stopPropagation();move(e.key==='ArrowRight'?1:-1);
      }
    };
    modal.onclose=()=>{modal.remove();if(original.isConnected)original.focus({preventScroll:true})};
    modal.onclick=e=>{if(e.target===modal)modal.close()};
    move(0);modal.showModal();
  }
  bar.append(count,all,download);card.append(bar,gallery);refresh();
  return {chosen,bind(btn){album=btn;refresh()}};
}

function sourcePost(data) {
  const raw=typeof data?.source_url==='string'?data.source_url:'';
  return raw&&shareLinks(raw)[0]===raw?raw:'';
}

function addPostActions(actions,data){
  const url=sourcePost(data);
  if(!url)return;
  const source=document.createElement('a');source.href=url;source.target='_blank';
  source.rel='noopener noreferrer';source.className='sub';source.textContent='查看原帖';actions.append(source);
  if(!window.ShwannCollect?.add)return;
  const collect=shareButton('收藏原帖',async()=>{
    if(collect.disabled)return;
    collect.disabled=true;collect.textContent='正在收藏…';
    try{
      const full=String(data.title||data.platform||new URL(url).hostname);
      const title=full.length<=600?full:full.slice(0,180)+'…';
      const note=[authorName(data.author),full===title?'':full].filter(Boolean).join('\n').slice(0,50000);
      const result=await window.ShwannCollect.add({title,url,kind:'link',tags:[data.platform].filter(Boolean),
        source:data.platform||new URL(url).hostname,note});
      collect.textContent=result?.restored?'已从回收站恢复':result?.duplicate?'已在万物收藏':'已加入万物收藏';
    }catch(e){
      collect.textContent='收藏原帖';setStatus(tr('无法收藏，请检查本机可用空间后重试。'),true);
    }finally{collect.disabled=false}
  });
  collect.classList.add('collect-post');actions.append(collect);
}

function failedPost(data){
  const card=document.createElement('article');card.className='share-card post-failed';
  const source=sourcePost(data);
  const heading=document.createElement('b');heading.textContent=data.title||(source?new URL(source).hostname:tr('解析失败'));
  const error=document.createElement('p');error.textContent=data.failure;error.setAttribute('role','status');
  const actions=document.createElement('div');actions.className='file-actions';
  card.append(heading,error,actions);
  if(!source)return card;
  const retry=shareButton('重新解析此条',async()=>{
    if(busy||retry.disabled)return;
    retry.disabled=true;retry.textContent='重新解析中…';
    const abort=new AbortController();
    activePostRetries.add(abort);
    try{
      const result=await requestParse(source,abort.signal);
      if(!card.isConnected||abort.signal.aborted)return;
      const replacement=buildShareCard(result);
      card.replaceWith(replacement);rememberPost(result);
      replacement.querySelector('button,a')?.focus({preventScroll:true});
      setStatus($('output').querySelector('.post-failed')?tr('请检查剩余未完成的链接。'):tr('解析完成。直链会过期，请马上下载。'));
    }catch(e){
      if(!abort.signal.aborted)error.textContent=e.message||tr('解析失败');
    }finally{
      activePostRetries.delete(abort);retry.disabled=false;retry.textContent='重新解析此条';syncAccount();
    }
  },'primary');
  actions.append(retry);addPostActions(actions,data);
  return card;
}
const activePostRetries=new Set();

function rememberPost(data) {
  return saveHistory("分享链接解析", data.title || "", [data.title || ""], [], {
    expiresAt: linkExpiry(),snapshot: linkSnapshot(data),
  });
}

function showParsed(data) {
  showParsedList([data]);
}

function showParsedList(list) {
  $("empty").hidden = true;
  const output = $("output");
  output.hidden = false;
  output.innerHTML = "";
  const cards = list.filter(Boolean);
  if (!cards.length) {
    output.innerHTML = `<div class="empty"><h2>${tr("没有拿到可下载的文件")}</h2><p>${tr("链接可能失效，或这条内容设了权限。重新从 App 里复制一次再试。")}</p></div>`;
    return;
  }
  cards.forEach((data) => output.append(buildShareCard(data)));
}

function buildShareCard(data) {
  if(data.failure)return failedPost(data);
  const videos = [];
  const seen = new Set();
  const pushVideo = (url) => {
    const full = absoluteMedia(url);
    if (!full || seen.has(full)) return;
    seen.add(full);
    videos.push(full);
  };
  pushVideo(data.video_url);
  for (const item of data.video_list || []) pushVideo(item.video_url || item.source_video_url);
  const images = [];
  for (const item of data.image_list || data.images || []) {
    const url = absoluteMedia(typeof item === "string" ? item : item?.url);
    if (url) images.push(url);
  }
  const cover = absoluteMedia(data.cover_url);
  const audio = absoluteMedia(data.audio_url);
  const title = data.title || tr("未命名");
  const who = authorName(data.author);
  const card = document.createElement("article");
  card.className = "share-card";
  const name = document.createElement("p");
  name.className = "file-name";
  name.textContent = title;
  const meta = document.createElement("p");
  meta.className = "file-meta";
  meta.textContent = [data.platform, who].filter(Boolean).join(" · ");
  card.append(name, meta);

  if (cover && videos.length) {
    const poster = document.createElement("img");
    poster.src = mediaHref(cover, "cover.jpg");
    poster.alt = title;
    poster.style.cssText = "width:100%;max-height:220px;object-fit:cover;border-radius:14px;margin-bottom:10px";
    card.append(poster);
  }

  videos.forEach((url, index) => {
    const frame = document.createElement("div");
    frame.className = "preview-frame";
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "none";
    video.src = mediaHref(url, `${safeTitle(title)}-${index + 1}.mp4`);
    if (cover) video.poster = mediaHref(cover, "cover.jpg");
    frame.append(video);
    const actions = document.createElement("div");
    actions.className = "file-actions";
    const download = document.createElement("a");
    download.className = "go";
    download.href = mediaHref(url, `${safeTitle(title)}-${index + 1}.mp4`, true);
    download.textContent = tr("下载视频");
    actions.append(download);
    addAudioDownload(actions, index === 0 ? audio : "", url, `${safeTitle(title)}-${index + 1}.mp3`);
    card.append(frame, actions);
  });

  if (audio && videos.length) {
    const audioNode = document.createElement("audio");
    audioNode.controls = true;
    audioNode.preload = "none";
    audioNode.src = mediaHref(audio, `${safeTitle(title)}.mp3`);
    card.append(audioNode);
  }

  let imageSelection;
  if (images.length) {
    imageSelection=showShareGallery(card,images,title);
  } else if (!videos.length && cover) {
    const frame = document.createElement("div");
    frame.className = "preview-frame";
    const img = document.createElement("img");
    img.src = mediaHref(cover, "cover.jpg");
    img.alt = title;
    frame.append(img);
    card.append(frame);
  }

  if (audio && !videos.length) {
    const audioNode = document.createElement("audio");
    audioNode.controls = true;
    audioNode.preload = "none";
    audioNode.src = mediaHref(audio, `${safeTitle(title)}.mp3`);
    card.append(audioNode);
  }

  const actions = document.createElement("div");
  actions.className = "file-actions";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "ghost";
  copy.textContent = tr("复制文案");
  copy.addEventListener("click", async () => {
    try{
      await navigator.clipboard.writeText(title);
      copy.textContent = tr("已复制");
    }catch{setStatus(tr("复制失败，请选中标题手动复制。"),true)}
  });
  addPostActions(actions,data);
  actions.append(copy);
  if (audio && !videos.length) addAudioDownload(actions, audio, "", `${safeTitle(title)}.mp3`);
  if (cover) {
    const coverLink = document.createElement("a");
    coverLink.className = "ghost";
    coverLink.href = mediaHref(cover, "cover.jpg", true);
    coverLink.textContent = tr("下载封面");
    actions.append(coverLink);
  }
  card.append(actions);
  const pairs = [];
  if (videos.length) {
    videos.forEach((url, index) => pairs.push([url, `${safeTitle(title)}-${index + 1}.mp4`]));
  } else if (images.length) {
    images.forEach((url, index) => pairs.push([url, `${safeTitle(title)}-${index + 1}.jpg`]));
  } else if (cover) {
    pairs.push([cover, "cover.jpg"]);
  }
  if (audio) pairs.push([audio, `${safeTitle(title)}.mp3`]);
  if (pairs.length) {
    const slot = document.createElement("div");
    card.append(slot);
    albumSaveBar(() => {
      const selected=imageSelection?.chosen();
      return selected?.length?selected.map(item=>[item.url,safeTitle(title)+'-'+item.n+'.jpg']):pairs;
    }, true).then((bar) => {
      slot.replaceWith(bar);
      const btn=bar.querySelector('button');
      if(btn&&imageSelection)imageSelection.bind(btn);
    }).catch(()=>{slot.textContent=lang==='en'?'Album unavailable':'暂时无法获取相册'});
  }

  if (!videos.length && !images.length && !cover && !audio) {
    const empty = document.createElement("p");
    empty.className = "file-meta";
    empty.textContent = tr("没有拿到可下载的文件");
    card.append(empty);
  }
  return card;
}

function shareLinks(text) {
  const normalized = text.replace(/\\([:./?&=_#%+~-])/g, "$1").replace(/&amp;/gi, "&").replace(/[\u200b\ufeff]/g, "");
  const pattern = /(?<![A-Za-z0-9_./@-])(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com\/[a-z0-9_./?=&%+#~!$*:@-]+/gi;
  return [...new Set([...normalized.matchAll(pattern)].map(m =>
    "https://" + m[0].replace(/^https?:\/\//i,"").replace(/[.!]+$/,"")
  ))];
}

function splitShares(text) {
  const links=shareLinks(text);
  return links.length ? links : [text];
}

function linkSnapshot(data) {
  const snapshot = JSON.stringify({
    source_url: sourcePost(data),
    title: data.title || "",
    platform: data.platform || "",
    author: data.author || "",
    video_url: data.video_url || "",
    cover_url: data.cover_url || "",
    audio_url: data.audio_url || "",
    image_list: data.image_list || data.images || [],
    video_list: data.video_list || [],
  });
  return snapshot.length <= 160000 ? snapshot : "";
}

function linkExpiry() {
  return new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
}

async function requestParse(text, signal) {
  const response = await fetch("/api/parse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  const payload = await response.json();
  if (!response.ok || payload.succ === false || (payload.code && payload.code !== 200)) {
    const message = payload.message || payload.msg || "解析失败";
    throw new Error(tr(message === "链接不可访问" ? "这条链接打不开。请从 App 里重新复制完整分享文案。" : message));
  }
  return {...payload.data,source_url:shareLinks(text)[0]||''};
}

async function parseLink() {
  if(busy)return;
  const text = $("link-text").value.trim();
  if (!text) {
    setStatus(tr("先粘贴分享链接。"), true);
    return;
  }
  const chunks = shareLinks(text);
  if(!chunks.length||chunks.length>10){
    setStatus(tr('请粘贴 1–10 条公开作品链接'),true);
    $('link-text').focus();return;
  }
  busy = new AbortController();
  $("go").disabled = true;
  $("cancel").hidden = false;
  startWait(chunks.length > 1 ? tr("小动物正在拆这些链接…") : tr("小动物正在拆这条链接…"));
  hideClipOffer();
  const results = [];
  const failures = [];
  try {
    for (let index = 0; index < chunks.length; index += 1) {
      if (chunks.length > 1) {
        setStatus(lang === "en"
          ? `Parsing ${index + 1} / ${chunks.length}`
          : `正在解析第 ${index + 1} / ${chunks.length} 条`);
      }
      try {
        const data = await requestParse(chunks[index], busy.signal);
        results.push(data);
        rememberPost(data);
      } catch (error) {
        if (error.name === "AbortError") throw error;
        failures.push((chunks.length>1 ? (lang==="en"?"#"+(index+1)+" ":"第 "+(index+1)+" 条 · ") : "") + (error.message || tr("解析失败")));
        results.push({source_url:chunks[index],failure:failures[failures.length-1]});
      }
    }
    stopWait(false);
    if (!results.length) throw new Error(failures[0] || tr("解析失败"));
    showParsedList(results);
    const success=results.length-failures.length;
    if (failures.length) setStatus((lang==="en" ? success+" succeeded, "+failures.length+" failed. " : "已解析 "+success+" 条，失败 "+failures.length+" 条。") + failures.slice(0,3).join("  "),true);
    else setStatus(chunks.length > 1
      ? tr(`解析完成 ${results.length} 条。直链大约两小时后失效。`)
      : tr("解析完成。直链会过期，请马上下载。"));
  } catch (error) {
    stopWait(!results.length);
    if (results.length) showParsedList(results);
    if (error.name === "AbortError") setStatus(tr("已取消。"));
    else if (!results.length) setStatus(tr(error.message || "解析失败。"), true);
  } finally {
    busy = null;
    $("go").disabled = false;
    $("cancel").hidden = true;
    syncAccount();
  }
}

let clipText = "";
let lastClip = "";

function hideClipOffer() {
  clipText = "";
  const offer = $("clip-offer");
  if (offer) offer.hidden = true;
}

function showClipOffer(text) {
  clipText = text;
  const count = splitShares(text).length;
  $("clip-offer-text").textContent = count > 1
    ? (lang === "en" ? `${count} share captions on the clipboard` : `剪贴板里有 ${count} 条分享文案`)
    : tr("剪贴板里有分享文案");
  $("clip-offer").hidden = false;
}

async function watchClipboard() {
  if (!account || $("workspace").hidden || kind !== "link" || busy || !navigator.clipboard?.readText) return;
  let text = "";
  try {
    text = (await navigator.clipboard.readText()).trim();
  } catch {
    return;
  }
  if (!shareLinks(text).length) return;
  if (text === lastClip || text === $("link-text").value.trim()) return;
  lastClip = text;
  showClipOffer(text);
}

async function saveHistory(tool, source, texts, files, extra = {}) {
  try {
    const body = new FormData();
    body.append("tool", tool || "处理");
    body.append("source", source || "");
    body.append("text", (texts || []).filter(Boolean).join("\n\n").slice(0, 20000));
    if (extra.expiresAt) body.append("expires_at", extra.expiresAt);
    if (extra.snapshot) body.append("snapshot", extra.snapshot);
    let remaining = 79_000_000;
    let partial = false;
    for (const item of files || []) {
      if (!item.blob || item.blob.size > Math.min(remaining, 40 * 1024 * 1024)) {
        partial = true;
        continue;
      }
      body.append("file", item.blob, item.filename || "result");
      remaining -= item.blob.size;
    }
    const response = await fetch("/api/history", { method: "POST", body });
    if (response.ok) {
      loadHistory();
      return partial ? "partial" : "complete";
    }
  } catch {
    /* 记录失败不影响这次结果 */
  }
  return "failed";
}

let historyItems = [];

function expiryText(iso) {
  if (!iso) return "";
  const left = Date.parse(iso) - Date.now();
  if (!Number.isFinite(left)) return "";
  if (left <= 0) return tr("直链已过期");
  const mins = Math.max(1, Math.round(left / 60000));
  if (mins < 60) return lang === "en" ? `${mins} min left` : `直链还剩 ${mins} 分钟`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (lang === "en") return rest ? `${hours}h ${rest}m left` : `${hours}h left`;
  return rest ? `直链还剩 ${hours} 小时 ${rest} 分钟` : `直链还剩 ${hours} 小时`;
}

async function loadHistory() {
  const box = $("history");
  if (!box) return;
  const response = await fetch("/api/history");
  if (!response.ok) return;
  const payload = await response.json();
  paintHistory(payload.items || []);
}

function updateHistoryTime(meta, item) {
    meta.className = "";
    const expiry = expiryText(item.expires_at);
    const left = item.expires_at ? Date.parse(item.expires_at) - Date.now() : NaN;
    if (left <= 0) meta.className = "history-dead";
    else if (left < 20 * 60 * 1000) meta.className = "history-soon";
    const bits = [item.created_at, item.tool, item.files.length ? `${item.files.length} 个文件` : "", expiry].filter(Boolean);
    meta.textContent = bits.join(" · ");
}

function paintHistory(items) {
  historyItems = items;
  const box = $("history");
  box.innerHTML = "";
  if (!items.length) {
    box.innerHTML = `<p class="history-empty">${tr("还没有生成记录")}</p>`;
    return;
  }
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "history-item";
    row.hidden = ![item.source,item.tool,item.text].join(" ").toLowerCase().includes($("history-search").value.trim().toLowerCase());
    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.source || item.tool || "处理";
    const meta = document.createElement("span");
    updateHistoryTime(meta, item);
    info.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "history-actions";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "ghost";
    open.textContent = tr("打开");
    open.addEventListener("click", () => openHistory(item));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost";
    remove.textContent = tr("删除这条");
    remove.addEventListener("click", () => deleteHistory(item.id));
    actions.append(open, remove);
    row.append(info, actions);
    box.append(row);
  });
}

async function openHistory(item) {
  if (!window.studio.go("link", "", true)) return;
  if (item.snapshot) {
    const left = item.expires_at ? Date.parse(item.expires_at) - Date.now() : 1;
    if (left <= 0) {
      $("empty").hidden = true;
      $("output").hidden = false;
      let previous;
      try{previous=JSON.parse(item.snapshot)}catch{}
      if(sourcePost(previous))showParsed({...previous,failure:tr('这条直链已经过期，请重新解析。')});
      else $("output").innerHTML = `<div class="empty"><h2>${tr("直链已过期")}</h2><p>${tr("这条直链已经过期，请重新解析。")}</p></div>`;
      $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    try {
      showParsed(JSON.parse(item.snapshot));
      $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    } catch {
      /* 旧记录没有卡片数据时，继续打开已保存的文件 */
    }
  }
  const files = [];
  for (const entry of item.files || []) {
    const response = await fetch(entry.url);
    if (!response.ok) continue;
    const blob = await response.blob();
    files.push({ blob, filename: entry.name, size: formatBytes(blob.size), type: blob.type });
  }
  showResult({ texts: item.text ? [item.text] : [], files });
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function deleteHistory(id) {
  const response = await fetch("/api/history/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (response.ok) loadHistory();
}

let coupleProfile = null;

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseDay(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function dayCount(since) {
  const start = parseDay(since);
  const today = startOfToday();
  if (!start || start > today) return null;
  return Math.round((today - start) / 86400000) + 1;
}

function nextAnnual(iso, today) {
  const start = parseDay(iso);
  if (!start) return null;
  const month = start.getMonth();
  const day = start.getDate();
  const clamp = (year) => {
    const dim = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(day, dim));
  };
  let target = clamp(today.getFullYear());
  if (target < today) target = clamp(today.getFullYear() + 1);
  return target;
}

function daysApart(target, today) {
  return Math.round((target - today) / 86400000);
}

function soonText(days) {
  if (days === 0) return tr("就是今天");
  return lang === "en" ? `${days} days left` : `还有 ${days} 天`;
}

function coupleStat(label, value) {
  const node = document.createElement("div");
  node.className = "couple-stat";
  const strong = document.createElement("strong");
  strong.textContent = value;
  const span = document.createElement("span");
  span.textContent = label;
  node.append(strong, span);
  return node;
}

function paintCoupleStats() {
  const host = $("couple-stats");
  if (!host) return;
  host.replaceChildren();
  const profile = coupleProfile;
  const days = profile ? dayCount(profile.since) : null;
  if (!profile || !profile.name_a || days == null) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = tr("先写下两个名字，和开始在一起的那一天。");
    host.append(empty);
    return;
  }
  const today = startOfToday();
  host.append(coupleStat(tr("在一起"), lang === "en" ? `Day ${days}` : `第 ${days} 天`));
  host.append(coupleStat(tr("一起的周数"), lang === "en" ? `${Math.floor(days / 7)} weeks` : `${Math.floor(days / 7)} 周`));
  const remainder = days % 100;
  const hundred = remainder === 0
    ? tr("就是今天")
    : (lang === "en"
      ? `${100 - remainder} days to day ${days + 100 - remainder}`
      : `还有 ${100 - remainder} 天，到第 ${days + 100 - remainder} 天`);
  host.append(coupleStat(tr("下一个整百天"), hundred));
  const anniversary = nextAnnual(profile.since, today);
  if (anniversary) host.append(coupleStat(tr("下一个周年"), soonText(daysApart(anniversary, today))));
  if (profile.birthday_a) {
    const next = nextAnnual(profile.birthday_a, today);
    if (next) host.append(coupleStat(tr("我的生日"), soonText(daysApart(next, today))));
  }
  if (profile.birthday_b) {
    const next = nextAnnual(profile.birthday_b, today);
    if (next) host.append(coupleStat(tr("TA 的生日"), soonText(daysApart(next, today))));
  }
  if (profile.plan_date) {
    const target = parseDay(profile.plan_date);
    if (target) {
      const left = daysApart(target, today);
      host.append(coupleStat(profile.plan_title || tr("下一件事"), left < 0 ? tr("这天已经过去") : soonText(left)));
    }
  }
}

function fillCoupleForm() {
  const profile = coupleProfile || {};
  $("couple-a").value = profile.name_a || "";
  $("couple-b").value = profile.name_b || "";
  $("couple-since").value = profile.since || "";
  $("couple-birth-a").value = profile.birthday_a || "";
  $("couple-birth-b").value = profile.birthday_b || "";
  $("couple-plan").value = profile.plan_title || "";
  $("couple-plan-date").value = profile.plan_date || "";
}

async function loadCouple() {
  const response = await fetch("/api/couple");
  if (!response.ok) return;
  const payload = await response.json();
  coupleProfile = payload.profile || null;
  if ($("couple-a")) fillCoupleForm();
  paintCoupleStats();
}

function paintAuth() {
  const register = authMode === "register";
  $("auth-title").textContent = register ? tr("注册") : tr("登录");
  $("auth-submit").textContent = register ? tr("注册") : tr("登录");
  $("auth-switch").textContent = register ? (lang === "en" ? "Already have an account? Log in" : "已有账号，去登录") : (lang === "en" ? "No account yet? Register" : "没有账号，去注册");
}

function showGate() {
  if (account && window.studio) { location.reload(); return; }
  account = null;
  $("gate").hidden = false;
  $("app").hidden = true;
}

function applyAccount(payload) {
  account = { user: payload.user, quota: payload.quota };
  display = {
    show_image: payload.settings.show_image,
    show_video: payload.settings.show_video,
    show_audio: payload.settings.show_audio,
    show_link: payload.settings.show_link,
    show_couple: payload.settings.show_couple !== false,
    show_code: payload.settings.show_code !== false,
    announcement: payload.settings.announcement || "",
  };
  $("gate").hidden = true;
  $("app").hidden = false;
  $("session").hidden = false;
  $("who").textContent = payload.user.name;
  $("admin-link").hidden = payload.user.role !== "admin";
  $("banner").hidden = !display.announcement;
  $("banner").textContent = display.announcement;
  paintQuota(payload.quota);
  renderKinds();
  renderTools();
  loadHistory();
  loadCouple();
  window.studio?.enter(account.user);
}

async function syncAccount() {
  const response = await fetch("/api/me");
  const payload = await response.json();
  if (!payload.user) {
    showGate();
    return;
  }
  applyAccount(payload);
}

const SPACE_TEMPLATES = [
  ["grid", "九宫格"],
  ["polaroid", "拍立得"],
  ["film", "胶片"],
  ["timeline", "时间轴"],
];
let spaceTemplate = "grid";
let spaceVisibility = "private";
let spaceAlbum = null;

function templateButtons(host, current, onPick) {
  host.replaceChildren();
  SPACE_TEMPLATES.forEach(([id, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool";
    button.classList.toggle("active", id === current);
    button.textContent = tr(label);
    button.addEventListener("click", () => onPick(id));
    host.append(button);
  });
}

function setWorkspace(open) {
  const box = $("workspace");
  if (box) box.hidden = !open;
  document.querySelector(".tool-scroll").hidden = !open;
  document.querySelector(".bench").hidden = !open;
}

function openSpace() {
  if ($("collage")) $("collage").hidden = true;
  setWorkspace(false);
  $("history-panel").hidden = true;
  document.querySelector("footer.note").hidden = true;
  $("space").hidden = false;
  paintCoverShortcuts();
  paintSpace();
}

function closeSpace() {
  $("space").hidden = true;
  setWorkspace(true);
  $("history-panel").hidden = false;
  document.querySelector("footer.note").hidden = false;
  paintCoverShortcuts();
  spaceAlbum = null;
  const compare = $("room-compare");
  if (compare) {
    compare.hidden = true;
    compare.replaceChildren();
  }
}

function paintSpaceChrome() {
  $("space-title").textContent = tr("相册");
  $("space-back").textContent = tr("返回工具");
  $("space-note").textContent = tr("公开的相册，登录的人都能看。私密的只有自己和管理员能看。单条不超过 80MB。模板只改变看法，随时可换。");
  $("space-create").querySelector(".go").textContent = tr("建相册");
  $("space-name").placeholder = lang === "en" ? "Album name, such as a trip" : "相册名字，比如旅行";
  document.querySelector(".space-upload .drop-title").textContent = tr("把照片或视频拖到这里，或点击选择");
  $("room-back").textContent = tr("全部相册");
  $("room-delete").textContent = tr("删除相册");
  $("open-space").textContent = tr("相册");
}

function paintSpace() {
  paintSpaceChrome();
  if (spaceAlbum) paintRoom();
  else loadAlbums();
}

function chooseSpaceTemplate(id) {
  spaceTemplate = id;
  templateButtons($("template-pick"), spaceTemplate, chooseSpaceTemplate);
}

function visibilityButtons(host, current, onPick) {
  host.replaceChildren();
  [["private", "私密"], ["public", "公开"]].forEach(([id, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool";
    button.classList.toggle("active", id === current);
    button.textContent = tr(label);
    button.addEventListener("click", () => onPick(id));
    host.append(button);
  });
}

function chooseSpaceVisibility(id) {
  spaceVisibility = id;
  visibilityButtons($("visibility-pick"), spaceVisibility, chooseSpaceVisibility);
}

let albumList = [];

function paintAlbumList() {
  const host = $("space-albums");
  if (!host) return;
  host.replaceChildren();
  const albums = albumList;
  if (!albums.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = tr("还没有相册。建一个，再放进照片或视频。");
    host.append(empty);
    return;
  }
  const admin = account && account.user.role === "admin";
  const groups = [
    [tr("我的相册"), albums.filter((album) => album.mine)],
    [tr("公开相册"), albums.filter((album) => !album.mine && album.visibility === "public")],
  ];
  if (admin) groups.push([tr("成员的私密相册"), albums.filter((album) => !album.mine && album.visibility !== "public")]);
  groups.forEach(([title, items]) => {
    if (!items.length) return;
    const group = document.createElement("div");
    group.className = "space-group";
    const heading = document.createElement("h3");
    heading.textContent = title;
    group.append(heading, albumCards(items));
    host.append(group);
  });
}

async function loadAlbums() {
  $("space-home").hidden = false;
  $("space-room").hidden = true;
  templateButtons($("template-pick"), spaceTemplate, chooseSpaceTemplate);
  visibilityButtons($("visibility-pick"), spaceVisibility, chooseSpaceVisibility);
  const response = await fetch("/api/albums");
  const payload = await response.json();
  albumList = payload.albums || [];
  paintAlbumList();
}

function albumCards(albums) {
  const list = document.createElement("div");
  list.className = "album-list";
  const labels = Object.fromEntries(SPACE_TEMPLATES);
  albums.forEach((album) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "album-card";
    if (album.cover) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = album.cover;
      card.append(img);
    } else {
      const blank = document.createElement("div");
      blank.className = "album-cover-empty";
      blank.textContent = tr(labels[album.template] || "九宫格");
      card.append(blank);
    }
    const caption = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = album.name;
    const meta = document.createElement("em");
    const visibility = tr(album.visibility === "public" ? "公开" : "私密");
    const count = lang === "en" ? `${album.count} items` : `${album.count} 张`;
    meta.textContent = album.mine
      ? `${visibility} · ${count} · ${tr(labels[album.template] || "九宫格")}`
      : `${album.owner} · ${visibility} · ${count}`;
    caption.append(title, meta);
    card.append(caption);
    card.addEventListener("click", () => openAlbum(album.id));
    list.append(card);
  });
  return list;
}

async function openAlbum(id) {
  const compare = $("room-compare");
  if (compare) {
    compare.hidden = true;
    compare.replaceChildren();
  }
  const response = await fetch(`/api/albums/items?id=${id}`);
  const payload = await response.json();
  if (!response.ok) {
    $("space-status").textContent = tr(payload.message || "相册不存在");
    return;
  }
  spaceAlbum = payload.album;
  spaceItems = payload.items;
  $("space-home").hidden = true;
  $("space-room").hidden = false;
  paintRoom();
}

let spaceItems = [];

function paintShareCode() {
  const box = $("room-share");
  box.replaceChildren();
  if (!spaceAlbum || spaceAlbum.mine === false) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  if ((spaceAlbum.visibility || "private") !== "public") {
    const hint = document.createElement("span");
    hint.className = "file-meta";
    hint.textContent = tr("设为公开后，可以生成一个不用登录的短码。");
    box.append(hint);
    return;
  }
  const make = document.createElement("button");
  make.type = "button";
  make.className = "ghost";
  make.textContent = tr("生成短码");
  make.addEventListener("click", async () => {
    const response = await fetch("/api/albums/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: spaceAlbum.id }),
    });
    const payload = await response.json();
    if (!response.ok) {
      $("space-status").textContent = tr(payload.message || "先把相册设为公开");
      return;
    }
    spaceAlbum.share_code = payload.code;
    paintShareCode();
  });
  box.append(make);
  if (!spaceAlbum.share_code) return;
  const path = `${location.origin}/s/${spaceAlbum.share_code}`;
  const text = document.createElement("span");
  text.className = "file-meta";
  text.textContent = path;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "ghost";
  copy.textContent = tr("复制短码");
  copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(path);
    copy.textContent = tr("已复制");
  });
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "ghost";
  clear.textContent = tr("取消短码");
  clear.addEventListener("click", async () => {
    await fetch("/api/albums/share/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: spaceAlbum.id }),
    });
    spaceAlbum.share_code = "";
    paintShareCode();
  });
  box.append(text, copy, clear);
}

const COLLAGE_LAYOUTS = [["one", "一张"], ["four", "四格"], ["nine", "九格"]];
let collageAlbums = [];
let collagePool = [];
let collagePick = [];
let collageAlbumId = 0;
let collageLayout = "nine";
let collageDrag = 0;
let collageMoved = false;
let collageBusy = false;
let collageResultUrl = "";

function openCollage() {
  if ($("space") && !$("space").hidden) {
    $("space").hidden = true;
    spaceAlbum = null;
  }
  setWorkspace(false);
  $("history-panel").hidden = true;
  document.querySelector("footer.note").hidden = true;
  $("collage").hidden = false;
  paintCoverShortcuts();
  paintCollage();
}

function closeCollage() {
  $("collage").hidden = true;
  setWorkspace(true);
  $("history-panel").hidden = false;
  document.querySelector("footer.note").hidden = false;
  paintCoverShortcuts();
}

function paintCollageChrome() {
  $("collage-title").textContent = tr("拼一下");
  $("collage-back").textContent = tr("返回工具");
  $("collage-note").textContent = tr("从自己的相册里选最多 9 张，拖动可以换顺序。同一批可以做成图片，或接成短片。");
  $("collage-recent").textContent = tr("用最近 9 张");
  $("collage-gap-label").textContent = `${tr("间距")} ${$("collage-gap").value}`;
  $("collage-save-label").textContent = tr("放进相册");
  $("collage-grid").textContent = tr("做成图片");
  $("collage-reel").textContent = tr("做成短片");
  $("memory-title").textContent = lang === "en" ? "Memory reel" : "回忆成片";
  $("memory-note").textContent = lang === "en" ? "Choose 3–9 photos, arrange them and add a line for a 9:16 video." : "选 3～9 张照片，排好顺序，把一句话做成 9:16 竖屏短片。";
  $("memory-caption-label").textContent = lang === "en" ? "Caption" : "写一句话";
  $("memory-caption").placeholder = lang === "en" ? "Save this moment" : "把今天收藏起来";
  $("memory-theme-label").textContent = lang === "en" ? "Template" : "短片模板";
  $("memory-theme").options[0].textContent = lang === "en" ? "Midnight Film" : "夜色胶片";
  $("memory-theme").options[1].textContent = lang === "en" ? "Pink Letter" : "粉色来信";
  $("collage-memory").textContent = lang === "en" ? "Generate vertical preview" : "生成竖屏预览";
  $("open-collage").textContent = tr("拼一下");
  const layouts = $("collage-layouts");
  layouts.replaceChildren();
  COLLAGE_LAYOUTS.forEach(([id, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool";
    button.classList.toggle("active", id === collageLayout);
    button.textContent = tr(label);
    button.addEventListener("click", () => {
      collageLayout = id;
      paintCollageChrome();
      paintCollagePreview();
    });
    layouts.append(button);
  });
}

function collageItem(id) {
  return collagePool.find((item) => item.id === id);
}

function paintCollageMedia(parent, item) {
  if (item.kind === "video") {
    const video = document.createElement("video");
    video.src = item.url;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    parent.append(video);
  } else {
    const img = document.createElement("img");
    img.src = item.url;
    img.alt = item.name || "";
    parent.append(img);
  }
}

function paintCollageAlbums() {
  const host = $("collage-albums");
  host.replaceChildren();
  const select = $("collage-album");
  const current = select.value;
  select.replaceChildren();
  const none = document.createElement("option");
  none.value = "";
  none.textContent = tr("只下载，不放进相册");
  select.append(none);
  collageAlbums.forEach((album) => {
    const option = document.createElement("option");
    option.value = String(album.id);
    option.textContent = album.name;
    select.append(option);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tool";
    button.classList.toggle("active", album.id === collageAlbumId);
    button.textContent = album.name;
    button.addEventListener("click", () => loadCollageAlbum(album.id));
    host.append(button);
  });
  if ([...select.options].some((option) => option.value === current)) select.value = current;
  $("collage-empty").hidden = collageAlbums.length > 0;
  $("collage-empty").textContent = tr("自己的相册里还没有照片。先去相册放几张。");
}

function paintCollageSources() {
  const host = $("collage-sources");
  host.replaceChildren();
  collagePool.filter((item) => item.album_id === collageAlbumId).forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "collage-source";
    button.setAttribute("aria-label", item.name || tr("照片"));
    const picked = collagePick.indexOf(item.id);
    button.classList.toggle("active", picked >= 0);
    paintCollageMedia(button, item);
    if (picked >= 0) {
      const badge = document.createElement("span");
      badge.className = "collage-badge";
      badge.textContent = String(picked + 1);
      button.append(badge);
    }
    button.addEventListener("click", () => toggleCollage(item.id));
    host.append(button);
  });
}

function paintCollageTray() {
  const host = $("collage-tray");
  host.replaceChildren();
  collagePick.forEach((id) => {
    const item = collageItem(id);
    if (!item) return;
    const tile = document.createElement("div");
    tile.className = "collage-picked";
    tile.dataset.id = String(id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "collage-cell";
    button.draggable = true;
    button.title = tr("点一下去掉。拖到别的格子上可以换顺序。");
    paintCollageMedia(button, item);
    button.addEventListener("dragstart", () => {
      collageDrag = id;
      collageMoved = false;
    });
    button.addEventListener("dragend", () => {
      collageDrag = 0;
    });
    button.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (!collageDrag || collageDrag === id) return;
      const from = collagePick.indexOf(collageDrag);
      const to = collagePick.indexOf(id);
      if (from < 0 || to < 0) return;
      collageMoved = true;
      collagePick.splice(from, 1);
      collagePick.splice(to, 0, collageDrag);
      const tray = $("collage-tray");
      const moving = tray.querySelector(`[data-id="${collageDrag}"]`);
      const target = tray.querySelector(`[data-id="${id}"]`);
      if (moving && target) {
        if (from < to) target.after(moving);
        else target.before(moving);
      }
      paintCollageSources();
      paintCollagePreview();
    });
    button.addEventListener("click", () => {
      if (collageMoved) {
        collageMoved = false;
        return;
      }
      toggleCollage(id);
    });
    const move = document.createElement("div");
    move.className = "collage-move";
    for (const [direction, icon, label] of [[-1, "←", "前移"], [1, "→", "后移"]]) {
      const step = document.createElement("button");
      step.type = "button";
      step.textContent = icon;
      step.setAttribute("aria-label", `${lang === "en" ? (direction < 0 ? "Move earlier" : "Move later") : label} ${item.name || ""}`);
      step.addEventListener("click", () => {
        const from = collagePick.indexOf(id);
        const to = from + direction;
        if (to < 0 || to >= collagePick.length) return;
        [collagePick[from], collagePick[to]] = [collagePick[to], collagePick[from]];
        paintCollageSources();
        paintCollageTray();
        paintCollagePreview();
        host.querySelector(`[data-id="${id}"] .collage-move button:nth-child(${direction < 0 ? 1 : 2})`)?.focus();
      });
      move.append(step);
    }
    tile.append(button, move);
    host.append(tile);
  });
}

function paintCollagePreview() {
  const host = $("collage-preview");
  const limit = collageLayout === "one" ? 1 : (collageLayout === "four" ? 4 : 9);
  const photos = collagePick.map(collageItem).filter((item) => item && item.kind === "image").slice(0, limit);
  host.className = `collage-preview ${collageLayout}`;
  host.style.gap = `${$("collage-gap").value}px`;
  host.style.padding = `${$("collage-gap").value}px`;
  host.replaceChildren();
  photos.forEach((item) => {
    const cell = document.createElement("div");
    cell.className = "collage-cell";
    paintCollageMedia(cell, item);
    host.append(cell);
  });
  const hasVideo = collagePick.some((id) => collageItem(id)?.kind === "video");
  if (hasVideo && !$("collage-status").textContent) $("collage-status").textContent = tr("视频只会进短片。");
}

function toggleCollage(id) {
  const index = collagePick.indexOf(id);
  if (index >= 0) collagePick.splice(index, 1);
  else if (collagePick.length >= 9) {
    $("collage-status").textContent = tr("最多 9 张。");
    return;
  } else {
    collagePick.push(id);
    $("collage-status").textContent = collageItem(id)?.kind === "video" ? tr("视频只会进短片。") : "";
  }
  paintCollageSources();
  paintCollageTray();
  paintCollagePreview();
}

async function loadCollageAlbum(id) {
  collageAlbumId = id;
  const response = await fetch(`/api/albums/items?id=${id}`);
  const payload = await response.json().catch(() => ({}));
  collagePool = collagePool.filter((item) => item.album_id !== id);
  (payload.items || []).filter((item) => item.kind === "image" || item.kind === "video").forEach((item) => {
    collagePool.push({ ...item, album_id: id });
  });
  paintCollageAlbums();
  paintCollageSources();
}

async function paintCollage() {
  paintCollageChrome();
  const response = await fetch("/api/albums");
  const payload = await response.json().catch(() => ({}));
  collageAlbums = (payload.albums || []).filter((album) => album.mine);
  paintCollageAlbums();
  paintCollageTray();
  paintCollagePreview();
  if (collageAlbums.length) await loadCollageAlbum(collageAlbumId || collageAlbums[0].id);
}

async function useRecentCollage() {
  const response = await fetch("/api/collage");
  const payload = await response.json().catch(() => ({}));
  const items = payload.items || [];
  items.forEach((item) => {
    if (!collagePool.some((have) => have.id === item.id)) collagePool.push(item);
  });
  collagePick = items.map((item) => item.id).slice(0, 9);
  if (!collagePick.length) $("collage-status").textContent = tr("自己的相册里还没有照片。先去相册放几张。");
  else $("collage-status").textContent = "";
  paintCollageSources();
  paintCollageTray();
  paintCollagePreview();
}

async function runCollage(mode) {
  if (collageBusy) return;
  const memory = mode === "memory";
  if (memory && (collagePick.length < 3 || collagePick.some((id) => collageItem(id)?.kind !== "image"))) {
    $("collage-status").textContent = lang === "en" ? "Choose 3–9 photos and remove any videos." : "请选 3～9 张照片，并移除视频。";
    return;
  }
  if (!collagePick.length) {
    $("collage-status").textContent = tr("先从相册里选照片。");
    return;
  }
  collageBusy = true;
  $("collage-grid").disabled = true;
  $("collage-reel").disabled = true;
  $("collage-memory").disabled = true;
  $("collage-status").textContent = memory ? (lang === "en" ? "Generating preview…" : "正在生成回忆短片…") : tr("正在拼…");
  try {
    const response = await fetch("/api/collage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        ids: collagePick.slice(0, 9),
        layout: collageLayout,
        gap: Number($("collage-gap").value),
        album_id: Number($("collage-album").value || 0),
        theme: memory ? $("memory-theme").value : undefined,
        caption: memory ? $("memory-caption").value : undefined,
      }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      $("collage-status").textContent = tr(payload.message || "短片没有做成");
      return;
    }
    const blob = await response.blob();
    if (collageResultUrl) URL.revokeObjectURL(collageResultUrl);
    collageResultUrl = URL.createObjectURL(blob);
    const box = $("collage-result");
    box.replaceChildren();
    box.classList.toggle("memory-result", memory);
    if (mode === "reel" || memory) {
      const video = document.createElement("video");
      video.src = collageResultUrl;
      video.controls = true;
      video.playsInline = true;
      box.append(video);
    } else {
      const img = document.createElement("img");
      img.src = collageResultUrl;
      img.alt = tr("拼一下");
      box.append(img);
    }
    const link = document.createElement("a");
    link.className = "go";
    link.href = collageResultUrl;
    link.download = memory ? "回忆成片.mp4" : mode === "reel" ? "短片.mp4" : "拼图.jpg";
    link.textContent = memory ? (lang === "en" ? "Download vertical MP4" : "下载竖屏 MP4") : tr("下载");
    box.append(link);
    $("collage-status").textContent = response.headers.get("X-Album-Item") ? tr("已放进相册。") : tr("做好了，可以下载。");
    if (memory && !$("collage").hidden) box.scrollIntoView({ block: "nearest" });
  } catch {
    $("collage-status").textContent = tr("网络中断了，请再试一次。");
  } finally {
    collageBusy = false;
    $("collage-grid").disabled = false;
    $("collage-reel").disabled = false;
    $("collage-memory").disabled = false;
  }
}

function paintRoom() {
  if (!spaceAlbum) return;
  const mine = spaceAlbum.mine !== false;
  $("room-title").textContent = mine ? spaceAlbum.name : `${spaceAlbum.owner} · ${spaceAlbum.name}`;
  $("space-status").textContent = mine ? "" : tr("只读");
  $("room-delete").hidden = !mine;
  document.querySelector(".space-upload").hidden = !mine;
  $("room-templates").hidden = !mine;
  $("room-visibility").hidden = !mine;
  paintShareCode();
  if (mine) {
    visibilityButtons($("room-visibility"), spaceAlbum.visibility || "private", async (id) => {
      spaceAlbum.visibility = id;
      if (id !== "public") spaceAlbum.share_code = "";
      await fetch("/api/albums/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: spaceAlbum.id, name: spaceAlbum.name, template: spaceAlbum.template, visibility: id }),
      });
      paintRoom();
    });
    templateButtons($("room-templates"), spaceAlbum.template, async (id) => {
      spaceAlbum.template = id;
      await fetch("/api/albums/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: spaceAlbum.id,
          name: spaceAlbum.name,
          template: id,
          visibility: spaceAlbum.visibility || "private",
        }),
      });
      paintRoom();
    });
  }
  const stage = $("space-stage");
  stage.className = `space-${spaceAlbum.template}`;
  stage.replaceChildren();
  if (!spaceItems.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = tr("这个相册还是空的。");
    stage.append(empty);
    return;
  }
  spaceItems.forEach((item) => {
    const frame = document.createElement("div");
    frame.className = "frame";
    const media = document.createElement(item.kind === "video" ? "video" : item.kind === "audio" ? "audio" : "img");
    media.src = item.url;
    if (item.kind === "video" || item.kind === "audio") {
      media.controls = true;
      media.playsInline = true;
    } else {
      media.alt = item.name;
    }
    frame.append(media);
    if (spaceAlbum.template === "polaroid" || spaceAlbum.template === "timeline") {
      const caption = document.createElement("p");
      caption.textContent = item.created_at.slice(0, 16);
      frame.append(caption);
    }
    if (mine && (item.kind === "image" || item.kind === "video")) {
      const enhance = document.createElement("button");
      enhance.type = "button";
      enhance.className = "ghost frame-enhance";
      enhance.textContent = tr("增强画质");
      enhance.addEventListener("click", () => askAlbumEnhance(item));
      frame.append(enhance);
    }
    if (mine) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost frame-remove";
      remove.textContent = tr("删掉");
      remove.addEventListener("click", async () => {
        await fetch("/api/albums/item/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        });
        openAlbum(spaceAlbum.id);
      });
      frame.append(remove);
    }
    stage.append(frame);
  });
}

async function uploadAlbumFiles(files) {
  if (!spaceAlbum || !files || !files.length) return;
  $("space-status").textContent = "";
  for (const file of files) {
    if (file.size > 80 * 1024 * 1024) {
      $("space-status").textContent = tr("单条不超过 80MB");
      continue;
    }
    const body = new FormData();
    body.append("album_id", String(spaceAlbum.id));
    body.append("file", file, file.name);
    const response = await fetch("/api/albums/upload", { method: "POST", body });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      $("space-status").textContent = tr(payload.message || "请上传照片或视频");
    }
  }
  $("space-file").value = "";
  openAlbum(spaceAlbum.id);
}

async function boot() {
  applyLanguage();
  bind();
  const response = await fetch("/api/me");
  const payload = await response.json();
  if (payload.user) applyAccount(payload);
  else showGate();
}

import {createStudio,cueTime} from "./studio.js";
window.studio=createStudio({
  current:()=>({account,display,busy,kind}),
  tools:()=>TOOLS.filter(t=>display["show_"+t.kind]!==false),
  showTool(next,id){
    if (id) toolId=id;
    showKind(next);
  },
  showAlbum:openSpace,showCollage:openCollage,
  setWorkspace,setFile,loadHistory,
  loadAssets:myAlbums,upload:uploadFilesToAlbum,openAlbum,
  history:()=>historyItems, paintHistory,parseLink,shareLinks
});
boot();
