# Shwann 本地 AI 创作站

这是本机体验版本。电脑运行模型，手机通过浏览器连接同一台电脑。它使用 Shwann 独立工具版的工作区，官网和原安装包照常工作。各入口的数据分开保存，必要时在「我的」导出和导入备份。

## 在这台电脑上使用

1. 进入 Shwann-AI 文件夹，双击「启动 AI 创作中心.cmd」。保留控制台窗口，等待浏览器自动打开。若没有打开，可访问 http://127.0.0.1:18240/#ai 。
2. 选择「试试示例」或输入一句话。可先优化，修改输出后点「用于生图」。选择画幅和风格，点「生成图片」。首次加载模型需要一些时间，运行中可取消。
3. 「图片反推」接受不超过 16 MB 的 JPG、PNG、WebP。只分析图中可见内容，无法还原作者原始提示词。请检查物体数量、文字和细节。点击反推后才向电脑发送不含原照片元数据的缩小副本。
4. 可下载生成的 JPEG 图片，或点「做成卡片」继续排版。每个工作区保留最近 30 条结果，超过后最早的记录会移出。重要图片请及时下载。
5. 在控制台按 Ctrl+C 停止服务。电脑单机模式仅监听本机回环地址。

## 手机使用和同步

- 关闭已启动的单机版。让电脑和手机接入同一可信私人网络，双击「手机联动.cmd」。需要保持电脑和创作站运行。仅在可信私人网络中允许本程序的本地访问，勿转发端口至互联网。
- 在电脑创作页右上角点「连接手机 → 生成一次性配对码」，用手机系统相机扫码或手输显示的地址。用系统浏览器打开，点「配对电脑」，输入 8 位配对码。配对码 5 分钟内有效一次。连接最长 8 小时，重启服务需重新配对。电脑可断开所有手机。
- 二维码只含地址。局域网 HTTP 没有加密，配对不能代替传输加密。请勿在公共 Wi-Fi 上使用或发送敏感资料。若无法连接，检查两端是否同网、路由器是否开启了访客隔离及防火墙的私人网络许可。不要关闭防火墙。
- 在发送端点「创作历史 → 跨设备同步 → 发送本机记录」。在另一端同一菜单输入单独的领取码，点「接收并合并」。需要双向合并时交换角色再操作一次。仅合并最近 30 条，按记录编号去重，不会同步删除。领取码 5 分钟内可用一次，未领取的内容只暂存在电脑内存。配对码和领取码用途不同。
- 手机不连电脑时，可用独立工具版的提示词模板、提取画面色彩、画廊、灵感卡片及本机历史。完整的模型推理需要创作站。地址变化或更换浏览器后，浏览器会使用另一份存储。卸载和清理前请导出备份，明文备份请妥善保管。

## 从源码复现

在 Shwann 仓库根目录执行，Windows x64，Python 3.10 或更新版本、Node.js、curl.exe，使用支持 Vulkan 的显卡。已配置的本机体验版无需再次下载。仅在重新搭建时执行下列命令。

~~~powershell
python -m pip install Pillow qrcode
python -B local-ai/runtime_check.py --install
python -B native/prepare.py
node scripts/build.mjs
node scripts/offline-phone.mjs
python -B local-ai/station.py
~~~

可选参数包括 --lan（手机联动）、--no-open（不自动打开浏览器）和 --check（检查启动文件）。python -B local-ai/runtime_check.py 可核对引擎压缩包、展开文件和模型摘要。运行库默认在仓库同级 Shwann-AI/runtime 下，支持 SHWANN_RUNTIME 环境变量。模型约 8.24 GB。测试时使用本机试生成的 scene.png 静物图，可将自己的普通测试图片放在运行库同名位置作为示例，示例图会显示给打开创作站的人。请勿使用私密图片。

测试需要 Playwright、Edge 和静物样例，运行 python -B local-ai/test_studio.py 。测试只监听回环地址，模拟两台设备。实际局域网访问受设备、路由器和系统防火墙影响。

## 引擎与模型来源

- [llama.cpp](https://github.com/ggml-org/llama.cpp) 及 [Qwen3-VL-2B-Instruct](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF) 用于识图和文字优化。
- [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/models/z_image.md) 配合 [Z-Image Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo)、[GGUF 量化模型](https://huggingface.co/unsloth/Z-Image-Turbo-GGUF)、[Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF) 和 [VAE](https://huggingface.co/Comfy-Org/z_image_turbo) 用于生图。
- 引擎版本、模型文件及校验值列在 runtime.json。第三方组件遵循各自许可证，模型文件和运行环境独立存放，未打进 Shwann 安装包。
