'use client'

import { useState } from 'react'
import { ArrowUpRight, Briefcase, Check, MapPin, Sparkles } from 'lucide-react'

type View = 'candidate' | 'hiring'

const examples = {
  candidate: {
    eyebrow: 'A role worth a closer look',
    title: 'Product Engineer Intern',
    subtitle: 'Sample company · Internship',
    location: 'Remote / Hybrid',
    scoreLabel: 'Sample fit',
    detail: '4 of 5 listed skills align',
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
    insight:
      'Your frontend experience and API work line up with several skills listed for this role.',
    action: 'Explore matching jobs',
  },
  hiring: {
    eyebrow: 'A profile worth a closer look',
    title: 'Sample candidate',
    subtitle: 'Frontend + API development',
    location: 'Open to remote',
    scoreLabel: 'Sample fit',
    detail: '4 of 5 role skills align',
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
    insight:
      'This profile includes several skills listed for your Product Engineer Intern role.',
    action: 'Explore candidates',
  },
}

export default function MatchPreview() {
  const [view, setView] = useState<View>('candidate')
  const example = examples[view]

  return (
    <div className="hw-preview-card">
      <div className="hw-preview-topline">
        <div className="hw-preview-brand"><span className="hw-preview-mark">H</span><span>HireWise</span></div>
        <span className="hw-sample-badge"><span /> Sample preview</span>
      </div>

      <div className="hw-preview-intro">
        <span className="hw-preview-label"><Sparkles size={14} aria-hidden="true" /> Interactive product preview</span>
        <h2>See a more useful match.</h2>
        <p>Switch perspectives to see how HireWise brings role and skill context together.</p>
      </div>

      <div className="hw-preview-switch" role="group" aria-label="Choose a sample preview">
        <button type="button" aria-pressed={view === 'candidate'} onClick={() => setView('candidate')}>
          Candidate view
        </button>
        <button type="button" aria-pressed={view === 'hiring'} onClick={() => setView('hiring')}>
          Hiring view
        </button>
      </div>

      <div className="hw-match-panel" aria-live="polite" aria-atomic="true">
        <div className="hw-match-heading">
          <div className="hw-match-icon"><Briefcase size={18} aria-hidden="true" /></div>
          <div className="hw-match-title">
            <span>{example.eyebrow}</span>
            <h3>{example.title}</h3>
            <p>{example.subtitle}</p>
          </div>
          <div className="hw-score-ring" aria-label="Illustrative match score of 91 percent">
            <div><strong>91</strong><span>%</span></div>
          </div>
        </div>

        <div className="hw-match-meta"><MapPin size={14} aria-hidden="true" /> {example.location}</div>

        <div className="hw-match-skills">
          <div className="hw-match-section-label">Relevant skills <span>{example.detail}</span></div>
          <div className="hw-skill-list">
            {example.skills.map((skill) => <span key={skill}><Check size={12} aria-hidden="true" /> {skill}</span>)}
          </div>
        </div>

        <div className="hw-match-insight">
          <Sparkles size={15} aria-hidden="true" />
          <p><strong>{example.scoreLabel} insight</strong>{example.insight}</p>
        </div>

        <div className="hw-preview-action" aria-hidden="true">
          {example.action} <ArrowUpRight size={15} />
        </div>
      </div>
      <p className="hw-preview-footnote">Illustrative example. Names, details, and score are sample data.</p>
    </div>
  )
}
