# Nethud-Duo

**English** | [简体中文](README.zh-CN.md)

Upload and download speed in the status bar of the iPhone Duo, beside the bell.

By **beinglida**, based on NetHUD of jinsb · Version 1.0.2 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram group](https://t.me/SDKShift)

## Features

- **Beside the bell**: two short lines to the right of the symbol in the status bar (bell, location arrow, ...), or over the clock when there is no symbol. They move, fade and turn with the status bar and take its colour. New once a second.
- **Still in Control Center**: the readout no longer drifts or stutters while Control Center opens and closes.
- **No flash between apps**: every app has a status bar of its own; the readout is in place before it is shown.
- **One line at the top**: the other layout, with its distance from the top edge.
- **Long press on the bell**: flashlight, camera, silent mode, screenshot, lock, ClipLog, an app (by name or bundle ID, a part is enough), a shortcut, or nothing. Apps open on the display in use, folded or unfolded.
- Text size from 6 to 14, bold or not.
- Settings in 9 languages, English by default.

## Requirements

- iPhone Duo, with [jinsb](https://github.com/34306/jinsb) installed and working. Made for iOS 27.2.1; other versions were not checked.
- **Switch off the NetHUD that comes with jinsb** (Tweaks). Both at once get in each other's way.

## Install

1. In jinsb open **Sources** and add:

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. Install **Nethud-Duo** from it, switch off **NetHUD** under **Tweaks**, and tap **Inject**.

With ActionButton-Duo installed too, a long press on the bell runs the action of Nethud-Duo, and one on the other status icons that of ActionButton-Duo.

## Credits

- **NetHUD** of [jinsb](https://github.com/34306/jinsb), itself based on nethudtweak: this is a changed version of it.
- **RealActionButton** of jinsb: the actions of the bell.

What comes from these projects stays under their licences.
