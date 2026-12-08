import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import WorkspaceIcon from '../components/WorkspaceIcon'

const tools = [
  { path: 'profile', title: 'My Profile', description: 'Organize your experience and export your profile as JSON.' },
  { path: 'apply', title: 'Apply', description: 'Set up the Chrome extension to autofill supported applications.' },
  { path: 'practice', title: 'Practice', description: 'Rehearse interviews and review your previous sessions.' },
  { path: 'track', title: 'Track', description: 'Manage your applications, stages, and deadlines.' },
] as const

// Practice·Track summary (upcoming deadlines, application counts, last practice). Renders nothing when signed out
const HomeSummary = lazy(() => import('../features/practice-track/home/HomeSummary'))

export default function Dashboard() {
  return (
    <div className="home-page">
      <section className="home-intro">
        <h1>Your job search workspace</h1>
        <p>Keep your profile, applications, and interview practice in one place.</p>
      </section>
      <Suspense fallback={null}><HomeSummary /></Suspense>
      <section className="dashboard-grid" aria-label="Job search tools">
        {tools.map(({ path, title, description }) => (
          <Link key={path} to={`/${path}`} className="dashboard-card">
            <span className="dashboard-icon"><WorkspaceIcon name={path} /></span>
            <span className="dashboard-arrow"><WorkspaceIcon name="arrow" /></span>
            <h2>{title}</h2>
            <p>{description}</p>
          </Link>
        ))}
      </section>
    </div>
  )
}
