# Shwann 小帅子

**把喜欢的，留在手边。** 整理照片和视频，边读边摘录，把书摘和画面放上同一张灵感画布。

[产品官网](https://shwann.neighborlyhatch10.chatgpt.site/) · [在线工作台](https://shwann.neighborlyhatch10.chatgpt.site/app#start) · [灵感画布](https://shwann.neighborlyhatch10.chatgpt.site/app#canvas) · [部署说明](docs/deployment.md) · [MIT 许可](LICENSE)

[![Shwann 小帅子 2.4.7 · 把喜欢的，留在手边。紫色文件夹里装着书、日落视频、海浪照片和创作笔。](client/Shwann-2.4-wide.jpg)](docs/media/Shwann-2.4-wide.png)

<!-- downloads:start -->
<p align="center"><strong>下载最新版 · v2.4.6</strong>　GitHub 下载无需邀请码</p>

<p align="center">
  <a href="https://github.com/Shwann04/Shwann/releases/download/v2.4.6/Shwann-2.4.6-Setup-x64.exe"><img src="docs/download/windows.svg" alt="下载 Windows x64 安装包（EXE）" width="158" height="51"></a>
  <a href="https://github.com/Shwann04/Shwann/releases/download/v2.4.6/Shwann-2.4.6-Android.apk"><img src="docs/download/android.svg" alt="下载安卓安装包（APK）" width="158" height="51"></a>
  <a href="https://github.com/Shwann04/Shwann/releases/download/v2.4.6/Shwann-2.4.6-macOS-Universal.dmg"><img src="docs/download/macos.svg" alt="下载 macOS 通用安装包（DMG 测试版）" width="158" height="51"></a>
</p>

<p align="center">
  <a href="https://shwann.neighborlyhatch10.chatgpt.site/app#start"><img src="docs/download/ios.svg" alt="iPhone / iPad 打开网页版" width="158" height="51"></a>
  <a href="https://shwann.neighborlyhatch10.chatgpt.site/app#start"><img src="docs/download/harmony.svg" alt="鸿蒙设备打开网页版" width="158" height="51"></a>
  <a href="https://github.com/Shwann04/Shwann/releases/download/v2.4.6/Shwann-2.4.6-Offline.html"><img src="docs/download/offline.svg" alt="下载离线网页版（HTML）" width="158" height="51"></a>
</p>

<p align="center"><a href="https://github.com/Shwann04/Shwann/releases/latest">版本说明</a>　·　<a href="#安装与使用">安装说明</a>　·　<a href="https://github.com/Shwann04/Shwann/releases/download/v2.4.6/SHA256SUMS.txt">SHA-256 校验</a></p>
<!-- downloads:end -->

iPhone、iPad 和鸿蒙设备可把网页版添加到主屏幕。离线 HTML 用浏览器打开，适合处理本机文件。官网的部分在线功能需要邀请码。

## 2.4.7 万物收藏与智能搜索

在手机或电脑上打开「万物收藏」，把网页、笔记、照片和影音素材放在一起。试试输入 `海边 日落 #旅行`，用关键词和标签找回一张照片，再把它送入灵感画布。

- 粘贴链接、文案或导入文件即可收藏。解析结果、书摘、画布和 AI 历史也能放进收藏，保留来源方便回看。
- 在工作台查找关键词、标签或来源。电脑可按 `Ctrl+K`。筛选图片后，可在本机查找相似画面，确认后再决定如何整理。
- 手机从首页打开下载任务，换一条链接后仍可查看当前会话的任务。图集支持滑动、缩放、选图和失败重试。
- 收藏保存在当前设备。换机前从「万物收藏 → 收藏管理」单独导出，再在另一端导入。备份为明文，请妥善保存。单个附件最多 80 MB，单份备份上限 32 MB。大附件可在详情中另存，通用文件以 `.bin` 保存，确认来源可信后可恢复原名。

## 紫蓝工作台

在首页粘贴抖音、小红书、快手公开分享链接，一次最多 10 条。解析无需填写 API Key，优先使用平台公开提供的原图和正常播放源。画面本身的文字和标识可能保留，部分作品受平台访问限制。请只保存已获授权的内容。

从「最近项目」回到画布、书架或 AI 创作，点星标置顶常用模板。手机支持系统分享和直接下载。Windows 客户端新增[智能采集](docs/harvest.md)，可以预览网页内容、导出结果，把摘录送到书架和画布。

## 创作亮点

- **影视空间** 支持视频预览、七帧采样、手动截帧和海报排版。抖音预览与下载优先使用同一作品的普通播放源，跳过明确带平台水印的地址。旧文件请重新解析下载，原画面内的署名、字幕和标志会保留。
- **沉浸书房** 可将摘录加入画布，也可以准备本章的插画提示词。朗读依赖本机语音。
- **灵感画布** 支持 18 层文字、图片和视频，提供四种画幅、拖动、双指缩放、旋转和撤销重做。可导出 PNG 或可继续编辑的 `.shwann.json` 文件，视频仅保留静帧。
- **记忆星球** 通过星图和时间线整理本机画布、书签、卡片和 AI 历史。
- **AI 伙伴** 在本机结合画面偏好与最近的阅读或创作内容生成建议。联网推理仍需逐次确认。

## AI 创作中心

安卓、Windows、macOS 和[网页版](https://shwann.neighborlyhatch10.chatgpt.site/app#ai)现在都能在「创意」中使用 AI 生图、提示词优化和图片反推。打开提示词画廊可直接带入文字，生成结果能下载或继续做成卡片。本机创作历史保留最近 30 条，随工作区备份导出，请保管好明文备份。

在线 AI 由设备直连 Hugging Face Spaces，无需填写 API Key 或连接另一台电脑。每次确认后才向所示第三方发送提示词和参数，图片反推发送缩小的图片及描述指令。第三方可能保存请求或生成文件，请勿提交私密内容。使用受服务可用性、网络和免费额度限制，优化可能输出英文，反推描述需自行核对。独立离线 HTML 提供模板、画面色彩分析和历史管理。另有可选的[本地模型工作站](local-ai/README.md)。


电脑使用侧栏，手机使用底部导航。按 Ctrl + K 或点击搜索可查找工具、图书和卡片。选中书中文字即可摘录成卡，支持多行排版、撤销、重做和导出。拼图与短片重排照片时保留设置。

联网工作台会检查更新，也可在「我的」手动检查。发现新版本后，网页提示刷新，原生应用提供下载入口。请先导出尚未保存的媒体作品。离线 HTML 需另行下载新版。

## 从 2.4 系列升级

保留原安装和浏览器站点数据。升级前在「我的」导出备份，原素材库另行保存。新版能读取 2.4 的书架、草稿和备份文件。两端合并相同版本的书籍时，保留本机阅读进度，补入另一端的书签。换设备仍需手动导出和合并。

## 五个入口

- **[影视](https://shwann.neighborlyhatch10.chatgpt.site/app#start)** 保留创作工坊和公开作品解析。抖音图集优先保存已预览的版本，不主动改用单独的下载图。不会擦除画面里已有的作者署名。
- **[书籍](https://shwann.neighborlyhatch10.chatgpt.site/app#books)** 在本机导入 20 MB 以内的 TXT 或未加密 EPUB 正文。可加书签、搜索正文、调节行距、切换夜读和续读。左右滑动或用方向键切换章节。有匹配本机语音的浏览器可朗读。相同书名及作者的新版本若完整保留原章节，可追加新章。
- **[创意](https://shwann.neighborlyhatch10.chatgpt.site/app#create)** 用提示词生成图片，也可以写一段感想，选照片或风景配色，导出 4∶5、1∶1、9∶16 或 16∶9 PNG。切换作品时，未完成的编辑会保留在草稿箱。
- **[收藏](https://shwann.neighborlyhatch10.chatgpt.site/app#saved)** 搜索作品和书签，继续编辑或导出。误删的卡片和草稿可在回收站恢复，清空后无法撤销。原素材库仍可独立使用。
- **[我的](https://shwann.neighborlyhatch10.chatgpt.site/app#me)** 查看保存状态、草稿数和备份日期，调整阅读偏好，导出或合并本地书架、书签和卡片。回收站不计入备份。备份是明文 JSON，需妥善保管。设备之间手动迁移，影视素材另行保存。

链接导入仅适配指定书源。[Project Gutenberg《紅樓夢》](https://www.gutenberg.org/ebooks/24264) 可通过书籍入口请求公开文本，保留版本说明。上游不可用时，可在原站下载 TXT 再本地导入。《剑来》《斗破苍穹》提供正版站点入口，不提供付费章节解锁。离线 HTML 版请使用本地文件。

## 先用一段视频做个 GIF

1. 打开[制作 GIF](https://shwann.neighborlyhatch10.chatgpt.site/app#gif)，从设备选择一段视频。
2. 选好起止时间，截取不超过 10 秒的片段。需要字幕时，在相应位置暂停并添加文字。
3. 点击 **生成动图**，预览后把结果保存到设备。导出期间请保持页面在前台。

这几个步骤都在本机完成，无需邀请码。首次加载网页需要联网。音视频格式和导出速度取决于设备与浏览器。

> **官网打不开？** 如果看到 HTTP 403 或拦截页，页面可能还没加载到输入邀请码的步骤。可按下方的[本地运行](#本地运行)说明启动工作台，或生成离线 HTML 处理本机素材。

## 工作台能做什么

| 想做的事 | 使用方式 |
| --- | --- |
| 整理照片和视频 | 导入文件，建立相册，在素材库里查看和收藏作品。 |
| 处理图片 | 调整尺寸、转换格式，或把多张图拼成网格、横排或长图。 |
| 剪辑视频和提取音频 | 截取片段、添加字幕、制作 GIF。浏览器能够解码时可提取 WAV 音频。 |
| 制作回忆短片 | 选择照片，调整顺序，预览后导出短片。 |
| 预览公开作品 | 粘贴抖音、快手或小红书的分享文案。平台限制访问时可打开原链接，或导入已经保存的文件。 |

**素材保存在当前设备。** 网页版使用浏览器的 IndexedDB。更换设备、清除站点数据或卸载应用前，请先导出重要作品。云端解析会把提交的分享链接发送给服务端，请只处理自己拥有或获准使用的内容。

## 安装与使用

| 设备 | 安装步骤 |
| --- | --- |
| Windows 10 / 11 x64 | 运行 EXE，选择安装目录。首次启动时设置本地管理员密码。 |
| 安卓 10 及以上 | 用系统浏览器下载 APK，再用系统安装器打开。可独立运行。 |
| macOS 11 及以上（测试版） | 打开 DMG，把 Shwann 拖入「应用程序」。同一个安装包支持 Apple 芯片和 Intel。 |
| iPhone / iPad | 用 Safari 打开[工作台](https://shwann.neighborlyhatch10.chatgpt.site/app#start)，选择「分享 → 添加到主屏幕」。 |
| 鸿蒙 HarmonyOS | 用系统浏览器打开[工作台](https://shwann.neighborlyhatch10.chatgpt.site/app#start)，按菜单提示添加到桌面。 |
| 离线 HTML | 保存 HTML 文件，用浏览器打开。升级时重新下载，重要作品请先导出。 |

**下载提示**　可在[最新正式版](https://github.com/Shwann04/Shwann/releases/latest)找到安装包和同版 `SHA256SUMS.txt`，核对文件的 SHA-256。Windows 安装包尚未做发布者签名。macOS 测试版未经 Apple 公证，尚未在 Mac 真机验证启动。遇到系统拦截时可使用网页版。

[官网](https://shwann.neighborlyhatch10.chatgpt.site/#downloads)的在线 AI、云端解析和下载按站点设置验证邀请码。云端解析无需自行配置第三方 API Key。解析结果取决于原平台的访问条件。

## 本地运行

仓库包含网页工作台、管理界面、Cloudflare Worker 以及 Windows、Android、macOS 客户端源码。以下步骤运行网页版，桌面和手机端请参阅[客户端构建说明](docs/native.md)。

使用 **Node.js 24**，在仓库根目录运行以下命令。基础构建和预览使用 Node.js 内置模块，无需安装 npm 依赖。

```sh
node scripts/build.mjs
node scripts/validate-artifact.mjs
node scripts/dev.mjs
```

打开 [本地首页](http://127.0.0.1:18222/) 或 [本地创作工坊](http://127.0.0.1:18222/app#studio)。按 `Ctrl+C` 停止服务。修改前端或 Worker 后重新构建并重启预览。

- **构建输入**　脚本会读取 `.openai/hosting.json` 和 `release-files/` 中的 APK，并校验安装包大小和 SHA-256。如果提示 `Android manifest mismatch`，请核对 APK 和 `releases.json` 是否来自同一版本。
- **本地预览**　服务端使用临时 SQLite 数据库，重启后重置。可直接体验本地创作，线上邀请码不适用于本地预览。
- **离线工具**　构建完成后执行 `node scripts/offline-phone.mjs`，生成可单独打开的 `dist/phone.html`。离线页适合处理本机文件，链接解析需要联网。

### 运行测试

先完成构建，再在仓库根目录逐条执行。测试使用本地样例和模拟存储，不需要真实邀请码。

```sh
node scripts/test.mjs
node scripts/install-test.mjs
node scripts/home-test.mjs
node scripts/android-test.mjs
node scripts/security-test.mjs
```

这些测试覆盖链接解析、下载、设备识别、首页、安卓网络异常和访问控制。真实平台的可用性需要另行验证。

本地服务运行时，可用装有 Playwright 和 Microsoft Edge 的测试环境执行 `python scripts/hub-test.py` 和 `python scripts/upgrade-test.py`，检查多端界面、2.4 数据升级、书签合并、四种卡片画幅、回收站和存储写入失败后的重试。

在仓库根目录运行 `node scripts/build.mjs` 和 `node scripts/preview246.mjs` 后，可在本机访问 [灵感画布](http://127.0.0.1:18245/app#canvas)。体验服务器只监听回环地址，使用独立的临时数据库，不要求邀请码。预览中的电脑端下载需要同级目录保存对应的打包产物。请勿把本地体验服务器暴露到公网。

运行 `python scripts/canvas-test.py` 前设置环境变量 `SHWANN_CANVAS_URL=http://127.0.0.1:18245/app`，准备 Python Playwright、Edge、WebKit 和 FFmpeg。

### 代码导航

| 目录 | 内容 |
| --- | --- |
| [client/](client/) | 首页、工作台、创作工具、素材库、管理界面和离线缓存 |
| [docs/media/](docs/media/) | 2.4 高清宣传图与透明插画。往期资料见 [2.3 版产品介绍书](client/Shwann-2.3.pdf) |
| [worker/](worker/) | 请求路由、公开链接解析、安装包分发和权限校验 |
| [drizzle/](drizzle/) | D1 数据库迁移 |
| [scripts/](scripts/) | 构建、本地预览、离线打包和自动化测试 |
| [desktop/](desktop/) | Windows 本地工作台与 Python 服务 |
| [native/](native/) | Android、macOS 原生入口、Windows 桌面程序及安装向导 |

自行部署前请阅读[部署与维护说明](docs/deployment.md)，配置自己的数据库、对象存储和访问凭据。

**2.4 高清素材**　[横版封面](docs/media/Shwann-2.4-wide.png) · [竖版海报](docs/media/Shwann-2.4-poster.png) · [透明插画](docs/media/Shwann-2.4-cover.png)

## 反馈与许可

提交 Issue 时请附上设备型号、系统和浏览器版本、复现步骤、预期结果及实际表现。请先遮住邀请码、登录信息、私人素材和分享链接中的令牌。

Shwann 自有源码采用 [MIT License](LICENSE)，版权归 [Shwann04](https://github.com/Shwann04) 所有。第三方组件按[各自的许可证](THIRD_PARTY_NOTICES.md)分发。软件许可不授予第三方作品的使用权。
