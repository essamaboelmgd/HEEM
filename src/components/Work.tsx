import { useEffect, useState } from 'react'
import { CATEGORY_LABEL, FEATURED, PROJECTS, waLink } from '../data'
import type { Category, Project } from '../data'
import { useAutoScroll } from '../hooks'
import { SectionHead } from './Chrome'
import { useViewer } from './Media'
import { ArrowIcon, PlayIcon } from './icons'

type Filter = 'all' | Category
type Slide = Project & { isFeatured?: boolean }

const FILTERS: Filter[] = ['all', 'identity', 'print', 'social', 'video']
const filterLabel = (f: Filter) => (f === 'all' ? 'الكل' : CATEGORY_LABEL[f])
const pad = (n: number) => String(n).padStart(2, '0')

const SLIDES: Slide[] = [
  {
    id: FEATURED.id,
    title: FEATURED.title,
    summary: FEATURED.summary,
    category: 'identity',
    tag: 'هوية بصرية · شعار',
    image: FEATURED.image,
    isFeatured: true,
  },
  ...PROJECTS,
]

function WorkSlide({ slide, index, isActive }: { slide: Slide; index: number; isActive: boolean }) {
  const { open } = useViewer()
  const handleOpen = () =>
    slide.video
      ? open({ kind: 'video', video: slide.video, title: slide.title })
      : open({ kind: 'image', src: slide.image, title: slide.title })
  const actionLabel = slide.video ? 'شغّل الفيديو' : 'عرض المشروع'

  return (
    <li className={`slide${isActive ? ' is-active' : ''}`}>
      <article className="slide-card">
        <img src={slide.image} alt="" width={1400} height={960} loading={index < 3 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
        <span className="slide-shade" aria-hidden="true" />
        <div className="slide-top">
          <span className="case-tag">{slide.tag}</span>
          <span className="slide-no">CASE {pad(index + 1)}</span>
        </div>
        <button type="button" className="slide-hit" onClick={handleOpen} aria-label={`${slide.title} — ${actionLabel}`} />
        <div className="slide-body">
          <h3>{slide.title}</h3>
          <p>{slide.summary}</p>
          <div className="slide-actions">
            <button type="button" className="btn btn-light" onClick={handleOpen} tabIndex={-1} aria-hidden="true">
              {slide.video && <PlayIcon />} {actionLabel}
            </button>
            {slide.isFeatured && (
              <a className="btn btn-glass" href="#before-after">الشعار قبل وبعد <ArrowIcon /></a>
            )}
          </div>
        </div>
      </article>
    </li>
  )
}

export function Work() {
  const [filter, setFilter] = useState<Filter>('all')
  const track = useAutoScroll<HTMLUListElement>(4200)
  const visible = filter === 'all' ? SLIDES : SLIDES.filter((p) => p.category === filter)
  const current = Math.min(track.active, visible.length - 1)

  // A new filter starts the strip from its first project.
  useEffect(() => {
    track.ref.current?.scrollTo({ left: 0, behavior: 'instant' })
  }, [filter, track.ref])

  return (
    <section id="work" className="section fit work" aria-labelledby="work-h">
      <div className="wrap">
        <SectionHead
          id="work-h"
          label="أعمال مختارة"
          code="CH.02"
          title={<>الفكرة، التنفيذ، <em>والنتيجة</em></>}
          side={
            <div className="segmented" role="tablist" aria-label="تصفية الأعمال">
              {FILTERS.map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}>
                  {filterLabel(f)}
                </button>
              ))}
            </div>
          }
        />

        <ul ref={track.ref} className="work-track" aria-label={`الأعمال — ${visible.length} مشروع`}>
          {visible.map((p, i) => <WorkSlide key={p.id} slide={p} index={i} isActive={i === current} />)}
        </ul>

        <div className="work-bar">
          <span className="work-count" aria-live="polite">
            {pad(current + 1)} <span>/ {pad(visible.length)}</span>
          </span>
          <ol className="work-scrub" aria-label="انتقل إلى مشروع">
            {visible.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={i === current ? 'is-on' : undefined}
                  onClick={() => track.goTo(i)}
                  aria-label={p.title}
                  aria-current={i === current ? 'true' : undefined}
                />
              </li>
            ))}
          </ol>
          <div className="scroll-btns">
            <button type="button" className="icon-btn" onClick={() => track.goTo(current - 1)} aria-label="المشروع السابق">
              <ArrowIcon className="flip" />
            </button>
            <button type="button" className="icon-btn" onClick={() => track.goTo(current + 1)} aria-label="المشروع التالي">
              <ArrowIcon />
            </button>
          </div>
          <a className="btn btn-ghost work-all" href={waLink('مرحبًا محمد، أريد رؤية أعمال أكثر في مجال مشروعي.')} target="_blank" rel="noopener noreferrer">
            كل الأعمال — 40+ مشروع <ArrowIcon />
          </a>
        </div>
      </div>
    </section>
  )
}
