// Writes a conversation in a model family's chat format, by hand: the plugins' chat APIs
// have no reliable way to start the model's answer (the summary's "O bat é"). Each format
// is the chat template stored inside the model file (GGUF), written out.
//
// turns:   [{ role: 'system' | 'user' | 'assistant', content }]
// prefill: the start of the model's answer (it continues from there)
//
// Special tokens (<|im_start|>, <start_of_turn>...) are read as tokens by both engines.

function chatml(turns, prefill) {
  const body = turns.map(({ role, content }) => `<|im_start|>${role}\n${content}<|im_end|>\n`)
  return `${body.join('')}<|im_start|>assistant\n${prefill}`
}

// Gemma has no system role: the instructions open the first user turn. The model file
// adds <bos> itself.
function gemma(turns, prefill) {
  const system = turns.find((t) => t.role === 'system')?.content
  const rest = turns.filter((t) => t.role !== 'system')
  const body = rest.map(({ role, content }, i) => {
    const text = i === 0 && system ? `${system}\n\n${content.trim()}` : content.trim()
    return `<start_of_turn>${role === 'assistant' ? 'model' : 'user'}\n${text}<end_of_turn>\n`
  })
  return `${body.join('')}<start_of_turn>model\n${prefill}`
}

// Tencent Hunyuan (HY-MT).
function hunyuan(turns, prefill) {
  const system = turns.find((t) => t.role === 'system')?.content
  const rest = turns.filter((t) => t.role !== 'system')
  let out = '<｜hy_begin▁of▁sentence｜>'
  if (system) out += `${system}<｜hy_place▁holder▁no▁3｜>`
  for (const { role, content } of rest) {
    out +=
      role === 'assistant'
        ? `<｜hy_Assistant｜>${content}<｜hy_place▁holder▁no▁2｜>`
        : `<｜hy_User｜>${content}`
  }
  return `${out}<｜hy_Assistant｜>${prefill}`
}

const FORMATS = { chatml, gemma, hunyuan }

// The end of an answer in each format: a stop word for the engines.
export const END_OF_TURN = {
  chatml: ['<|im_end|>', '<|endoftext|>'],
  gemma: ['<end_of_turn>'],
  hunyuan: ['<｜hy_place▁holder▁no▁2｜>'],
}

export function chatPrompt(format, turns, prefill = '') {
  const write = FORMATS[format]
  if (!write) throw new Error(`Formato de conversa desconhecido: ${format}`)
  return write(turns, prefill)
}
