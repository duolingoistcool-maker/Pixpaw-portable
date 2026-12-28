<div align="center">

<img src="docs/pets.png" width="760" alt="Seven pixel pets: cat, dog, hamster, bunny, fox, penguin and frog">

# Pixpaw

**A small AI assistant that lives on your desktop, has a character of its own and helps with a mouse of its own.**<br>
Brain, voice and hearing run on your own computer. For Windows and Mac.

[![Download](https://img.shields.io/badge/Download-Windows_and_Mac-ffb84d?style=for-the-badge&labelColor=2a2233)](../../releases/latest)
[![Tutorial](https://img.shields.io/badge/Tutorial-5_minutes-cfe6e4?style=for-the-badge&labelColor=2a2233)](docs/TUTORIAL.md)
[![Deutsch](https://img.shields.io/badge/README-Deutsch-ef4f6b?style=for-the-badge&labelColor=2a2233)](README.de.md)

<img src="docs/desktop.png" width="760" alt="The cat on a Windows desktop: it has pressed Settings and Use Fahrenheit on a web page and reports that it is done">

</div>

## What makes it special

<table>
<tr>
<td width="50%" valign="top"><h3>It has a character</h3>It has favourites, remembers what it said, and shows feelings. <i>"Pretend to be angry"</i> works, too. Under <b>Settings > Personality</b> you decide how it behaves.</td>
<td width="50%" valign="top"><h3>It does things</h3>More than 70 commands in English and German, in everyday words. On Windows it also clicks and types for you: <i>"Help me play this YouTube video"</i> or <i>"Upload my new video to YouTube"</i>.</td>
</tr>
<tr>
<td valign="top"><h3>It asks first</h3>Before it opens or changes anything, a card shows exactly what will happen. Dangerous things always need your OK.</td>
<td valign="top"><h3>It stays private</h3>Chats never leave your PC. A filter warns before e-mail addresses, card numbers or passwords would go online.</td>
</tr>
<tr>
<td valign="top"><h3>It leaves you alone</h3>It sits on your desktop, takes a little walk now and then and stays quiet. It looks at your screen only during a task that you have allowed, and a frame shows it. No ads.</td>
<td valign="top"><h3>It is yours</h3>Seven pets, ten patterns, any colour, and more than 100 voices. Listen to every voice before you download it.</td>
</tr>
</table>

## Get started

1. Get the file for your computer from the [latest release](../../releases/latest): **Pixpaw-Setup** for Windows (or **Pixpaw-Portable**, which needs no installation), **arm64.dmg** for a Mac with Apple chip, **x64.dmg** for an Intel Mac.
2. Read what it may do, accept, and pick your pet, its looks and its voice.
3. Press **Set up**. Pixpaw finds the fastest model for your graphics card and sets up everything else, including [Ollama](https://ollama.com).

> **"Windows protected your PC"?** The app is not signed yet. Click **More info**, then **Run anyway**.
>
> **Mac:** drag Pixpaw into Applications and open it once. After the warning, go to **System Settings > Privacy & Security** and click **Open Anyway**.

**You need** Windows 10 or 11 (64 bit) or macOS 12 or newer, about 3 GB of free space and internet for the first start. A graphics card helps but is not required.

<div align="center">
<img src="docs/chat.png" width="760" alt="A chat with the cat: it names its favourite music, opens Discord and YouTube, and plays being angry when asked">

<img src="docs/personality.png" width="49%" alt="Settings for the personality"> <img src="docs/ask.png" width="49%" alt="The card that asks before a website is opened">
</div>

## Try this first

| Say or write | What happens |
|---|---|
| `Click on Like` | finds the button in the window in front and presses it (Windows) |
| `Upload my new video to YouTube` | goes through all steps and asks before the last one (Windows) |
| `Open Discord and play lofi` | does both, one after the other |
| `Remind me in 20 minutes to do the laundry` | reminds you, even after a restart of Pixpaw |
| `Correct the copied text` | fixes it and puts it back into your clipboard |
| `From now on, call me Ben` | it keeps to that |
| `What is the digit sum of my IP?` | looks it up and calculates |
| `Again` | repeats your last request |
| `Pretend to be sad` | it plays along until you say "be yourself again" |

**Click** the pet to write, press **Ctrl+Shift+Space** to speak, **right-click** for chats, notes and settings. The arrow button in front of the text field means: do this on my screen. The [tutorial](docs/TUTORIAL.md) shows everything.

## Which brain does it use?

| Model | Download | Video memory | Good for |
|---|---|---|---|
| `gemma3:1b` | 0.8 GB | any | fastest, small talk |
| `llama3.2:3b` | 2.0 GB | from 3 GB | everyday questions |
| `gemma3:4b` | 3.4 GB | from 4.8 GB | better answers, sees pictures |
| `gemma4:e4b` | 9.6 GB | from 11.5 GB | best answers |

Models you already have in Ollama work as well.

## Tasks on the screen

Pixpaw reads the names of buttons and texts in the window in front, chooses the next step with the model on your PC, moves its paw there and presses. That works best with `qwen3.5:4b` (3.4 GB, fits on a card with 6 GB). It is slower than you and can make mistakes, so watch it. **Esc** stops it at once. It never types passwords, and it asks before it sends, buys, deletes, installs or publishes anything. Only on Windows for now.

## Privacy and safety

- No account, no ads, no statistics. Read the [privacy policy](PRIVACY.md) and the [terms](TERMS.md).
- Pixpaw goes online only for downloads and for things you ask for, such as the weather, a web search or a look for updates.
- The language model never writes its own commands. It can only pick from a short, harmless list, and your click decides.
- Found a security problem? See [SECURITY.md](SECURITY.md).

**Want it gone?** Open **Settings > Remove**. That deletes the app, the voices, the models and, if you like, Ollama.

## Build it yourself

```
git clone https://github.com/duolingoistcool-maker/pixpaw-portable
cd pixpaw-portable
npm install
npm start
```

`npm test` runs the tests, `npm run dist` builds the .exe files on Windows, `npm run dist:mac` the DMG on a Mac. Want to draw a new pet or teach it a command? [CONTRIBUTING.md](CONTRIBUTING.md) explains how in a few lines.

## Thanks

[Ollama](https://ollama.com), [Piper](https://github.com/rhasspy/piper), [whisper.cpp](https://github.com/ggml-org/whisper.cpp), [Electron](https://www.electronjs.org), [Open-Meteo](https://open-meteo.com) and the fonts Jersey 15 and Pixelify Sans (OFL). Voices and models have their own licences.

Pixpaw is [MIT licensed](LICENSE).
