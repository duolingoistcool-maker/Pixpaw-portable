// The feelings of the pet. Word lists instead of the language model, so it
// reacts at once and always.
const BAD = 'dumm|blöd|bloed|doof|dämlich|hässlich|haesslich|scheiße|scheisse|scheiß|kacke|nutzlos|unnütz|nervig|langweilig|schlecht|eklig|widerlich|behindert|peinlich|wertlos|fett|bescheuert|schwach|mies|lahm|stupid|dumb|ugly|useless|annoying|boring|trash|garbage|bad|awful|terrible|horrible|disgusting|worthless|lame|pathetic|fat|gross|the worst|crap|shit|shitty|cringe';
const NAMES = 'idiot|vollidiot|depp|trottel|dummkopf|arsch|arschloch|penner|versager|loser|missgeburt|hurensohn|wichser|bastard|spast|opfer|müll|moron|asshole|bitch|dumbass|jerk|clown|failure|piece of (?:shit|trash|garbage)|stück (?:scheiße|müll)|blöde kuh|blödmann|drecksvieh|mistvieh';
const GOOD = 'süß|süss|suess|lieb|toll|super|cool|klasse|großartig|grossartig|genial|schlau|klug|hübsch|schön|wunderschön|perfekt|fantastisch|der beste|die beste|das beste|mein bester freund|meine beste freundin|knuffig|niedlich|goldig|flauschig|brav|wunderbar|hilfreich|spitze|krass gut|lustig|cute|sweet|awesome|great|amazing|smart|clever|beautiful|pretty|perfect|fantastic|the best|my best friend|adorable|lovely|wonderful|helpful|kind|good|nice|brilliant|funny|fluffy|a good (?:boy|girl|cat|dog|pet)';
const FILL = '(?:(?:so|echt|wirklich|total|voll|mega|sehr|richtig|einfach|ja|aber|doch|ein(?:e[rn]?)?|der|die|das|mein(?:e|er)?|really|very|so|such|totally|just|a|an|the|my|fucking|little|kleine[rs]?|absolute[rs]?) )*';
const YOU = '(?:du bist|bist du|du siehst|you are|you\'re|youre|u are|ur|are you|you look)';
const re = (s) => new RegExp(s, 'iu');
// \b does not know umlauts.
const W = '(?![\\p{L}\\p{N}])'; const B = '(?<![\\p{L}\\p{N}])';

const SORRY = re(`${B}(?:tut mir (?:so |echt |wirklich |sehr |total )*leid|entschuldig(?:ung|e|)|sorry|verzeih(?:ung| mir)?|war nicht so gemeint|hab(?:e)? (?:es |das )?nicht so gemeint|i apologi[sz]e|forgive me|didn'?t mean (?:it|that))${W}`);
const NOT_BAD = re(`${B}${YOU} (?:gar |doch |überhaupt |really )*(?:nicht|kein(?:e)?|not) ${FILL}(?:${BAD}|${NAMES})(?:e[rs]?)?${W}`);
const NOT_GOOD = re(`${B}${YOU} (?:gar |doch |überhaupt |really )*(?:nicht|kein(?:e)?|not) ${FILL}(?:${GOOD})(?:e[rs]?)?${W}`);
const INSULT = [
  re(`${B}${YOU} ${FILL}(?:${BAD}|${NAMES})(?:e[rs]?)?${W}`),
  re(`${B}(?:du|you) ${FILL}(?:(?:${BAD})(?:e[rs]?)? )*(?:${NAMES})${W}`),
  re(`${B}(?:ich hasse dich|i hate you|halt(?:e)? (?:die|deine?n?) (?:klappe|fresse|maul|schnauze|mund)|shut (?:the fuck )?up|fick dich|fuck (?:you|off)|verpiss dich|leck mich|you suck|du nervst|du stinkst|you stink|you smell|niemand mag dich|nobody likes you|ich mag dich nicht|i (?:don'?t|do not) like you|hau ab|get lost|geh sterben)${W}`),
  re(`^(?:${BAD}|${NAMES})(?:e[rs]? (?:katze|kater|hund|hamster|hase|fuchs|pinguin|frosch|vieh|tier|cat|dog|pet|bunny|fox|penguin|frog))?[.! ]*$`),
];
const PRAISE = [
  re(`${B}${YOU} ${FILL}(?:${GOOD})(?:e[rs]?)?${W}`), re(`${B}du siehst ${FILL}(?:${GOOD}) aus`),
  re(`${B}(?:ich liebe dich|ich hab(?:e)? dich (?:so |sehr |total )*(?:lieb|gern)|ich mag dich(?! nicht)|i (?:really )?(?:love|like|adore) you|good (?:boy|girl|job|kitty|dog)|well done|gut gemacht|brave[rs]? (?:junge|mädchen|kater|katze|hund|hase|tier)|beste[rs]? (?:katze|kater|hund|hamster|hase|fuchs|pinguin|frosch|freund|haustier)|best (?:cat|dog|pet|bunny|fox|penguin|frog|hamster|friend)|<3|❤️?)`),
  re(`^(?:(?:oh |aww* |so |wie |how )*)(?:${GOOD})[.! ]*$`),
];
const THANKS = re(`^(?:vielen |ganz |oh )?(?:danke?(?: ?schön| dir| sehr)?|dankeschön|thanks?(?: you)?(?: so much| a lot| very much)?|thx|ty)${W}`);

// 'insult' | 'praise' | 'sorry' | 'thanks' | null
function read(text) {
  const s = text.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  if (SORRY.test(s)) return 'sorry';
  if (NOT_BAD.test(s)) return 'praise';
  if (NOT_GOOD.test(s) || INSULT.some((r) => r.test(s))) return 'insult';
  if (PRAISE.some((r) => r.test(s))) return 'praise';
  return THANKS.test(s) ? 'thanks' : null;
}
// "You are great" is only a compliment, "you are great, open Discord" is more.
const isAll = (text) => text.trim().split(/\s+/).length <= 9 && !text.includes('?');

const MINUTE = 60000;
// mood: 0 (heartbroken) to 100 (in love). Returns the new state and what happened.
function react(now, { mood, sulkUntil, sorrys }, kind) {
  const sulking = sulkUntil > now;
  if (kind === 'insult') {
    const next = Math.max(0, mood - 30);
    // The worse it already feels, the longer it stays silent.
    return { mood: next, sorrys: 0, sulkUntil: Math.max(sulkUntil, now) + (next > 35 ? 1 : next > 5 ? 3 : 5) * MINUTE, what: sulking ? 'worse' : 'hurt' };
  }
  if (sulking) {
    if (kind === 'sorry' || kind === 'praise' || kind === 'stroke') {
      const tries = sorrys + (kind === 'sorry' ? 1 : 0.5);
      // One honest sorry is enough, unless it was really bad.
      if (tries >= (mood <= 20 ? 2 : 1)) return { mood: 55, sorrys: 0, sulkUntil: 0, what: 'forgive' };
      return { mood, sorrys: tries, sulkUntil, what: 'almost' };
    }
    return { mood, sorrys, sulkUntil, what: 'refuse' };
  }
  const gain = { praise: 15, thanks: 4, stroke: 3, sorry: 5 }[kind] || 0;
  return { mood: Math.min(100, mood + gain), sorrys: 0, sulkUntil: 0, what: kind };
}

const LINES = {
  de: {
    hurt: ['Das war gemein. Ich rede jetzt nicht mehr mit dir.', 'Autsch. Das hat wehgetan. Lass mich in Ruhe.', 'So redest du mit mir? Dann bin ich jetzt still.'],
    worse: ['Jetzt reicht es mir wirklich!', 'Noch gemeiner geht es wohl nicht.', 'Ich höre dir gar nicht mehr zu!'],
    refuse: ['Hmpf.', 'Ich rede nicht mit dir.', 'Nein. Erst entschuldigen.', 'Ich bin noch sauer.'],
    almost: ['Hmpf. Meinst du das ernst?', 'Hm. Ich überlege es mir.'],
    forgive: ['Na gut. Wieder Freunde?', 'Okay, ich verzeihe dir.', 'Schon gut. Ich hab dich trotzdem lieb.'],
    praise: ['Oh, danke! Du bist auch toll.', 'Das macht mich richtig glücklich!', 'Hihi, jetzt werde ich ganz rot.', 'Ich hab dich lieb!'],
    thanks: ['Gern!', 'Immer wieder gern!', 'Für dich doch immer.'], sorry: ['Alles gut, ich bin dir nicht böse.'],
    poke: ['Hey, nicht so viel piksen!', 'Hör auf, das kitzelt!'], dizzy: ['Uff, mir ist schwindelig.', 'Langsam, alles dreht sich!'],
  },
  en: {
    hurt: ['That was mean. I am not talking to you anymore.', 'Ouch. That hurt. Leave me alone.', 'Is that how you talk to me? Then I will be quiet.'],
    worse: ['Now I have really had enough!', 'You could not be any meaner.', 'I am not listening to you at all!'],
    refuse: ['Hmph.', 'I am not talking to you.', 'No. Say sorry first.', 'I am still angry.'],
    almost: ['Hmph. Do you mean it?', 'Hm. Let me think about it.'],
    forgive: ['Fine. Friends again?', 'Okay, I forgive you.', 'It is alright. I still like you.'],
    praise: ['Oh, thank you! You are great too.', 'That makes me really happy!', 'Hihi, now I am blushing.', 'I like you a lot!'],
    thanks: ['Any time!', 'You are welcome!', 'Always, for you.'], sorry: ['It is fine, I am not angry with you.'],
    poke: ['Hey, stop poking me!', 'Stop it, that tickles!'], dizzy: ['Ugh, I am dizzy.', 'Slow down, everything is spinning!'],
  },
};
let last = '';
function line(lang, what) {
  const all = (LINES[lang] || LINES.en)[what];
  const rest = all.filter((l) => l !== last);
  last = (rest.length ? rest : all)[Math.floor(Math.random() * (rest.length || all.length))];
  return last;
}
module.exports = { read, isAll, react, line };
