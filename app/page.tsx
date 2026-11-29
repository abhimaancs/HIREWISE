import Link from 'next/link'
import {
  ArrowRight,
  Briefcase,
  Check,
  FileText,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import MatchPreview from '@/components/home/MatchPreview'

export const dynamic = 'force-dynamic'

const steps = [
  {
    number: '01',
    icon: FileText,
    title: 'Create a useful profile',
    description:
      'Add your experience and skills, then upload a resume so your profile gives employers more context.',
  },
  {
    number: '02',
    icon: Target,
    title: 'See where you fit',
    description:
      'Explore roles and candidate profiles with match signals that make relevant skills easier to spot.',
  },
  {
    number: '03',
    icon: MessageCircle,
    title: 'Move the conversation forward',
    description:
      'Apply, follow your progress, and connect with the people involved in the hiring process.',
  },
]

const features = [
  {
    icon: Search,
    title: 'Skill-aware discovery',
    description:
      'Find roles and people by the experience and skills that matter, with useful context alongside a match.',
  },
  {
    icon: Briefcase,
    title: 'Applications in one place',
    description:
      'Keep your job search organized and check the progress of applications from your HireWise workspace.',
  },
  {
    icon: Sparkles,
    title: 'AI-assisted writing',
    description:
      'Create a tailored first draft for a cover letter, then review and edit it before you use it.',
  },
  {
    icon: MessageCircle,
    title: 'Direct conversations',
    description:
      'Keep job-related conversations connected to the people and opportunities you are exploring.',
  },
  {
    icon: Users,
    title: 'A clearer recruiter workflow',
    description:
      'Review candidate profiles and focus on people whose experience aligns with an open role.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-aware by design',
    description:
      'HireWise uses Supabase authentication and database access policies to protect account data.',
  },
]

export default function HomePage() {
  return (
    <div className="hw-landing">
      <Navbar userRole={null} />

      <main>
        <section className="hw-hero" aria-labelledby="hw-hero-title">
          <div className="hw-hero-glow" aria-hidden="true" />
          <div className="hw-shell hw-hero-grid">
            <div className="hw-hero-copy">
              <div className="hw-eyebrow"><Sparkles size={15} aria-hidden="true" /> A smarter way to connect talent and opportunity</div>
              <h1 id="hw-hero-title">Find the right fit.<br /><span>Move forward</span> with confidence.</h1>
              <p className="hw-hero-lede">
                HireWise brings job discovery, skill-based matching, and hiring conversations into one focused place.
              </p>
              <div className="hw-hero-actions">
                <Link className="hw-button hw-button-primary" href="/browse-jobs">
                  Explore jobs <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link className="hw-button hw-button-secondary" href="/signup?role=company">
                  I&apos;m hiring <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
              <ul className="hw-proof-list" aria-label="HireWise highlights">
                <li><Check size={15} aria-hidden="true" /> Skills in context</li>
                <li><Check size={15} aria-hidden="true" /> Clear next steps</li>
                <li><Check size={15} aria-hidden="true" /> For both sides</li>
              </ul>
            </div>

            <div className="hw-hero-preview">
              <MatchPreview />
            </div>
          </div>
        </section>

        <section className="hw-section hw-how" id="how-it-works" aria-labelledby="hw-how-title">
          <div className="hw-shell">
            <div className="hw-section-heading">
              <span className="hw-section-kicker">Simple by design</span>
              <h2 id="hw-how-title">A clearer path from discovery to connection</h2>
              <p>Useful tools for candidates and hiring teams, gathered in one workflow.</p>
            </div>
            <div className="hw-steps">
              {steps.map(({ number, icon: Icon, title, description }) => (
                <article className="hw-step-card" key={number}>
                  <div className="hw-step-top">
                    <span className="hw-icon-tile"><Icon size={20} aria-hidden="true" /></span>
                    <span className="hw-step-number">{number}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="hw-section hw-features" aria-labelledby="hw-features-title">
          <div className="hw-shell">
            <div className="hw-section-heading hw-section-heading-row">
              <div>
                <span className="hw-section-kicker">Made for better decisions</span>
                <h2 id="hw-features-title">Everything important, without the noise</h2>
              </div>
              <p>Spend less time switching tools and more time finding a genuinely relevant next step.</p>
            </div>
            <div className="hw-feature-grid">
              {features.map(({ icon: Icon, title, description }) => (
                <article className="hw-feature-card" key={title}>
                  <span className="hw-icon-tile"><Icon size={20} aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="hw-section hw-audience" aria-label="Choose how to use HireWise">
          <div className="hw-shell hw-audience-grid">
            <article className="hw-audience-card">
              <div className="hw-audience-icon"><Search size={19} aria-hidden="true" /></div>
              <span className="hw-section-kicker">For candidates</span>
              <h2>Make your next move count.</h2>
              <p>Build your profile, discover relevant jobs, and keep your applications moving.</p>
              <Link className="hw-text-link" href="/signup">
                Create a candidate profile <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
            <article className="hw-audience-card hw-audience-card-alt">
              <div className="hw-audience-icon"><Users size={19} aria-hidden="true" /></div>
              <span className="hw-section-kicker">For hiring teams</span>
              <h2>Meet people who fit the role.</h2>
              <p>Share an opportunity, review relevant candidate profiles, and start a conversation.</p>
              <Link className="hw-text-link" href="/signup?role=company">
                Create a company profile <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          </div>
        </section>

        <section className="hw-bottom-cta" aria-labelledby="hw-cta-title">
          <div className="hw-shell hw-bottom-cta-inner">
            <div>
              <span className="hw-section-kicker">Your next step starts here</span>
              <h2 id="hw-cta-title">Ready to find a better fit?</h2>
              <p>Join HireWise and bring more clarity to your job search or hiring process.</p>
            </div>
            <Link className="hw-button hw-button-primary" href="/signup">
              Get started <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="hw-footer">
        <div className="hw-shell hw-footer-inner">
          <Link href="/" className="hw-footer-brand" aria-label="HireWise home">Hire<span>Wise</span></Link>
          <p>Better matches begin with better context.</p>
          <div className="hw-footer-links">
            <Link href="/browse-jobs">Browse jobs</Link>
            <Link href="/companies">Companies</Link>
            <Link href="/how-it-works">How it works</Link>
            <Link href="/about">About</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
