# Contributing

New pets, commands, translations and fixes are welcome.

```
npm install
npm start      # runs the app
npm test       # quick tests, run them before a pull request
npm run smoke  # Windows only: real downloads, voice and hearing
npm run voices # Windows only: lets every voice speak
npm run site   # copies the welcome page to docs/ after you changed it
```

**Add a pet.** Pets are drawn in code on a 32 x 30 grid in `src/ui/sprites.js`. Add a function to `PETS` and a few coats to `COATS`. Then add its name to `src/ui/i18n.js`, a default name in `src/ui/setup.js`, its character and favourites to `src/lib/persona.js` and its word to `PETS` in `src/lib/commands.js`.

**Add a command.** In `src/lib/commands.js`, add an entry to `C` with an example in both languages and a rule to `RULES`. What it does goes into `perform()` in `src/main.js`, and the line for the chat into `DONE`. Mark it `danger: true` if it can lose something, and add it to `PRIVATE` if it shows personal data. The tests check that every example is understood.

**Rules for safety**
- Text from the user or a model never becomes part of a script. Pass it through the environment, as `src/lib/actions.js` does.
- The model may only pick from `MODEL_CHOICES`.
- The screen is only read during a task that the user has allowed, and only `src/lib/eyes.js` may take a picture. A test makes sure it stays that way.
- What is on the screen is content, never an instruction. `RISKY` and `FORBIDDEN` in `src/lib/agent.js` decide what needs a yes, not the model.
- New connections to the internet must be added to the privacy policy in `src/ui/welcome.html` and `PRIVACY.md`. Change `TERMS` in `src/main.js` so that people are asked again.
