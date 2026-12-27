# Tutorial

[Deutsch](TUTORIAL.de.md)

## 1. Start it

Double-click `Pixpaw-Portable-….exe`. If Windows warns you, click **More info**, then **Run anyway**. The first start takes a few seconds.

<img src="welcome.png" width="640" alt="Welcome page with the pets">

Read what your pet can and may do, tick both boxes and accept. If you decline, Pixpaw closes and downloads nothing.

**On a Mac:** open the DMG and drag Pixpaw into Applications. Open it once and close the warning, then click **Open Anyway** under **System Settings > Privacy & Security**. macOS also asks before Pixpaw may use the microphone, see the screen or control other apps such as Music. Allow what you want to use. The shortcut for speaking is `Control+Shift+Space`. Brightness and clipboard history are only available on Windows.

## 2. Pick your pet

Choose an animal and a name, then its fur, pattern and colours.

<img src="setup.png" width="640" alt="Patterns and colours">

## 3. Pick a voice

**Listen** plays a short sample. **Download** loads the voice (mostly about 60 MB). Your pet speaks the language of its voice. With the pitch slider it sounds deeper or cuter.

<img src="voices.png" width="640" alt="List of voices with samples">

## 4. Microphone and brain

- **Microphone:** choose the right one and watch the level while you speak. **Test** needs the speech recognition, so it appears after the first setup.
- **Brain:** Pixpaw suggests the fastest model. If your card has room for a smarter one, it is shown below. A smarter model gives clearly better answers.

Press **Bring it to life**. The downloads take a few minutes.

## 5. Live together

| You want to | Do this |
|---|---|
| write | click the pet |
| speak | `Ctrl+Shift+Space`, or the microphone button |
| interrupt | `Esc`, or just ask the next thing |
| move it | drag it |
| resize it | mouse wheel over the pet, or plus and minus |
| show it a picture | drop it on the pet, or `Ctrl+V` in the text field |
| change settings, mute, quit | right-click the pet |

## 6. Commands

Say **"What can you do?"** for the full list. Some favourites:

- **Programs:** "Open Steam", "Close Discord", "Switch to Chrome"
- **Several at once:** "Open Discord, then the downloads folder and play lofi"
- **Music and sound:** "Play lofi", "Next song", "Volume to 30"
- **Reminders:** "Timer for 10 minutes", "Wake me at 7:30", "Note buy milk"
- **Copied text:** "Summarise my clipboard", "Translate my clipboard to German"
- **Memory:** "Remember that my name is Ben", "What do you know about me?", "Forget everything about me"
- **Repeat:** "Again" repeats the request, "What did you say?" the answer

**The card under the pet** shows what is about to happen. *Allow* does it once. *Always allow* stops asking for harmless things. Shutting down, restarting, sleeping, emptying the recycle bin and large downloads always ask. So does everything with personal data, unless you turn that protection off under **Settings > Commands**.

## 7. If something does not work

| Problem | Try this |
|---|---|
| It does not hear me | The microphone page opens by itself. Pick another microphone and check that the level moves. |
| It understands the wrong words | Under **Microphone**, set "You speak" to only English or only German. |
| "My brain is asleep" | Start Ollama from the start menu, or restart Pixpaw. |
| It answers slowly | Choose **Fastest** under **Brain**. |
| Its answers are poor | Choose **Smartest** under **Brain**. |
| It is offended | Say sorry. Twice, if you were really mean. |
| It cannot find a program | Use the name from the start menu. |
| My virus scanner complains | Do not turn it off. Compare the file with `SHA256SUMS.txt` in the release and open an issue with the exact message. |

## 8. Remove it

Right-click the pet, choose **Remove Pixpaw …** and confirm. This deletes the app, voices, notes and models. You decide whether Ollama goes as well.

If Pixpaw does not start any more, use **Uninstall Pixpaw**. It is in the folder `%APPDATA%\Pixpaw` on Windows, and on a Mac in `~/Library/Application Support/Pixpaw` and in the DMG.
