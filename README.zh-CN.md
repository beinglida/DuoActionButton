# jinsb-tweaks-Sheldon

[English](README.md) | **简体中文**

iPhone Duo 的插件合集，作为 [jinsb](https://github.com/34306/jinsb) 的一个源使用。

作者 **beinglida** · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram 群组](https://t.me/SDKShift)

| | 插件 | 作用 |
|---|---|---|
| <img src="tweaks/ActionButton-Duo/icon.png" width="48" alt=""> | **[ActionButton-Duo](tweaks/ActionButton-Duo/README.zh-CN.md)** | 把状态图标（Wi-Fi、时钟、电池）变成第二个操作按钮：点一下、连点两下、长按各执行一个自选动作。支持震动，还可以去掉手电筒动画的模糊 |
| <img src="tweaks/Nethud-Duo/icon.png" width="48" alt=""> | **[Nethud-Duo](tweaks/Nethud-Duo/README.zh-CN.md)** | 在铃铛旁边显示上传和下载速度，打开或关闭控制中心时不漂移，长按铃铛可以执行自选动作 |
| <img src="tweaks/2nd-Duo/icon.png" width="48" alt=""> | **[2nd-Duo](tweaks/2nd-Duo/README.zh-CN.md)** | 在时钟下面显示日期，格式、字号和粗细都可以调整 |
| <img src="tweaks/ClipLog-Duo/icon.png" width="48" alt=""> | **[ClipLog-Duo](tweaks/ClipLog-Duo/README.zh-CN.md)** | 保存复制过的文字和图片，在任何 App 上方查看；可以自动回答“允许粘贴”询问 |
| <img src="tweaks/CamControl-Duo/icon.png" width="48" alt=""> | **CamControl-Duo** | 自定义相机控制按钮：按一下、按两下、长按各执行一个动作，轻按并滑动调亮度。试用版 |
| <img src="tweaks/Translate-Duo/icon.png" width="48" alt=""> | **Translate-Duo** | 在原位置翻译屏幕，用 CamControl-Duo 的“翻译屏幕”动作打开。Apple 没翻译的文字会发送给 Google，除非选择“仅 Apple”；Apple 翻译需要 jinsb-Duo。试用版 |

所有插件的设置页都有 9 种语言，默认英文。

## 安装

需要 iPhone Duo，并且已安装、能正常使用 jinsb。为 iOS 27.2.1 制作，其他版本没有确认。

1. 在 jinsb 的“源”里添加：

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. 安装想用的插件，再点“注入”。

使用 Nethud-Duo、2nd-Duo 或 ClipLog-Duo 前，请先关闭 jinsb 自带的 NetHUD、2nd 或 ClipLog。

## 开发

`./build.sh` 会运行测试（需要 node），并生成 jinsb 读取的 `repo/`。每个插件是 `tweaks/` 里的一个文件夹。

## 致谢

- jinsb 的 **RealActionButton**（[jinsb](https://github.com/34306/jinsb)）：ActionButton-Duo 的思路和动作来自它。感谢！
- jinsb 的 **NetHUD**（它又基于 nethudtweak）：Nethud-Duo 是它的修改版。
- jinsb 的 **2nd** 和 **ClipLog**：2nd-Duo 和 ClipLog-Duo 是它们的修改版。
- jinsb 负责运行这些插件；`tools/make_source.py` 也来自它。

来自这些项目的部分，仍按它们各自的许可证。
