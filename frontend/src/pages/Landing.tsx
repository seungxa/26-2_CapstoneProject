import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import WorkspaceIcon from '../components/WorkspaceIcon'
import './Landing.css'

const formRows = [
  ['Name', 'Yujeong Kim'],
  ['Email', 'yujeong.kim@mail.com'],
  ['Birth date', '2003-01-01'],
  ['School', 'Sungkyunkwan Univ.'],
  ['Languages', 'OPIc AL'],
] as const

const tools = [
  { path: 'profile', tab: '01 / PROFILE', title: 'My Profile', text: 'Education, experience, languages and certificates on one structured sheet.', go: 'Build profile' },
  { path: 'apply', tab: '02 / APPLY', title: 'Apply', text: 'The Chrome extension fills supported forms with your saved profile.', go: 'Set up autofill' },
  { path: 'practice', tab: '03 / PRACTICE', title: 'Practice', text: 'Rehearse answers on camera and review AI feedback on your delivery.', go: 'Start practicing' },
  { path: 'track', tab: '04 / TRACK', title: 'Track', text: 'Every application, stage and deadline at a glance, so nothing slips.', go: 'Open tracker' },
] as const

const steps = [
  { title: 'Write it once', text: 'Fill in your profile. Leave anything that doesn’t apply blank and update it any time.', chip: 'Profile · Export JSON' },
  { title: 'Autofill the form', text: 'Import your profile into the extension and let it fill supported job sites.', chip: 'Chrome extension' },
  { title: 'Practice & track', text: 'Rehearse your answers, get feedback, and follow each application to the offer.', chip: 'Practice · Track' },
] as const

const waveHeights = [40, 85, 60, 100, 55, 75, 45, 90]

function Arrow() {
  return <span className="l-arr"><WorkspaceIcon name="arrow" /></span>
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null)

  // fade sections in as they scroll into view
  useEffect(() => {
    const items = root.current?.querySelectorAll<HTMLElement>('.l-reveal') ?? []
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'))
      return
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
      }
    }, { threshold: 0.12 })
    items.forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el) })
    return () => io.disconnect()
  }, [])

  return (
    <div className="landing" ref={root}>
      <section className="l-hero">
        <div className="l-panel">
          <span className="l-tag"><i />Autofill now works with the Chrome extension</span>
          <h1 className="l-title">Fill out your story <mark>once.</mark> Apply anywhere.</h1>

          <div className="l-stage" aria-hidden="true">
            <div className="l-sheet back1" />
            <div className="l-sheet back2" />
            <div className="l-sheet front">
              <span className="l-clip" />
              <div className="l-photo"><WorkspaceIcon name="profile" /></div>
              <h5>APPLICATION FORM</h5>
              <h6>Personal details</h6>
              {formRows.map(([label, value], i) => (
                <div className="l-frow" key={label}>
                  {label}
                  <b><span style={{ animationDelay: `${i * 0.4}s` }}>{value}</span></b>
                </div>
              ))}
              <div className="l-lines"><i /><i /><i /><i style={{ width: '60%' }} /></div>
              <div className="l-stamp"><div>APPLIED<small>JOBSEEKER</small></div></div>
            </div>

            <div className="l-note n1"><div className="k">FIELD MATCHED</div><div className="v">Major</div><span className="hl">→ Computer Science</span></div>
            <div className="l-note n2"><div className="k">AUTOFILLED</div><div className="v">12 / 14 fields</div><div className="l-bar" /></div>
            <div className="l-note n3">
              <div className="tix"><div className="k">NEXT STAGE</div><div className="v">1st Interview</div></div>
              <div className="perf" />
              <div className="tix"><div className="row"><span>DEC 18 · 14:00</span><span>D-7</span></div></div>
            </div>
            <div className="l-note n4">
              <span className="mic"><WorkspaceIcon name="practice" /></span>
              <div className="wave">
                {waveHeights.map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${-i * 0.2}s` }} />)}
              </div>
              <span className="k">01:24</span>
            </div>
          </div>

          <p className="l-lead">JobSeeker keeps your profile on one clean sheet, fills it into every application form, and helps you practice and track each stage until the offer.</p>
          <div className="l-cta">
            <Link to="/signup" className="l-btn dark lg">Get started — it’s free <Arrow /></Link>
            <a href="#how" className="l-btn line lg">See how it works</a>
          </div>
          <p className="l-trail">Profile → <b>Autofill</b> → Practice → <b>Track</b> &nbsp;·&nbsp; built for Korean job sites</p>
        </div>
      </section>

      <section className="l-block" id="tools">
        <div className="l-head l-reveal">
          <div><span className="l-label">THE TOOLKIT</span><h2 className="l-h2">Four tools, filed in one place.</h2></div>
          <p className="l-sub">Each one works on its own. Together they cover the whole journey from your first draft to your final interview.</p>
        </div>
        <div className="l-tools">
          {tools.map((t) => (
            <Link key={t.path} to={`/${t.path}`} className="l-tool l-reveal" data-tab={t.tab}>
              <span className="ico"><WorkspaceIcon name={t.path} /></span>
              <h3>{t.title}</h3>
              <p>{t.text}</p>
              <span className="go">{t.go} <Arrow /></span>
            </Link>
          ))}
        </div>
      </section>

      <section id="how">
        <div className="l-dark l-reveal">
          <span className="l-label">HOW IT WORKS</span>
          <h2 className="l-h2">From blank page to <em>interview</em> in three steps.</h2>
          <p className="l-sub">No more copying the same details into every company’s form.</p>
          <div className="l-steps">
            {steps.map((s, i) => (
              <div className="l-step" key={s.title}>
                <span className="no">STEP 0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <span className="chip">{s.chip}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="l-final l-reveal">
        <div className="l-env" aria-hidden="true"><div className="letter" /><div className="body" /><div className="flap" /><div className="seal" /></div>
        <span className="l-label">READY WHEN YOU ARE</span>
        <h2 className="l-h2">Your next application starts here.</h2>
        <p className="l-sub">Create a free account and fill in your profile in minutes.</p>
        <div className="l-cta">
          <Link to="/signup" className="l-btn dark lg">Sign up free <Arrow /></Link>
          <Link to="/login" className="l-btn line lg">Log in</Link>
        </div>
      </section>

      <footer className="l-footer"><span>© 2026 JobSeeker — Capstone Project</span><span>Made on paper, for job seekers.</span></footer>
    </div>
  )
}
