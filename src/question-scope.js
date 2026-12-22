// A local scope filter, not a model call. The guide supplies the implicit Quake
// context for ordinary player questions; unrelated tasks and other apps do not.
const words = (text) => String(text).toLowerCase().match(/[+-]?[a-z0-9_]+(?:\.[a-z0-9_]+)*/g) || [];
const GENERAL = new Set("a an the how do does did i my me you your it its is are can could should would will have has to of in on off and or for with from at as about what where when why which who use using set change adjust make get find know dont setting settings size style name color colors play playing turn enable disable open run show save saved t s won".split(" "));
const ENGINE = /\b(?:qss[- ]?m|quakespasm(?:[- ]spiked)?|quake(?:\s*1)?)\b/i;
const ENGINE_TOPIC = /\b(?:install\w*|updat\w*|upgrad\w*|download\w*|build\w*|compil\w*|crash\w*|start\w*|support\w*|requirements?|windows|linux|macos|render\w*|versions?|features?|defaults?|settings?|source|code|implement\w*|files?|readme|sdl|input|audio|music|sound|graphics|network|servers?|maps?|mods?|controls?|bindings?|controllers?|menus?|cvars?|licenses?|free|cost|price)\b/i;
const TOPICS = /\b(?:crosshairs?|framerate|frame rate|fps|fov|field of view|hud|vsync|fullscreen|full screen|mouselook|mouse look|autoexec(?:\.cfg)?|config\.cfg|id1|pak[01]\.pak|mission packs?|mods?|gamepad|controller|joystick|multiplayer|deathmatch|teamplay|skybox|textures?|anisotrop\w*|mipmaps?|demos?|demo playback|screenshots?|packet loss|strafe jumping|bunny hopping|dedicated server|console (?:commands?|variables?|font|text)|mouse sensitivity|invert (?:the |my )?mouse|weapon model|sound crackl\w*)\b/i;
const CONTROL = /\b(?:change|adjust|set|enable|disable|turn|mute|unmute|lower|raise|increase|decrease|limit|uncap|invert|bind|reset|restore|save|load|hide|show|pause|resume|restart)\b/i;
const CONTROLLABLE = /\b(?:music|volume|sound|audio|mouse|gamma|brightness|contrast|resolution|controls?|bindings?|settings?|defaults?|player name|player colors?)\b/i;
// Everyday words players use without naming the game or the exact setting. Several also
// belong to other subjects ("change my name on Facebook"), so they count only when the
// guide itself uses every other word in the question.
const PLAYER = /\b(?:configs?|cfgs?|backups?|keybinds?|keybindings?|keys?|(?:un|re)?bind(?:s|ing)?|alias(?:es)?|(?:my|player|players|nick) ?names?|nicknames?|quit|exit|mute|unmute|ignore|kick|play with friends|chat\w*|talk|voice|spectat\w*|bots?|cheats?|god ?mode|noclip|consoles?|menus?|scoreboards?|scores?|texts?|fonts?|torch\w*|crackl\w*|sounds?|audio|music|volume|lagg?y?|stutter\w*|ping|connect\w*|disconnect\w*|servers?|players?|teams?|teammates?|skins?|guns?|weapons?|rocket launcher|shotgun|zoom|crouch|jump\w*|movement|mouse|sens|keyboard|scroll wheel|axis|games?|saves|saved games?|maps?|levels?|water|sky|lava|bright\w*|dark\w*|flash\w*|shak\w*|warp\w*|vot(?:e|ing) for (?:a |the )?maps?|blurry|pixelated|black screen|default(?:s| settings))\b/i;
const IMPLICIT = /^(?:how (?:do|can|would) i |can i |does (?:it|this) |will (?:it|this) )?(?:install|update|upgrade|uninstall|download|run|work|start)(?: (?:it|this|the game))?(?: (?:on|for|in) (?:a |my )?(?:mac|macos|linux|windows|pc|steam deck))?$/i;
const stem = (word) => word.replace(/^[+-]/, "").replace(/(?:'s|ing|ed|er|es|s|y|e)$/, "");
const FILLER = new Set("am be been being so too very just really always never any some every all no not non there here this that these those them they we he she if then than but because also still again more less most much many out off up down into over under back without only same other another own i'm im ive ill dont doesnt isnt cant wont didnt want wants need needs try trying tried way thing things please help work working hi hey stop going goes gone keep keeps got gets getting feel feels seem seems look looks see seeing bigger smaller higher lower better worse faster slower smoother tiny small big loud quiet rid lost lose friends friend someone somebody people everyone".split(" "));
const topicWords = (text) => words(String(text).replace(new RegExp(ENGINE.source, "gi"), ""));

// Explicit non-guide context takes precedence even when a prompt also includes
// an engine name or a real setting (e.g. "fov in Valorant").
const OTHER_CONTEXT = [
  /\b(?:valorant|fortnite|minecraft|roblox|overwatch|counter[- ]strike|cs2|apex legends|call of duty|quake (?:ii|iii|iv|2|3|4)|(?:(?<!turn )on|using|from) zoom|zoom (?:call|meeting|link|room)s?|microsoft teams|powerpoint|excel|photoshop|spotify)\b/i,
  /\b(?:poem|poetry|essay|recipe|recipes|horoscope|stock price|stock market|capital of|customer service|president|prime minister)\b/i,
  /\b(?:weather|forecast)\b.*\b(?:today|tomorrow|tonight|in [a-z])\b/i,
  /\b(?:earthquake|quake)\b.*\b(?:san francisco|movie|film)\b/i,
  /\b(?:music|record|demo|connect)\b.*\b(?:party|product|zoom|customer service)\b/i,
  /\b(?:watch|stream)\b.*\b(?:product demo|movie|film)\b/i,
  /\b(?:what time|when)\b.*\b(?:tournament|party|match)\b.*\b(?:tonight|today|start)\b/i,
];

export function createQuestionClassifier({ entries, faq, hasSourceSymbol = () => false }) {
  const names = new Set(entries.map((entry) => entry.name.toLowerCase()));
  const files = new Set(entries.map((entry) => entry.file?.split("/").pop()?.toLowerCase()).filter(Boolean));
  const prefixes = new Set(entries.map((entry) => entry.name.match(/^[a-z]+_/i)?.[0]?.toLowerCase()).filter(Boolean));
  const titles = faq.map((answer) => new Set(topicWords(answer.question).filter((word) => !GENERAL.has(word))));
  const vocabulary = new Set([...GENERAL, ...FILLER].map(stem));
  for (const answer of faq) for (const word of words(`${answer.question} ${answer.answer}`)) vocabulary.add(stem(word));
  // Apostrophes split words, so "won't" leaves a lone "t"; one- and two-letter leftovers say nothing.
  const familiar = (question) => words(question.replace(new RegExp(PLAYER.source, "gi"), " "))
    .every((word) => word.length < 3 || vocabulary.has(stem(word)));
  const exactQuestions = new Set(faq.map((answer) => topicWords(answer.question).join(" ")));
  return (question) => {
    const terms = topicWords(question);
    if (OTHER_CONTEXT.some((pattern) => pattern.test(question))) return false;
    if (ENGINE.test(question) && (ENGINE_TOPIC.test(question) ||
      !terms.some((term) => !GENERAL.has(term)))) return true;
    if (!terms.length) return false;
    if (exactQuestions.has(terms.join(" "))) return true;
    if (terms.some((term) => files.has(term) ||
      (/[_.]/.test(term) && (names.has(term) || hasSourceSymbol(term) || prefixes.has(term.match(/^[a-z]+_/)?.[0]))) ||
      (/^[+-]/.test(term) && names.has(term)))) return true;
    // Generic names such as "record" or "color" are meaningful as explicit
    // console questions or standalone lookups, not incidental prose matches.
    if (terms.length === 1 && names.has(terms[0])) return true;
    const lookup = question.toLowerCase().trim().replace(/[?!.]+$/, "").replace(/^(?:what is|what does|how does)\s+/, "").replace(/\s+(?:do|work)$/, "").replace(/`/g, "");
    if (names.has(lookup)) return true;
    if (/\b(?:console|commands?|cvars?|variables?|launch options?)\b/i.test(question) && terms.some((term) => names.has(term))) return true;
    if (TOPICS.test(question) || CONTROL.test(question) && CONTROLLABLE.test(question)) return true;
    if (/\b(?:join|host|connect to)\b.*\bserver\b/i.test(question)) return true;
    if (/\bgame\b.*\b(?:crash\w*|stutter\w*)\b/i.test(question)) return true;
    if (IMPLICIT.test(question.trim().replace(/[?!.]+$/, ""))) return true;
    if (PLAYER.test(question) && familiar(question)) return true;
    const topic = [...new Set(terms.filter((term) => !GENERAL.has(term)))];
    return titles.some((title) => topic.filter((term) => title.has(term)).length >= 2);
  };
}
