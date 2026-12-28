import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { LEVELS, MAIN_TOPICS, ROUND_OPTIONS, STYLES, TOPICS, type Level, type Style } from '../../data/verses'
import { DEFAULT_SETTINGS, type MatchSettings as Settings, type TopicChoice } from '../../lib/match'
import { useAqynMode } from '../../services/aqyn'
import { GoldButton } from '../GoldButton'
import { Medallion } from '../Ornament'
import { RingBust } from '../RingBust'
import { CHIP, chipTone } from './TopicPicker'

function Choice({ group, selected, onSelect, children, className = '' }: { group: string; selected: boolean; onSelect: () => void; children: ReactNode; className?: string }) {
  return (
    <label className={`flex cursor-pointer items-center justify-center text-center ${CHIP} ${chipTone(selected)} ${className}`}>
      <input type="radio" name={group} checked={selected} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  )
}

function Row({ legend, note, children }: { legend: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-x-8 gap-y-2.5 border-t border-milk/10 py-3 md:grid-cols-[9.5rem_1fr] md:py-5">
      <legend className="float-left contents font-display text-xl"><span className="font-display text-xl md:pt-2">{legend}</span></legend>
      <div>
        <div className="flex flex-wrap gap-2">{children}</div>
        {note && <p className="mt-2 text-sm text-ash max-md:hidden">{note}</p>}
      </div>
    </fieldset>
  )
}

const sameTopic = (a: TopicChoice, b: TopicChoice) =>
  a.kind === b.kind && (a.kind !== 'topic' || (b.kind === 'topic' && a.id === b.id))

/** Айтысқа дейінгі дайындық. Әдепкі таңдау дайын тұр, бірден бастауға болады. */
export function MatchSettings({ initial, onStart }: { initial?: Settings; onStart: (settings: Settings) => void }) {
  const [settings, setSettings] = useState<Settings>(initial ?? DEFAULT_SETTINGS)
  const [ownTopic, setOwnTopic] = useState(initial?.topic.kind === 'custom' ? initial.topic.text : '')
  const mode = useAqynMode()
  const isDemo = mode === 'demo'
  const patch = (part: Partial<Settings>) => setSettings((s) => ({ ...s, ...part }))
  const { level, style, topic, rounds } = settings
  const custom = topic.kind === 'custom'
  const ready = !custom || ownTopic.trim().length > 1

  return (
    <motion.main
      className="relative flex min-h-0 flex-1 overflow-y-auto overscroll-contain"
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.4 }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden max-lg:hidden">
        <Medallion className="slow-spin absolute top-1/2 left-1/2 size-[62rem] -translate-1/2 text-gold/[0.07]" />
        <RingBust kind="human" yaw={0.6} className="absolute bottom-0 -left-16 h-[34rem] w-[26rem] opacity-60 xl:left-0" />
        <RingBust kind="ai" yaw={-0.6} className="absolute -right-16 bottom-0 h-[34rem] w-[26rem] opacity-80 xl:right-0" />
      </div>

      <motion.form
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) onStart(custom ? { ...settings, topic: { kind: 'custom', text: ownTopic.trim() } } : settings)
        }}
        className="relative m-auto flex w-full max-w-[45rem] flex-col px-4 max-md:min-h-full md:rounded-[1.75rem] md:border md:border-milk/12 md:bg-graphite/92 md:px-10 md:shadow-[0_60px_140px_-40px_var(--color-shade),inset_0_1px_0_color-mix(in_srgb,var(--color-milk)_7%,transparent)] md:backdrop-blur-xl"
      >
        <h2 className="pt-4 pb-3 text-3xl md:pt-8 md:pb-6 md:text-5xl">Айтысқа дайындал</h2>

        <Row legend="Деңгей" note={`${LEVELS[level].note}.`}>
          {(Object.keys(LEVELS) as Level[]).map((id) => (
            <Choice key={id} group="level" selected={level === id} onSelect={() => patch({ level: id })}>{LEVELS[id].name}</Choice>
          ))}
        </Row>
        <Row legend="Ақын мәнері" note={`${STYLES[style].note}.`}>
          {(Object.keys(STYLES) as Style[]).map((id) => (
            <Choice key={id} group="style" selected={style === id} onSelect={() => patch({ style: id })}>{STYLES[id].name}</Choice>
          ))}
        </Row>
        <Row legend="Тақырып">
          {([{ kind: 'free' }, ...MAIN_TOPICS.map((id) => ({ kind: 'topic', id }))] as TopicChoice[]).map((option) => (
            <Choice key={option.kind === 'topic' ? option.id : option.kind} group="topic" selected={sameTopic(topic, option)} onSelect={() => patch({ topic: option })}>
              {option.kind === 'topic' ? TOPICS[option.id].name : 'Еркін тақырып'}
            </Choice>
          ))}
          <Choice group="topic" selected={custom} onSelect={() => patch({ topic: { kind: 'custom', text: ownTopic } })}>Өз тақырыбым</Choice>
          {custom && (
            <div className="w-full">
              <input
                aria-label="Өз тақырыбың"
                autoFocus
                value={ownTopic}
                maxLength={40}
                onChange={(event) => setOwnTopic(event.target.value)}
                placeholder="Тақырыбыңды жаз"
                className="h-12 w-full border-b border-milk/20 bg-transparent font-display text-xl outline-none placeholder:text-milk/30 focus:border-gold"
              />
              {isDemo && <p className="mt-2 text-sm text-ash">Демо ақын тақырыпты түйін сөзінен таниды. Танымаса, өз мәнерімен жауап береді.</p>}
            </div>
          )}
        </Row>
        <Row legend="Раунд саны">
          {ROUND_OPTIONS.map((count) => (
            <Choice key={count} group="rounds" selected={rounds === count} onSelect={() => patch({ rounds: count })} className="min-w-16 tabular-nums">{count}</Choice>
          ))}
        </Row>

        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-milk/10 bg-ink/90 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-lg md:static md:mx-0 md:bg-transparent md:px-0 md:pt-6 md:pb-8 md:backdrop-blur-none">
          <GoldButton type="submit" disabled={!ready} className="cta-breathe !min-h-16 w-full !text-xl">
            АЙТЫСТЫ БАСТАУ <ArrowRight className="size-5" aria-hidden />
          </GoldButton>
          {isDemo && <p className="mt-2.5 text-center text-sm text-ash">Демо режим: шумақтар алдын ала жазылған.</p>}
          {mode === 'gemini' && <p className="mt-2.5 text-center text-sm text-ash">18+. Мәтін Google Gemini-ге жіберіледі, жеке мәлімет жазба.</p>}
        </div>
      </motion.form>
    </motion.main>
  )
}
