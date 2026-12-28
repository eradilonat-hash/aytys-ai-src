/** Canvas түстері CSS айнымалыларын көрмейді, сондықтан тақырыпқа қарай осы жерден алынады. */
const DARK = { gold: '214,179,106', lit: '243,220,164', human: '243,238,227', ai: '224,186,108', horn: '255,226,164', body: '11,11,10', spark: '255,220,150', sparkEnd: '214,160,80' }
const LIGHT: typeof DARK = { gold: '150,110,40', lit: '107,74,16', human: '70,58,40', ai: '138,98,30', horn: '107,74,16', body: '252,246,234', spark: '176,124,40', sparkEnd: '176,124,40' }

export const isLight = () => document.documentElement.dataset.theme === 'light'
export const inks = () => (isLight() ? LIGHT : DARK)
