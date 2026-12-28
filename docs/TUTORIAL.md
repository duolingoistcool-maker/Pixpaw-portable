# Tutorial

[Deutsch](TUTORIAL.de.md)

## 1. Start it

Double-click `Pixpaw-Setup-….exe` and follow the steps, or start `Pixpaw-Portable-….exe` without installing. If Windows warns you, click **More info**, then **Run anyway**. The first start takes a few seconds.

<img src="welcome.png" width="640" alt="Welcome page with the pets">

Read what your pet can and may do, tick both boxes and accept. If you decline, Pixpaw closes and downloads nothing.

**On a Mac:** open the DMG and drag Pixpaw into Applications. Open it once and close the warning, then click **Open Anyway** under **System Settings > Privacy & Security**. macOS also asks before Pixpaw may use the microphone or control other apps such as Music. Allow what you want to use. The shortcut for speaking is `Control+Shift+Space`. Brightness and clipboard history are only available on Windows.

## 2. Pick your pet

Choose an animal and a name, then its fur, pattern and colours.

<img src="setup.png" width="640" alt="Patterns and colours">

## 3. Pick a voice

**Listen** plays a short sample. **Download** loads the voice (mostly about 60 MB). Your pet speaks the language of its voice. With the pitch slider it sounds deeper or cuter.

<img src="voices.png" width="640" alt="List of voices with samples">

## 4. Microphone and brain

- **Microphone:** choose the right one and watch the level while you speak. **Test** needs the speech recognition, so it appears after the first setup.
- **Brain:** Pixpaw suggests the fastest model. If your card has room for a smarter one, it is shown below. A smarter model gives clearly better answers.

Press **Set up**. The downloads take a few minutes.

## 5. The pet on the desktop

| You want to | Do this |
|---|---|
| write | click the pet |
| speak | `Ctrl+Shift+Space`, or the microphone button |
| stop it | `Esc`, or the stop button |
| move it | drag it. It also walks a little by itself. You can turn that off with a right click. |
| see chats, notes and settings | right-click the pet |
| quit | right-click the pet, then **Quit Pixpaw** |

### Tasks on the screen (Windows)

Open the window it should work in, then tell it what to do:

- "Help me play this YouTube video", "Start the second video"
- "Click on Like", "Type cat videos into the search box", "Scroll down"
- "Upload my new video to YouTube". It asks for the title, whether the video is made for kids and who may see it. Sign in to YouTube yourself before. The last step needs your OK.
- For anything else press the arrow button in front of the text field and describe the task, for example "turn on the dark theme on this page".

A frame around the screen shows that it is reading the window, and a paw shows where it presses. It needs a model that can follow steps: under **Settings > Brain** you can download the one that fits your card. Difficult tasks still go wrong sometimes. Watch it, and press `Esc` if something is not right.

## 6. The chat window

| You want to | Do this |
|---|---|
| write | type in the text field, `Shift+Enter` for a new line |
| speak | `Ctrl+Shift+Space`, or the microphone button |
| interrupt | `Esc`, or the stop button |
| switch the voice on or off | the loudspeaker button |
| show a picture | the picture button, drop it on the window, or `Ctrl+V` |
| find an old chat | it is on the left. The x deletes it. |
| see notes, reminders and what it remembers | **Notes** on the left |

Closing the window only hides it. The pet stays on the desktop.

## 7. Personality and brain

Under **Settings > Personality** you decide how your pet behaves:

- **Behaviour:** add wishes such as "Keep your answers short" or "Call me Ben". You can also say "From now on, ..." in the chat.
- **Personality:** pick up to three traits, for example cheeky, calm or sarcastic.
- **Favourites:** its favourite music, food, colour and hobby.
- **Playing feelings:** "Pretend to be angry" (or sad, in love, tired, scared, shy, proud ...). "Be yourself again" ends it.

Under **Settings > Brain** you choose the model, how long the answers are, how creative it is and how much of the chat it remembers. A bigger model plays its character much better.

## 8. Commands

Click **What I can do** for the full list. Everyday words are fine: "Could you open roblox.com for me?" Some favourites:

- **Programs and web:** "Open Steam", "Close Discord", "Go to wikipedia.org"
- **Several at once:** "Open Discord, then the downloads folder and play lofi"
- **Music and sound:** "Play lofi", "Next song", "Volume to 30"
- **Reminders:** "Timer for 10 minutes", "Wake me at 7:30", "Note buy milk"
- **Copied text:** "Summarise my clipboard", "Translate my clipboard to German"
- **Memory:** "Remember that my name is Ben", "Forget everything about me"
- **Repeat:** "Again" repeats the request, "What did you say?" the answer

**The card** shows what is about to happen. *Allow* does it once. *Always allow* stops asking for harmless things. Shutting down, restarting, sleeping, emptying the recycle bin and large downloads always ask. So does everything with personal data, unless you turn that protection off under **Settings > General**. Afterwards a line such as "Opened Chrome" shows what was done.

## 9. If something does not work

| Problem | Try this |
|---|---|
| It does not hear me | The microphone page opens by itself. Pick another microphone and check that the level moves. |
| It understands the wrong words | Under **Microphone**, set "You speak" to only English or only German. |
| "The brain does not answer" | Start Ollama from the start menu, or restart Pixpaw. |
| It answers slowly | Choose **Fastest** under **Brain**. |
| Its answers are poor or odd | Choose **Smartest** under **Brain**. Very small models often get things wrong. |
| It cannot find a program | Use the name from the start menu. |
| My virus scanner complains | Do not turn it off. Compare the file with `SHA256SUMS.txt` in the release and open an issue with the exact message. |

## 10. Remove it

Open **Settings > Remove** and confirm. This deletes the app, voices, chats, notes and models. You decide whether Ollama goes as well.

If Pixpaw does not start any more, use **Uninstall Pixpaw**. It is in the folder `%APPDATA%\Pixpaw` on Windows, and on a Mac in `~/Library/Application Support/Pixpaw` and in the DMG.
