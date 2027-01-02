# ActionButton-Duo

**English** | [简体中文](README.zh-CN.md)

A second Action button for the iPhone Duo, in the status bar. Tap, double-tap or hold the status icons (Wi-Fi, clock, battery) and the phone does what you chose, instead of opening Control Center.

By **beinglida** · Version 1.5 · called DuoActionButton until 1.4 · [GitHub](https://github.com/beinglida/jinsb-tweaks-Sheldon) · [X @dreamer_in_ca](https://x.com/dreamer_in_ca) · [Telegram group](https://t.me/SDKShift)

## Features

| Gesture on the status icons | Result | Default |
|---|---|---|
| One tap | An action of your choice | Flashlight |
| Two taps | An action of your choice | Camera |
| Long press (0.4 s, can be set) | An action of your choice | Opens the app you name; does nothing until you name one |
| Slide sideways | Sets the brightness of the display, to the right for brighter; can be switched off | On |
| Swipe down from the top right corner | Control Center, as in iOS | |

**Actions**

| Action | What it does |
|---|---|
| Flashlight | On and off |
| Camera | Opens Camera |
| Silent mode | On and off |
| Screenshot | Takes one |
| Lock | Locks the phone |
| ClipLog | Opens ClipLog of jinsb (jinsb has to be running) |
| Translate screen | Translates the screen in its place (needs Translate-Duo) |
| WeChat Scan | Opens the scanner of WeChat |
| App | Opens any app you name |
| Shortcut | Runs a shortcut by its name |
| Nothing | Leaves that gesture without an action |

**And also**

- Made to work on the Home Screen and in apps, with the phone folded or unfolded. Apps open on the display in use.
- An app is given by its name as on the Home Screen (`Safari`) or its bundle ID (`com.google.ios.youtube`). A part of either is enough.
- The time to wait for the second tap can be set from 0.2 to 1 second. With "Nothing" for two taps, one tap acts at once. "As in iOS" for one tap opens Control Center.
- A short vibration tells that an action runs. Four strengths, from light to very strong, or off; a new choice is felt at once.
- The animation of the flashlight in the Dynamic Island can be shown as in iOS, without the blur in it and around it, or not at all. Without it, the brightness cannot be set there.
- The settings come in 9 languages: English (default), 简体中文, 繁體中文, 日本語, 한국어, Español, Français, Deutsch, Tiếng Việt.
- Switched off, a tap opens Control Center again.

## Requirements

- iPhone Duo. Other iPhones are not supported.
- [jinsb](https://github.com/34306/jinsb), installed and working. This is a script tweak for jinsb, not an app of its own.
- Checked against iOS 27.2.1. Other versions may work, but were not checked.

The choice of language and the links in the settings need a jinsb that knows `languages.json` and `link` rows. An older jinsb runs the tweak all the same, with its settings in English.

## Install

1. In jinsb open **Sources** and add this address:

   ```
   https://raw.githubusercontent.com/beinglida/jinsb-tweaks-Sheldon/main/repo/repo.json
   ```

2. Install **ActionButton-Duo** from it.
3. Tap **Inject**.
4. Under **Tweaks > ActionButton-Duo**, choose what each gesture does.

To put it into an IPA of jinsb instead:

    python3 tools/add_to_ipa.py jinsb.ipa jinsb-with-ActionButton-Duo.ipa

The new IPA has to be signed again with a tool that keeps arm64e.

## Good to know

- The double tap of iOS on the status bar no longer works while the tweak is on.
- With "App" or "Shortcut" for the long press but no name given, the long press is left alone.
- An app in another language may have another name on your phone: enter the one the Home Screen shows, or the bundle ID.

## Development

- `tweak.js`: the tweak
- `package.json`: name, version, settings, all in English. Raise `version` for every release; leave `id` (`DuoActionButton`) as it is: the settings are kept under it
- `languages.json`: the translations. The keys are the English texts of `package.json`; change both together
- `../../test/actionbutton.js`: tests of the tap logic and of the translations being complete (needs node). They use stand-ins and do not replace a test on the phone
- `../../build.sh`: runs the tests and makes `repo/`, which jinsb reads. Commit it with every release

### How it works

The three tap recognizers of the status icons all end in `-[SBControlCenterCoordinator handleIndirectStatusBarAction]`, which opens Control Center. The tweak takes over this method, counts the taps and runs the action. In an app, iOS sometimes recognizes the double tap itself (`-[SBDeviceApplicationSceneViewController _statusBarDoubleTapTop:]`), so that method is taken over too. The long press is a recognizer of its own on the status bar.

## Credits

- **RealActionButton**, from [jinsb](https://github.com/34306/jinsb): the idea, the actions and the way presses are counted come from it. Thank you!
- [jinsb](https://github.com/34306/jinsb): runs the tweak; `tools/make_source.py` is from there as well.

What comes from these projects stays under their licences.

## Contact

- GitHub: [beinglida/jinsb-tweaks-Sheldon](https://github.com/beinglida/jinsb-tweaks-Sheldon)
- X: [@dreamer_in_ca](https://x.com/dreamer_in_ca)
- Telegram group: [t.me/SDKShift](https://t.me/SDKShift)
