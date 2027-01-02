# 2nd-Duo

[English](README.md) | **简体中文**

在 iPhone Duo 状态栏的时钟下面显示日期。

作者 **beinglida**，基于 jinsb 的 2nd · 版本 1.0 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram 群组](https://t.me/SDKShift)

## 功能

- 原来的时钟变成两行：上面是时间，下面是日期。
- 两行的格式都可以自己写，使用 [Unicode 日期模式](https://unicode.org/reports/tr35/tr35-dates.html#Date_Format_Patterns)：`HH:mm`、`h:mm a`、`E MM/dd/yyyy`、`EEEE d MMM`。写上秒（`HH:mm:ss`）就会每秒走动。星期和月份的名称跟随手机语言。
- 两行的字号分开设置。默认的 9.5 和 6.5 是按 iPhone Duo 的状态栏选的。
- 可以两行都用粗体，也可以单独选择时间的字重。
- 修改后立即生效。关闭插件后，恢复 iOS 原来的时钟。
- 设置页有 9 种语言，默认英文。

## 要求

- iPhone Duo，并且已安装、能正常使用 [jinsb](https://github.com/34306/jinsb)。为 iOS 27.2.1 制作，其他版本没有确认。
- **请先关闭 jinsb 自带的 2nd**（在“插件”里）。两个同时开启会改同一个时钟。

## 安装

1. 在 jinsb 的“源”里添加：

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. 从里面安装 **2nd-Duo**，在“插件”里关闭 **2nd**，再点“注入”。

## 致谢

jinsb 的 **2nd**（[jinsb](https://github.com/34306/jinsb)）：本插件是它的修改版。来自它的部分，仍按原来的许可证。
