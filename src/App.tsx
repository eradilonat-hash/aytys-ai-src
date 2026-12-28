import { MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { CurtainProvider } from './components/Curtain'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import { AboutPage } from './pages/AboutPage'
import { BenchPage } from './pages/BenchPage'
import { ArenaPage } from './pages/ArenaPage'
import { LandingPage } from './pages/LandingPage'
import { ResearchPage } from './pages/ResearchPage'
import { SchoolPage } from './pages/SchoolPage'
import { MatchProvider } from './state/MatchProvider'
import { ProfileProvider } from './state/ProfileProvider'
import { ProgressProvider } from './state/ProgressProvider'
import { AwardToasts } from './components/AwardToasts'
import { BottomBar } from './components/BottomBar'
import { DailyPage } from './pages/DailyPage'
import { DuelPage } from './pages/DuelPage'
import { LibraryPage } from './pages/LibraryPage'
import { ProfilePage } from './pages/ProfilePage'
import { RhymePage } from './pages/RhymePage'

const TITLES: Record<string, string> = {
  '/': 'AYTYS AI — жасанды интеллектпен айтыс',
  '/arena': 'Айтыс аренасы — AYTYS AI',
  '/school': 'Ақын мектебі — AYTYS AI',
  '/duel': 'Екеуара айтыс — AYTYS AI',
  '/daily': 'Күндік тапсырмалар — AYTYS AI',
  '/rhymes': 'Ұйқас сөздігі — AYTYS AI',
  '/library': 'Айтыс кітапханасы — AYTYS AI',
  '/profile': 'Ақын профилі — AYTYS AI',
  '/research': 'Зерттеу — AYTYS AI',
  '/bench': 'Салыстыру — AYTYS AI',
  '/about': 'Жоба туралы — AYTYS AI',
}

function Pages() {
  useSmoothScroll()
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = TITLES[pathname] ?? TITLES['/']
  }, [pathname])
  return (
    <CurtainProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/arena" element={<ArenaPage />} />
        <Route path="/school" element={<SchoolPage />} />
        <Route path="/duel" element={<DuelPage />} />
        <Route path="/daily" element={<DailyPage />} />
        <Route path="/rhymes" element={<RhymePage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/bench" element={<BenchPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomBar />
      <AwardToasts />
    </CurtainProvider>
  )
}

/** Бір файлдық нұсқа file:// арқылы ашылады, сондықтан мекенжай # арқылы жүреді. */
const Router = import.meta.env.MODE === 'single' ? HashRouter : BrowserRouter

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router>
        <ProfileProvider>
          <ProgressProvider>
            <MatchProvider>
              <Pages />
            </MatchProvider>
          </ProgressProvider>
        </ProfileProvider>
      </Router>
    </MotionConfig>
  )
}
