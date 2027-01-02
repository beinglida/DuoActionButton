# ClipLog-Duo

**English** | [简体中文](README.zh-CN.md)

A history of what you copied, text and images, in a panel over any app.

By **beinglida**, based on ClipLog of jinsb · Version 1.0.1 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram group](https://t.me/SDKShift)

## Features

- **Opens anywhere**: a long swipe up that starts on the keyboard, or from the left or right edge of the screen. Or give ActionButton-Duo the action "ClipLog".
- **Tap to use again**: an entry is copied, and pasted at once into the field you are in, if you like.
- **Favourites**: swipe an entry to keep it on top, or to delete it.
- **"Allow Paste" answered for you**: iOS asks each time something was copied in another app or on your Mac. Choose *Always allow* or *Never allow* under *When iOS asks to allow the paste*, and the question no longer shows.
- 20 to 300 entries, with or without images.
- *Save only when the list opens*: nothing is read in between.
- *Pause and erase the list*: deletes everything and keeps nothing new while it is on.
- Settings in 9 languages, English by default.

## Privacy

- **Everything you copy is kept, passwords too**, and with Universal Clipboard also what you copy on your Mac. Only what an app marks as secret, as password managers do, is left out.
- The list stays on this iPhone, unencrypted, in `Library/SpringBoard/ClipLog-Duo`. Nothing is sent anywhere.
- **Removing the tweak does not delete the list.** Switch on *Pause and erase the list* first.
- With *Always allow*, the question of another app within 5 seconds after ClipLog-Duo has read something is allowed as well.

## Requirements

- iPhone Duo, with [jinsb](https://github.com/34306/jinsb) 2.3.0 or later and its switch "Stay without jinsb" on (it is from the start). Made for iOS 27.2.1; other versions were not checked.
- **Switch off the ClipLog that comes with jinsb** (Tweaks). Its list is not taken over.

## Install

1. In jinsb open **Sources** and add:

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. Install **ClipLog-Duo** from it, switch off **ClipLog** under **Tweaks**, and tap **Inject**.

## Credits

**ClipLog** of [jinsb](https://github.com/34306/jinsb): this is a changed version of it. What comes from there stays under its licence.
