import { Check, Download, Trash2, Upload } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { AchievementBadge } from '../components/AchievementBadge'
import { Avatar, AVATARS } from '../components/Avatar'
import { FavoriteButton } from '../components/FavoriteButton'
import { GoldButton, GoldLink } from '../components/GoldButton'
import { InstallApp } from '../components/InstallApp'
import { CARD, Page } from '../components/Page'
import { RankBadge } from '../components/RankBadge'
import { createBackup, parseBackup, restoreBackup } from '../lib/backup'
import { formatDate, formatDay } from '../lib/dates'
import { ACHIEVEMENTS, dayKey, GROUPS, type Achievement } from '../lib/progress'
import { levelProgress, RANKS, rankProgress } from '../lib/ranks'
import { useProfile } from '../state/ProfileProvider'
import { useProgress } from '../state/ProgressProvider'

const ease = [0.16, 1, 0.3, 1] as const
const H2 = 'text-3xl md:text-4xl'

function Bar({ share, label }: { share: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} className="h-2.5 overflow-hidden rounded-full bg-milk/10">
      <motion.div className="h-full origin-left rounded-full bg-gold" initial={{ scaleX: 0 }} animate={{ scaleX: share }} transition={{ duration: 1.1, ease }} />
    </div>
  )
}

function Identity() {
  const { name, displayName, update } = useProfile()
  const { progress, send } = useProgress()
  const [draft, setDraft] = useState(name)
  const clean = draft.trim().replace(/\s+/g, ' ')
  const level = levelProgress(progress.xp)
  const rank = rankProgress(progress.xp)
  return (
    <section aria-label="Ақын" className={`${CARD} corner grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14`}>
      <div>
        <div className="flex items-center gap-5">
          <Avatar id={progress.avatar} className="size-24 md:size-32" />
          <div className="min-w-0">
            <p className="truncate font-display text-3xl md:text-5xl">{displayName}</p>
            <p className="mt-1 text-lg text-gold-lit">{RANKS[rank.at].name}</p>
          </div>
        </div>
        <form className="mt-7" onSubmit={(e) => { e.preventDefault(); if (clean) update({ name: clean }) }}>
          <label htmlFor="nick" className="text-ash">Ақындық атың</label>
          <div className="mt-1 flex items-end gap-3">
            <input id="nick" value={draft} maxLength={24} autoComplete="nickname" onChange={(e) => setDraft(e.target.value)} placeholder="Мысалы, Біржан" className="h-12 min-w-0 flex-1 border-b border-milk/25 bg-transparent font-display text-xl outline-none placeholder:text-ash focus:border-gold" />
            <GoldButton type="submit" disabled={!clean || clean === name} className="!min-h-12 !px-6 !text-base">Сақтау</GoldButton>
          </div>
        </form>
        <fieldset className="mt-7">
          <legend className="text-ash">Таңбаң</legend>
          <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10 lg:grid-cols-5 xl:grid-cols-10">
            {AVATARS.map((a) => (
              <label key={a.id} title={a.name} className={`flex cursor-pointer items-center justify-center rounded-full p-1 transition has-focus-visible:outline-2 has-focus-visible:outline-gold-lit ${progress.avatar === a.id ? 'bg-gold' : 'hover:bg-milk/15'}`}>
                <input type="radio" name="avatar" className="sr-only" aria-label={a.name} checked={progress.avatar === a.id} onChange={() => send({ type: 'avatar', id: a.id })} />
                <Avatar id={a.id} className="aspect-square w-full max-w-14" />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-col justify-center gap-7">
        <div className="flex items-center gap-5">
          <RankBadge rank={rank.at} className="size-28 md:size-36" />
          <div>
            <p className="font-display text-5xl leading-none tabular-nums md:text-6xl">{level.level}<span className="ml-2 text-2xl text-ash">деңгей</span></p>
            <p className="mt-2 text-lg tabular-nums text-gold-lit">{progress.xp} XP</p>
          </div>
        </div>
        <div>
          <p className="mb-2 flex justify-between gap-4 text-ash"><span>Келесі деңгейге</span><span className="tabular-nums">{level.into} / {level.need} XP</span></p>
          <Bar share={level.share} label="Келесі деңгейге дейін" />
        </div>
        <p className="leading-relaxed text-ash">{rank.next ? `«${rank.next.name}» дәрежесіне ${rank.left} XP қалды.` : 'Ең биік дәрежеге жеттің.'}</p>
      </div>
    </section>
  )
}

function Stats() {
  const { counters: c } = useProgress().progress
  const rows = [['Айтыс', c.matches], ['Жеңіс', c.wins], ['Жеңіліс', c.losses], ['Тең', c.draws], ['Ең ұзақ жеңіс тізбегі', c.bestStreak], ['Екеуара айтыс', c.duels], ['Өз шумағың', c.verses], ['11 буындық шумақ', c.exact]] as const
  const share = c.matches ? Math.round((c.wins / c.matches) * 100) : null
  return (
    <section aria-labelledby="stats" className="mt-16">
      <h2 id="stats" className={H2}>Нәтижелер</h2>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-milk/12 bg-milk/12 md:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1 bg-graphite p-4 md:p-6"><dt className="text-ash">{label}</dt><dd className="font-display text-4xl tabular-nums md:text-5xl">{value}</dd></div>
        ))}
      </dl>
      <p className="mt-4 text-ash">
        {share !== null && `AI ақынмен айтыстардың ${share}%-ында жеңдің. `}
        {c.unsorted > 0 && `Бұрынғы нұсқада ойналған ${c.unsorted} айтыстың жеңіліс не тең екені жазылмаған, сондықтан олар тек жалпы санға кіреді.`}
      </p>
    </section>
  )
}

function Ladder() {
  const { xp } = useProgress().progress
  const { at } = rankProgress(xp)
  return (
    <section aria-labelledby="ranks" className="mt-16">
      <h2 id="ranks" className={H2}>Дәрежелер</h2>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {RANKS.map((r, i) => (
          <li key={r.name} aria-current={i === at ? 'step' : undefined} className={`flex items-center gap-4 rounded-2xl border p-4 xl:flex-col xl:text-center ${i === at ? 'border-gold bg-gold/10' : 'border-milk/12'}`}>
            <RankBadge rank={i} locked={i > at} className="size-20" />
            <div>
              <h3 className="font-display text-xl leading-tight">{r.name}</h3>
              <p className="mt-1 text-sm tabular-nums text-ash">{r.from} XP</p>
              <p className="mt-1 text-sm leading-snug text-ash">{r.note}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Achievements() {
  const { progress } = useProgress()
  const got = ACHIEVEMENTS.filter((a) => progress.achievements[a.id])
  const recent = [...got].sort((a, b) => progress.achievements[b.id] - progress.achievements[a.id])
  return (
    <section aria-labelledby="achievements" className="mt-16">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6"><h2 id="achievements" className={H2}>Жетістіктер</h2><p className="text-lg tabular-nums text-ash">{got.length} / {ACHIEVEMENTS.length}</p></div>
      {(Object.keys(GROUPS) as Achievement['group'][]).map((group) => (
        <div key={group} className="mt-7">
          <h3 className="font-display text-2xl text-gold">{GROUPS[group]}</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ACHIEVEMENTS.filter((a) => a.group === group).map((a) => {
              const open = Boolean(progress.achievements[a.id])
              const value = Math.min(a.goal, a.value(progress))
              return (
                <li key={a.id} className={`flex items-center gap-4 rounded-2xl border p-3.5 ${open ? 'border-gold/50 bg-gold/[0.07]' : 'border-milk/12'}`}>
                  <AchievementBadge item={a} open={open} />
                  <div className="min-w-0 flex-1">
                    <h4 className="font-display text-lg leading-tight">{a.name}{open && <Check className="ml-1.5 inline size-4 text-gold" aria-label="алынды" />}</h4>
                    <p className="mt-0.5 text-sm leading-snug text-ash">{a.how}</p>
                    {!open && a.goal > 1 && (
                      <div className="mt-2 flex items-center gap-2 text-sm tabular-nums text-ash">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-milk/10"><span className="block h-full rounded-full bg-gold" style={{ width: `${(value / a.goal) * 100}%` }} /></span>{value} / {a.goal}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <h3 className="mt-10 font-display text-2xl text-gold">Жетістіктер тарихы</h3>
      {recent.length ? (
        <ol className="mt-3 border-l border-gold/50 pl-5">
          {recent.map((a) => (
            <li key={a.id} className="relative py-2 before:absolute before:top-4.5 before:-left-[1.53rem] before:size-2 before:rotate-45 before:bg-gold">
              <span className="font-display text-lg">{a.name}</span> <time className="ml-2 text-sm text-ash">{formatDate(progress.achievements[a.id])}</time>
            </li>
          ))}
        </ol>
      ) : <p className="mt-2 text-ash">Әзірге бос. Алғашқы айтысың не тапсырмаң осында жазылады.</p>}
    </section>
  )
}

function Favorites() {
  const { favorites } = useProgress().progress
  return (
    <section aria-labelledby="favorites" className="mt-16">
      <h2 id="favorites" className={H2}>Таңдаулы шумақтар</h2>
      {favorites.length ? (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {favorites.map((f) => (
            <li key={f.id} className={`${CARD} corner !p-6`}>
              <blockquote className="font-display text-xl leading-relaxed">{f.lines.map((line, i) => <p key={i}>{line}</p>)}</blockquote>
              <div className="mt-3 flex items-center justify-between text-ash"><span>{f.author}, {formatDay(f.at)}</span><FavoriteButton lines={f.lines} author={f.author} /></div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 text-lg leading-relaxed text-ash">
          <p>Айтыста ұнаған шумақтың қасындағы жүрекшені бас, сонда ол осында тұрады.</p>
          <GoldLink to="/arena" className="mt-5 !min-h-12 !text-base">Аренаға шығу</GoldLink>
        </div>
      )}
    </section>
  )
}

const OUTLINE = 'inline-flex min-h-12 items-center gap-2 rounded-full border border-milk/25 px-6 transition-colors hover:border-gold hover:text-gold-lit'

function Storage() {
  const file = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState<ReturnType<typeof parseBackup>>(null)
  const [wiping, setWiping] = useState(false)

  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(localStorage, new Date()), null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `aytys-ai-${dayKey(Date.now())}.json` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    setNote('Файл жүктеу қалтасына сақталды.')
  }
  const open = async (picked: File | undefined) => {
    if (file.current) file.current.value = ''
    if (!picked) return
    const parsed = picked.size < 5_000_000 ? parseBackup(await picked.text()) : null
    setPending(parsed)
    setNote(parsed ? null : 'Бұл файл AYTYS AI-дан шықпаған не бүлінген. Ештеңе өзгерген жоқ.')
  }
  const replace = () => {
    if (!pending) return
    try {
      restoreBackup(localStorage, pending)
      location.reload()
    } catch {
      setPending(null)
      setNote('Құрылғыда орын жетпеді, жетістік жазылмады.')
    }
  }
  return (
    <section aria-labelledby="storage" className="mt-16">
      <h2 id="storage" className={H2}>Жетістікті сақтау</h2>
      <p className="mt-3 max-w-3xl leading-relaxed text-ash">Барлық нәтиже тек осы құрылғыда тұрады. Телефон ауыстырсаң не браузерді тазартсаң, алдымен файлға шығарып ал.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={save} className={OUTLINE}><Download className="size-5" aria-hidden /> Файлға шығару</button>
        <button type="button" onClick={() => file.current?.click()} className={OUTLINE}><Upload className="size-5" aria-hidden /> Файлдан қайтару</button>
        <button type="button" onClick={() => setWiping(true)} className="inline-flex min-h-12 items-center gap-2 px-4 text-ash hover:text-milk"><Trash2 className="size-5" aria-hidden /> Басынан бастау</button>
        <input ref={file} type="file" accept="application/json,.json" aria-label="Жетістік файлы" onChange={(e) => void open(e.target.files?.[0])} className="hidden" />
      </div>
      <InstallApp className="mt-5" />
      <div role="status" className="mt-4 text-gold-lit">{note}</div>
      {pending && (
        <div className="mt-2 rounded-2xl border border-gold p-5">
          <p>Осы құрылғыдағы нәтиже файлдағымен ауыстырылады. Жалғастырамыз ба?</p>
          <div className="mt-4 flex gap-3"><GoldButton onClick={replace} className="!min-h-12 !text-base">Ауыстыру</GoldButton><button type="button" onClick={() => setPending(null)} className={OUTLINE}>Бас тарту</button></div>
        </div>
      )}
      {wiping && (
        <div className="mt-2 rounded-2xl border border-gold p-5">
          <p>Ұпайың, жетістіктерің, таңдаулы шумақтарың мен айтыс тарихың өшеді. Қайтару мүмкін емес.</p>
          <div className="mt-4 flex gap-3">
            <GoldButton onClick={() => { restoreBackup(localStorage, parseBackup('{"app":"aytys-ai","version":1,"data":{"progress":{}}}')!); location.reload() }} className="!min-h-12 !text-base">Бәрін өшіру</GoldButton>
            <button type="button" onClick={() => setWiping(false)} className={OUTLINE}>Бас тарту</button>
          </div>
        </div>
      )}
    </section>
  )
}

export function ProfilePage() {
  return (
    <Page id="profile" title="Ақын профилі" lead="Айтысқан, жаттыққан, оқыған сайын ұпай жиналады. Ұпайың деңгей мен дәрежеңді көтереді.">
      <Identity />
      <Stats />
      <Ladder />
      <Achievements />
      <Favorites />
      <Storage />
    </Page>
  )
}
