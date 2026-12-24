import { Matrix4, Matrix3, Vector3 } from 'three'

// Minimal CPU rasterizer for desktops with blocked WebGL. It consumes the very
// same indexed GLB mesh, joint transforms, camera and studio MatCap as WebGL.
export function softwareRenderer(canvas, texture) {
  const context = canvas.getContext('2d', { alpha: true })
  const map = document.createElement('canvas')
  const k = (map.width = map.height = 512)
  const ctx = map.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(texture.image, 0, 0, k, k)
  const colors = ctx.getImageData(0, 0, k, k).data
  let w, h, pixels, depth
  const mv = new Matrix4(),
    normal = new Matrix3(),
    p = new Vector3(),
    n = new Vector3()
  const projected = new WeakMap()
  function setSize(width, height) {
    w = canvas.width = Math.round(width * 0.78)
    h = canvas.height = Math.round(height * 0.78)
    depth = new Float32Array(w * h)
    pixels = context.createImageData(w, h)
  }
  function render(scene, camera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    pixels.data.fill(0)
    depth.fill(0)
    const f = h * 0.5 * camera.projectionMatrix.elements[5]
    scene.traverse((obj) => {
      if (!obj.isMesh) return
      const geo = obj.geometry
      const pos = geo.attributes.position,
        norm = geo.attributes.normal,
        index = geo.index.array
      if (!projected.has(geo)) projected.set(geo, new Float32Array(5 * pos.count))
      const v = projected.get(geo)
      const ink = obj.material.uniforms.ink.value
      const mat = obj.material.uniforms.finish.value
      mv.multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld)
      normal.getNormalMatrix(mv)
      for (let j = 0; j < pos.count; j++) {
        const i = j * 5
        p.fromBufferAttribute(pos, j).applyMatrix4(mv)
        n.fromBufferAttribute(norm, j).applyMatrix3(normal).normalize()
        const iz = 1 / -p.z
        v[i] = w / 2 + p.x * f * iz
        v[i + 1] = h / 2 - p.y * f * iz
        v[i + 2] = iz
        v[i + 3] = (0.5 + 0.48 * n.x) * k
        v[i + 4] = (0.5 - 0.48 * n.y) * k
      }
      for (let j = 0; j < index.length; j += 3) {
        const a = 5 * index[j],
          b = 5 * index[j + 1],
          c = 5 * index[j + 2]
        const x0 = v[a],
          y0 = v[a + 1],
          x1 = v[b],
          y1 = v[b + 1],
          x2 = v[c],
          y2 = v[c + 1]
        const dx1 = x1 - x0,
          dy1 = y1 - y0,
          dx2 = x2 - x0,
          dy2 = y2 - y0
        const det = dx1 * dy2 - dx2 * dy1
        if (det >= -0.00001) continue
        const left = Math.max(0, Math.floor(Math.min(x0, x1, x2))),
          right = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)))
        const top = Math.max(0, Math.floor(Math.min(y0, y1, y2))),
          bottom = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)))
        const du = dy2 / det,
          dv = -dy1 / det
        for (let y = top; y <= bottom; y++) {
          let u = ((left + 0.5 - x0) * dy2 - (y + 0.5 - y0) * dx2) / det
          let t = ((y + 0.5 - y0) * dx1 - (left + 0.5 - x0) * dy1) / det
          for (let x = left; x <= right; x++, u += du, t += dv) {
            if (u < 0 || t < 0 || u + t > 1) continue
            const rest = 1 - u - t
            if (obj.material.wireframe && Math.min(rest, u, t) > 0.088) continue
            const q = y * w + x,
              z = rest * v[a + 2] + u * v[b + 2] + t * v[c + 2]
            if (depth[q] >= z) continue
            depth[q] = z
            const tx = rest * v[a + 3] + u * v[b + 3] + t * v[c + 3]
            const ty = rest * v[a + 4] + u * v[b + 4] + t * v[c + 4]
            const sample = 4 * (Math.floor(ty) * k + Math.floor(tx))
            const light = colors[sample + 1]
            const chrome = mat === 2 ? 0 : (light + 9) * (mat === 1 ? 0.4 : 1)
            const glow = mat === 2 ? 240 : Math.max(colors[sample] - light, 0) + Math.max(0, ty - 440) * 1.6
            const off = 4 * q
            pixels.data[off] = chrome + ink.x * glow
            pixels.data[off + 1] = chrome + ink.y * glow
            pixels.data[off + 2] = chrome * 1.03 + ink.z * glow
            pixels.data[off + 3] = 255
          }
        }
      }
    })
    context.putImageData(pixels, 0, 0)
  }
  return { domElement: canvas, setSize, render }
}
