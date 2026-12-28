/** Домбыра шертілгенін 3D көрініске, толқынға және дыбысқа бірдей жеткізетін ортақ сигнал. */
type Listener = (strength: number) => void
const listeners = new Set<Listener>()

export const onPluck = (fn: Listener) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
export const emitPluck = (strength = 1) => listeners.forEach((fn) => fn(strength))
