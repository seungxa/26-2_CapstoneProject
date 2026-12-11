import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import WorkspaceIcon from '../components/WorkspaceIcon'

// Logged-in home. Reuses the landing page's paper classes (Landing.css) so the
// two pages read as one product.
const tools = [
  { path: 'profile', tab: '01 / PROFILE', title: 'My Profile', text: 'Organize your experience and export your profile as JSON.', go: 'Open profile' },
  { path: 'apply', tab: '02 / APPLY', title: 'Apply', text: 'Set up the Chrome extension to autofill supported applications.', go: 'Set up autofill' },
  { path: 'practice', tab: '03 / PRACTICE', title: 'Practice', text: 'Rehearse interviews and review your previous sessions.', go: 'Start practicing' },
  { path: 'track', tab: '04 / TRACK', title: 'Track', text: 'Manage your applications, stages, and deadlines.', go: 'Open tracker' },
] as const

// Practice·Track summary (upcoming deadlines, application counts, last practice). Renders nothing when signed out
const HomeSummary = lazy(() => import('../features/practice-track/home/HomeSummary'))

function Arrow() {
  return <span className="l-arr"><WorkspaceIcon name="arrow" /></span>
}

export default function Dashboard() {
  return (
    <div className="landing dash">
      <section className="l-panel dash-hero">
        <div className="dash-intro">
          <span className="l-label">YOUR WORKSPACE</span>
          <h1 className="l-title dash-title">Welcome back. Let’s keep your story <mark>moving.</mark></h1>
          <p className="l-lead dash-lead">Your profile, applications and interview practice live here, all on the same sheet.</p>
          <div className="l-cta dash-cta">
            <Link to="/profile" className="l-btn dark lg">Continue profile <Arrow /></Link>
            <Link to="/track" className="l-btn line lg">View applications</Link>
          </div>
        </div>
      </section>

      <div className="dash-summary"><Suspense fallback={null}><HomeSummary /></Suspense></div>

      <section className="dash-tools">
        <span className="l-label">THE TOOLKIT</span>
        <div className="l-tools">
          {tools.map((t) => (
            <Link key={t.path} to={`/${t.path}`} className="l-tool" data-tab={t.tab}>
              <span className="ico"><WorkspaceIcon name={t.path} /></span>
              <h3>{t.title}</h3>
              <p>{t.text}</p>
              <span className="go">{t.go} <Arrow /></span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
