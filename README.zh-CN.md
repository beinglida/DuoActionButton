# DuoActionButton

[English](README.md) | **简体中文**

给 iPhone Duo 加上第二个操作按钮，就在状态栏上。点一下、连点两下或长按状态图标（Wi-Fi、时钟、电池），就会执行你选的动作，不再打开控制中心。

作者 **beinglida** · 版本 1.4 · [GitHub](https://github.com/beinglida/DuoActionButton) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram 群组](https://t.me/SDKShift)

> 这个仓库是 jinsb 的一个源，里面有两个插件：**DuoActionButton**（本页）和 **[Nethud-Duo](tweaks/Nethud-Duo/README.zh-CN.md)**（在铃铛旁边显示网速）。

## 功能

| 在状态图标上的操作 | 结果 | 默认 |
|---|---|---|
| 点一下 | 自选动作 | 手电筒 |
| 连点两下 | 自选动作 | 相机 |
| 长按（0.4 秒） | 自选动作 | 打开指定的 App，没有填写时不起作用 |
| 从右上角下滑 | 控制中心，与 iOS 原来一样 | |

**可选动作**

| 动作 | 作用 |
|---|---|
| 手电筒 | 打开或关闭 |
| 相机 | 打开相机 |
| 静音模式 | 打开或关闭 |
| 截屏 | 截取屏幕 |
| 锁定 | 锁定手机 |
| ClipLog | 打开 jinsb 的 ClipLog（jinsb 需要在运行） |
| App | 打开你指定的任意 App |
| 快捷指令 | 按名称运行快捷指令 |
| 无 | 这个操作不执行动作 |

**其他**

- 桌面和 App 里、合上和展开时都可以使用。App 会在当前使用的那块屏幕上打开。
- 指定 App 时，填桌面上显示的名称（`Safari`）或 Bundle ID（`com.google.ios.youtube`），只填一部分也可以。
- 等待第二下的时间可以调，从 0.2 到 1 秒。“连点两下”设为“无”时，点一下会立即执行。
- 触发功能时会震动。强度有四档，从轻到很强，也可以关闭。选择后会立即震一次，方便比较。
- 打开手电筒时灵动岛的动画可以选：与 iOS 相同、去掉模糊（包括灵动岛周围的模糊）、不显示。选“不显示”后，不能在灵动岛里调亮度。
- 设置页有 9 种语言：English（默认）、简体中文、繁體中文、日本語、한국어、Español、Français、Deutsch、Tiếng Việt。
- 关闭插件后，点按恢复为打开控制中心。

## 要求

- iPhone Duo。不支持其他 iPhone。
- 已安装并能正常使用的 [jinsb](https://github.com/34306/jinsb)。这是 jinsb 的脚本插件，不是独立 App。
- 按 iOS 27.2.1 确认过。其他版本也许可以用，但没有确认。

语言选项和设置页里的链接，需要支持 `languages.json` 和 `link` 的 jinsb。旧版 jinsb 也能运行插件，只是设置页固定为英文。

## 安装

1. 在 jinsb 的“源”里添加这个地址：

   ```
   https://raw.githubusercontent.com/beinglida/DuoActionButton/main/repo/repo.json
   ```

2. 从这个源安装 **DuoActionButton**。（**[Nethud-Duo](tweaks/Nethud-Duo/README.zh-CN.md)** 也在里面。）
3. 点“注入”。
4. 在“插件”里打开 DuoActionButton，选择每个操作要执行的动作。

也可以直接放进 jinsb 的 IPA：

    python3 tools/add_to_ipa.py jinsb.ipa jinsb-with-DuoActionButton.ipa

新的 IPA 需要重新签名，签名工具必须保留 arm64e。

## 注意

- 插件开启时，iOS 原来的状态栏双击不再生效。
- 长按选了“App”或“快捷指令”但没有填写名称时，插件不处理长按。
- 同一个 App 在不同语言下名称可能不同：请填桌面上显示的名称，或者填 Bundle ID。

## 开发

- `tweaks/DuoActionButton/tweak.js`：插件本身
- `tweaks/DuoActionButton/package.json`：名称、版本、设置项，全部用英文。发布新版本时要提高 `version`；`id` 不要改
- `tweaks/DuoActionButton/languages.json`：翻译。键是 `package.json` 里的英文原文，两边要一起改
- `test/test.js`：点按逻辑和翻译是否齐全的测试（需要 node），只用替身对象，不能代替真机测试
- `tweaks/Nethud-Duo/`、`test/nethud.js`：Nethud-Duo 的同类文件
- `build.sh`：运行测试，并生成 jinsb 读取的 `repo/`。每次发布都要一起提交

### 原理

点按状态图标时，iOS 的三个单击手势最后都调用 `-[SBControlCenterCoordinator handleIndirectStatusBarAction]` 来打开控制中心。插件接管这个方法，数点了几下，再执行对应的动作。App 里 iOS 有时会自己识别双击（`-[SBDeviceApplicationSceneViewController _statusBarDoubleTapTop:]`），所以这个方法也一并接管。长按是插件自己加在状态栏上的手势。

## 致谢

- **RealActionButton**（来自 [jinsb](https://github.com/34306/jinsb)）：本插件的思路、动作和连按的判断方式都来自它。感谢！
- [jinsb](https://github.com/34306/jinsb)：运行本插件的 App；`tools/make_source.py` 也来自它。

来自这些项目的部分，仍按它们各自的许可证。

## 联系

- GitHub：[beinglida/DuoActionButton](https://github.com/beinglida/DuoActionButton)
- X：[@dreamer_in_ca](https://x.com/dreamer_in_ca)
- Telegram 群组：[t.me/SDKShift](https://t.me/SDKShift)
