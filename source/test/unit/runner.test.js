import { describe, expect, it, vi } from 'vitest'
import { loadEngine } from '@/services/llm/runner.js'
import { chatPrompt } from '@/services/chat-format.js'

const engine = () => ({ load: vi.fn(async () => {}), unload: vi.fn(async () => {}) })

describe('loadEngine', () => {
  it('loads each model once, and unloads the other first: a phone holds one at a time', async () => {
    const summary = engine()
    const translation = engine()
    await loadEngine(summary)
    await loadEngine(summary)
    expect(summary.load).toHaveBeenCalledTimes(1)

    await loadEngine(translation)
    expect(summary.unload).toHaveBeenCalledTimes(1)
    expect(translation.unload).not.toHaveBeenCalled()

    // Back to the summary: loaded again.
    await loadEngine(summary)
    expect(summary.load).toHaveBeenCalledTimes(2)
  })

  it('reports a first-time download, then preparing again once it is complete', async () => {
    const downloading = {
      load: vi.fn(async (onDownload) => {
        onDownload({ received: 400, total: 800 })
        onDownload({ received: 800, total: 800 })
      }),
    }
    const statuses = []
    await loadEngine(downloading, (...status) => statuses.push(status))
    expect(statuses).toEqual([
      ['preparing'],
      ['downloading', { received: 400, total: 800 }],
      ['preparing'],
    ])
  })
})

describe('chatPrompt', () => {
  const turns = [
    { role: 'system', content: 'Be brief.' },
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Oi' },
    { role: 'user', content: 'Bye' },
  ]

  it('writes each family as its model file says', () => {
    expect(chatPrompt('chatml', turns, 'Tch')).toBe(
      '<|im_start|>system\nBe brief.<|im_end|>\n<|im_start|>user\nHi<|im_end|>\n' +
        '<|im_start|>assistant\nOi<|im_end|>\n<|im_start|>user\nBye<|im_end|>\n' +
        '<|im_start|>assistant\nTch',
    )
    expect(chatPrompt('gemma', turns, 'Tch')).toBe(
      '<start_of_turn>user\nBe brief.\n\nHi<end_of_turn>\n<start_of_turn>model\nOi<end_of_turn>\n' +
        '<start_of_turn>user\nBye<end_of_turn>\n<start_of_turn>model\nTch',
    )
    expect(chatPrompt('hunyuan', turns)).toBe(
      '<｜hy_begin▁of▁sentence｜>Be brief.<｜hy_place▁holder▁no▁3｜><｜hy_User｜>Hi' +
        '<｜hy_Assistant｜>Oi<｜hy_place▁holder▁no▁2｜><｜hy_User｜>Bye<｜hy_Assistant｜>',
    )
  })
})
