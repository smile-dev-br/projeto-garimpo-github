import { describe, expect, it } from 'vitest'
import { downloadLabel, findModel, MODELS } from '@/services/model-catalog.js'
import { MODEL_FILE } from '@/services/summary-model.js'
import { TRANSLATION_MODEL } from '@/services/translation-model.js'

describe('model catalog', () => {
  it('knows where every model the app runs comes from', () => {
    for (const file of [MODEL_FILE, TRANSLATION_MODEL]) {
      const model = findModel(file)
      expect(model.url).toMatch(/^https:\/\/huggingface\.co\/.+\/resolve\/main\//)
      expect(model.url.endsWith(file)).toBe(true)
      expect(model.sha256).toMatch(/^[0-9a-f]{64}$/)
    }
    expect(MODELS).toHaveLength(2)
    expect(() => findModel('nenhum.gguf')).toThrow('Modelo desconhecido')
  })

  it('says how far the download is', () => {
    expect(downloadLabel({ received: 338e6, total: 806e6 })).toBe(
      'Baixando o modelo de IA · 41% de 806 MB (só na primeira vez)',
    )
  })
})
