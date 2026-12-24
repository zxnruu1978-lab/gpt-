import './base.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { makeModel } from './morpho.js'
import { types, details, works } from './data'
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin)
const el = (s, root = document) => root.querySelector(s),
  all = (s, root = document) => [...root.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
makeModel(reduced).catch((err) => console.error(err))
const arrow = '<svg class="icon ne" aria-hidden="true"><use href="#arrow"/></svg>'
const number = (i) => String(i + 1).padStart(2, '0')
const header = el('header')
const jump = (to) => {
  gsap.to(window, {
    duration: reduced ? 0 : Math.min(1.28, 0.55 + Math.abs(el(to).offsetTop - scrollY) / 6500),
    scrollTo: { y: el(to), autoKill: true },
    overwrite: 'auto',
    ease: 'power3.inOut',
  })
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]')
  if (a) {
    e.preventDefault()
    jump(a.hash)
  }
})
const gallery = el('.gallery'),
  modal = el('dialog')
const originals = import.meta.glob('./originals/*.{png,jpg,jpeg,webp,avif,PNG,JPEG,JPG,WEBP,AVIF}', {
  eager: true,
  query: '?url',
  import: 'default',
})
for (const [file, url] of Object.entries(originals)) {
  const n = Number(file.split('/').pop().split('.')[0])
  if (works[n - 1]) works[n - 1].image = url
}
const available = works.filter((w) => w.image)
let filter = -1,
  current = 0,
  selection = available
const choices = [
  [-1, 'Все'],
  [0, 'Аватары'],
  [2, 'Превью YouTube'],
  [5, 'UX/UI'],
].filter(([id]) => id === -1 || available.some((w) => w.service === id))
el('.filters').innerHTML = choices
  .map(([id, text]) => '<button data-group="' + id + '">' + text + '</button>')
  .join('')
function render(group) {
  filter = group
  selection = available.filter((w) => group < 0 || w.service === group)

  gallery.className =
    'gallery' + (group === 0 ? ' filtered' : group === 2 ? ' wide' : group === 5 ? ' wide single' : '')
  gallery.classList.toggle('all-projects', group === -1)
  gallery.innerHTML = selection
    .map((w) => {
      const type = w.service === 0 ? 'Аватар Telegram' : types[w.service]
      return (
        '<button class="project type-' +
        w.service +
        '" data-id="' +
        w.id +
        '"><span class="thumb"><img decoding="async" loading="lazy" src="' +
        w.image +
        '" alt="' +
        w.alt +
        '"></span><div class="caption"><div><h3>' +
        w.name +
        '</h3><p>' +
        type +
        '</p></div>' +
        arrow +
        '</div></button>'
      )
    })
    .join('')
  all('[data-group]').forEach((b) => {
    const sel = +b.dataset.group === group
    b.classList.toggle('active', sel)
    b.setAttribute('aria-pressed', sel)
  })
  el('.work-head sup').textContent = number(selection.length - 1)
  if (!reduced)
    gsap.from('.project', { opacity: 0, y: 25, duration: 0.5, stagger: 0.042, ease: 'power3.out' })
  ScrollTrigger.refresh()
}
render(-1)
all('[data-group]').forEach((b) => (b.onclick = () => render(+b.dataset.group)))
function displayProject(i) {
  current = (i + selection.length) % selection.length
  const work = selection[current]
  const img = el('.full')
  img.src = work.image
  img.alt = work.alt
  el('.details h3').textContent = work.name
  el('.details p').textContent = types[work.service]
  el('.details span').textContent = number(current) + ' / ' + number(selection.length - 1)
  el('.next').hidden = el('.prev').hidden = selection.length === 1
  if (!modal.open) modal.showModal()
  if (!reduced)
    gsap.fromTo(
      img,
      { autoAlpha: 0, scale: 0.94 },
      { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power3.out', overwrite: true },
    )
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]')
  if (b) {
    selection = available.filter((w) => filter < 0 || w.service === filter)
    displayProject(selection.findIndex((w) => w.id === +b.dataset.id))
  }
})
el('.close').onclick = () => modal.close()
el('.next').onclick = () => displayProject(current + 1)
el('.prev').onclick = () => displayProject(current - 1)
modal.onkeydown = (e) => {
  if (e.key === 'ArrowRight') displayProject(current + 1)
  if (e.key === 'ArrowLeft') displayProject(current - 1)
}
el('.dialog-wrap').onclick = (e) => {
  if (e.target.classList.contains('dialog-wrap')) modal.close()
}
el('.list').innerHTML = types
  .map(
    (name, i) =>
      '<div class="item"><button aria-expanded="false" aria-controls="service' +
      i +
      '"><span class="mono">' +
      number(i) +
      '</span>' +
      name +
      '<svg class="icon"><use href="#cross"/></svg></button><div class="expand" id="service' +
      i +
      '" inert><div><p>' +
      details[i] +
      '</p><a href="#order" data-order="' +
      i +
      '">Заказать услугу' +
      arrow +
      '</a></div></div></div>',
  )
  .join('')
all('.item').forEach((item) => {
  el('button', item).onclick = () => {
    const willOpen = !item.classList.contains('open')
    all('.item').forEach((other) => {
      const open = other === item && willOpen
      const more = el('.expand', other)
      other.classList.toggle('open', open)
      el('button', other).setAttribute('aria-expanded', open)
      more.inert = !open
      gsap.to(more, {
        height: open ? 'auto' : 0,
        duration: reduced ? 0 : 0.36,
        ease: 'power2.inOut',
        overwrite: true,
        onComplete: () => {
          if (other === item) ScrollTrigger.refresh()
        },
      })
    })
  }
})
const form = el('form'),
  error = el('.error')
el('.tags').innerHTML = types
  .map(
    (t, i) =>
      '<label><input type="checkbox" name="services" value="' + t + '"><span>' + t + '</span></label>',
  )
  .join('')
function choose(i) {
  form.hidden = false
  el('.done').hidden = true
  all('.tags input')[i].checked = true
  error.textContent = ''
}
all('[data-order]').forEach((b) => (b.onclick = () => choose(+b.dataset.order)))
el('.order-this').onclick = () => {
  const work = selection[current]
  modal.close()
  choose(work.service)
  if (!form.elements.brief.value) form.elements.brief.value = 'Ориентир — «' + work.name + '». '
  jump('#order')
}
form.oninput = () => (error.textContent = '')
form.onsubmit = async (e) => {
  e.preventDefault()
  const values = new FormData(form)
  const data = Object.fromEntries(values)
  data.services = values.getAll('services')
  const bad = (msg, input) => {
    error.textContent = msg
    input.focus({ preventScroll: true })
  }
  if (!data.services.length) return bad('Выберите хотя бы одну услугу.', el('.tags input'))
  if (data.name.trim().length < 2) return bad('Введите имя.', form.elements.name)
  if (!/^(@[a-z0-9_]{5,32}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(data.contact.trim()))
    return bad('Проверьте адрес почты или имя в Telegram с символом @.', form.elements.contact)
  const btn = el('button', form)
  if (btn.disabled) return
  btn.disabled = true
  try {
    const result = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!result.ok) throw Error()
    const { id } = await result.json()
    form.hidden = true
    el('.done').hidden = false
    el('.done p').textContent =
      'Номер заявки — ' + id.slice(0, 8).toUpperCase() + '. Контакт для ответа — ' + data.contact.trim()
    form.reset()
  } catch {
    error.textContent = 'Не удалось сохранить заявку. Попробуйте ещё раз.'
  } finally {
    btn.disabled = false
  }
}
el('.done button').onclick = () => {
  form.hidden = false
  el('.done').hidden = true
}
const sections = all('section')
function onScroll() {
  const active = sections.filter((s) => s.offsetTop <= scrollY + 53).at(-1)
  header.className = active === sections[0] ? '' : active.classList.contains('light') ? 'paper' : 'dark'
  all('nav a').forEach((a) => a.classList.toggle('active', a.hash === '#' + active.id))
}
window.addEventListener('scroll', onScroll, { passive: true })
onScroll()
if (!reduced) {
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
  intro
    .from('h1 span', {
      duration: 0.85,
      y: 70,
      autoAlpha: 0,
      stagger: 0.08,
      clearProps: 'opacity,visibility,transform',
    })
    .from(
      '.availability,.hero-copy p,.hero-copy a,header,.editions,.scroll',
      { duration: 0.66, y: 18, autoAlpha: 0, stagger: 0.04, clearProps: 'opacity,visibility,transform' },
      0.15,
    )
  gsap.to('.splash', {
    scale: 1.38,
    rotation: -21,
    ease: 'none',
    scrollTrigger: { trigger: '#home', scrub: 0.38, start: 'top top', end: 'bottom top' },
  })
  gsap.to('.hero-copy', {
    y: 175,
    ease: 'none',
    scrollTrigger: { trigger: '#home', scrub: 0.38, start: 'top top', end: 'bottom top' },
  })
  for (const sec of sections.slice(1)) {
    gsap.from(el('.locator', sec), {
      y: 60,
      opacity: 0,
      scrollTrigger: { trigger: sec, start: 'top 96%', end: 'top 54%', scrub: 0.3 },
    })
    if (el('h2', sec))
      gsap.from(el('h2', sec), {
        y: 110,
        rotation: 4,
        transformOrigin: 'left bottom',
        scrollTrigger: { trigger: sec, start: 'top 79%', end: 'top 23%', scrub: 0.35 },
      })
  }
  gsap.from('.gallery', {
    y: 90,
    scrollTrigger: { trigger: '#works', start: 'top 78%', end: 'top 8%', scrub: 0.36 },
  })
  gsap.from('.stage', {
    scale: 0.74,
    borderRadius: 300,
    scrollTrigger: { trigger: '#motion', start: 'top 92%', end: 'top 10%', scrub: 0.28 },
  })
  gsap.from('.item', {
    x: 130,
    opacity: 0,
    stagger: 0.075,
    duration: 0.58,
    scrollTrigger: { trigger: '.list', start: 'top 86%' },
    ease: 'power3.out',
  })
  gsap.from('.study', {
    rotation: -27,
    y: 340,
    scale: 0.66,
    scrollTrigger: { trigger: '#studio', start: 'top 80%', end: 'top top', scrub: 0.38 },
  })
  gsap.from('.order-grid', {
    y: 90,
    opacity: 0.24,
    scrollTrigger: { trigger: '#order', start: 'top 80%', end: 'top 5%', scrub: 0.4 },
  })
  all('.pill').forEach((pill) => {
    const x = gsap.quickTo(pill, 'x', { duration: 0.35 }),
      y = gsap.quickTo(pill, 'y', { duration: 0.35 })
    pill.addEventListener('pointermove', (e) => {
      const b = pill.getBoundingClientRect()
      x((e.clientX - b.left - b.width / 2) * 0.09)
      y((e.clientY - b.top - b.height / 2) * 0.18)
    })
    pill.addEventListener('pointerleave', () => {
      x(0)
      y(0)
    })
  })
}
document.fonts.ready.then(() => ScrollTrigger.refresh())
