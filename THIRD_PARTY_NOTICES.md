# 第三方组件

[MIT 许可](LICENSE)适用于 Shwann 自有代码。下列软件和资源保留原作者的版权和许可。独立安装包也包含部分第三方二进制文件，请在再分发时保留对应声明并核对各自的分发条件。

| 组件 | 用途与许可资料 |
| --- | --- |
| [Segno](https://github.com/heuer/segno) | 局域网入口二维码，附 [BSD-3-Clause 许可](desktop/app/segno/LICENSE.txt)。 |
| [Python 3.12.10](https://www.python.org/downloads/release/python-31210/) | Windows 嵌入式运行时，许可随包位于 `runtime/LICENSE.txt`。 |
| [Pillow](https://python-pillow.org/) | Windows 图片处理，许可随包位于 `runtime/site-packages/pillow-12.3.0.dist-info/licenses/LICENSE`。 |
| [pygame 2.6.1](https://pypi.org/project/pygame/2.6.1/) | Windows 本地动画工具。发行版提供源码包及 LGPL 文本，相关动态库仍遵循各自许可。 |
| [Microsoft Edge WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) | Windows 桌面窗口和网页桥接。发行版附 `WebView2/LICENSE.txt`、`WebView2/NOTICE.txt`。 |
| [FFmpeg 和 FFprobe](https://www.gyan.dev/ffmpeg/builds/) | Windows 以独立进程调用 Gyan 9.0.1 full build，GPL v3。安装包的 `media/README.txt` 包含上游版本和构建信息，`media/LICENSE` 为许可正文。 |

[发行附件](https://github.com/Shwann04/Shwann/releases)提供 FFmpeg [上游提交 bf1b838f2a](https://github.com/FFmpeg/FFmpeg/commit/bf1b838f2ab88b4f8fd83443325c782ea0e0f7fa) 的源码、pygame 源码和 `Third-Party-Notices.zip`。这些文件供核对依赖和许可，普通安装不需要逐一下载。FFmpeg 归档为上游源码，第三方构建所用的外部库见构建配置。

第三方平台、用户导入的素材以及其他权利人的图形、商标不因本项目的源码许可而获得额外授权。

## 在线 AI 服务

用户可选择在确认后直接访问 Hugging Face Spaces 上的 [Z-Image Turbo](https://huggingface.co/spaces/Tongyi-MAI/Z-Image-Turbo)、[Qwen Image Prompt Enhancer](https://huggingface.co/spaces/hugging-apps/qwen-image-2-1-prompt-enhancer) 及 [Qwen3-VL Outpost](https://huggingface.co/spaces/prithivMLmods/Qwen3-VL-Outpost)。服务提供者的条款、可用性和配额适用。这些模型的权重未随安装包分发。
