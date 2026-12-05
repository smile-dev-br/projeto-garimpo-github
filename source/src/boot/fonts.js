import { defineBoot } from '#q-app'

// Bundled fonts (no Google Fonts request), so the app keeps its look offline and in the APK.
import '@fontsource/josefin-sans/400.css'
import '@fontsource/josefin-sans/500.css'
import '@fontsource/josefin-sans/600.css'
import '@fontsource/josefin-sans/700.css'
import '@fontsource/jetbrains-mono/500.css'

export default defineBoot(() => {})
