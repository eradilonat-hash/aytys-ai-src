import { createContext, use, useEffect, useMemo, useReducer, useState, type Dispatch, type ReactNode } from 'react'
import { matchReducer, matchWinner, type Match, type MatchAction } from '../lib/match'
import { getAqyn, type Stage } from '../services/aqyn'
import { matchEvent } from '../lib/match-event'
import { useProfile } from './ProfileProvider'
import { useProgress } from './ProgressProvider'
import { readStored, writeStored } from './storage'

const KEY = 'aytys.match.v2'
/** Тексеру бір сәтте өтеді, сондықтан әр кезеңнің жазуы оқылып үлгергенше тұрады. */
const HOLD_MS: Partial<Record<Stage, number>> = { checking: 650, ready: 450 }
const Context = createContext<{ match: Match | null; dispatch: Dispatch<MatchAction>; stage: Stage; /** Ақын шығарып үлгерген тармақтар. */ draft: string[] } | null>(null)

/** Айтыстың күйі беттер арасында да, бет жаңарғанда да сақталады. */
export function MatchProvider({ children }: { children: ReactNode }) {
  const [match, dispatch] = useReducer(matchReducer, null, () => readStored<Match | null>(KEY, null))
  const { recordResult, syncMatch } = useProfile()
  const { send } = useProgress()
  const [stage, setStage] = useState<Stage>('thinking')
  const [draft, setDraft] = useState<string[]>([])
  useEffect(() => writeStored(KEY, match), [match])

  const thinking = match?.status === 'thinking'
  useEffect(() => {
    if (!match || !thinking) return
    const controller = new AbortController()
    const { id, settings, suggested, results, turns } = match
    setStage('thinking')
    setDraft([])
    let shown = Promise.resolve()
    const show = (next: Stage) => {
      shown = shown.then(() => {
        if (controller.signal.aborted) return
        setStage(next)
        return new Promise((done) => setTimeout(done, HOLD_MS[next] ?? 0))
      })
    }
    const ask = async () => {
      const aqyn = await getAqyn()
      controller.signal.throwIfAborted()
      const reply = await aqyn.reply(
        {
          settings,
          topic: suggested ?? settings.topic,
          suggested: suggested !== null,
          round: turns.length ? results.length + 1 : 0,
          history: turns.map(({ side, lines }) => ({ side, lines })),
        },
        controller.signal,
        show,
        (lines) => !controller.signal.aborted && setDraft(lines),
      )
      show('ready')
      await shown
      if (!controller.signal.aborted) dispatch({ type: 'reply', matchId: id, lines: reply.lines, warning: reply.warning, relevance: reply.relevance, awaiting: aqyn.canJudge })
    }
    ask().catch(() => {
      if (!controller.signal.aborted) dispatch({ type: 'fail', matchId: id })
    })
    return () => controller.abort()
    // Сұрау ақын ойлана бастағанда бір-ақ рет жіберіледі.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, match?.turns.length, thinking])

  // Модель раундты шумақ айтылып жатқанда бағалайды, сондықтан күту сезілмейді.
  const awaiting = match?.awaiting
  useEffect(() => {
    if (!match || !awaiting) return
    const controller = new AbortController()
    const { id, settings, turns } = match
    const { round } = turns.at(-1)!
    getAqyn()
      .then((aqyn) => aqyn.judge?.({ topic: settings.topic, history: turns.map(({ side, lines }) => ({ side, lines })) }, controller.signal) ?? null)
      // Модель жауап бермесе, өлшеуіштің бағасы қалады.
      .catch(() => null)
      .then((opinions) => {
        if (!controller.signal.aborted) dispatch({ type: 'opinion', matchId: id, round, opinions })
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.id, match?.turns.length, awaiting])

  useEffect(() => {
    if (match?.status !== 'finished') return
    recordResult(match.id, matchWinner(match) === 'human')
    syncMatch(match)
    // Хабар қазылардың шешімінен бұрын шығып, жеңімпазды айтып қоймауы керек. Қайталанса да бір рет саналады.
    setTimeout(() => send(matchEvent(match)), 4500)
  }, [match, recordResult, syncMatch, send])

  const value = useMemo(() => ({ match, dispatch, stage, draft }), [match, stage, draft])
  return <Context value={value}>{children}</Context>
}

export function useMatch() {
  const value = use(Context)
  if (!value) throw new Error('MatchProvider is missing')
  return value
}
