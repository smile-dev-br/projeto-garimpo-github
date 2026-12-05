// Where each AI model comes from. The installers do not carry the models (~1.9 GB
// together): the app downloads one the first time it is needed and keeps it on the device.
// Read by the app (desktop and Android) and by the Node scripts: no browser APIs here.
import { MODEL_FILE } from './summary-model.js'
import { TRANSLATION_MODEL } from './translation-model.js'

export const MODELS = [
  {
    file: MODEL_FILE,
    what: 'resumo',
    bytes: 806058272,
    url: `https://huggingface.co/unsloth/gemma-3-1b-it-GGUF/resolve/main/${MODEL_FILE}`,
    sha256: '8270790f3ab69fdfe860b7b64008d9a19986d8df7e407bb018184caa08798ebd',
  },
  {
    file: TRANSLATION_MODEL,
    what: 'tradução',
    bytes: 1133080512,
    url: `https://huggingface.co/tencent/HY-MT1.5-1.8B-GGUF/resolve/main/${TRANSLATION_MODEL}`,
    sha256: '4383ac0c3c8e476de98ff979c2a3f069f8c4fb385e7860cf2d28da896cc477c7',
  },
]

export function findModel(file) {
  const model = MODELS.find((m) => m.file === file)
  if (!model) throw new Error(`Modelo desconhecido: ${file}`)
  return model
}

// "Baixando o modelo de IA · 42% de 806 MB (só na primeira vez)"
export function downloadLabel({ received, total }) {
  const percent = Math.floor((100 * received) / total)
  return `Baixando o modelo de IA · ${percent}% de ${Math.round(total / 1e6)} MB (só na primeira vez)`
}
