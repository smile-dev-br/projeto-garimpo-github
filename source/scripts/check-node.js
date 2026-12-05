// Runs before `npm run dev`, `npm test` and the builds (npm "pre" scripts), so a wrong
// Node version stops with a clear message instead of a confusing error later on.
import { checkNode } from './lib.js'

checkNode()
