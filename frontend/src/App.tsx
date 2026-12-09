import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, DataProvider, ThemeProvider, useAuth } from './context/app'
import { Shell } from './components/layout'
import { Spinner, Toaster, Button } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'

const Animals = lazy(() => import('./pages/Animals'))
const AnimalDetail = lazy(() => import('./pages/AnimalDetail'))
const Fattening = lazy(() => import('./pages/Fattening'))
const Dairy = lazy(() => import('./pages/Dairy'))
const Calves = lazy(() => import('./pages/Calves'))
const BreedingPage = lazy(() => import('./pages/Breeding'))
const Vet = lazy(() => import('./pages/Vet'))
const VetFarms = lazy(() => import('./pages/VetFarms'))
const Storage = lazy(() => import('./pages/Storage'))
const Rations = lazy(() => import('./pages/Rations'))
const Finance = lazy(() => import('./pages/Finance'))
const Reports = lazy(() => import('./pages/Reports'))
const Team = lazy(() => import('./pages/Team'))
const Farms = lazy(() => import('./pages/Farms'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const ProfilePage = lazy(() => import('./pages/Profile'))

function Gate() {
  const { ready, user, farm, logout } = useAuth()
  if (!ready) return <Spinner label="Chorva yuklanmoqda…" />
  if (!user) return <Login />
  if (!farm) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="card max-w-sm p-6 text-center">
          <p className="font-bold text-ink">Siz hali birorta fermaga biriktirilmagansiz</p>
          <p className="mt-2 text-sm text-muted">Ferma egasidan sizni “Jamoa” bo‘limi orqali qo‘shishini so‘rang.</p>
          <Button className="mt-4 w-full" variant="secondary" onClick={logout}>
            Chiqish
          </Button>
        </div>
      </div>
    )
  }
  return (
    <DataProvider>
      <Shell>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/hayvonlar" element={<Animals />} />
            <Route path="/hayvonlar/:id" element={<AnimalDetail />} />
            <Route path="/bordoqi" element={<Fattening />} />
            <Route path="/sut" element={<Dairy />} />
            <Route path="/buzoqlar" element={<Calves />} />
            <Route path="/urugantirish" element={<BreedingPage />} />
            <Route path="/veterinariya" element={<Vet />} />
            <Route path="/vet" element={<VetFarms />} />
            <Route path="/ombor" element={<Storage />} />
            <Route path="/ratsion" element={<Rations />} />
            <Route path="/moliya" element={<Finance />} />
            <Route path="/hisobotlar" element={<Reports />} />
            <Route path="/jamoa" element={<Team />} />
            <Route path="/fermalar" element={<Farms />} />
            <Route path="/sozlamalar" element={<SettingsPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Shell>
    </DataProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Gate />
        </HashRouter>
        <Toaster />
      </AuthProvider>
    </ThemeProvider>
  )
}
