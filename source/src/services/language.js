// Tells which language a text is in: first by script (Chinese, Japanese, Russian...),
// then, for Latin script, by the small words each language uses most. Same idea as
// looksPortuguese in summary.js, for more languages. Measured on 109 real READMEs.
const WORDS = {
  pt: 'o os as um uma de do da dos das em no na nos nas para com não que é são se por pelo pela ao também você seu sua mais como este esta isso',
  en: 'the and is are of to in for with it that this on your you be by an as at from or can will not',
  es: 'el la los las un una de del en para con no que es son se por al también su sus más como este esta y lo',
  fr: 'le la les un une de du des en pour avec ne pas que est sont se par au aux et dans sur ce cette qui vous',
  de: 'der die das und ist sind ein eine zu den mit für nicht auf im dem des von sie wir es auch',
  it: 'il lo la gli le un una di del della in per con non che è sono si al anche questo',
}
const LISTS = Object.entries(WORDS).map(([lang, words]) => [lang, new Set(words.split(' '))])

// How the app names each language ("Este documento está em inglês").
export const LANGUAGE_NAMES = {
  pt: 'português',
  en: 'inglês',
  es: 'espanhol',
  fr: 'francês',
  de: 'alemão',
  it: 'italiano',
  zh: 'chinês',
  ja: 'japonês',
  ko: 'coreano',
  ru: 'russo',
}

// Returns a code from LANGUAGE_NAMES, or null when the text does not say.
export function detectLanguage(text) {
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  if (!letters) return null
  const share = (re) => (text.match(re)?.length ?? 0) / letters
  if (share(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) > 0.1) return 'ja'
  if (share(/\p{Script=Hangul}/gu) > 0.2) return 'ko'
  if (share(/\p{Script=Han}/gu) > 0.2) return 'zh'
  if (share(/\p{Script=Cyrillic}/gu) > 0.3) return 'ru'

  const score = Object.fromEntries(LISTS.map(([lang]) => [lang, 0]))
  for (const word of text.toLowerCase().match(/\p{L}+/gu) || []) {
    for (const [lang, list] of LISTS) if (list.has(word)) score[lang]++
    // Endings only Portuguese uses (informação, aplicações).
    if (/(ção|ções|ões|ão)$/.test(word)) score.pt++
  }
  // "a" (pt/en) and "e" (pt/it) are left out of the lists for being ambiguous; a tie
  // does not decide anything either.
  const [[best, top], [, second]] = Object.entries(score).sort((a, b) => b[1] - a[1])
  return top && top > second ? best : null
}
