import { BookOpen, CalendarCheck, FlaskConical, GraduationCap, House, Info, Library, Swords, UserRound, UsersRound, type LucideIcon } from 'lucide-react'

/** Барлық бөлім. Жоғарғы мәзір алғашқы алтауын, телефондағы төменгі жолақ BAR тізімін көрсетеді. */
export const LINKS: { to: string; label: string; short: string; Icon: LucideIcon }[] = [
  { to: '/arena', label: 'Айтыс аренасы', short: 'Арена', Icon: Swords },
  { to: '/duel', label: 'Екеуара айтыс', short: 'Екеуара', Icon: UsersRound },
  { to: '/daily', label: 'Тапсырмалар', short: 'Тапсырма', Icon: CalendarCheck },
  { to: '/school', label: 'Ақын мектебі', short: 'Мектеп', Icon: GraduationCap },
  { to: '/rhymes', label: 'Ұйқас сөздігі', short: 'Сөздік', Icon: BookOpen },
  { to: '/library', label: 'Кітапхана', short: 'Кітапхана', Icon: Library },
  { to: '/profile', label: 'Профиль', short: 'Профиль', Icon: UserRound },
  { to: '/research', label: 'Зерттеу', short: 'Зерттеу', Icon: FlaskConical },
  { to: '/about', label: 'Жоба туралы', short: 'Жоба', Icon: Info },
]
const HOME = { to: '/', label: 'Басты бет', short: 'Басты бет', Icon: House }
export const BAR = [HOME, ...['/arena', '/daily', '/school', '/profile'].map((to) => LINKS.find((l) => l.to === to)!)]
