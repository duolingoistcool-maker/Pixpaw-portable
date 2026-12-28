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
  re(`^(?:ich dich auch|ich hab(?:e)? dich auch (?:sehr )?lieb|i love you too|love you too|love you|hab(?:e)? dich (?:auch )?(?:sehr )?lieb)[.! ]*$`),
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

// mood: 0 to 100. It colours how the pet looks and talks, nothing more: it
// never refuses to help. These lines are only used while the model is not
// available; normally the model answers and knows what was said before.
const EFFECT = { praise: 12, thanks: 4, stroke: 3, sorry: 8, insult: -12 };
const react = (mood, kind) => Math.max(20, Math.min(100, mood + (EFFECT[kind] || 0)));

const LINES = {
  de: {
    insult: ['Das war nicht nett. Ich helfe dir trotzdem gern.', 'Schade. Sag mir, was ich besser machen kann.'],
    praise: ['Danke, das freut mich!', 'Oh, danke! Was machen wir als Nächstes?'],
    thanks: ['Gern!', 'Immer wieder gern!'], sorry: ['Alles gut!'],
  },
  en: {
    insult: ['That was not very nice. I am still happy to help.', 'Sorry to hear that. Tell me what I can do better.'],
    praise: ['Thank you, that makes me happy!', 'Oh, thanks! What shall we do next?'],
    thanks: ['Any time!', 'You are welcome!'], sorry: ['It is all good!'],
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
