# ClipLog-Duo

[English](README.md) | **简体中文**

保存你复制过的文字和图片，在任何 App 上方的面板里查看。

作者 **beinglida**，基于 jinsb 的 ClipLog · 版本 1.0.1 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram 群组](https://t.me/SDKShift)

## 功能

- **随处打开**：从键盘开始长距离上滑，或者从屏幕左、右边缘上滑。也可以在 ActionButton-Duo 里选“ClipLog”动作。
- **点一下再次使用**：条目会重新复制，还可以立即粘贴到当前输入框。
- **收藏**：左滑条目可以收藏到最上面，或者删除。
- **自动回答“允许粘贴”**：在其他 App 或 Mac 上复制内容后，iOS 每次都会询问。在“iOS 询问是否允许粘贴时”里选“始终允许”或“始终不允许”，就不再弹窗。
- 可保留 20 到 300 条，可以选择是否保存图片。
- “仅在打开列表时保存”：平时不读取剪贴板。
- “暂停并清空列表”：删除全部记录，打开期间也不保存新内容。
- 设置页有 9 种语言，默认英文。

## 隐私

- **复制的所有内容都会保存，包括密码**。使用通用剪贴板时，在 Mac 上复制的内容也会保存。只有 App 标记为保密的内容（例如密码管理器）会跳过。
- 列表只保存在这台 iPhone 上，没有加密，位置是 `Library/SpringBoard/ClipLog-Duo`。不会发送到任何地方。
- **删除插件不会删除列表。**请先打开“暂停并清空列表”。
- 选“始终允许”时，ClipLog-Duo 读取剪贴板后的 5 秒内，其他 App 的询问也会被允许。

## 要求

- iPhone Duo，并且已安装 2.3.0 或更新的 [jinsb](https://github.com/34306/jinsb)，同时开启“Stay without jinsb”（默认就是开的）。为 iOS 27.2.1 制作，其他版本没有确认。
- **请先关闭 jinsb 自带的 ClipLog**（在“插件”里）。原来的列表不会转过来。

## 安装

1. 在 jinsb 的“源”里添加：

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. 从里面安装 **ClipLog-Duo**，在“插件”里关闭 **ClipLog**，再点“注入”。

## 致谢

jinsb 的 **ClipLog**（[jinsb](https://github.com/34306/jinsb)）：本插件是它的修改版。来自它的部分，仍按原来的许可证。
