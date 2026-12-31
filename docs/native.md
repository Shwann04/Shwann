# 客户端构建说明

以下路径相对于仓库根目录。已打包的程序见 [Releases](https://github.com/Shwann04/Shwann/releases)，仓库不包含站主凭据、签名私钥或完整开发工具链。

## Android 10+

安装 Python 3.10+、Node.js 24、JDK 17 或更高版本，以及 Android SDK Platform 35 和 Build Tools 35.0.0。设置 `JAVA_HOME` 和 `ANDROID_HOME` 指向各自的安装根目录。如使用其他 Build Tools 版本，把 `SHWANN_BUILD_TOOLS` 设为对应的版本目录名。

```sh
python native/android/build.py
```

脚本从 `client/` 同步创作工具，执行 `native/smoke.cjs`，再生成 `native/android/out/Shwann-unsigned.apk`。安装前请用自己的密钥和 Android SDK 的 apksigner 签名。自签版本不能覆盖使用不同签名的已安装版本。自行分发时请使用独立的包名和签名。

网页构建使用 `release-files/` 中的已签名发布包，构建安卓源码不会自动替换该文件。

## Windows 本地工作台

在 Windows x64 上安装 Python 3.12，使用独立虚拟环境。Pillow 和 pygame 供图像与本地动画工具使用。首次运行请打开终端显示的一次性设置链接，不要分享该链接。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install Pillow==12.3.0 pygame==2.6.1
.\.venv\Scripts\python.exe desktop\app\server.py
```

默认监听 `127.0.0.1:8765`。本机数据默认保存在 `desktop/app/data/`。请先备份再升级。视频转码和音频提取需要 FFmpeg 与 FFprobe。打包时将它们放到 `desktop/media/`，直接启动 Python 服务时请确保两个程序都在当前终端的 PATH 中。

构建安装器还需 .NET Framework 4.x 的 x64 C# 编译器、WebView2 SDK 1.0.3537.50（解压 NuGet 包到 `native/windows/SDK/`），以及可独立运行的 Python 3.12 嵌入式环境（含 site-packages）放入 `desktop/runtime/`。请保留各组件的许可和来源文件。运行 `native/windows/build.ps1`，产物在 `native/releases/`。Windows 安装器内置 2.4.7 安卓包。请先执行 python native/prepare.py 同步各端共用的阅读、创意和收藏模块。

## macOS 11+

应用入口位于 `native/mac-source/Shwann.m`，网页资源位于 `native/mac-common/`。用安装了 Xcode 命令行工具的 Mac 执行以下命令可本地构建测试版。请从仓库根目录运行。

```sh
sh native/build-macos.sh
```

脚本需要 clang、lipo、codesign 和 hdiutil。输出仅采用本地签名。设置 SHWANN_CROSS_TOOLS 可指定 Windows 交叉编译工具根目录。用于 Windows 交叉编译的 `native/mac_build.py` 还依赖未随仓库分发的 Zig、rust-lld、rcodesign、pydmg、macholib 和专用 DMG 写入工具。发布版与新构建不保证字节一致。当前没有 Mac 真机启动验证记录。

## iPhone、iPad 与鸿蒙

使用网页工作台或添加到主屏幕，参阅[项目说明](../README.md)。此版本没有提供 IPA 或 HAP。

## AI 创作中心

在仓库根目录运行 `python native/prepare.py`，将 `client/ai.js`、`client/ai-online.js` 和提示词画廊合入各端工作台。打包前再执行 `python native/prepare.py --check`。Windows 使用本地 WebView2 页面，Mac 使用 WKWebView，安卓仅放行指定的 HTTPS 模型接口。安装包无需内置模型权重。联网推理每次都需在确认页同意，离线工具不会调用远程模型。
