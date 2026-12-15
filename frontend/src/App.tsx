
import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router'
import type { User } from '@supabase/supabase-js'

import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Profile from './pages/Profile'
import Apply from './pages/Apply'
import Practice from './pages/Practice'
import Track from './pages/Track'
import Signup from './pages/Signup'
import Login from './pages/Login'
import ProtectedRoute from './components/ProtectedRoute'
import WorkspaceIcon from './components/WorkspaceIcon'
import CelebrationLetter, { takeQueuedCelebrationLetter } from './components/CelebrationLetter'
import UnwindLauncher from './features/unwind/UnwindLauncher'
import { supabase } from './lib/supabase'

import './App.css'
import './workspace.css'
import './paper.css'

const navigation = [
  { path: '/', label: 'Home', icon: 'home' },
  { path: '/profile', label: 'Profile', icon: 'profile' },
  { path: '/apply', label: 'Apply', icon: 'apply' },
  { path: '/practice', label: 'Practice', icon: 'practice' },
  { path: '/track', label: 'Track', icon: 'track' },
] as const

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()

  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [celebration, setCelebration] = useState<{ company: string; position: string } | null>(null)

  const currentPage = navigation.find(({ path }) =>
    location.pathname === path || location.pathname.startsWith(path + '/'),
  )
  const showWorkspace = Boolean(currentPage && (user || currentPage.path !== '/'))
  const showLanding = !user && location.pathname === '/'

  useEffect(() => {
    let active = true

    supabase.auth.getUser()
      .then(({ data, error }) => {
        if (!active) return

        if (!error) {
          setUser(data.user)
        }

        setAuthLoading(false)
      })
      .catch(() => {
        if (active) setAuthLoading(false)
      })

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (active) {
          setUser(session?.user ?? null)
        }
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    // After signing in, open the letter only for a Track application marked Passed and not celebrated yet
    if (!user || !takeQueuedCelebrationLetter()) return
    import('./features/practice-track/home/passedLetter')
      .then((m) => m.takeNewPass())
      .then((pass) => { if (pass) setCelebration(pass) })
      .catch(() => {})
  }, [user])

  const handleLogout = async () => {
    setErrorMessage('')
    setLogoutLoading(true)

    const { error } = await supabase.auth.signOut()

    setLogoutLoading(false)

    if (error) {
      setErrorMessage(error.message)
      return
    }

    setUser(null)
    navigate('/', { replace: true })
  }

  return (
    <div className={showWorkspace ? 'app workspace' : showLanding ? 'app public-layout landing-layout' : 'app public-layout'}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="header-top">
          <Link to="/" className="site-logo">
            <span className="brand-mark" aria-hidden="true"><WorkspaceIcon name="apply" /></span>
            JobSeeker
          </Link>

          <div className="header-auth">
            {authLoading ? (
              <span className="auth-status">Loading...</span>
            ) : user ? (
              <>
                <span className="header-email">
                  {user.email}
                </span>
                <button
                  type="button"
                  className="header-text-button"
                  onClick={handleLogout}
                  disabled={logoutLoading}
                >
                  {logoutLoading ? 'Logging Out...' : 'Log Out'}
                </button>
              </>
            ) : (
              <>
                <Link to="/signup" className="header-text-link">
                  Sign Up
                </Link>
                <Link to="/login" className="header-text-link">
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>

      </header>

      {celebration && (
        <CelebrationLetter pass={celebration} onClose={() => setCelebration(null)} />
      )}

      {user && <UnwindLauncher />}

      {showWorkspace && (
        <nav className="workspace-nav" aria-label="Main navigation">
          {navigation.map(({ path, label, icon }) => (
            <NavLink key={path} to={path} end={path === '/'}>
              <WorkspaceIcon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      )}

      {errorMessage && (
        <p className="header-error" role="alert">
          {errorMessage}
        </p>
      )}

      <main className="main" id="main-content" tabIndex={-1}>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={user ? <Dashboard /> : authLoading ? null : <Landing />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />

          {/* Protected pages */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/apply"
            element={
              <ProtectedRoute>
                <Apply />
              </ProtectedRoute>
            }
          />

          <Route
            path="/practice/*"
            element={
              <ProtectedRoute>
                <Practice />
              </ProtectedRoute>
            }
          />

          <Route
            path="/track/*"
            element={
              <ProtectedRoute>
                <Track />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  )
}

export default App
