import { useLayoutEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const motionSpeed = .8
const elements = <T extends Element = HTMLElement>(root: Element, selector: string) => Array.from(root.querySelectorAll<T>(selector))
const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const numberFormat = new Intl.NumberFormat('en-US')

function animateNumber(timeline: gsap.core.Timeline, node: Element, target: number, time: number, format: Intl.NumberFormat) {
  const value = { number: 0 }
  timeline.fromTo(value, { number: 0 }, {
    number: target, duration: .72, ease: 'power2.out',
    onUpdate: () => { node.textContent = format.format(value.number) },
  }, time)
}

function drawChart(timeline: gsap.core.Timeline, root: Element, time: number) {
  const lines = elements(root, '[data-chart-line]')
  const fill = elements(root, '[data-chart-fill]')
  if (lines.length) timeline.fromTo(lines, { strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .84 }, time)
  if (fill.length) timeline.from(fill, { opacity: 0, duration: .42 }, time + .39)
}

function animateHero(root: HTMLElement) {
  const opening = root.querySelector<HTMLElement>('.brand-opening')!
  const logo = opening.querySelector('span')!
  const hero = root.querySelector('.hero-panel')!
  const headerBrand = root.querySelector('.center-brand')!
  const start = logo.getBoundingClientRect()
  const end = headerBrand.getBoundingClientRect()
  const atTop = window.scrollY < 40 && !window.location.hash
  const heroStart = atTop ? .54 : 0
  const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } }).timeScale(motionSpeed)

  if (atTop) {
    timeline.set(opening, { visibility: 'visible' }, 0)
      .from(logo, { clipPath: 'inset(0 100% 0 0)', opacity: 0, duration: .32 }, 0)
      .from(headerBrand, { opacity: 0, duration: .25 }, .48)
      .to(logo, { x: end.left + end.width / 2 - start.left - start.width / 2, y: end.top + end.height / 2 - start.top - start.height / 2, scale: .52, opacity: 0, duration: .34 }, .39)
      .to(opening, { backgroundColor: 'rgba(255,255,255,0)', duration: .28 }, .44)
      .set(opening, { visibility: 'hidden' }, .74)
      .from(elements(root, '[data-nav]'), { y: 10, opacity: 0, duration: .47, stagger: .07 }, .5)
  }

  timeline.from(hero, { y: 38, opacity: 0, duration: .77 }, heroStart)
    .from(elements(hero, '[data-word]'), { yPercent: 105, color: '#545b55', duration: .65, stagger: .066 }, heroStart + .13)
    .from(elements(hero, '[data-hero-copy]'), { y: 12, opacity: 0, duration: .52, stagger: .12 }, heroStart + .32)
    .from(hero.querySelector('.hero-action .button'), { scaleX: .5, duration: .49 }, heroStart + .49)
    .from(hero.querySelector('.hero-dashboard'), { yPercent: 28, opacity: 0, duration: .85 }, heroStart + .51)
    .from(elements(hero, '[data-dash]'), { y: 17, opacity: 0, stagger: .09, duration: .59 }, heroStart + .75)
    .fromTo(hero.querySelector('[data-ring]'), { strokeDasharray: '0 100' }, { strokeDasharray: '50 100', duration: .85 }, heroStart + .95)
  animateNumber(timeline, hero.querySelector('[data-count]')!, 12480, heroStart + .92, numberFormat)
  drawChart(timeline, hero, heroStart + .96)
}

function animateScene(scene: HTMLElement) {
  const words = elements(scene, '[data-word]')
  const pieces = elements(scene, '[data-rise]')
  const details = elements(scene, '[data-detail]')
  const art = elements(scene, '[data-card-art]')
  const coins = elements(scene, '[data-coin]')
  const timeline = gsap.timeline({
    defaults: { ease: 'power3.out' },
    scrollTrigger: { trigger: scene, start: 'top 88%', toggleActions: 'play none none reverse' },
  }).timeScale(motionSpeed)

  if (words.length) timeline.from(words, { yPercent: 105, duration: .65, stagger: .047 }, .09)
  if (pieces.length) timeline.from(pieces, { y: 22, opacity: 0, duration: .67, stagger: pieces.length > 7 ? .047 : .085 }, words.length ? .03 : 0)
  if (details.length) timeline.from(details, { y: 9, scale: .95, opacity: 0, duration: .49, stagger: .055 }, .22)
  if (art.length) timeline.from(art, { x: 36, y: 20, opacity: 0, clipPath: 'inset(0 0 0 100%)', duration: .78, stagger: .1 }, .18)
  if (coins.length) timeline.from(coins, { y: 25, scale: .77, rotation: -12, opacity: 0, duration: .72, stagger: .10 }, .07)
  drawChart(timeline, scene, pieces.length ? .32 : .13)
}

function animateTransaction(root: HTMLElement, motion: boolean) {
  const demo = root.querySelector<HTMLElement>('[data-transaction]')!
  const action = demo.querySelector<HTMLElement>('[data-demo-action]')!
  const amount = demo.querySelector('[data-amount]')!
  const items = elements(demo, '[data-demo-item]')
  const replay = demo.querySelector<HTMLButtonElement>('[data-replay]')!
  const status = demo.querySelector('[data-demo-status]')!
  const setStep = (step: string) => { action.dataset.phase = step }
  const finish = () => {
    setStep('done')
    status.textContent = 'Illustrative deposit simulation complete.'
  }
  let timeline: gsap.core.Timeline | undefined

  if (motion) {
    setStep('compact')
    timeline = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' }, onComplete: finish }).timeScale(motionSpeed)
    timeline.call(() => { setStep('compact'); status.textContent = '' }, [], 0)
      .from(items, { y: 13, opacity: 0, duration: .55, stagger: .14 }, .08)
      .from(action, { opacity: 0, y: 5, duration: .35 }, .56)
      .call(() => setStep('wide'), [], 1.12)
      .to(action, { scale: .97, duration: .14, repeat: 1, yoyo: true }, 1.86)
      .call(() => setStep('loading'), [], 2.17)
      .call(() => setStep('done'), [], 3.10)
      .to({}, { duration: .34 }, 3.10)
    animateNumber(timeline, amount, 250, .38, amountFormat)
    ScrollTrigger.create({ trigger: demo, start: 'top 81%', once: true, onEnter: () => timeline?.play() })
  } else {
    setStep('wide')
  }

  const play = () => {
    if (timeline) {
      setStep('compact')
      status.textContent = ''
      timeline.restart()
    } else {
      finish()
    }
  }
  replay.addEventListener('click', play)
  return () => {
    replay.removeEventListener('click', play)
    delete action.dataset.phase
    amount.textContent = '250.00'
    status.textContent = ''
  }
}

function floatingArt(root: HTMLElement) {
  elements(root, '.orbit-stage, .explorer-canvas').forEach(stage => {
    ScrollTrigger.create({
      trigger: stage, start: 'top bottom', end: 'bottom top',
      onToggle: trigger => { stage.toggleAttribute('data-floating', trigger.isActive) },
      onRefresh: trigger => { stage.toggleAttribute('data-floating', trigger.isActive) },
    })
  })
  const art = root.querySelector('.orbit-stage')!
  gsap.fromTo(art.querySelector('.orbit-art'), { y: 11 }, {
    y: -11, ease: 'none', scrollTrigger: { trigger: art, start: 'top bottom', end: 'bottom top', scrub: .35 / motionSpeed },
  })
}

export function useLandingMotion(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const media = gsap.matchMedia()
    media.add({ animated: '(prefers-reduced-motion: no-preference)', reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
      const animated = Boolean(conditions?.animated)
      if (animated) {
        animateHero(root)
        elements(root, '[data-scene]').forEach(animateScene)
        elements(root, '.dark-surface.inset-panel').forEach(panel => {
          gsap.from(panel, { y: 22, opacity: .62, duration: .75 / motionSpeed, ease: 'power2.out', scrollTrigger: { trigger: panel, start: 'top 90%', toggleActions: 'play none none reverse' } })
        })
        floatingArt(root)
      }
      const cleanupDemo = animateTransaction(root, animated)
      let live = true
      void document.fonts.ready.then(() => { if (live && animated) ScrollTrigger.refresh() })
      return () => {
        live = false
        cleanupDemo()
        elements(root, '[data-floating]').forEach(stage => stage.removeAttribute('data-floating'))
        root.querySelector('[data-count]')!.textContent = '12,480'
      }
    }, root)
    return () => media.revert()
  }, [ref])
}

export function useFeatureIndex(ref: RefObject<HTMLElement | null>, setActive: (id: string) => void) {
  useLayoutEffect(() => {
    const section = ref.current
    if (!section) return
    const panels = elements(section, '[data-index-panel]')
    const update = () => {
      const threshold = window.innerHeight * .52
      const current = panels[1].getBoundingClientRect().top <= threshold ? panels[1] : panels[0]
      setActive(current.id)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [ref, setActive])
}
