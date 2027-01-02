# Nethud-Duo

[English](README.md) | **简体中文**

在 iPhone Duo 的状态栏里，铃铛旁边显示上传和下载速度。

作者 **beinglida**，基于 jinsb 的 NetHUD · 版本 1.0.2 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram 群组](https://t.me/SDKShift)

## 功能

- **铃铛旁边**：在状态栏图标（铃铛、定位箭头等）右侧显示两行小字，没有图标时显示在时钟上方。它会跟着状态栏移动、淡出、旋转和变色，每秒更新一次。
- **控制中心里不漂移**：打开或关闭控制中心时，网速不再漂移或卡顿。
- **切换 App 时不闪**：每个 App 都有自己的状态栏，网速会在它显示之前放好位置。
- **顶部单行**：另一种布局，可以调整与顶部的距离。
- **长按铃铛**：手电筒、相机、静音模式、截屏、锁定、ClipLog、打开 App（填名称或 Bundle ID，只填一部分也可以）、运行快捷指令、无。合上或展开时，App 都在当前使用的屏幕上打开。
- 字号 6 到 14，可选粗体。
- 设置页有 9 种语言，默认英文。

## 要求

- iPhone Duo，并且已安装、能正常使用 [jinsb](https://github.com/34306/jinsb)。为 iOS 27.2.1 制作，其他版本没有确认。
- **请先关闭 jinsb 自带的 NetHUD**（在“插件”里）。两个同时开启会互相干扰。

## 安装

1. 在 jinsb 的“源”里添加：

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. 从里面安装 **Nethud-Duo**，在“插件”里关闭 **NetHUD**，再点“注入”。

如果也装了 ActionButton-Duo：长按铃铛执行 Nethud-Duo 的动作，长按其他状态图标执行 ActionButton-Duo 的动作。

## 致谢

- jinsb 的 **NetHUD**（[jinsb](https://github.com/34306/jinsb)，它又基于 nethudtweak）：本插件是它的修改版。
- jinsb 的 **RealActionButton**：铃铛的动作来自它。

来自这些项目的部分，仍按它们各自的许可证。
