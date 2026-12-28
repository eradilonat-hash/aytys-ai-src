import { useState } from 'react'
import { useProfile } from '../state/ProfileProvider'
import { levelOf, RANKS, rankIndex } from '../lib/ranks'
import { useProgress } from '../state/ProgressProvider'
import { CurtainLink } from './Curtain'
import { RankBadge } from './RankBadge'
import { GoldButton } from './GoldButton'
import { Sheet } from './Sheet'

function ProfileForm({ onClose }: { onClose: () => void }) {
  const { name, stats, update } = useProfile()
  const { progress } = useProgress()
  const rank = rankIndex(progress.xp)
  const [draft, setDraft] = useState(name)
  const clean = draft.trim().replace(/\s+/g, ' ')

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!clean) return
          update({ name: clean })
          onClose()
        }}
      >
        <label htmlFor="aqyn-name" className="text-ash">Ақындық атың</label>
        <input
          id="aqyn-name"
          value={draft}
          autoFocus
          maxLength={24}
          autoComplete="nickname"
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Мысалы, Біржан"
          className="mt-2 block h-14 w-full border-b border-milk/20 bg-transparent font-display text-2xl outline-none transition-colors placeholder:text-milk/25 focus:border-gold"
        />
        <p className="mt-4 leading-relaxed text-ash">
          Атың мен нәтижелерің тек осы құрылғыда сақталады. Құпиясөз де, пошта да керек емес.
        </p>
        <GoldButton type="submit" disabled={!clean} className="mt-6 w-full">{name ? 'Сақтау' : 'Кіру'}</GoldButton>
      </form>
      <div className="mt-8 flex items-center gap-4 rounded-2xl border border-gold/30 p-4">
        <RankBadge rank={rank} className="size-16" />
        <div className="min-w-0">
          <p className="font-display text-xl text-gold-lit">{RANKS[rank].name}</p>
          <p className="text-ash tabular-nums">{levelOf(progress.xp)}-деңгей, {progress.xp} XP</p>
          <CurtainLink to="/profile" onClick={onClose} className="inline-flex min-h-11 items-center underline decoration-gold/50 underline-offset-4 hover:text-gold-lit">Толық профиль</CurtainLink>
        </div>
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-milk/10 pt-6">
        <div><dt className="text-ash">Айтыс өткізді</dt><dd className="mt-1 font-display text-5xl">{stats.played}</dd></div>
        <div><dt className="text-ash">Жеңді</dt><dd className="mt-1 font-display text-5xl text-gold">{stats.won}</dd></div>
      </dl>
      {name && (
        <button type="button" onClick={() => { update({ name: '' }); onClose() }} className="mt-8 min-h-11 self-start text-ash underline decoration-milk/25 underline-offset-4 hover:text-milk">
          Шығу
        </button>
      )}
    </>
  )
}

export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { name } = useProfile()
  return (
    <Sheet open={open} onClose={onClose} title={name ? 'Профиль' : 'Кіру'}>
      <ProfileForm onClose={onClose} />
    </Sheet>
  )
}
