# Shwann 2.4.7 Windows 智能采集

需要 Windows x64 和可用的 Microsoft Edge WebView2 Runtime。无需手动安装 Python、Node、浏览器、模型或填写密钥。正式升级前先用原程序的 Backup.bat 备份工作台。仅在客户端内登录后，左侧工作区显示「智能采集」。

## 第一次使用

在「智能采集 → 新建采集」粘贴公开网页地址，点「开始采集」或按 Ctrl + Enter。可直接试用 quotes.toscrape.com/js/ 。省略协议的普通域名会自动补全 HTTPS，粘贴多行可从单页自动切换到批量。只有点击试采、开始或执行定时任务才会联网读取网页。试采和正式采集都无需先保存 HTML。

网络优先使用系统解析。若系统只给出 198.18.0.0/15 范围内的代理临时地址，程序通过 Cloudflare 的 HTTPS 加密解析服务核对域名的 IPv4 和 IPv6 记录。该服务会收到请求来源和待解析的域名，不接收网页路径、查询参数、正文或 Shwann 登录信息。结果仅在本机进程中缓存，最长 60 秒。可在「采集设置」清理。程序不会更改系统 DNS、代理或证书设置。请仅使用可公开查询的域名。

网络错误时先检查网址和网络，稍后在任务中心重试失败页。若解析服务不可达、网站证书异常或域名指向内网，采集器会停止该请求。跳转超出范围时，请核对浏览器最终公开地址后再粘贴。已有的本地 HTML 仍可离线导入，仅提取文件里的静态内容。

1. 打开「采集设置」，检查引擎、浏览器文件、剩余空间和保存位置。默认位置为当前用户的文档下的 Shwann\智能采集。在「选择默认目录」中可以指定本机新建的 Shwann-采集资料 文件夹。共享与同步盘可能被其他人读取，同一 Windows 用户下应用账号隔离不能替代磁盘权限。
2. 选择文章、图片、表格或链接模板，输入已获授权的公开网址，点击「试采一页」。预览不会入库。需要本地图片时同时勾选「图片」和下载原件。单个附件上限为 20 MB。文档请自行检查后打开，软件不自动运行附件。
3. 批量采集可粘贴多行或导入 UTF-8 TXT、无宏 XLSX。工作表按 A、B、C 选择网址列，公式会标为无效。多页模式可设置下一页选择器、深度、页数、滚动和同站跟随。遵守 robots.txt，同一站点限制速度。网站要求登录、验证、拒绝访问或无法核实公开地址时会停止。
4. 练习列表可展开「高级设置」，点击「填入名言列表示例规则」，试采 https://quotes.toscrape.com/ 或 https://quotes.toscrape.com/js/ 。容器 .quote，作者 .author，文本 .text，字段属性 text。XPath 可用 .//small 。详情链接填 a.detail，详情字段需勾选详情页提取，使用多页或自定义且留出深度与页数。规则只能指定选择器，不能执行用户脚本。
5. 点击「开始采集」，到任务中心看进度和日志，按需暂停、继续、重试失败页、复制规则。暂停允许正在处理的页面完成，停止保留已保存内容。正常退出时未完成任务会标记中断，下次手动继续。定时需保持桌面程序或托盘运行，错过后手动补跑。
6. 每次运行在账号目录下新建时间、任务名、短编号目录。文章为 Markdown，网页为安全文本 HTML，视频默认仅保存元信息。采集结果.json 是可读资源清单，额外导出的 JSON 是表格记录。Excel 单格最多 32767 字符，长正文请保留 Markdown 或 JSON。资源库支持按分类、任务、标签筛选、另存和移动。清单和内容请妥善保存。
7. 文章详情可编辑副本或加入书架。灵感摘句会从正文挑一句，修改后送入灵感画布。图片可把预览副本加入私密素材库。可选分析只向本机 127.0.0.1:11434 的 Ollama 发送确认的短句，不自动调用外部模型。
8. 删除历史保留文件和索引。从库移除保留磁盘文件，明确选择删除文件则不可恢复。卸载前用「采集设置 → 备份元数据」保留标签、收藏、编辑副本和关联，不包含原件。重装后先重建索引，再恢复同一账号元数据。手动改位置后请选含采集结果.json 的任务目录重新关联。恢复清单不授权删除外部文件。

## 保存图片和视频

选择「图片列表」，勾选「下载图片和文档原件」。选择「视频采集」，勾选「下载公开视频」。可以粘贴网页，也可以直接粘贴获准保存的图片或 MP4、WebM 文件地址。文件直链请用「开始采集」，网页可先试采。生成的任务目录会分开存放「图片」「视频信息」和「视频原件」。视频信息中的 JSON 只记录来源与地址，不能当视频播放。

视频下载默认关闭。单独勾选时会把默认附件上限调为 1，确认下载前可改。每个原件最多 20 MiB，每页暂存达到 64 MiB 后不再发起新下载，单次任务的图片、文档和视频共用附件上限。任务中心单独显示实际保存的原件数量。网站返回播放器网页、分段流、登录验证、损坏内容或超出大小上限时，不会把提示页当作原件，具体原因请看任务日志和结果。原始网址或附件可能失效，请保留来源并尊重网站使用条款。

## 开发构建

使用隔离的 Windows Python 3.12 x64。将 native/windows/harvest.lock 中的 wheel 以 pip install --no-deps --no-compile --only-binary=:all: --target deps -r native/windows/harvest.lock 安装到空目录。设置 PLAYWRIGHT_BROWSERS_PATH 为独立 browsers 目录，用 deps/playwright/driver/node.exe 执行同目录 package/cli.js install chromium --only-shell。运行 python native/windows/harvest_stage.py deps browsers payload 生成只包含运行所需模块的全新目录。设置 SHWANN_HARVEST_PAYLOAD 为该 payload 的绝对路径，再执行 python native/prepare.py 和 native/windows/build.ps1。不要将开发配置或测试库复制到 payload。

使用随包 Python 3.12，HARVEST_PAYLOAD 指向 payload，HARVEST_FIXTURES 指向离线回放样本目录，执行 desktop/tests/test_harvest.py。测试以固定网页替代网络字节传输，浏览器、提取、队列、SQLite 和文件写入均为实际运行。

执行 desktop/tests/test_harvest_dns.py 可离线检查地址校验和加密解析分支。使用解包目录内的 runtime/python.exe -B -X utf8 desktop/tests/harvest_live.py 解包目录 测试目录 可联网测试真实网页。开发机安装 Playwright 和 Edge 后，运行 python -X utf8 desktop/tests/harvest_ui.py 解包目录 测试目录 --live 可测试窗口内的操作与真实联网采集。两个测试目录参数均使用已有目录，路径有空格时加引号。

## 第三方组件

采集使用 Crawl4AI 0.8.9 的 CustomHTML2Text 正文转换组件，结合 Playwright 1.66.1 和 Chromium Headless Shell 161.0.8219.4（revision 1260）处理动态页面。没有加载 Crawl4AI 的 LLM、隐身或服务端功能。结构化提取使用 lxml、Beautiful Soup 和 Soup Sieve，表格使用 openpyxl、et_xmlfile、defusedxml。版本见智能采集依赖版本.txt，随包许可证和来源见 harvest-lib 各 dist-info、playwright/driver/package 及 harvest-browser 的 LICENSE.headless_shell。Crawl4AI 项目 https://github.com/unclecode/crawl4ai ，Playwright 项目 https://github.com/microsoft/playwright-python 。对外分发前需另行复核第三方源码和再分发义务。
