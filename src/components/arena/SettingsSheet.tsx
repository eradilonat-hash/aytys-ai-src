import { useEffect, useState } from 'react'
import { LEVELS, STYLES } from '../../data/verses'
import { strum } from '../../lib/audio'
import { topicName, type Match } from '../../lib/match'
import { findSpeaker, type Speaker } from '../../lib/voice'
import { useAqynMode } from '../../services/aqyn'
import { useProfile } from '../../state/ProfileProvider'
import { Sheet } from '../Sheet'

const MODE_NOTES = {
  demo: 'Демо режим: ақын нақты модельге қосылмаған, шумақтары алдын ала жазылған.',
  claude: 'Ақынның шумақтарын Claude тілдік моделі шығарады. Ол үшін айтыстың мәтіні модельге жіберіледі, атың жіберілмейді.',
  gpt: 'Ақынның шумақтарын OpenAI тілдік моделі шығарады. Айтыстың мәтіні модельге жіберіледі, атың жіберілмейді.',
  local: 'Ақынның шумақтарын сайттың өз серверіндегі қазақ тілді модель шығарады. Айтыстың мәтіні сыртқы сервистерге жіберілмейді.',
  gemini: 'Ақынның шумақтарын Google Gemini шығарады. Айтыстың мәтіні Google-ға жіберіледі, оны компания өз өнімдерін жақсартуға қолдана алады және қызметкерлері оқуы мүмкін. Өлеңге жеке мәлімет жазба.',
}

function Toggle({ label, note, checked, disabled = false, onChange }: { label: string; note: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-6 border-t border-milk/10 py-4">
      <span><span className="block text-lg">{label}</span><span className="block text-sm text-ash">{note}</span></span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-milk/18 transition-colors duration-300 peer-checked:bg-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-lit after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-milk after:transition-transform after:duration-300 peer-checked:after:translate-x-5 peer-checked:after:bg-ink" />
    </label>
  )
}

export function SettingsSheet({ open, onClose, match, onQuit }: { open: boolean; onClose: () => void; match: Match | null; onQuit: () => void }) {
  const { sound, effects, theme, volume, voice, update } = useProfile()
  const [speaker, setSpeaker] = useState<Speaker | null | undefined>(undefined)
  useEffect(() => {
    if (open) void findSpeaker().then(setSpeaker)
  }, [open])
  const [confirming, setConfirming] = useState(false)
  const mode = useAqynMode()
  const playing = match && match.status !== 'finished'
  const close = () => {
    setConfirming(false)
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title="Баптаулар">
      <Toggle label="Домбыра үні" note="Кіріспе, раунд аралығы және ақынның сүйемелі" checked={sound} onChange={(value) => update({ sound: value })} />
      <label className={`flex items-center gap-5 pb-4 transition-opacity ${sound ? '' : 'pointer-events-none opacity-40'}`}>
        <span className="text-ash">Дауысы</span>
        <input type="range" min={0} max={1} step={0.05} value={volume} disabled={!sound} onChange={(e) => update({ volume: Number(e.target.value) })} onPointerUp={() => strum()} className="h-11 flex-1 accent-gold" />
        <span className="w-12 text-right tabular-nums">{Math.round(volume * 100)}%</span>
      </label>
      <Toggle
        label="Ақынның дауысы"
        note={speaker === null ? 'Бұл құрылғыда қазақша дауыс жоқ. Microsoft Edge-де бар болуы мүмкін. Шумақ мәтінмен шығады.' : 'Шумақты қазақша дауыстап оқиды'}
        checked={voice && speaker !== null}
        disabled={speaker === null}
        onChange={(value) => update({ voice: value })}
      />
      <Toggle label="Жарық тақырып" note="Күндіз оқуға ыңғайлы" checked={theme === 'light'} onChange={(value) => update({ theme: value ? 'light' : 'dark' })} />
      <Toggle label="Алтын бөлшектер" note="Сөндірсең, экран тынышырақ болады" checked={effects} onChange={(value) => update({ effects: value })} />
      {playing && (
        <section className="mt-6 border-t border-milk/10 pt-6">
          <h3 className="text-xl text-gold">Осы айтыс</h3>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-ash">Деңгей</dt><dd>{LEVELS[match.settings.level].name}</dd>
            <dt className="text-ash">Ақын мәнері</dt><dd>{STYLES[match.settings.style].name}</dd>
            <dt className="text-ash">Тақырып</dt><dd>{topicName(match.settings.topic)}</dd>
            <dt className="text-ash">Раунд саны</dt><dd>{match.settings.rounds}</dd>
          </dl>
          {confirming ? (
            <div className="mt-6">
              <p className="leading-relaxed">Осы айтыс өшіп, дайындық экраны ашылады. Тоқтатамыз ба?</p>
              <div className="mt-4 flex gap-3">
                <button type="button" onClick={() => { setConfirming(false); onQuit() }} className="min-h-12 rounded-full bg-gold px-6 text-ink">Иә, тоқтату</button>
                <button type="button" onClick={() => setConfirming(false)} className="min-h-12 rounded-full border border-milk/20 px-6">Жалғастыру</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="mt-6 min-h-12 rounded-full border border-milk/20 px-6 transition-colors hover:border-gold hover:text-gold-lit">Тоқтатып, қайта баптау</button>
          )}
        </section>
      )}
      {mode && <p className="mt-auto pt-8 text-sm leading-relaxed text-ash">{MODE_NOTES[mode]}</p>}
    </Sheet>
  )
}
