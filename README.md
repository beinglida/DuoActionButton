# jinsb-tweaks-Sheldon

**English** | [简体中文](README.zh-CN.md)

Tweaks for the iPhone Duo, as a source for [jinsb](https://github.com/34306/jinsb).

By **beinglida** · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram group](https://t.me/SDKShift)

| | Tweak | What it does |
|---|---|---|
| <img src="tweaks/ActionButton-Duo/icon.png" width="48" alt=""> | **[ActionButton-Duo](tweaks/ActionButton-Duo/README.md)** | The status icons (Wi-Fi, clock, battery) as a second Action button: one tap, two taps and a long press each run an action of your choice. With vibration, and the flashlight animation without its blur |
| <img src="tweaks/Nethud-Duo/icon.png" width="48" alt=""> | **[Nethud-Duo](tweaks/Nethud-Duo/README.md)** | Upload and download speed beside the bell, still while Control Center moves, with an action for a long press on the bell |
| <img src="tweaks/2nd-Duo/icon.png" width="48" alt=""> | **[2nd-Duo](tweaks/2nd-Duo/README.md)** | The date under the clock, with formats, sizes and weight of your own |
| <img src="tweaks/ClipLog-Duo/icon.png" width="48" alt=""> | **[ClipLog-Duo](tweaks/ClipLog-Duo/README.md)** | A history of what you copied, text and images, over any app; can answer the "Allow Paste" question for you |
| <img src="tweaks/CamControl-Duo/icon.png" width="48" alt=""> | **CamControl-Duo** | Camera Control your way: one press, two presses and a long press run an action, a light press with a slide sets the brightness. For trying |
| <img src="tweaks/Translate-Duo/icon.png" width="48" alt=""> | **Translate-Duo** | Translates the screen in its place, opened with the action "Translate screen" of CamControl-Duo. Text that Apple does not translate goes to Google, unless you choose "Only Apple"; Apple's translation needs the app jinsb-Duo. For trying |

All have their settings in 9 languages, English by default.

## Install

You need an iPhone Duo with jinsb installed and working. Made for iOS 27.2.1; other versions were not checked.

1. In jinsb open **Sources** and add:

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. Install the tweaks you want, and tap **Inject**.

Before you use Nethud-Duo, 2nd-Duo or ClipLog-Duo, switch off the NetHUD, 2nd or ClipLog that comes with jinsb.

## Development

`./build.sh` runs the tests (needs node) and makes `repo/`, which jinsb reads. Each tweak is a folder in `tweaks/`.

## Credits

- **RealActionButton** of [jinsb](https://github.com/34306/jinsb): the idea and the actions of ActionButton-Duo. Thank you!
- **NetHUD** of jinsb, itself based on nethudtweak: Nethud-Duo is a changed version of it.
- **2nd** and **ClipLog** of jinsb: 2nd-Duo and ClipLog-Duo are changed versions of them.
- jinsb runs the tweaks; `tools/make_source.py` is from there as well.

What comes from these projects stays under their licences.
