// How the translation runs: the counterpart of summary-model.js. Shared with Node scripts:
// no browser APIs here.
//
// HY-MT1.5-1.8B (Tencent): a model trained only to translate, chosen in a comparison
// against every chat model tested. It takes the prompt and settings of its model card, not
// the instructions + example the chat models need (see translation.js).
// Its license (Tencent HY Community License) does not cover the EU, the UK and South Korea.
import { END_OF_TURN } from './chat-format.js'

export const TRANSLATION_MODEL = 'HY-MT1.5-1.8B-Q4_K_M.gguf'
export const TRANSLATION_CHAT_FORMAT = 'hunyuan'

// A block joins lines (headings, paragraphs, items) until it has at least BLOCK_MIN
// tokens, without going past BLOCK_MAX: "one paragraph is little, take two". Small on
// purpose: on a phone each block takes tens of seconds, so a small one shows something
// translated sooner, and a failed one wastes less. In practice a paragraph per block,
// with short headings joined to the paragraph after them.
export const BLOCK_MIN = 20
export const BLOCK_MAX = 90
// A single line longer than this does not fit the context with its translation; it stays
// in the original.
export const LINE_MAX = 500

// The model card's settings.
export const GENERATION = {
  temperature: 0.7,
  topK: 20,
  topP: 0.6,
  repeatPenalty: 1.05,
  stop: END_OF_TURN[TRANSLATION_CHAT_FORMAT],
}
// A retry with the same input: steadier than the first try, but not the same answer.
export const RETRY_TEMPERATURE = 0.3

// Room for the answer: Portuguese is a little longer than English; Chinese grows a lot.
export function answerTokens(sourceTokens, cjk) {
  return Math.ceil(sourceTokens * (cjk ? 4 : 2.5)) + 40
}
