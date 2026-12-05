// The summary and the translation run one job at a time, each on its model's engine.
// Whoever starts a job takes the turn: the other job is stopped first (a summary asked for
// in the middle of a translation pauses the translation). A phone holds one model at a
// time: loading one unloads the other.
const loaded = new Map()

// Loads the model once per engine; a failed load is tried again next time.
// onStatus('preparing'), then onStatus('downloading', { received, total }) while a model
// not yet on the device is downloaded.
export async function loadEngine(engine, onStatus = () => {}) {
  for (const other of [...loaded.keys()]) {
    if (other === engine || !other.unload) continue
    loaded.delete(other)
    await other.unload()
  }
  if (!loaded.has(engine)) {
    onStatus('preparing')
    const loading = engine
      .load((progress) =>
        progress.received < progress.total
          ? onStatus('downloading', progress)
          : onStatus('preparing'),
      )
      .catch((error) => {
        loaded.delete(engine)
        throw error
      })
    loaded.set(engine, loading)
  }
  return loaded.get(engine)
}

let holder = null

// name: 'summary' or 'translation'. stop: how to end that job if someone else needs the
// engine.
export async function takeEngine(name, stop) {
  if (holder && holder.name !== name) await holder.stop()
  holder = { name, stop }
}

export function releaseEngine(name) {
  if (holder?.name === name) holder = null
}
