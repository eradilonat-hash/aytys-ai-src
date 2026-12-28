import { CircleHelp, Lightbulb, SendHorizontal } from 'lucide-react'
import { useRef, useState } from 'react'
import { topicName, type MatchSettings, type TopicChoice } from '../../lib/match'
import { countSyllables, splitLines, validateVerse, type VerseIssue } from '../../lib/poetics'
import { layVerse } from '../../lib/voice'
import { GoldButton } from '../GoldButton'
import { Sheet } from '../Sheet'
import { HelpPanel } from './HelpPanel'
import { TopicPicker } from './TopicPicker'
import { MicButton, MicConsent, MicWave, useListening } from './VoiceInput'

const LIMIT = 320
const BEAT = 11
const ISSUES: Record<VerseIssue, string> = {
  'too-short': 'Кемінде екі тармақ жаз. Әр тармақты жаңа жолдан баста.',
  'not-cyrillic': 'Шумақты қазақ кирилл әрпімен жаз.',
  repeat: 'Бұл шумақ айтылып қойды. Жаңасын шығар.',
}
/** Экран пернетақтасында Shift+Enter жоқ, сондықтан ол жерде Enter жаңа жол ашады. */
const touchKeyboard = () => matchMedia('(pointer: coarse)').matches

interface Props {
  myTurn: boolean
  settings: MatchSettings
  spoken: string[][]
  suggested: TopicChoice | null
  canSuggest: boolean
  onSubmit: (lines: string[]) => void
  onSuggest: (topic: TopicChoice | null) => void
}

export function PoemInput({ myTurn, spoken, suggested, canSuggest, onSubmit, onSuggest }: Props) {
  const [text, setText] = useState('')
  const [issue, setIssue] = useState<VerseIssue | null>(null)
  const [sheet, setSheet] = useState<'topic' | 'help' | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const rows = text.split('\n')
  const touch = touchKeyboard()

  const change = (value: string) => {
    setText(value.split('\n').slice(0, 4).join('\n').slice(0, LIMIT))
    setIssue(null)
  }
  // Дауыспен айтылған сөз бұрын жазылған тармақтардың соңынан жалғасады.
  const typed = useRef<string[]>([])
  const listening = useListening((spokenText) => change(layVerse(spokenText, typed.current).join('\n')))
  const mic = { ...listening, toggle: () => {
    if (!listening.active) {
      const lines = splitLines(text)
      typed.current = lines.length < 4 ? lines : []
    }
    listening.toggle()
  } }

  const submit = () => {
    if (!myTurn) return
    listening.stop()
    const problem = validateVerse(text, spoken)
    setIssue(problem)
    if (problem) return field.current?.focus()
    onSubmit(splitLines(text))
    setText('')
  }
  const insert = (value: string) => {
    change(value)
    setSheet(null)
  }

  const hint = issue
    ? ISSUES[issue]
    : listening.active
      ? 'Тыңдап тұрмын. Тоқтатқан соң мәтінді түзете аласың'
    : listening.problem
      ? listening.problem
    : suggested
      ? `Келесі тақырып: ${topicName(suggested)}`
      : myTurn ? (touch ? 'Төрт тармақ, әрқайсысы 11 буын' : 'Enter — жіберу, Shift + Enter — жаңа тармақ') : 'Ақын сөйлеп болғанша жауабыңды дайындай бер'

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className={`relative z-10 shrink-0 border-t bg-graphite px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[border-color,box-shadow] duration-700 md:px-6 md:pt-4 md:pb-5 ${myTurn ? 'border-gold/60 shadow-[0_-24px_70px_-30px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]' : 'border-milk/10'}`}
    >
      <div className="mx-auto max-w-4xl">
        <MicWave on={listening.active} />
        <div className="flex gap-3 rounded-2xl border border-milk/14 bg-ink/70 px-4 py-2 transition-colors duration-300 focus-within:border-gold/70">
          <label htmlFor="poem" className="sr-only">Сенің шумағың</label>
          <textarea
            id="poem"
            ref={field}
            value={text}
            rows={Math.max(2, Math.min(4, rows.length))}
            wrap="off"
            maxLength={LIMIT}
            spellCheck={false}
            autoComplete="off"
            enterKeyHint={touch ? 'enter' : 'send'}
            placeholder="Өз жауабыңды осы жерге жаз..."
            aria-invalid={issue !== null}
            aria-describedby="poem-hint"
            onChange={(event) => change(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
              if (event.shiftKey || touch) return
              event.preventDefault()
              submit()
            }}
            className="min-w-0 flex-1 resize-none overflow-y-hidden bg-transparent font-display text-[1.1rem] leading-8 outline-none placeholder:text-milk/35 md:text-[1.35rem]"
          />
          {/* Әр тармақтың буын саны. 11 болғанда алтынмен жанады. */}
          <div aria-hidden className="w-6 shrink-0 text-right text-sm tabular-nums" title="Буын саны">
            {rows.map((line, i) => {
              const count = countSyllables(line)
              return <p key={i} className={`h-8 leading-8 transition-colors duration-300 ${count === BEAT ? 'text-gold-lit' : 'text-ash'}`}>{count || ''}</p>
            })}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-4 text-sm">
          <p id="poem-hint" role="status" className={`truncate ${issue || listening.problem ? 'whitespace-normal text-gold-lit' : 'text-ash'}`}>{hint}</p>
          <p className="shrink-0 text-ash tabular-nums" aria-label={`${LIMIT} таңбаның ${text.length} қолданылды`}>{text.length} / {LIMIT}</p>
        </div>

        <div className="mt-2.5 flex items-center gap-1 md:gap-2">
          <MicButton listening={mic} off={!myTurn} />
          <button type="button" disabled={!canSuggest} onClick={() => setSheet('topic')} className="flex min-h-12 items-center gap-2 rounded-full px-3 text-[0.95rem] whitespace-nowrap text-milk/85 transition-colors hover:bg-milk/6 hover:text-gold-lit disabled:opacity-35 md:px-4 md:text-base">
            <Lightbulb className={`size-5 ${suggested ? 'fill-gold text-gold' : ''}`} aria-hidden /> <span>Тақырып<span className="max-sm:hidden lg:max-xl:hidden"> ұсыну</span></span>
          </button>
          <button type="button" onClick={() => setSheet('help')} className="flex min-h-12 items-center gap-2 rounded-full px-3 text-[0.95rem] text-milk/85 transition-colors hover:bg-milk/6 hover:text-gold-lit md:px-4 md:text-base">
            <CircleHelp className="size-5 max-sm:hidden" aria-hidden /> Көмек
          </button>
          <GoldButton type="submit" disabled={!myTurn || !text.trim()} className="ml-auto shrink-0 !min-h-12 !px-5 !text-base md:!px-8 lg:max-xl:!px-4">
            Жіберу <SendHorizontal className="size-4 shrink-0 max-sm:hidden" aria-hidden />
          </GoldButton>
        </div>
      </div>

      <MicConsent listening={mic} />
      <Sheet open={sheet === 'topic'} onClose={() => setSheet(null)} title="Тақырып ұсыну">
        <TopicPicker current={suggested} onPick={(topic) => { onSuggest(topic); setSheet(null) }} />
      </Sheet>
      <Sheet open={sheet === 'help'} onClose={() => setSheet(null)} title="Көмек">
        <HelpPanel
          draft={text}
          spoken={spoken}
          onRhyme={(word) => insert(text && !/\s$/.test(text) ? `${text} ${word}` : text + word)}
          onSample={insert}
        />
      </Sheet>
    </form>
  )
}
