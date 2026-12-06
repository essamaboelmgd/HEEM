import { waLink, SHOWREEL } from '../data'
import { useIntroDone } from '../hooks'
import { useViewer } from './Media'
import { Timeline } from './Chrome'
import { PlayIcon, WhatsAppIcon } from './icons'

type HeroProps = { progress: number; active: string | null }

export function Hero({ progress, active }: HeroProps) {
  const isIntroDone = useIntroDone()
  const { open } = useViewer()

  return (
    <section id="top" className={`hero${isIntroDone ? ' is-live' : ''}`} aria-labelledby="hero-h">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="hero-role">MOHAMED IBRAHIM — GRAPHIC DESIGNER &amp; VIDEO EDITOR</p>
          <h1 id="hero-h" className="hero-title">
            <span className="visually-hidden">محمد إبراهيم «هيم» — مصمم جرافيك ومونتير فيديو. </span>
            وسط كل التشابه <em>أصنع الاختلاف.</em>
          </h1>
          <p className="hero-lede">
            أنا محمد إبراهيم «هيم» — مصمم جرافيك ومونتير بخبرة أكثر من 10 سنوات. هويات بصرية، مطبوعات، سوشيال ميديا، ومونتاج يروي الحكاية.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-ink"
              onClick={() => open({ kind: 'video', video: SHOWREEL, title: 'هيم — أصنع الاختلاف' })}
            >
              <PlayIcon /> شغّل الشوريل
            </button>
            <a className="btn btn-ghost" href={waLink('مرحبًا محمد، أريد مناقشة مشروع معك.')} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> ناقش مشروعك
            </a>
          </div>
        </div>

        <figure className="viewer-frame-hero">
          <img
            src="/img/approved_4c6db7b463c8c221.jpg"
            alt="محمد إبراهيم يبرز وسط حشد من الوجوه المتشابهة"
            width={1707}
            height={960}
            fetchPriority="high"
            decoding="async"
          />
          <span className="vf-scrim" aria-hidden="true" />
          <span className="vf-corners" aria-hidden="true"><i /><i /><i /><i /></span>
          <figcaption className="vf-rec" aria-hidden="true">
            <span className="rec-dot" /> REC <span className="tc">00:00:42:12</span>
          </figcaption>
        </figure>
      </div>

      <div className="wrap hero-timeline">
        <Timeline progress={progress} active={active} variant="hero" />
      </div>
    </section>
  )
}
