// The one place that defines the summary model and how it runs. Every platform
// (Android, desktop, the evaluation script) reads these values, so they all load the
// same file with the same settings. Shared with Node scripts: no browser APIs here.
import { END_OF_TURN } from './chat-format.js'

//
// Gemma 3 1B it: chosen in a comparison (34 READMEs side by side) over the 0.5B Qwen
// used before: more faithful summaries and better Portuguese, ~800 MB, fits a 4 GB phone.
export const MODEL_FILE = 'gemma-3-1b-it-Q4_K_M.gguf'
// How the prompt is written for this model family (chat-format.js).
export const CHAT_FORMAT = 'gemma'

// Prompt + README + answer must fit in the context; the README gets what is left.
export const CONTEXT_TOKENS = 2048
export const README_TOKENS = 1000
export const SUMMARY_TOKENS = 120

export const GENERATION = {
  maxTokens: SUMMARY_TOKENS,
  temperature: 0.3,
  topK: 40,
  topP: 0.9,
  repeatPenalty: 1.1,
  // The summary is one paragraph; past a blank line the model starts listing the
  // README's sections, which only costs time on a slow phone.
  stop: [...END_OF_TURN[CHAT_FORMAT], '\n\n'],
}
