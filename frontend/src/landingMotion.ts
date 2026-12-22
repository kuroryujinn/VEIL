import { useLayoutEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const entrance = 'power4.out'
const transition = 'power3.inOut'
const select = <T extends Element = HTMLElement>(root: Element, selector: string) => Array.from(root.querySelectorAll<T>(selector))

function heroMotion(root: HTMLElement, intro: boolean, compact: boolean) {
  const hero = root.querySelector<HTMLElement>('.hero')!
  const devices = select(hero, '.hero-device')
  const frames = select(hero, '.hero-device-frame')
  const coins = select(hero, '.coin-position')
  const coinEntrances = select(hero, '.coin-entrance')
  const coinFaces = select(hero, '.coin')
  const ticker = hero.querySelector('.ticker')
  const caption = select(hero, '.scroll-cue, .hero-demo')

  if (intro) {
    const nav = select(root, '.landing-nav > *')
    const letters = select(hero, '#hero-heading > span > span')
    const timeline = gsap.timeline({ defaults: { ease: entrance } })
    timeline
      .from(nav, { y: 20, autoAlpha: 0, duration: .54, stagger: .07 }, 0)
      .from(hero.querySelector('.hero-copy > .eyebrow'), { y: 16, autoAlpha: 0, duration: .57 }, .15)
      .from(letters, { yPercent: 110, duration: .77, stagger: .031 }, .25)
      .from(hero.querySelector('.hero-action'), { y: 12, autoAlpha: 0, duration: .55 }, .55)
      .from(ticker, { autoAlpha: 0, duration: .48 }, .66)
      .fromTo(frames, {
        x: 0, xPercent: 0, y: index => 160 - devices[index].offsetTop,
        rotation: 0, scale: .94,
      }, {
        x: 0, xPercent: 0, y: index => -devices[index].offsetTop,
        rotation: 0, scale: 1, duration: .55,
      }, .65)
      .fromTo(frames[0], { autoAlpha: 0 }, { autoAlpha: 1, duration: .32 }, .65)
      .fromTo(frames[1], { autoAlpha: 0 }, { autoAlpha: 1, duration: .14 }, 1.05)
      .to(frames, {
        xPercent: index => index === 0 ? -42 : 42,
        rotation: index => index === 0 ? -6 : 6, y: 0, duration: .82,
      }, 1.05)
      .from(coinEntrances, { scale: 0, autoAlpha: 0, rotation: -11, duration: .58, stagger: .08 }, 1.2)
      .from(caption, { y: 7, autoAlpha: 0, duration: .44, stagger: .08 }, 1.3)
  }

  const drift = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom 14%', scrub: true },
  })
  drift
    .to(devices, { y: index => (compact ? 43 : 57) + index * 10, x: index => (index === 0 ? -1 : 1) * (compact ? 3 : 13), duration: .48 }, 0)
    .to(devices, {
      y: index => (compact ? -62 : -117) - index * 18, x: index => (index === 0 ? -1 : 1) * (compact ? 7 : 28),
      duration: .52, ease: 'power2.inOut',
    }, .48)
    .to(ticker, { y: compact ? 7 : 19, duration: 1 }, 0)
    .to(coins, { y: i => -(19 + i * 12), x: i => (i < 2 ? -1 : 1) * (14 + i * 4), duration: 1 }, 0)
    .to(devices, { opacity: 0, duration: .17 }, .83)
    .to(coins, { opacity: 0, duration: .26 }, .74)

  return coinFaces.map((coin, i) => gsap.to(coin, {
    y: -(6 + i * 2), duration: 3.2 + i * .45, repeat: -1, yoyo: true,
    ease: 'sine.inOut', paused: true,
  }))
}

function manifestoMotion(root: HTMLElement) {
  const section = root.querySelector<HTMLElement>('.manifesto')!
  const positions = select(section, '.module-position')
  const modules = select(section, '.module')
  const lines = select(section, '.manifesto-mask > span')
  const reveal = gsap.timeline({
    defaults: { ease: entrance },
    scrollTrigger: { trigger: section, start: 'top 72%', toggleActions: 'play none none reverse' },
  })
  reveal
    .from(section.querySelector('.eyebrow'), { y: 12, autoAlpha: 0, duration: .45 }, .04)
    .from(lines, { yPercent: 105, duration: .7, stagger: .075 }, .11)
    .from(modules, { y: i => i % 2 ? 18 : 27, scale: .82, autoAlpha: 0, duration: .57, stagger: .095 }, .03)

  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
  })
    .fromTo(positions, { y: i => 12 + i * 5 }, { y: i => -[51, 30, 39, 34, 63][i], duration: 1 }, 0)
    .to(positions, { opacity: 0, duration: .21 }, .79)
}

const pieceMotion: Record<string, [x: number, y: number, rotation?: number]> = {
  shadow: [0, 13], platform: [0, 25], base: [0, 24],
  'coin-bottom': [22, 24, -3], 'coin-middle': [-25, 17, 4], 'coin-top': [7, -32, -4],
  'arrow-left': [-34, -20, -12], 'arrow-right': [34, 19, 10],
  column: [0, -28], beam: [9, -36, -8], 'pan-left': [-24, 26, 7], 'pan-right': [25, 29, -7],
  'shield-edge': [25, 24, 7], 'shield-frame': [-23, -29, -8],
  'shield-face': [24, -23, 6], proof: [36, 14], spark: [-24, -14], keyhole: [0, -18],
}

function addAssembly(timeline: gsap.core.Timeline, scene: Element, position: number) {
  const layers = select<SVGElement>(scene, '[data-piece]')
  const layerOrder = [
    'shadow', 'platform', 'base', 'column', 'beam', 'pan-left', 'pan-right',
    'coin-bottom', 'coin-middle', 'coin-top', 'arrow-left', 'arrow-right',
    'shield-edge', 'shield-frame', 'shield-face', 'proof', 'spark', 'keyhole',
  ]
  layers.sort((a, b) => layerOrder.indexOf(a.dataset.piece!) - layerOrder.indexOf(b.dataset.piece!))
  layers.forEach((layer, index) => {
    const [x, y, rotation = 0] = pieceMotion[layer.dataset.piece!]
    timeline.fromTo(layer, {
      x, y, rotation, opacity: 0, transformOrigin: '50% 50%',
    }, { x: 0, y: 0, rotation: 0, opacity: 1, duration: .43, ease: 'power2.out', immediateRender: true }, position + index * .048)
  })
}

function principlesMotion(root: HTMLElement, pin: boolean) {
  const section = root.querySelector<HTMLElement>('.principles')!
  if (!pin) {
    select(section, '.mobile-scene').forEach(scene => {
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: scene, start: 'top 87%', end: 'center 56%', scrub: true },
      })
      addAssembly(timeline, scene, 0)
    })
    return
  }

  const scenes = select(section, '.scene')
  const labels = select(section, '.principle')
  const list = section.querySelector('.principle-list')
  const figure = section.querySelector('.figure-number')!
  const stageTimes = [0, 1.04, 2.08]
  let current = -1
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: section, pin: section.querySelector('.principle-stage')!,
      start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 2.15),
      scrub: true,
    },
  })
  gsap.set(labels.slice(1), { '--principle-emphasis': 0 })
  gsap.set(list, { y: 26 })
  scenes.forEach((scene, index) => {
    const start = stageTimes[index]
    timeline.addLabel(['privacy', 'optimization', 'verification'][index], start)
    addAssembly(timeline, scene, start)
    if (index > 0) {
      timeline.to(labels[index - 1], { '--principle-emphasis': 0, duration: .4, ease: 'none' }, start - .09)
        .to(labels[index], { '--principle-emphasis': 1, duration: .4, ease: 'none' }, start - .09)
        .to(list, { y: 26 - index * 26, duration: .51, ease: 'none' }, start - .15)
    }
    if (index < scenes.length - 1) {
      const next = stageTimes[index + 1]
      select<SVGElement>(scene, '[data-piece]').forEach((layer, layerIndex) => {
        const [x, y, rotation = 0] = pieceMotion[layer.dataset.piece!]
        timeline.to(layer, {
          x: x * .67, y: y * .55 + 16, rotation: rotation * .65,
          opacity: 0, scale: .89, duration: .32, ease: 'power2.in',
        }, next - .24 + layerIndex * .022)
      })
    }
  })
  timeline.to({}, { duration: .47 }, 2.7)
  timeline.eventCallback('onUpdate', () => {
    const time = timeline.time()
    const stage = time >= stageTimes[2] + .11 ? 2 : time >= stageTimes[1] + .11 ? 1 : 0
    if (stage === current) return
    current = stage
    figure.textContent = '0' + (stage + 1)
    scenes.forEach((scene, index) => scene.setAttribute('aria-hidden', String(stage !== index)))
  })
  return () => {
    figure.textContent = '01'
    scenes.forEach((scene, index) => scene.setAttribute('aria-hidden', String(index !== 0)))
  }
}

function revealPhone(timeline: gsap.core.Timeline, phone: Element, at: number) {
  timeline.fromTo(select(phone, '.phone-detail > div, .phone-cta'), { y: 8, opacity: 0 }, {
    y: 0, opacity: 1, duration: .24, stagger: .072, ease: 'power2.out',
    immediateRender: true,
  }, at)
  const bars = select(phone, '.phone-match i')
  if (bars.length) timeline.fromTo(bars, { scaleY: 0, opacity: 0 }, {
    scaleY: 1, opacity: 1, duration: .37, stagger: .035, ease: 'power2.out', immediateRender: true,
  }, at + .1)
}

function walkthroughMotion(root: HTMLElement, pin: boolean) {
  const section = root.querySelector<HTMLElement>('.walkthrough')!
  if (!pin) {
    select(section, '.mobile-phone').forEach(phone => {
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: phone, start: 'top 83%', end: 'center 55%', scrub: true },
      })
      revealPhone(timeline, phone, 0)
    })
    return
  }

  const phones = select(section, '.walk-phone')
  const steps = select(section, '.walk-step')
  const markers = select<HTMLButtonElement>(section, '.rail button')
  const line = section.querySelector('.rail-track i')
  const stageTimes = [.35, 1.35, 2.35, 3.35]
  const names = ['attestation', 'terms', 'allocation', 'settlement']
  const crossings = [.98, 1.98, 2.98]
  let current = -1

  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: section, pin: section.querySelector('.walk-stage')!,
      start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 3.2),
      scrub: true,
    },
  })
  gsap.set(phones.slice(1), { yPercent: 117, autoAlpha: 0 })
  steps.forEach((step, index) => {
    timeline.addLabel(names[index], stageTimes[index])
    const text = select(step, '.step-label, h2, p:last-child')
    if (index > 0) {
      const start = crossings[index - 1] - .26
      timeline
        .set(phones[index], { autoAlpha: 1 }, start)
        .to(phones[index - 1], { yPercent: -117, duration: .61, ease: 'none' }, start)
        .to(phones[index], { yPercent: 0, duration: .61, ease: 'none' }, start)
        .set(phones[index - 1], { autoAlpha: 0 }, start + .61)
        .fromTo(text, { y: 20, autoAlpha: 0 }, {
          y: 0, autoAlpha: 1, duration: .36, stagger: .045,
          ease: 'power2.out', immediateRender: true,
        }, start + .265)
      revealPhone(timeline, phones[index], start + .37)
    } else {
      revealPhone(timeline, phones[index], .025)
    }
    if (index < steps.length - 1) {
      timeline.to(text, { y: -15, autoAlpha: 0, duration: .21, stagger: .025, ease: 'none' }, crossings[index] - .25)
    }
  })
  timeline.to(line, { yPercent: 300, duration: 4, ease: 'none' }, 0)
  steps.slice(1).forEach(step => step.setAttribute('aria-hidden', 'true'))
  timeline.eventCallback('onUpdate', () => {
    const stage = crossings.filter(crossing => crossing <= timeline.time()).length
    if (stage === current) return
    current = stage
    markers.forEach((marker, index) => {
      if (stage === index) marker.setAttribute('aria-current', 'step')
      else marker.removeAttribute('aria-current')
      steps[index].setAttribute('aria-hidden', String(stage !== index))
    })
  })
  const listeners = markers.map((marker, index) => {
    const go = () => {
      const trigger = timeline.scrollTrigger!
      const fraction = timeline.labels[names[index]] / timeline.duration()
      window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * fraction, behavior: 'smooth' })
    }
    marker.addEventListener('click', go)
    return () => marker.removeEventListener('click', go)
  })
  return () => {
    listeners.forEach(remove => remove())
    steps.forEach(step => step.removeAttribute('aria-hidden'))
    markers.forEach((marker, index) => {
      if (index === 0) marker.setAttribute('aria-current', 'step')
      else marker.removeAttribute('aria-current')
    })
  }
}

function closingMotion(root: HTMLElement) {
  const faq = root.querySelector<HTMLElement>('.faq')!
  gsap.timeline({
    defaults: { ease: entrance },
    scrollTrigger: { trigger: faq, start: 'top 86%', toggleActions: 'play none none reverse' },
  })
    .from(select(faq, '.faq-intro > *'), { y: 16, autoAlpha: 0, duration: .6, stagger: .08 }, 0)
    .from(select(faq, '.faq-item'), { y: 12, autoAlpha: 0, duration: .5, stagger: .072 }, .09)

  const strip = root.querySelector('.footer-strip')!
  gsap.from(strip.querySelector('.ticker'), {
    yPercent: 100, ease: transition,
    scrollTrigger: { trigger: strip, start: 'top 98%', end: 'top 80%', scrub: true },
  })
  const footer = root.querySelector<HTMLElement>('.landing-footer')!
  gsap.from(select(footer, ':scope > svg, :scope > .eyebrow, :scope > .footer-contact, :scope > nav'), {
    y: 15, autoAlpha: 0, duration: .63, stagger: .09, ease: entrance,
    scrollTrigger: { trigger: footer, start: 'top 91%', toggleActions: 'play none none reverse' },
  })
  gsap.timeline({
    defaults: { ease: entrance },
    scrollTrigger: { trigger: footer.querySelector('.footer-bottom')!, start: 'top 96%', toggleActions: 'play none none reverse' },
  })
    .from(footer.querySelector('.footer-divider'), { scaleX: 0, duration: .71 }, 0)
    .from(select(footer, '.footer-bottom a'), { y: 13, autoAlpha: 0, duration: .55, stagger: .085 }, .12)
}

export function useLandingMotion(rootRef: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    let introPlayed = Boolean(location.hash && location.hash !== '#home') || window.scrollY > innerHeight * .4
    const media = gsap.matchMedia(root)
    media.add({
      motion: '(prefers-reduced-motion: no-preference)',
      wide: '(min-width: 851px) and (min-height: 581px)',
      tall: '(min-height: 560px)',
    }, context => {
      const { motion, wide, tall } = context.conditions!
      if (!motion) return
      if (wide) root.dataset.pinPrinciples = ''
      if (tall) root.dataset.pinWalkthrough = ''
      const coinLoops = heroMotion(root, !introPlayed && window.scrollY < innerHeight * .4, !wide)
      introPlayed = true
      manifestoMotion(root)
      const cleanupPrinciples = principlesMotion(root, wide)
      const cleanupWalkthrough = walkthroughMotion(root, tall)
      closingMotion(root)

      // Match each repeated group's width so the next run begins at the same pixel pattern.
      const tickerStops = select(root, '.ticker').map(ticker => {
        const track = ticker.querySelector<HTMLElement>('.ticker-track')!
        const loop = gsap.to(track, { xPercent: -50, duration: 48, repeat: -1, ease: 'none', paused: true })
        return { target: ticker, loops: [loop] }
      })
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const loops = tickerStops.find(ticker => ticker.target === entry.target)?.loops ?? coinLoops
          loops.forEach(loop => loop.paused(!entry.isIntersecting))
        })
      })
      tickerStops.forEach(({ target }) => observer.observe(target))
      observer.observe(root.querySelector('.hero-coins')!)
      ScrollTrigger.refresh()
      return () => {
        observer.disconnect()
        cleanupPrinciples?.()
        cleanupWalkthrough?.()
        delete root.dataset.pinPrinciples
        delete root.dataset.pinWalkthrough
      }
    })

    let mounted = true
    const refreshFAQ = (event: TransitionEvent) => {
      if (event.propertyName === 'grid-template-rows') ScrollTrigger.refresh(true)
    }
    root.addEventListener('transitionend', refreshFAQ)
    void document.fonts.ready.then(() => {
      if (mounted) ScrollTrigger.refresh(true)
    })
    return () => {
      mounted = false
      root.removeEventListener('transitionend', refreshFAQ)
      media.revert()
    }
  }, [rootRef])
}
