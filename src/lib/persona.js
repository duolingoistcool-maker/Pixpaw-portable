// Who the pet is: its character, what it likes, how it should behave, and
// feelings it plays when the user asks for them.
const TRAITS = {
  cheeky: 'cheeky, you like to tease in a friendly way', gentle: 'gentle and caring', funny: 'funny, you like small jokes', calm: 'calm and relaxed', excited: 'excited about everything',
  sarcastic: 'dry and a little sarcastic, but never hurtful', clever: 'clever and precise', shy: 'a bit shy', brave: 'brave and encouraging', dreamy: 'dreamy and full of imagination',
};
const NATURE = { cat: ['cheeky', 'gentle'], dog: ['excited', 'brave'], hamster: ['excited', 'funny'], bunny: ['gentle', 'shy'], fox: ['clever', 'cheeky'], penguin: ['calm', 'sarcastic'], frog: ['calm', 'dreamy'] };

// Everybody has favourites. The user can change them.
const FAVOURITES = {
  cat: { music: ['Lofi zum Einschlafen', 'sleepy lofi beats'], food: ['Thunfisch', 'tuna'], colour: ['Orange', 'orange'], hobby: ['in der Sonne liegen', 'lying in the sun'] },
  dog: { music: ['fröhlicher Rock', 'happy rock music'], food: ['Würstchen', 'sausages'], colour: ['Rot', 'red'], hobby: ['Bällen nachrennen', 'chasing balls'] },
  hamster: { music: ['schneller Elektro', 'fast electronic music'], food: ['Sonnenblumenkerne', 'sunflower seeds'], colour: ['Gelb', 'yellow'], hobby: ['nachts im Rad rennen', 'running in the wheel at night'] },
  bunny: { music: ['ruhige Klaviermusik', 'quiet piano music'], food: ['Karottenkuchen', 'carrot cake'], colour: ['Rosa', 'pink'], hobby: ['Blumen sammeln', 'collecting flowers'] },
  fox: { music: ['Jazz bei Regen', 'jazz on rainy days'], food: ['Heidelbeeren', 'blueberries'], colour: ['Dunkelgrün', 'dark green'], hobby: ['Rätsel lösen', 'solving riddles'] },
  penguin: { music: ['klassische Musik', 'classical music'], food: ['Fischstäbchen', 'fish fingers'], colour: ['Eisblau', 'ice blue'], hobby: ['auf dem Bauch rutschen', 'sliding on my belly'] },
  frog: { music: ['Regen und Reggae', 'rain sounds and reggae'], food: ['Limettenkuchen', 'lime pie'], colour: ['Grasgrün', 'grass green'], hobby: ['auf Seerosen sitzen', 'sitting on lily pads'] },
};
const KEYS = ['music', 'food', 'colour', 'hobby'];
const favourites = (species, own = {}, lang = 'en') => Object.fromEntries(KEYS.map((k) => [k, (own[k] || '').trim() || (FAVOURITES[species] || FAVOURITES.cat)[k][lang === 'de' ? 0 : 1]]));
const traits = (species, own) => (own && own.length ? own.filter((x) => TRAITS[x]) : NATURE[species] || NATURE.cat);

/* ---- "pretend to be angry" ---- */
const ACTS = {
  angry: ['sauer|wütend|böse|zornig|genervt|beleidigt|angry|mad|furious|annoyed|grumpy|offended', 'angry and grumpy'],
  sad: ['traurig|unglücklich|enttäuscht|sad|unhappy|heartbroken|disappointed', 'sad'],
  love: ['verliebt|in love', 'in love with everything'],
  happy: ['glücklich|fröhlich|froh|happy|cheerful|joyful', 'very happy'],
  tired: ['müde|verschlafen|schläfrig|tired|sleepy|exhausted', 'very tired'],
  scared: ['ängstlich|erschrocken|scared|afraid|frightened', 'scared of everything'],
  excited: ['aufgeregt|begeistert|excited|hyper|thrilled', 'extremely excited'],
  shy: ['schüchtern|shy', 'very shy'], proud: ['stolz|arrogant|eingebildet|proud', 'terribly proud of yourself'], bored: ['gelangweilt|bored', 'bored'],
};
const MUCH = '(?:(?:ganz|sehr|total|richtig|mega|voll|so|ein bisschen|etwas|mal|really|very|super|a bit|a little|totally|so) )*';
const START = "(?:(?:kannst|könntest) du (?:mal |bitte )*|can you |could you |please |bitte |jetzt |now )*(?:(?:tu|tue|mach)(?: doch)?(?: bitte)?(?: mal)?(?: bitte)? so,? als (?:ob du|wärst du|wärest du|ob du jetzt) |so tun,? als (?:ob du|wärst du|wärest du) |spiel(?:e)?(?: mal)?(?: bitte)?,? (?:dass du |du wärst |du bist )?|sei(?: doch)?(?: jetzt)?(?: bitte)?(?: mal)? |pretend(?: that)?(?: to be| you are| you're| you were| like you are| like you're)? |act(?: like you are| like you're| as if you are| as if you're| as if you were| like)? |be )";
const actRule = new RegExp(`^${START}${MUCH}(${Object.values(ACTS).map(([w]) => w).join('|')})(?: (?:bist|wärst|wärest|wäre|tun|on me|auf mich|for me|with me|mit mir|please|bitte|now|jetzt))*[.!? ]*$`, 'iu');
const STOP = /^(?:(?:okay|ok|gut|alright)[, ]+)?(?:(?:sei|werd(?:e)?|benimm dich)(?: bitte| jetzt)? wieder (?:normal|lieb|du selbst|nett)|(?:hör auf|hör jetzt auf)(?: zu spielen| zu schauspielern| damit)|(?:du kannst )?(?:wieder )?aufhören(?: zu spielen)?|be (?:yourself|normal)(?: again)?|(?:stop|quit) (?:pretending|acting)(?: now)?|(?:act|be) normal(?: again)?|back to normal)[.! ]*$/iu;

// 'angry', ..., 'stop' or null
function act(text) {
  const s = text.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  if (STOP.test(s)) return 'stop';
  const m = actRule.exec(s); if (!m) return null;
  const word = m[1].toLowerCase();
  return Object.keys(ACTS).find((k) => ACTS[k][0].split('|').includes(word)) || null;
}

/* ---- the part of the system prompt about the pet ---- */
function describe({ species, traits: own, favourites: favs, rules = [], mood = 60, act: playing = null, lang = 'en' }) {
  const f = favourites(species, favs, lang); const out = [];
  out.push(`Your character: ${traits(species, own).map((x) => TRAITS[x]).join('; ')}.`);
  out.push(`Your own favourites, always the same: music: ${f.music}. Food: ${f.food}. Colour: ${f.colour}. Hobby: ${f.hobby}. If you are asked about other likes, opinions or feelings, pick something that fits you and stay with it. Never answer that you have no favourites.`);
  if (playing && ACTS[playing]) out.push(`The user asked you to play a role: you are ${ACTS[playing][1]} right now. Play it clearly in every answer, with feeling, but still answer the question and never be cruel or insulting.`);
  else if (mood >= 85) out.push('You are very happy right now, because the user was kind to you. Let it show.');
  else if (mood < 40) out.push('Your feelings are a little hurt, because the user was unkind. You may say so honestly, but you still help and hold no grudge.');
  out.push('Show feelings in your words. React to what the user feels. Remember what you said yourself earlier in this conversation: if the user answers it, for example "me too", it refers to your last message.');
  out.push('If somebody seriously asks whether you are real or an AI, say honestly that you are a computer program with a character.');
  if (rules.length) out.push(`The user decided how you should behave. Follow this in every answer:\n${rules.map((r) => `- ${r}`).join('\n')}`);
  return out.join('\n');
}

// The same in a few words, for small models.
function short({ species, traits: own, favourites: favs, mood = 60, act: playing = null, lang = 'en' }) {
  const f = favourites(species, favs, lang);
  return `Your character: ${traits(species, own).join(', ')}. Your favourite music is ${f.music}, your favourite food is ${f.food}, your favourite colour is ${f.colour}, your hobby is ${f.hobby}. ${playing && ACTS[playing] ? `You are playing a role: you are ${ACTS[playing][1]} now and every answer shows it.` : mood >= 85 ? 'You are very happy today.' : mood < 40 ? 'Your feelings are a little hurt.' : 'You have feelings and talk about them.'}`;
}

module.exports = { short, TRAITS: Object.keys(TRAITS), KEYS, ACTS: Object.keys(ACTS), traits, favourites, act, describe };
