import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
const tau = 2 * Math.PI
const el = (s) => document.querySelector(s)
const wire = el('.wire')
const range = el('.player input'),
  play = el('.play'),
  home = el('.morpho'),
  live = el('.live')
const themes = [
  ['#ff3924', 0, [1, 0.1, 0.045]],
  ['#047e5a', 165, [0, 1, 0.62]],
  ['#7352ec', 267, [0.55, 0.18, 1]],
]
export async function makeModel(reduced) {
  const [gltf, tex] = await Promise.all([
    new GLTFLoader().loadAsync('/art/morpho.glb'),
    new THREE.TextureLoader().loadAsync('/art/silver.webp'),
  ])
  const scene = new THREE.Scene(),
    rig = gltf.scene
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80)
  camera.position.z = 13.95
  const canvas = document.createElement('canvas')
  const options = {
    antialias: navigator.hardwareConcurrency > 4,
    alpha: true,
    powerPreference: 'high-performance',
  }
  const context = canvas.getContext('webgl2', options)
  const renderer = context
    ? new THREE.WebGLRenderer({ ...options, canvas, context })
    : (await import('./software.js')).softwareRenderer(canvas, tex)
  if (context) renderer.setClearColor(0, 0)
  canvas.setAttribute('aria-hidden', 'true')
  const left = rig.getObjectByName('Left'),
    right = rig.getObjectByName('Right')
  const pigment = new THREE.Vector3(...themes[0][2])
  rig.traverse((m) => {
    if (!m.isMesh) return
    const code = m.material.name.startsWith('Onyx') ? 1 : m.material.name.startsWith('Vermilion') ? 2 : 0
    m.material = new THREE.ShaderMaterial({
      uniforms: { silver: { value: tex }, ink: { value: pigment }, finish: { value: code } },
      vertexShader: `
    varying vec3 vN; varying vec3 vP;
    void main() {
      vec4 view=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*view;
      vN=normalMatrix*normal;
      vP=view.xyz;
    }`,
      fragmentShader: `
    varying vec3 vN; varying vec3 vP;
    uniform sampler2D silver; uniform vec3 ink; uniform int finish;
    void main(){
      vec3 n=normalize(vN),v=normalize(-vP);
      vec3 x=normalize(vec3(v.z,0.,-v.x));
      vec3 y=cross(v,x);
      vec2 uv=vec2(dot(x,n),dot(y,n));
      vec3 m=texture2D(silver,uv*.488+.5).rgb;
      float fr=pow(1.-abs(dot(n,v)),2.);
      vec3 refl=reflect(-v,n);
      float strip=pow(max(0.,dot(refl,normalize(vec3(-.5,.1,1.)))),12.);
      float stripe=1.-smoothstep(.0,.08,abs(refl.x+.64*refl.y-.72));
      vec3 color=m.ggg*vec3(.99,1.,1.02)+.13*fr+strip*.23+.019;
      color+=ink*(max(m.r-m.g,0.)+stripe*.45+pow(max(0.,-refl.y),9.)*.8);
      color+=vec3(.8,.87,1.)*.22*pow(max(0.,refl.x),20.);
      if(finish==1)color*=.4;
      if(finish==2)color=ink*(.65+m.r*.5)+vec3(pow(m.g,8.)*.46);
      gl_FragColor=vec4(color,1.);
    }`,
    })
  })
  scene.add(rig)
  let mode = '',
    edition = 0,
    auto = !reduced,
    reelTime = 0,
    dirty = true,
    spin = 0,
    drag = null
  const move = { x: 0, y: 0, turn: 0 },
    away = { p: 0 }
  const setX = gsap.quickTo(move, 'x', { duration: 0.85, ease: 'power3.out' }),
    setY = gsap.quickTo(move, 'y', { duration: 0.85, ease: 'power3.out' })
  home.addEventListener('pointermove', (e) => {
    if (drag !== null) {
      spin += (e.clientX - drag) * 0.009
      drag = e.clientX
      dirty = true
    } else if (!reduced) {
      setX((e.clientX - 1060) / 420)
      setY((e.clientY - 472) / 420)
    }
  })
  home.addEventListener('pointerdown', (e) => {
    drag = e.clientX
    home.setPointerCapture(e.pointerId)
  })
  home.addEventListener('lostpointercapture', () => {
    drag = null
  })
  home.addEventListener('pointerleave', () => {
    setX(0)
    setY(0)
  })
  home.addEventListener('keydown', (e) => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      spin += e.key === 'ArrowRight' ? 0.2 : -0.2
      dirty = true
      e.preventDefault()
    }
  })
  document.querySelectorAll('[data-color]').forEach(
    (button) =>
      (button.onclick = () => {
        const delta = Number(button.dataset.color)
        edition = (edition + delta + 3) % 3
        const [hex, hue, color] = themes[edition]
        el('#home').style.setProperty('--theme', hex)
        el('.editions strong').textContent = '0' + (edition + 1)
        el('.editions i').style.setProperty('--progress', ((edition + 1) * 100) / 3 + '%')
        gsap.to(el('.splash'), {
          filter: 'hue-rotate(' + hue + 'deg)',
          duration: reduced ? 0 : 0.55,
          overwrite: true,
        })
        const [x, y, z] = color
        gsap.to(pigment, {
          x,
          y,
          z,
          duration: reduced ? 0 : 0.45,
          onUpdate: () => {
            dirty = true
          },
          overwrite: true,
        })
        gsap.fromTo(
          move,
          { turn: reduced ? 0 : -delta * tau },
          { turn: 0, duration: reduced ? 0 : 1.04, ease: 'power3.inOut', overwrite: true },
        )
        spin = 0
        dirty = true
      }),
  )
  if (!reduced)
    gsap.to(away, {
      p: 1,
      ease: 'none',
      scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 0.32 },
    })
  function mount(name) {
    if (name === mode) return
    mode = name
    if (!name) return
    const box = mode === 'hero' ? home : mode === 'movie' ? live : wire
    box.appendChild(canvas)
    rig.traverse((m) => {
      if (m.isMesh) m.material.wireframe = mode === 'study'
    })
    const density = navigator.hardwareConcurrency <= 4 && mode === 'movie' ? 0.76 : 1
    renderer.setSize(Math.round(box.offsetWidth * density), Math.round(box.offsetHeight * density), false)
    camera.aspect = box.offsetWidth / box.offsetHeight
    camera.updateProjectionMatrix()
    if (mode === 'hero' && !reduced) gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 0.32 })
    dirty = true
  }
  const movie = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } })
  const action = { angle: 0, zoom: 0.9, axis: -0.26, wing: 0, side: 0, z: 0 }
  movie
    .fromTo('.kinetic', { scale: 0.65 }, { scale: 1.13, duration: 3 }, 0)
    .to(action, { angle: tau, zoom: 1.13, axis: 0.12, duration: 3.1 }, 0)
    .to('.kinetic', { y: -580, duration: 1 }, 2.4)
    .fromTo('.echo', { y: 930, rotation: 12 }, { y: 0, rotation: -7, duration: 1.15 }, 2.55)
    .fromTo(
      '.circ',
      { rotation: -25, opacity: 0.6, scale: 0.6 },
      { rotation: 175, opacity: 1, scale: 1.3, duration: 6.5 },
      0,
    )
    .to(action, { angle: tau + 0.7, zoom: 1.67, side: -0.68, wing: 0.54, duration: 1.65 }, 3.1)
    .to(action, { axis: -0.6, angle: tau - 0.72, side: 0.67, zoom: 1.58, duration: 2.5 }, 4.75)
    .to('.echo', { scale: 2.2, opacity: 0, duration: 1.4 }, 5.7)
    .to('.circ', { scale: 1.9, opacity: 0.2, duration: 1.7 }, 6.5)
    .to(action, { axis: 0.45, angle: tau * 2, zoom: 0.58, side: 0, wing: 0, duration: 2.1 }, 7.25)
    .fromTo(
      '.kinetic',
      { y: 580, scale: 0.65 },
      { y: 0, scale: 0.65, duration: 1.6, immediateRender: false },
      8.7,
    )
    .to('.circ', { rotation: 335, opacity: 0.6, scale: 0.6, duration: 3.8 }, 8.2)
    .to(action, { angle: tau * 2, axis: -0.26, zoom: 0.9, duration: 2.65 }, 9.35)
  function state() {
    play.classList.toggle('paused', !auto)
    play.setAttribute('aria-label', auto ? 'Приостановить анимацию' : 'Запустить анимацию')
  }
  state()
  play.onclick = () => {
    auto = !auto
    state()
    dirty = true
  }
  range.oninput = () => {
    reelTime = Number(range.value) / 100
    dirty = true
    auto = false
    state()
  }
  const chooseMode = () =>
    mount(
      scrollY < 945
        ? 'hero'
        : scrollY > el('#motion').offsetTop - 945 && scrollY < el('#motion').offsetTop + 945
          ? 'movie'
          : scrollY > el('#studio').offsetTop - 945 && scrollY < el('#studio').offsetTop + 945
            ? 'study'
            : '',
    )
  window.addEventListener('scroll', chooseMode, { passive: true })
  ScrollTrigger.addEventListener('refresh', chooseMode)
  chooseMode()
  let elapsed = 0,
    interval = 0
  gsap.ticker.add((tm, dt) => {
    if (document.hidden || !mode) return
    if (!dirty && (mode === 'movie' ? !auto : reduced)) return
    interval += dt
    if (interval < 15 && !dirty) return
    const step = Math.min(100, interval) / 1000
    dirty = false
    interval = 0
    if (mode === 'hero') {
      elapsed += reduced ? 0 : step
      const t = elapsed
      const wave = reduced ? 0 : Math.sin(t * 1.52)
      rig.position.set(0.03, -0.05 + 0.075 * wave + away.p * 0.68, 0)
      rig.rotation.set(
        0.05 + move.y * 0.24 + 0.044 * wave,
        spin + move.turn - 0.15 + move.x * 0.24 + away.p * 1.44,
        0.125 + move.x * 0.034 - 0.28 * away.p + 0.04 * wave,
        'ZXY',
      )
      rig.scale.setScalar(0.92 - 0.21 * away.p)
      left.rotation.y = 0.27 + wave * 0.105 + away.p * 0.63
    } else {
      if (mode === 'study') {
        elapsed += reduced ? 0 : step
        rig.rotation.set(0.35, -0.3 + Math.sin(elapsed * 0.52) * 0.62, -0.27, 'ZXY')
        rig.position.set(0, 0, 0)
        rig.scale.setScalar(0.93)
        left.rotation.y = 0.34 + 0.18 * Math.sin(elapsed * 1.6)
      } else {
        if (auto) reelTime = (reelTime + step) % 12
        range.value = Math.round(reelTime * 100)
        range.style.setProperty('--played', (reelTime / 12) * 100 + '%')
        el('time').textContent = '00:' + String(Math.floor(reelTime)).padStart(2, '0')
        movie.time(reelTime)
        rig.rotation.set(-0.04, action.angle, action.axis, 'ZXY')
        rig.position.set(action.side, 0, 0)
        rig.scale.setScalar(action.zoom)
        left.rotation.y = 0.26 + 0.25 * Math.sin((tau * reelTime) / 2) + action.wing
      }
    }
    right.rotation.y = -left.rotation.y
    renderer.render(scene, camera)
  })
}
