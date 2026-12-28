import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AiOpponentCard } from '../components/arena/AiOpponentCard'
import { ArenaHeader, type ArenaSheet } from '../components/arena/ArenaHeader'
import { ArenaIntro } from '../components/arena/ArenaIntro'
import { DuelHistory } from '../components/arena/DuelHistory'
import { CompactVersus, DuelTrack } from '../components/arena/DuelTrack'
import { HistorySheet } from '../components/arena/HistorySheet'
import { MatchResults } from '../components/arena/MatchResults'
import { MatchSettings } from '../components/arena/MatchSettings'
import { PlayerCard } from '../components/arena/PlayerCard'
import { PoemInput } from '../components/arena/PoemInput'
import { SettingsSheet } from '../components/arena/SettingsSheet'
import { GoldButton } from '../components/GoldButton'
import { GoldParticles } from '../components/GoldParticles'
import { Medallion } from '../components/Ornament'
import { ProfileSheet } from '../components/ProfileSheet'
import { useVisualViewport } from '../hooks/useVisualViewport'
import { STYLES } from '../data/verses'
import { playPhrase, startBacking, strum } from '../lib/audio'
import { findSpeaker, speak } from '../lib/voice'
import { currentRound, tally, topicName, visibleResults, type Match, type MatchSettings as Settings } from '../lib/match'
import { useMatch } from '../state/MatchProvider'
import { useProfile } from '../state/ProfileProvider'

const INTRO_MS = 2300
const AI_STATUS = {
  thinking: 'Ойланып жатыр...', reciting: 'Сөйлеп тұр', judging: 'Бағаны күтіп тұр', human: 'Сені тыңдап тұр', error: 'Байланыс үзілді', finished: 'Айтыс бітті',
}
const HUMAN_STATUS = {
  thinking: 'Жауап күтіп тұр', reciting: 'Тыңдап тұр', judging: 'Бағаны күтіп тұр', human: 'Сенің кезегің', error: 'Күтіп тұр', finished: 'Айтыс бітті',
}

function Duel({ match, onResults }: { match: Match; onResults: () => void }) {
  const { dispatch, stage, draft } = useMatch()
  const { displayName, sound, effects, voice, volume } = useProfile()
  const { status, settings } = match
  const [intro, setIntro] = useState(match.turns.length === 0)
  useEffect(() => {
    if (!intro) return
    const timer = setTimeout(() => setIntro(false), INTRO_MS)
    return () => clearTimeout(timer)
  }, [intro])

  // Кезек ауысқанда домбыра шертіледі. Бет ашылған сәтте үнсіз.
  const previous = useRef(status)
  useEffect(() => {
    const changed = previous.current !== status
    previous.current = status
    if (!changed || !sound) return
    if (status === 'reciting') return startBacking()
    // Раунд біткен соң қысқа қайырым, кіріспеден кейін бір-ақ шертім.
    if (status === 'human') return match.results.length ? playPhrase('turn') : strum(62)
    // Раунд саны тек күймен бірге тексеріледі.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, sound])
  useEffect(() => {
    if (intro && sound) return playPhrase('intro')
    // Кіріспе бір-ақ рет ойналады.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Мәтін мен дауыс қатар жүреді, кезек екеуі де біткенде ауысады.
  const pending = useRef({ text: false, voice: false })
  const settle = useCallback(() => {
    if (!pending.current.text && !pending.current.voice) dispatch({ type: 'recited' })
  }, [dispatch])
  const lastTurn = match.turns.at(-1)
  useEffect(() => {
    if (status !== 'reciting' || !lastTurn || intro) return
    pending.current = { text: true, voice: voice }
    if (!voice) return
    const controller = new AbortController()
    void findSpeaker()
      .then((speaker) => (speaker ? speak(lastTurn.lines, { signal: controller.signal, volume: Math.max(0.3, volume) }) : undefined))
      .catch(() => {})
      .finally(() => {
        if (controller.signal.aborted) return
        pending.current.voice = false
        settle()
      })
    return () => controller.abort()
    // Дауыс әр шумаққа бір рет қосылады.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, lastTurn?.id, intro, voice])

  const finished = status === 'finished'
  useEffect(() => {
    if (!finished) return
    const timer = setTimeout(onResults, 3200)
    return () => clearTimeout(timer)
  }, [finished, onResults])

  const recited = useCallback(() => {
    pending.current.text = false
    settle()
  }, [settle])
  const round = currentRound(match)
  const score = tally(visibleResults(match))
  const side = status === 'human' ? 'human' : 'ai'
  const thinking = status === 'thinking'
  const track = { side, round, total: settings.rounds, pulse: `${round}-${side}` } as const

  return (
    <motion.main exit={{ opacity: 0 }} transition={{ duration: 0.4 }} className="relative flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(13rem,17rem)_minmax(0,1fr)_minmax(13rem,17rem)]">
      <CompactVersus {...track} name={displayName} humanStatus={HUMAN_STATUS[status]} aiStatus={AI_STATUS[status]} thinking={thinking} speaking={status === 'reciting' && !intro} score={score} />
      <PlayerCard name={displayName} status={HUMAN_STATUS[status]} active={side === 'human'} wins={score.human} total={settings.rounds} />
      <section aria-label="Айтыс" className="relative flex min-h-0 flex-1 flex-col lg:border-x lg:border-milk/10 lg:bg-graphite/40">
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <Medallion className="slow-spin size-[46rem] shrink-0 text-gold/[0.055]" />
        </div>
        {effects && <GoldParticles active={thinking} burst={round} className="absolute inset-0 h-full w-full opacity-70" />}
        <DuelTrack {...track} />
        <DuelHistory match={match} stage={stage} draft={draft} name={displayName} paused={intro} onRecited={recited} onRetry={() => dispatch({ type: 'retry' })} />
        {finished ? (
          <div className="relative z-10 flex shrink-0 items-center justify-between gap-4 border-t border-gold/50 bg-graphite px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-8">
            <p className="font-display text-xl">Соңғы сөз айтылды</p>
            <GoldButton onClick={onResults} className="!min-h-12 !text-base">Нәтижені көру</GoldButton>
          </div>
        ) : (
          <PoemInput
            myTurn={status === 'human'}
            settings={settings}
            spoken={match.turns.map((t) => t.lines)}
            suggested={match.suggested}
            canSuggest={!thinking}
            onSubmit={(lines) => dispatch({ type: 'submit', lines })}
            onSuggest={(topic) => dispatch({ type: 'suggest', topic })}
          />
        )}
      </section>
      <AiOpponentCard status={AI_STATUS[status]} active={side === 'ai'} thinking={thinking} speaking={status === 'reciting' && !intro} wins={score.ai} total={settings.rounds} />
      <AnimatePresence>
        {intro && <ArenaIntro name={displayName} detail={`${topicName(settings.topic)}, ${STYLES[settings.style].name.toLowerCase()}, ${settings.rounds} раунд`} />}
      </AnimatePresence>
    </motion.main>
  )
}

export function ArenaPage() {
  const { match, dispatch } = useMatch()
  const { displayName, history, saveMatch } = useProfile()
  const [sheet, setSheet] = useState<ArenaSheet | null>(null)
  const [lastSettings, setLastSettings] = useState<Settings | undefined>(match?.settings)
  // Аяқталған айтыспен оралса, бірден нәтиже ашылады.
  const [resultsFor, setResultsFor] = useState(match?.status === 'finished' ? match.id : null)
  useVisualViewport()

  const start = (settings: Settings) => {
    setLastSettings(settings)
    dispatch({ type: 'start', id: crypto.randomUUID?.() ?? String(Date.now()), settings })
  }
  const quit = () => {
    setSheet(null)
    dispatch({ type: 'quit' })
  }
  const showResults = useCallback(() => setResultsFor(match?.id ?? null), [match?.id])

  return (
    <div className={`fixed inset-x-0 top-0 flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-ink ${match ? '' : 'max-md:pb-[calc(var(--bar)+env(safe-area-inset-bottom))]'}`}>
      <ArenaHeader onOpen={setSheet} />
      <AnimatePresence mode="wait">
        {!match ? (
          <MatchSettings key="setup" initial={lastSettings} onStart={start} />
        ) : resultsFor === match.id ? (
          <MatchResults
            key={`results-${match.id}`}
            match={match}
            name={displayName}
            saved={history.some((m) => m.id === match.id)}
            onSave={() => saveMatch(match)}
            onAgain={() => start(match.settings)}
            onSetup={quit}
          />
        ) : (
          <Duel key={match.id} match={match} onResults={showResults} />
        )}
      </AnimatePresence>
      <ProfileSheet open={sheet === 'profile'} onClose={() => setSheet(null)} />
      <HistorySheet open={sheet === 'history'} onClose={() => setSheet(null)} />
      <SettingsSheet open={sheet === 'settings'} onClose={() => setSheet(null)} match={match} onQuit={quit} />
    </div>
  )
}
