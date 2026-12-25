import * as THREE from "three"

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt } = Math
const TAU = PI * 2

function makeRng(seed) {
  let s = (seed >>> 0) || 1337
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

function clamp(v, a = 0, b = 1) {
  return min(b, max(a, v))
}

function angleLerp(a, b, t) {
  let d = ((b - a + PI) % TAU + TAU) % TAU - PI
  return a + d * t
}

// Bake multiple cartoon primitives into a single vertex-colored BufferGeometry
// so every articulated sub-part costs only 1 draw call.
function createBaker(material) {
  const pos = [], norm = [], col = []
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler(0, 0, 0, "YXZ")
  const v = new THREE.Vector3()
  const s = new THREE.Vector3()
  const nMat = new THREE.Matrix3()
  const c = new THREE.Color()

  function addGeo(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo
    e.set(rx, ry, rz)
    q.setFromEuler(e)
    s.set(sx, sy, sz)
    m.compose(v.set(x, y, z), q, s)
    nMat.getNormalMatrix(m)
    c.set(color)
    const P = g.attributes.position
    const N = g.attributes.normal
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(N, i).applyMatrix3(nMat).normalize()
      norm.push(v.x, v.y, v.z)
      col.push(c.r, c.g, c.b)
    }
    g.dispose()
    if (g !== geo) geo.dispose()
  }

  return {
    ball(color, x, y, z, rx, ry = rx, rz = rx, seg = 10) {
      addGeo(new THREE.SphereGeometry(1, seg, Math.max(6, Math.ceil(seg * 0.7))), color, x, y, z, 0, 0, 0, rx, ry, rz)
    },
    box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      addGeo(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz)
    },
    cyl(color, x, y, z, rt, rb, h, rx = 0, ry = 0, rz = 0, seg = 10) {
      addGeo(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz)
    },
    cone(color, x, y, z, r, h, rx = 0, ry = 0, rz = 0, seg = 10) {
      addGeo(new THREE.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz)
    },
    torus(color, x, y, z, r, tube, rx = 0, ry = 0, rz = 0) {
      addGeo(new THREE.TorusGeometry(r, tube, 7, 14), color, x, y, z, rx, ry, rz)
    },
    oct(color, x, y, z, r, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      addGeo(new THREE.OctahedronGeometry(r, 0), color, x, y, z, rx, ry, rz, sx, sy, sz)
    },
    eyes(xOff, y, z, r = 0.06, blushColor = 0xff92a8, blushOff = 0.08) {
      for (const side of [-1, 1]) {
        this.ball(0x1b2330, side * xOff, y, z, r)
        this.ball(0xffffff, side * (xOff - r * 0.25), y + r * 0.3, z + r * 0.65, r * 0.34)
        if (blushColor) {
          this.ball(blushColor, side * (xOff + blushOff), y - r * 0.75, z - r * 0.15, r * 0.95, r * 0.55, r * 0.4, 8)
        }
      }
    },
    build(parent, x = 0, y = 0, z = 0) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3))
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
      const mesh = new THREE.Mesh(geo, material)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (parent) parent.add(mesh)
      return mesh
    }
  }
}

// Build route sampling & obstacle clearance so surprises sit cleanly on both sides of the road.
function createPlacer(level, height) {
  const pts = (level && Array.isArray(level.points) && level.points.length >= 2)
    ? level.points
    : [[0, 12], [0, -12]]
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const len = max(1, curve.getLength())
  const spaced = curve.getSpacedPoints(max(4, Math.ceil(len * 2)))
  const raw = spaced.map(p => [p.x, p.z])
  for (const end of [0, 1]) {
    const p = end ? spaced[spaced.length - 1] : spaced[0]
    const prev = end ? spaced[spaced.length - 2] : spaced[1]
    const dir = p.clone().sub(prev)
    if (dir.lengthSq() > 1e-6) dir.normalize()
    else dir.set(0, 0, end ? -1 : 1)
    for (let t = 1; t <= (end ? 3 : 7); t++) {
      raw[end ? "push" : "unshift"]([p.x + dir.x * t, p.z + dir.z * t])
    }
  }

  const obstacles = []
  const buildings = new Set(["barn", "cottage", "shop", "workshop", "firehouse", "clinic", "police"])
  const tall = new Set(["lighthouse", "windmill"])
  const trees = new Set(["tree", "pine"])
  for (const p of (level && level.props) || []) {
    const [kind, x, z] = p
    const r = buildings.has(kind) ? 4.8 : tall.has(kind) ? 3.8 : trees.has(kind) ? 2.6 : 2.1
    obstacles.push({ x, z, r })
  }
  if (level && level.mode === "ducks") obstacles.push({ x: 7, z: -22, r: 6.2 })
  if (level && level.mode === "dig") obstacles.push({ x: 2.5, z: 6.5, r: 3.4 })

  const start = pts[0]
  const goal = pts[pts.length - 1]
  const placed = []

  function nearestRoad(x, z) {
    let d2 = 1e9
    for (let i = 0; i < raw.length; i++) {
      const dx = x - raw[i][0], dz = z - raw[i][1]
      const v = dx * dx + dz * dz
      if (v < d2) d2 = v
    }
    return sqrt(d2)
  }

  function isValid(x, z, minRoad = 5.3, minSelf = 4.6) {
    if (abs(x) > 27.5 || abs(z) > 27.5) return false
    const y = height(x, z)
    if (!Number.isFinite(y) || y < -1.0) return false
    if (nearestRoad(x, z) < minRoad) return false
    if (hypot(x - start[0], z - start[1]) < 4.8) return false
    if (hypot(x - goal[0], z - goal[1]) < 4.2) return false
    for (const o of obstacles) {
      if (hypot(x - o.x, z - o.z) < o.r) return false
    }
    for (const q of placed) {
      if (hypot(x - q.x, z - q.z) < minSelf) return false
    }
    return true
  }

  function pick(t, side = 1, preferDist = 6.0) {
    const tClamped = clamp(t, 0.08, 0.92)
    const trySides = [side, -side]
    const offsets = [preferDist, preferDist + 1.0, preferDist - 0.6, preferDist + 2.2, preferDist + 3.4]
    const jitters = [0, 0.06, -0.06, 0.12, -0.12]
    const minSelf = len < 16 ? 3.6 : 5.0

    for (const s of trySides) {
      for (const dt of jitters) {
        const u = clamp(tClamped + dt, 0.05, 0.95)
        const pt = curve.getPointAt(u)
        const tan = curve.getTangentAt(u)
        const nx = -tan.z * s, nz = tan.x * s
        for (const off of offsets) {
          const x = pt.x + nx * off
          const z = pt.z + nz * off
          if (isValid(x, z, 5.2, minSelf)) {
            const spot = { x, y: height(x, z), z, yaw: atan2(pt.x - x, pt.z - z) }
            placed.push(spot)
            return spot
          }
        }
      }
    }

    // Fallback ring search for very short arena levels (quarry / blossom)
    const mid = curve.getPointAt(0.5)
    for (let rad = 5.6; rad <= 12.5; rad += 1.2) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + (side > 0 ? 0.3 : PI + 0.3)
        const x = mid.x + cos(a) * rad
        const z = mid.z + sin(a) * rad
        if (isValid(x, z, 5.0, 3.4)) {
          const spot = { x, y: height(x, z), z, yaw: atan2(mid.x - x, mid.z - z) }
          placed.push(spot)
          return spot
        }
      }
    }
    return null
  }

  return { pick, curve, len }
}

// Shared 1-draw-call InstancedMesh particle burst pool
function createParticles(root, count = 64) {
  const geo = new THREE.OctahedronGeometry(0.14, 0)
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const dummy = new THREE.Object3D()
  const col = new THREE.Color()
  const zero = new THREE.Matrix4().makeScale(0, 0, 0)
  const items = []
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, zero)
    mesh.setColorAt(i, col.setHex(0xffe066))
    items.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: -4, spin: 4, scale: 1 })
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  root.add(mesh)
  let cursor = 0

  function emit(x, y, z, n, palette, opts = {}) {
    const speed = opts.speed ?? 2.8
    const lift = opts.lift ?? 3.6
    const grav = opts.grav ?? -5.2
    const scale = opts.scale ?? 1.0
    const dur = opts.dur ?? 0.95
    for (let i = 0; i < n; i++) {
      const slot = items[cursor]
      const a = (i / max(1, n)) * TAU + (cursor % 7) * 0.31
      const r = 0.55 + ((i * 37) % 10) * 0.06
      slot.life = dur * (0.82 + ((i * 19) % 10) * 0.03)
      slot.max = slot.life
      slot.x = x + cos(a) * 0.25
      slot.y = y
      slot.z = z + sin(a) * 0.25
      slot.vx = cos(a) * speed * r
      slot.vy = lift * (0.75 + ((i * 23) % 10) * 0.05)
      slot.vz = sin(a) * speed * r
      slot.grav = grav
      slot.spin = 4 + (i % 5) * 1.5
      slot.scale = scale * (0.75 + (i % 4) * 0.16)
      mesh.setColorAt(cursor, col.setHex(palette[i % palette.length]))
      cursor = (cursor + 1) % count
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  function update(dt, time) {
    let dirty = false
    for (let i = 0; i < count; i++) {
      const p = items[i]
      if (p.life <= 0) continue
      dirty = true
      p.life -= dt
      if (p.life <= 0) {
        mesh.setMatrixAt(i, zero)
        continue
      }
      p.vy += p.grav * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      const k = p.life / p.max
      const sc = p.scale * sin(clamp(k) * PI)
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(time * p.spin, time * p.spin * 0.8, 0)
      dummy.scale.setScalar(max(0.001, sc))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true
  }

  return { emit, update }
}

// ---------------------------------------------------------------------------
// Surprise builders (each returns { group, update(dt, ctx) }, ~2-4 draw calls)
// ---------------------------------------------------------------------------

// 1. Forest Meadow Bunny (3 draw calls: body+carrot, earL, earR)
function makeBunny(mat, glowMat, spot, variant = 0) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const fur = variant ? 0xf5ddc2 : 0xfff8ef
  const inner = 0xffa6b8

  const hop = new THREE.Group()
  g.add(hop)

  const body = createBaker(mat)
  body.ball(fur, 0, 0.34, 0, 0.34, 0.36, 0.38, 12) // torso
  body.ball(fur, 0, 0.72, 0.08, 0.27, 0.25, 0.27, 12) // head
  body.ball(0xffffff, 0, 0.25, -0.34, 0.14, 0.14, 0.14, 8) // cotton tail
  body.ball(inner, 0, 0.70, 0.34, 0.055, 0.04, 0.04, 8) // nose
  body.eyes(0.11, 0.76, 0.30, 0.045, 0xff9eb2, 0.05)
  for (const s of [-1, 1]) {
    body.ball(fur, s * 0.18, 0.10, 0.16, 0.12, 0.08, 0.20, 8) // hind foot
    body.ball(fur, s * 0.18, 0.44, 0.24, 0.08, 0.09, 0.10, 8) // front paw
  }
  // Cute carrot beside the bunny
  body.cone(0xff7a21, 0.46, 0.12, 0.18, 0.08, 0.36, 0.2, 0, -1.2, 8)
  body.cone(0x52b640, 0.65, 0.18, 0.15, 0.06, 0.16, 0, 0, 0.5, 6)
  body.build(hop)

  const ears = [-1, 1].map(s => {
    const p = new THREE.Group()
    p.position.set(s * 0.11, 0.92, 0.04)
    const b = createBaker(mat)
    b.ball(fur, 0, 0.22, 0, 0.08, 0.25, 0.06, 8)
    b.ball(inner, 0, 0.21, 0.035, 0.045, 0.18, 0.03, 8)
    b.build(p)
    hop.add(p)
    return p
  })

  return {
    group: g,
    particles: [0xffe066, 0xff9eb2, 0x8be26b],
    animate(time, nearT, hornT, lookYaw) {
      const idle = sin(time * 2.6 + spot.x)
      g.rotation.y = angleLerp(g.rotation.y, nearT > 0 || hornT > 0 ? lookYaw : spot.yaw, 0.08)
      if (hornT > 0) {
        const p = 1 - hornT
        const bounces = abs(sin(p * PI * 3))
        hop.position.y = bounces * 1.45
        hop.rotation.y = p * TAU * 2
        const sq = 1 + (bounces > 0.15 ? 0.14 : -0.18)
        hop.scale.set(1 / sqrt(sq), sq, 1 / sqrt(sq))
        ears[0].rotation.z = 0.45 + sin(time * 26) * 0.55
        ears[1].rotation.z = -0.45 - sin(time * 26) * 0.55
      } else if (nearT > 0) {
        const b = abs(sin((1 - nearT) * PI * 2))
        hop.position.y = b * 0.48
        hop.rotation.y = 0
        hop.scale.set(1, 1 + b * 0.1, 1)
        ears[0].rotation.z = 0.12 + b * 0.25
        ears[1].rotation.z = -0.12 - b * 0.25
      } else {
        hop.position.y = max(0, idle) * 0.05
        hop.rotation.y = 0
        hop.scale.set(1, 1 + idle * 0.03, 1)
        ears[0].rotation.z = 0.28 + idle * 0.08
        ears[1].rotation.z = -0.28 - idle * 0.08
      }
    }
  }
}

// 2. Bouncy Spotted Toadstool (2 draw calls: stem, cap)
function makeToadstool(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const stem = createBaker(mat)
  stem.cyl(0xfff1d6, 0, 0.26, 0, 0.22, 0.28, 0.52, 0, 0, 0, 10)
  stem.eyes(0.09, 0.30, 0.23, 0.04, 0xff8da1, 0.04)
  stem.build(g)

  const cap = new THREE.Group()
  cap.position.set(0, 0.50, 0)
  const cb = createBaker(mat)
  cb.ball(0xf24738, 0, 0.14, 0, 0.56, 0.36, 0.56, 12)
  cb.cyl(0xffe7bd, 0, 0.02, 0, 0.50, 0.35, 0.08, 0, 0, 0, 12)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    cb.ball(0xfff8e7, cos(a) * 0.34, 0.25, sin(a) * 0.34, 0.10, 0.06, 0.10, 7)
  }
  cb.ball(0xfff8e7, 0, 0.48, 0, 0.12, 0.05, 0.12, 8)
  cb.build(cap)
  g.add(cap)

  return {
    group: g,
    particles: [0xff6b57, 0xffe46b, 0xfff8e7],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        const b = abs(sin(p * PI * 3))
        g.scale.set(1 + (1 - b) * 0.2, 0.85 + b * 0.5, 1 + (1 - b) * 0.2)
        cap.position.y = 0.50 + b * 0.72
        cap.rotation.y = p * TAU * 3
        cap.rotation.z = sin(p * TAU * 4) * 0.28
      } else if (nearT > 0) {
        const b = sin((1 - nearT) * PI * 2)
        g.scale.set(1, 1 + abs(b) * 0.18, 1)
        cap.position.y = 0.50 + abs(b) * 0.15
        cap.rotation.z = b * 0.18
      } else {
        g.scale.setScalar(1)
        cap.position.y = 0.50
        cap.rotation.z = sin(time * 2 + spot.x) * 0.06
      }
    }
  }
}

// 3. Follow-Car Butterflies / Starlight Sprites (1+2 = 3 draw calls per escort group)
function makeEscortFliers(mat, glowMat, spot, style = "butterfly") {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  const starMode = style === "star"
  const pinkMode = style === "blossom"
  const count = 3
  const fliers = []
  const wingColors = starMode
    ? [0xfff08a, 0x9cf0ff, 0xffc6ff]
    : pinkMode
      ? [0xff9ec7, 0xffd1e6, 0xfff2a6]
      : [0xffb830, 0x56d4ff, 0xff70a6]

  // Small perch flower/post at home spot (1 draw call)
  const home = createBaker(starMode ? glowMat : mat)
  if (starMode) {
    home.cyl(0x4b5c8a, 0, 0.35, 0, 0.06, 0.09, 0.7, 0, 0, 0, 8)
    home.oct(0xffe875, 0, 0.82, 0, 0.22)
  } else {
    home.cyl(0x4da63b, 0, 0.22, 0, 0.04, 0.05, 0.44, 0, 0, 0, 6)
    home.ball(0xffe14d, 0, 0.48, 0, 0.12)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU
      home.ball(pinkMode ? 0xffb3d1 : 0xff7eb3, cos(a) * 0.17, 0.48, sin(a) * 0.17, 0.10, 0.05, 0.10, 7)
    }
  }
  home.build(g)

  for (let i = 0; i < count; i++) {
    const f = new THREE.Group()
    const col = wingColors[i % wingColors.length]
    const wingL = new THREE.Group()
    const wingR = new THREE.Group()
    if (starMode) {
      const b = createBaker(glowMat)
      b.oct(col, 0, 0, 0, 0.15)
      b.build(f)
      const wl = createBaker(glowMat)
      wl.ball(0xffffff, -0.13, 0, 0, 0.14, 0.04, 0.08, 6)
      wl.build(wingL)
      const wr = createBaker(glowMat)
      wr.ball(0xffffff, 0.13, 0, 0, 0.14, 0.04, 0.08, 6)
      wr.build(wingR)
    } else {
      const wl = createBaker(mat)
      wl.ball(col, -0.15, 0.03, 0.04, 0.17, 0.03, 0.14, 8)
      wl.ball(0xfff6d1, -0.11, -0.02, -0.10, 0.11, 0.03, 0.10, 7)
      wl.build(wingL)
      const wr = createBaker(mat)
      wr.ball(col, 0.15, 0.03, 0.04, 0.17, 0.03, 0.14, 8)
      wr.ball(0xfff6d1, 0.11, -0.02, -0.10, 0.11, 0.03, 0.10, 7)
      wr.build(wingR)
    }
    f.add(wingL, wingR)
    f.position.set(cos(i * 2.1) * 0.5, 0.9 + i * 0.22, sin(i * 2.1) * 0.5)
    g.add(f)
    fliers.push({ f, wingL, wingR, phase: i * 2.09 })
  }

  let escorting = false
  return {
    group: g,
    particles: wingColors,
    customUpdate(dt, time, nearT, hornT, car, heightFn) {
      const dist = hypot(car.x - spot.x, car.z - spot.z)
      if (dist < 11.5) escorting = true
      if (dist > 28) escorting = false
      const fwdX = sin(car.yaw), fwdZ = -cos(car.yaw)
      const rgtX = cos(car.yaw), rgtZ = sin(car.yaw)
      const carY = heightFn(car.x, car.z)

      for (let i = 0; i < fliers.length; i++) {
        const fl = fliers[i]
        const flap = sin(time * (hornT > 0 ? 28 : 16) + fl.phase)
        fl.wingL.rotation.z = flap * 0.72 + 0.15
        fl.wingR.rotation.z = -flap * 0.72 - 0.15

        let tx, ty, tz
        if (escorting) {
          const side = i === 1 ? -2.35 : 2.35
          const ahead = (i - 1) * 1.15 + 0.8
          const spiral = hornT > 0 ? (1 - hornT) * TAU * 2 + fl.phase : 0
          const swirlR = hornT > 0 ? 2.4 * sin((1 - hornT) * PI) : 0
          const wx = car.x + rgtX * side + fwdX * ahead + cos(spiral) * swirlR
          const wz = car.z + rgtZ * side + fwdZ * ahead + sin(spiral) * swirlR
          const wy = carY + 1.85 + sin(time * 3.5 + fl.phase) * 0.35 + (hornT > 0 ? sin((1 - hornT) * PI) * 2.1 : 0)
          tx = wx - spot.x
          ty = wy - spot.y
          tz = wz - spot.z
        } else {
          const a = time * 1.4 + fl.phase
          const r = 0.65 + (hornT > 0 ? 0.9 * sin((1 - hornT) * PI) : 0)
          tx = cos(a) * r
          ty = 0.95 + sin(time * 3 + fl.phase) * 0.25 + (hornT > 0 ? 1.5 * sin((1 - hornT) * PI) : 0)
          tz = sin(a) * r
        }
        const k = min(1, dt * 4.5)
        const dx = tx - fl.f.position.x
        const dz = tz - fl.f.position.z
        fl.f.position.x += dx * k
        fl.f.position.y += (ty - fl.f.position.y) * k
        fl.f.position.z += dz * k
        if (dx * dx + dz * dz > 1e-4) fl.f.rotation.y = atan2(dx, dz)
      }
    }
  }
}

// 4. Beach Crab (3 draw calls: shell+legs+eyes, clawL, clawR)
function makeCrab(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xff523b, 0, 0.28, 0, 0.44, 0.26, 0.34, 12) // shell
  b.ball(0xffb16b, 0, 0.20, 0.12, 0.28, 0.14, 0.22, 8) // belly
  for (const s of [-1, 1]) {
    b.cyl(0xff523b, s * 0.16, 0.54, 0.14, 0.04, 0.04, 0.22, 0, 0, 0, 6) // eye stalk
    b.ball(0xffffff, s * 0.16, 0.66, 0.16, 0.095, 0.095, 0.095, 8)
    b.ball(0x18212d, s * 0.16, 0.67, 0.23, 0.052, 0.052, 0.04, 7)
    for (let k = -1; k <= 1; k++) {
      b.cyl(0xe83b28, s * 0.48, 0.16, k * 0.16, 0.04, 0.03, 0.36, 0, 0, s * 0.9, 6)
    }
  }
  b.build(rig)

  const claws = [-1, 1].map(s => {
    const p = new THREE.Group()
    p.position.set(s * 0.38, 0.32, 0.24)
    const cb = createBaker(mat)
    cb.cyl(0xff523b, s * 0.08, 0.12, 0.08, 0.05, 0.05, 0.24, 0.4, 0, -s * 0.4, 6)
    cb.ball(0xff402b, s * 0.14, 0.30, 0.16, 0.16, 0.18, 0.12, 9)
    cb.cone(0xff7752, s * 0.06, 0.45, 0.18, 0.06, 0.18, 0, 0, s * 0.35, 6)
    cb.cone(0xff7752, s * 0.22, 0.44, 0.18, 0.06, 0.16, 0, 0, -s * 0.35, 6)
    cb.build(p)
    rig.add(p)
    return p
  })

  return {
    group: g,
    particles: [0x8ee8ff, 0xffffff, 0xffd166],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.x = sin(p * TAU * 3) * 0.9
        rig.position.y = abs(sin(p * PI * 4)) * 0.85
        rig.rotation.z = sin(p * TAU * 3) * 0.22
        claws[0].rotation.z = 0.55 + sin(time * 28) * 0.45
        claws[1].rotation.z = -0.55 - sin(time * 28) * 0.45
      } else if (nearT > 0) {
        const p = 1 - nearT
        rig.position.x = sin(p * TAU) * 0.45
        rig.position.y = abs(sin(p * PI * 2)) * 0.22
        rig.rotation.z = 0
        claws[0].rotation.z = 0.35 + sin(time * 16) * 0.25
        claws[1].rotation.z = -0.1
      } else {
        rig.position.set(sin(time * 1.4 + spot.x) * 0.15, 0, 0)
        rig.rotation.z = 0
        claws[0].rotation.z = sin(time * 2.5) * 0.12
        claws[1].rotation.z = -sin(time * 2.5) * 0.12
      }
    }
  }
}

// 5. Beach-Ball Seal (3 draw calls: body, flippers, beach ball)
function makeSeal(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0x6c87a8, 0, 0.32, -0.08, 0.36, 0.32, 0.52, 12)
  b.ball(0x7c97b8, 0, 0.72, 0.18, 0.24, 0.24, 0.26, 10)
  b.ball(0xdbe8f5, 0, 0.68, 0.38, 0.13, 0.10, 0.10, 8) // snout
  b.ball(0x1f2836, 0, 0.75, 0.46, 0.055, 0.04, 0.04, 7) // nose
  b.eyes(0.11, 0.80, 0.36, 0.042, 0xffa6b8, 0.04)
  b.ball(0x5b7594, 0, 0.18, -0.58, 0.28, 0.08, 0.22, 8) // tail fin
  b.build(rig)

  const flippers = new THREE.Group()
  const fb = createBaker(mat)
  for (const s of [-1, 1]) {
    fb.ball(0x5b7594, s * 0.38, 0.22, 0.12, 0.24, 0.06, 0.14, 8)
  }
  fb.build(flippers)
  rig.add(flippers)

  const ball = new THREE.Group()
  ball.position.set(0, 1.05, 0.48)
  const bb = createBaker(mat)
  bb.ball(0xfff8e7, 0, 0, 0, 0.24, 0.24, 0.24, 10)
  bb.box(0xff4d4d, 0, 0, 0, 0.50, 0.12, 0.12)
  bb.box(0x28b5ff, 0, 0, 0, 0.12, 0.50, 0.12)
  bb.box(0xffd23f, 0, 0, 0, 0.12, 0.12, 0.50)
  bb.build(ball)
  g.add(ball)

  return {
    group: g,
    particles: [0xff4d4d, 0x28b5ff, 0xffd23f, 0xffffff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        const arc = sin(p * PI)
        ball.position.y = 1.05 + arc * 2.4
        ball.rotation.set(time * 9, time * 11, 0)
        rig.position.y = abs(sin(p * PI * 4)) * 0.35
        flippers.rotation.x = sin(time * 24) * 0.55
      } else if (nearT > 0) {
        const b = abs(sin((1 - nearT) * PI * 2))
        ball.position.y = 1.05 + b * 0.65
        ball.rotation.y = time * 5
        flippers.rotation.x = sin(time * 16) * 0.35
      } else {
        ball.position.y = 1.05 + abs(sin(time * 2.5)) * 0.12
        ball.rotation.y = time * 1.8
        rig.position.y = 0
        flippers.rotation.x = 0
      }
    }
  }
}

// 6. Rainbow Pinwheel / Mini Windmill (2 draw calls: tower, spinning sails)
function makePinwheel(mat, glowMat, spot, autumn = false) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const tower = createBaker(mat)
  tower.cyl(autumn ? 0xc27b40 : 0xf4e8d1, 0, 0.85, 0, 0.16, 0.28, 1.7, 0, 0, 0, 8)
  tower.cone(autumn ? 0xd94b2b : 0xff6b57, 0, 1.85, 0, 0.30, 0.42, 0, 0, 0, 8)
  tower.ball(0xffd23f, 0, 2.08, 0, 0.08)
  tower.build(g)

  const hub = new THREE.Group()
  hub.position.set(0, 1.48, 0.22)
  const sb = createBaker(mat)
  sb.cyl(0x4a3b32, 0, 0, 0, 0.09, 0.09, 0.16, PI / 2, 0, 0, 8)
  const cols = autumn ? [0xf26419, 0xf6ae2d, 0xd9381e, 0xffd166] : [0xff5964, 0x35a7ff, 0xffe74c, 0x6bf178]
  for (let i = 0; i < 4; i++) {
    const a = i * (PI / 2)
    sb.box(cols[i], cos(a) * 0.46, sin(a) * 0.46, 0.04, 0.78, 0.22, 0.05, 0.18, 0, a)
  }
  sb.build(hub)
  g.add(hub)

  let spin = 0
  return {
    group: g,
    particles: cols,
    animate(time, nearT, hornT, lookYaw, dt) {
      const rate = hornT > 0 ? 18 : nearT > 0 ? 7.5 : 1.8
      spin += dt * rate
      hub.rotation.z = -spin
      g.rotation.z = hornT > 0 ? sin(time * 16) * 0.12 * hornT : 0
    }
  }
}

// 7. Cheerful Scarecrow (3 draw calls: post+body, waving arms, popping hat)
function makeScarecrow(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const body = createBaker(mat)
  body.cyl(0x8c5a32, 0, 0.55, 0, 0.07, 0.08, 1.1, 0, 0, 0, 8)
  body.box(0x4788d8, 0, 0.92, 0, 0.44, 0.56, 0.30)
  body.box(0xe84838, 0, 1.14, 0.14, 0.34, 0.14, 0.08) // bandana
  body.ball(0xf5d491, 0, 1.42, 0, 0.24, 0.24, 0.24, 10)
  body.eyes(0.085, 1.44, 0.21, 0.038, 0xff8a7a, 0.04)
  body.build(g)

  const arms = new THREE.Group()
  arms.position.set(0, 1.06, 0)
  const ab = createBaker(mat)
  ab.box(0xf5b841, 0, 0, 0, 1.32, 0.14, 0.14)
  for (const s of [-1, 1]) ab.cone(0xffe17d, s * 0.72, 0, 0, 0.09, 0.18, 0, 0, -s * PI / 2, 6)
  ab.build(arms)
  g.add(arms)

  const hat = new THREE.Group()
  hat.position.set(0, 1.62, 0)
  const hb = createBaker(mat)
  hb.cyl(0xe6b44c, 0, 0.02, 0, 0.44, 0.44, 0.05, 0, 0, 0, 10)
  hb.cone(0xdca538, 0, 0.24, 0, 0.25, 0.42, 0, 0, 0, 10)
  hb.ball(0x283242, 0.22, 0.14, 0.08, 0.09, 0.08, 0.11, 7) // tiny crow
  hb.cone(0xffb703, 0.29, 0.14, 0.15, 0.03, 0.08, PI / 2, 0, 0, 5)
  hb.build(hat)
  g.add(hat)

  return {
    group: g,
    particles: [0xffe17d, 0xff7b54, 0x7bd36b],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        arms.rotation.z = sin(time * 24) * 0.55
        hat.position.y = 1.62 + abs(sin(p * PI * 3)) * 0.85
        hat.rotation.y = p * TAU * 2
        g.rotation.z = sin(time * 12) * 0.14
      } else if (nearT > 0) {
        arms.rotation.z = sin(time * 14) * 0.28
        hat.position.y = 1.62 + abs(sin((1 - nearT) * PI)) * 0.22
        g.rotation.z = 0
      } else {
        arms.rotation.z = sin(time * 2 + spot.x) * 0.06
        hat.position.y = 1.62
        hat.rotation.y = 0
        g.rotation.z = 0
      }
    }
  }
}

// 8. Fluffy Farm Sheep (2 draw calls: body+legs, head)
function makeSheep(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xfffaf0, 0, 0.44, 0, 0.42, 0.34, 0.50, 10)
  b.ball(0xfffaf0, 0.22, 0.52, -0.1, 0.24, 0.22, 0.24, 8)
  b.ball(0xfffaf0, -0.22, 0.52, 0.1, 0.24, 0.22, 0.24, 8)
  for (const sx of [-0.18, 0.18]) for (const sz of [-0.22, 0.22]) {
    b.cyl(0x363d4a, sx, 0.14, sz, 0.055, 0.055, 0.28, 0, 0, 0, 6)
  }
  b.build(rig)

  const head = new THREE.Group()
  head.position.set(0, 0.56, 0.42)
  const hb = createBaker(mat)
  hb.ball(0x363d4a, 0, 0, 0.06, 0.18, 0.16, 0.20, 9)
  hb.ball(0xfffaf0, 0, 0.14, 0.02, 0.15, 0.09, 0.14, 8)
  hb.eyes(0.08, 0.03, 0.22, 0.036, 0xffa6b8, 0.03)
  for (const s of [-1, 1]) hb.ball(0x363d4a, s * 0.20, 0.02, 0, 0.11, 0.05, 0.07, 6)
  hb.build(head)
  rig.add(head)

  return {
    group: g,
    particles: [0xfffaf0, 0xffe46b, 0x9be564],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 1.25
        rig.rotation.y = p * TAU
        head.rotation.x = -0.3 + sin(time * 22) * 0.25
      } else if (nearT > 0) {
        rig.position.y = abs(sin((1 - nearT) * PI)) * 0.35
        head.rotation.x = sin((1 - nearT) * PI * 2) * 0.25
      } else {
        rig.position.y = 0
        rig.rotation.y = 0
        head.rotation.x = sin(time * 2.2 + spot.x) * 0.08
      }
    }
  }
}

// 9. Quarry Hardhat Gopher (3 draw calls: mound, gopher, hardhat)
function makeGopher(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const mound = createBaker(mat)
  mound.cyl(0x9b6b43, 0, 0.12, 0, 0.42, 0.56, 0.24, 0, 0, 0, 10)
  mound.cyl(0x38251a, 0, 0.24, 0, 0.30, 0.30, 0.04, 0, 0, 0, 10)
  mound.build(g)

  const critter = new THREE.Group()
  critter.position.set(0, 0.18, 0)
  const cb = createBaker(mat)
  cb.cyl(0xb97c46, 0, 0.22, 0, 0.22, 0.24, 0.48, 0, 0, 0, 10)
  cb.ball(0xb97c46, 0, 0.48, 0, 0.23, 0.22, 0.22, 10)
  cb.ball(0xf2d3a8, 0, 0.44, 0.16, 0.12, 0.09, 0.09, 8)
  cb.box(0xffffff, 0, 0.38, 0.24, 0.09, 0.08, 0.03) // buck teeth
  cb.eyes(0.09, 0.52, 0.20, 0.04, 0xff9482, 0.04)
  cb.build(critter)
  g.add(critter)

  const helmet = new THREE.Group()
  helmet.position.set(0, 0.66, 0)
  const hb = createBaker(mat)
  hb.ball(0xffc719, 0, 0.05, 0, 0.26, 0.17, 0.26, 10)
  hb.cyl(0xffb300, 0, -0.02, 0.04, 0.30, 0.30, 0.04, 0, 0, 0, 10)
  hb.box(0xff9900, 0, 0.14, 0, 0.07, 0.14, 0.32)
  hb.build(helmet)
  critter.add(helmet)

  return {
    group: g,
    particles: [0xffc719, 0xd4a373, 0xffffff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        const pop = sin(p * PI)
        critter.position.y = 0.22 + pop * 0.95
        critter.rotation.y = p * TAU * 2
        helmet.position.y = 0.66 + abs(sin(p * PI * 3)) * 0.68
        helmet.rotation.z = sin(time * 24) * 0.4
      } else if (nearT > 0) {
        critter.position.y = 0.18 + sin((1 - nearT) * PI) * 0.38
        critter.rotation.y = sin((1 - nearT) * PI * 2) * 0.3
        helmet.position.y = 0.66
        helmet.rotation.z = 0
      } else {
        critter.position.y = 0.05 + max(0, sin(time * 2 + spot.x)) * 0.14
        critter.rotation.y = 0
        helmet.position.y = 0.66
        helmet.rotation.z = 0
      }
    }
  }
}

// 10. Flag-Waving Traffic Cone Buddy (3 draw calls: cone body, flagL, flagR)
function makeConeBuddy(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.box(0x283242, 0, 0.05, 0, 0.62, 0.10, 0.62)
  b.cone(0xff6b1a, 0, 0.56, 0, 0.28, 0.95, 0, 0, 0, 10)
  b.cyl(0xffffff, 0, 0.56, 0, 0.16, 0.20, 0.18, 0, 0, 0, 10)
  b.eyes(0.08, 0.72, 0.16, 0.038, 0xffb38a, 0.04)
  b.build(rig)

  const flags = [-1, 1].map(s => {
    const p = new THREE.Group()
    p.position.set(s * 0.22, 0.58, 0)
    const fb = createBaker(mat)
    fb.cyl(0xffffff, s * 0.16, 0.18, 0, 0.025, 0.025, 0.46, 0, 0, -s * 0.55, 6)
    fb.box(s < 0 ? 0xffd23f : 0x38c6ff, s * 0.34, 0.36, 0, 0.26, 0.18, 0.03)
    fb.build(p)
    rig.add(p)
    return p
  })

  return {
    group: g,
    particles: [0xff6b1a, 0xffd23f, 0x38c6ff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 0.9
        rig.rotation.y = p * TAU * 2
        flags[0].rotation.z = sin(time * 26) * 0.65
        flags[1].rotation.z = -sin(time * 26) * 0.65
      } else if (nearT > 0) {
        rig.position.y = abs(sin((1 - nearT) * PI)) * 0.24
        flags[0].rotation.z = sin(time * 16) * 0.4
        flags[1].rotation.z = 0
      } else {
        rig.position.y = 0
        rig.rotation.y = 0
        flags[0].rotation.z = sin(time * 2.5) * 0.1
        flags[1].rotation.z = -sin(time * 2.5) * 0.1
      }
    }
  }
}

// 11. Sakura Shiba Puppy (2 draw calls: body+head, wagging tail)
function makeShiba(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xe8993a, 0, 0.34, -0.05, 0.28, 0.26, 0.42, 10)
  b.ball(0xfff2dc, 0, 0.28, 0.10, 0.22, 0.20, 0.28, 8) // cream chest
  b.ball(0xe8993a, 0, 0.66, 0.22, 0.25, 0.23, 0.24, 10) // head
  b.ball(0xfff2dc, 0, 0.60, 0.36, 0.14, 0.10, 0.13, 8) // muzzle
  b.ball(0x202630, 0, 0.64, 0.48, 0.048, 0.036, 0.036, 6)
  b.eyes(0.095, 0.70, 0.40, 0.038, 0xff9eb8, 0.04)
  for (const s of [-1, 1]) {
    b.cone(0xe8993a, s * 0.16, 0.90, 0.20, 0.08, 0.19, 0, 0, -s * 0.2, 6)
    b.cyl(0xe8993a, s * 0.14, 0.14, 0.16, 0.055, 0.05, 0.26, 0, 0, 0, 6)
    b.cyl(0xe8993a, s * 0.15, 0.14, -0.24, 0.06, 0.05, 0.26, 0, 0, 0, 6)
  }
  b.ball(0xffa6c9, 0.06, 0.90, 0.26, 0.07, 0.03, 0.07, 6) // sakura petal on head
  b.build(rig)

  const tail = new THREE.Group()
  tail.position.set(0, 0.44, -0.42)
  const tb = createBaker(mat)
  tb.torus(0xe8993a, 0, 0.12, -0.06, 0.12, 0.055, 0, PI / 2, 0)
  tb.build(tail)
  rig.add(tail)

  return {
    group: g,
    particles: [0xffb3d1, 0xffe6f0, 0xffd23f],
    animate(time, nearT, hornT, lookYaw) {
      g.rotation.y = angleLerp(g.rotation.y, nearT > 0 || hornT > 0 ? lookYaw : spot.yaw, 0.09)
      tail.rotation.z = sin(time * (hornT > 0 ? 28 : nearT > 0 ? 18 : 8)) * 0.55
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 1.1
        rig.rotation.y = p * TAU * 2
      } else if (nearT > 0) {
        rig.position.y = abs(sin((1 - nearT) * PI * 2)) * 0.35
        rig.rotation.y = 0
      } else {
        rig.position.y = 0
        rig.rotation.y = 0
      }
    }
  }
}

// 12. Sakura Wind-Chime Stand (2 draw calls: frame, swinging chimes)
function makeWindChime(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const frame = createBaker(mat)
  for (const s of [-1, 1]) frame.cyl(0xd94343, s * 0.62, 0.9, 0, 0.06, 0.07, 1.8, 0, 0, 0, 8)
  frame.box(0xd94343, 0, 1.78, 0, 1.56, 0.12, 0.12)
  frame.box(0xff9ec7, 0, 1.90, 0, 1.38, 0.08, 0.16)
  frame.build(g)

  const chimes = new THREE.Group()
  chimes.position.set(0, 1.72, 0)
  const cb = createBaker(mat)
  const cols = [0xffa6c9, 0x9ce2ff, 0xffe77a]
  for (let i = -1; i <= 1; i++) {
    cb.cyl(0xffffff, i * 0.38, -0.14, 0, 0.015, 0.015, 0.28, 0, 0, 0, 5)
    cb.ball(cols[i + 1], i * 0.38, -0.34, 0, 0.13, 0.14, 0.13, 8)
    cb.box(0xfff6f9, i * 0.38, -0.66, 0, 0.10, 0.34, 0.02)
  }
  cb.build(chimes)
  g.add(chimes)

  return {
    group: g,
    particles: [0xffa6c9, 0xffd6e8, 0xffffff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        chimes.rotation.x = sin(time * 22) * 0.75 * hornT
        chimes.rotation.z = cos(time * 18) * 0.35 * hornT
      } else if (nearT > 0) {
        chimes.rotation.x = sin(time * 12) * 0.32 * nearT
        chimes.rotation.z = 0
      } else {
        chimes.rotation.x = sin(time * 2.2 + spot.x) * 0.09
        chimes.rotation.z = 0
      }
    }
  }
}

// 13. Town Rain Umbrella Frog (2 draw calls: frog, spinning umbrella)
function makeUmbrellaFrog(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0x49c255, 0, 0.30, 0, 0.38, 0.30, 0.36, 12)
  b.ball(0xc9f28d, 0, 0.24, 0.16, 0.26, 0.18, 0.22, 8)
  for (const s of [-1, 1]) {
    b.ball(0x49c255, s * 0.18, 0.56, 0.12, 0.13, 0.13, 0.13, 8)
    b.ball(0xffffff, s * 0.18, 0.58, 0.21, 0.085, 0.085, 0.06, 8)
    b.ball(0x18212d, s * 0.18, 0.59, 0.25, 0.048, 0.048, 0.03, 7)
    b.ball(0xff8fa3, s * 0.28, 0.38, 0.24, 0.07, 0.04, 0.04, 6)
    b.ball(0x3ba846, s * 0.26, 0.08, 0.14, 0.14, 0.06, 0.18, 7)
  }
  b.build(rig)

  const umb = new THREE.Group()
  umb.position.set(0.24, 0.42, 0.06)
  const ub = createBaker(mat)
  ub.cyl(0x3d4b5c, 0, 0.48, 0, 0.028, 0.028, 0.96, 0, 0, 0, 6)
  ub.cone(0xffd23f, 0, 0.98, 0, 0.62, 0.28, 0, 0, 0, 10)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    ub.ball(0xffffff, cos(a) * 0.36, 0.96, sin(a) * 0.36, 0.07, 0.04, 0.07, 6)
  }
  ub.build(umb)
  rig.add(umb)

  return {
    group: g,
    particles: [0x6fd6ff, 0xffe14d, 0xffffff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = sin(p * PI) * 1.85
        umb.rotation.y = p * TAU * 4
        umb.rotation.z = sin(time * 14) * 0.18
      } else if (nearT > 0) {
        rig.position.y = abs(sin((1 - nearT) * PI * 2)) * 0.45
        umb.rotation.y = (1 - nearT) * TAU
      } else {
        rig.position.y = 0
        umb.rotation.z = sin(time * 2.4 + spot.x) * 0.08
      }
    }
  }
}

// 14. Bouncy Town Mailbox (3 draw calls: post+box, lid+flag, flying letter)
function makeMailbox(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const body = createBaker(mat)
  body.cyl(0x4d5d73, 0, 0.52, 0, 0.08, 0.09, 1.04, 0, 0, 0, 8)
  body.box(0x2878e6, 0, 1.15, 0, 0.48, 0.38, 0.64)
  body.cyl(0x2878e6, 0, 1.34, 0, 0.24, 0.24, 0.64, PI / 2, 0, 0, 10)
  body.eyes(0.11, 1.24, 0.33, 0.04, 0xff9eb8, 0.04)
  body.build(g)

  const flag = new THREE.Group()
  flag.position.set(0.27, 1.16, 0.06)
  const fb = createBaker(mat)
  fb.box(0xff473d, 0, 0.16, 0, 0.04, 0.34, 0.06)
  fb.box(0xff473d, 0, 0.30, 0.09, 0.04, 0.12, 0.18)
  fb.build(flag)
  g.add(flag)

  const letter = new THREE.Group()
  letter.position.set(0, 1.26, 0)
  const lb = createBaker(mat)
  lb.box(0xfffbf0, 0, 0, 0, 0.34, 0.22, 0.04)
  lb.ball(0xff4769, 0, 0, 0.03, 0.06, 0.06, 0.02, 7)
  lb.build(letter)
  letter.scale.setScalar(0.001)
  g.add(letter)

  return {
    group: g,
    particles: [0xff4769, 0xfffbf0, 0xffe066],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        const lift = sin(p * PI)
        flag.rotation.x = -1.1 + sin(time * 24) * 0.4
        letter.position.y = 1.45 + lift * 1.25
        letter.rotation.y = p * TAU * 3
        letter.scale.setScalar(max(0.001, lift * 1.15))
        g.scale.set(1, 1 + abs(sin(p * PI * 3)) * 0.16, 1)
      } else if (nearT > 0) {
        flag.rotation.x = -sin((1 - nearT) * PI) * 1.2
        letter.scale.setScalar(0.001)
        g.scale.setScalar(1)
      } else {
        flag.rotation.x = 0.2
        letter.scale.setScalar(0.001)
        g.scale.setScalar(1)
      }
    }
  }
}

// 15. Autumn Acorn Squirrel (3 draw calls: body, bushy tail, tossing acorn)
function makeSquirrel(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xd96b27, 0, 0.30, 0, 0.26, 0.30, 0.28, 10)
  b.ball(0xffdfb0, 0, 0.28, 0.14, 0.17, 0.20, 0.16, 8)
  b.ball(0xd96b27, 0, 0.64, 0.08, 0.22, 0.20, 0.22, 10)
  b.eyes(0.09, 0.68, 0.26, 0.04, 0xff9a8b, 0.04)
  for (const s of [-1, 1]) b.cone(0xd96b27, s * 0.13, 0.85, 0.06, 0.06, 0.14, 0, 0, -s * 0.2, 6)
  b.build(rig)

  const tail = new THREE.Group()
  tail.position.set(0, 0.22, -0.24)
  const tb = createBaker(mat)
  tb.ball(0xe87d32, 0, 0.34, -0.14, 0.22, 0.38, 0.24, 9)
  tb.ball(0xffb454, 0, 0.64, -0.06, 0.18, 0.22, 0.18, 8)
  tb.build(tail)
  rig.add(tail)

  const acorn = new THREE.Group()
  acorn.position.set(0, 0.40, 0.30)
  const ab = createBaker(mat)
  ab.ball(0xc97b32, 0, 0, 0, 0.13, 0.16, 0.13, 8)
  ab.ball(0x6e3e1c, 0, 0.12, 0, 0.15, 0.08, 0.15, 8)
  ab.build(acorn)
  rig.add(acorn)

  return {
    group: g,
    particles: [0xf26419, 0xf6ae2d, 0xd9381e],
    animate(time, nearT, hornT) {
      tail.rotation.x = sin(time * (hornT > 0 ? 20 : 4)) * 0.25
      if (hornT > 0) {
        const p = 1 - hornT
        const lift = sin(p * PI)
        rig.position.y = abs(sin(p * PI * 2)) * 0.9
        acorn.position.y = 0.40 + lift * 1.9
        acorn.rotation.x = p * TAU * 4
      } else if (nearT > 0) {
        acorn.position.y = 0.40 + sin((1 - nearT) * PI) * 0.35
        rig.position.y = abs(sin((1 - nearT) * PI)) * 0.22
      } else {
        acorn.position.y = 0.40
        acorn.rotation.x = 0
        rig.position.y = 0
      }
    }
  }
}

// 16. Autumn Apple Hedgehog (2 draw calls: body+spikes, red apple)
function makeHedgehog(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0x8a5a3c, 0, 0.26, -0.04, 0.36, 0.28, 0.40, 10)
  b.ball(0xf2d3a8, 0, 0.22, 0.28, 0.20, 0.18, 0.22, 9)
  b.ball(0x202630, 0, 0.24, 0.48, 0.05, 0.04, 0.04, 6)
  b.eyes(0.09, 0.29, 0.40, 0.036, 0xff9482, 0.04)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    b.cone(0x6b4228, cos(a) * 0.28, 0.36, -0.06 + sin(a) * 0.28, 0.07, 0.22, sin(a) * 0.6, 0, -cos(a) * 0.6, 5)
  }
  b.build(rig)

  const apple = new THREE.Group()
  apple.position.set(0, 0.56, -0.06)
  const ab = createBaker(mat)
  ab.ball(0xe63946, 0, 0, 0, 0.15, 0.14, 0.15, 8)
  ab.cyl(0x5c3a21, 0, 0.14, 0, 0.02, 0.02, 0.10, 0, 0, 0, 5)
  ab.ball(0x60b844, 0.07, 0.15, 0, 0.08, 0.03, 0.04, 6)
  ab.build(apple)
  rig.add(apple)

  return {
    group: g,
    particles: [0xe63946, 0xf4a261, 0xffe066],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 1.1
        rig.rotation.x = p * TAU * 2
        apple.position.y = 0.56 + sin(p * PI) * 0.55
      } else if (nearT > 0) {
        rig.rotation.z = sin((1 - nearT) * PI * 3) * 0.22
        rig.rotation.x = 0
        rig.position.y = 0
      } else {
        rig.position.y = 0
        rig.rotation.set(0, 0, 0)
        apple.position.y = 0.56
      }
    }
  }
}

// 17. Magic Snowman (4 draw calls: body+scarf, twig arms, magician top hat, magic star pop-out)
function makeMagicSnowman(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const body = createBaker(mat)
  body.ball(0xf2f9ff, 0, 0.42, 0, 0.48, 0.44, 0.48, 12)
  body.ball(0xf7fbff, 0, 1.00, 0, 0.34, 0.32, 0.34, 12)
  body.torus(0xe63946, 0, 0.74, 0, 0.31, 0.075, PI / 2, 0, 0) // scarf
  body.box(0xe63946, 0.22, 0.58, 0.26, 0.11, 0.30, 0.06, 0, 0, 0.2)
  body.cone(0xff7b19, 0, 1.00, 0.38, 0.065, 0.28, PI / 2, 0, 0, 8) // carrot nose
  body.eyes(0.11, 1.08, 0.30, 0.042, 0xff9eb8, 0.05)
  for (let i = 0; i < 3; i++) body.ball(0x263244, 0, 0.34 + i * 0.14, 0.44, 0.045, 0.045, 0.045, 6)
  body.build(g)

  const arms = new THREE.Group()
  arms.position.set(0, 0.62, 0)
  const ab = createBaker(mat)
  for (const s of [-1, 1]) {
    ab.cyl(0x6e472b, s * 0.52, 0.10, 0, 0.035, 0.04, 0.58, 0, 0, -s * 1.1, 6)
    ab.cyl(0x6e472b, s * 0.74, 0.26, 0, 0.025, 0.025, 0.18, 0, 0, -s * 0.4, 5)
  }
  ab.build(arms)
  g.add(arms)

  const hat = new THREE.Group()
  hat.position.set(0, 1.28, 0)
  const hb = createBaker(mat)
  hb.cyl(0x202736, 0, 0.03, 0, 0.42, 0.42, 0.06, 0, 0, 0, 12)
  hb.cyl(0x202736, 0, 0.28, 0, 0.27, 0.24, 0.48, 0, 0, 0, 12)
  hb.cyl(0xe63946, 0, 0.10, 0, 0.265, 0.255, 0.10, 0, 0, 0, 12)
  hb.build(hat)
  g.add(hat)

  // Hidden magic star & orbiting mini snowballs!
  const magic = new THREE.Group()
  magic.position.set(0, 1.26, 0)
  const mb = createBaker(glowMat)
  mb.oct(0xffe14d, 0, 0.24, 0, 0.24)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU
    mb.ball(0xa8ecff, cos(a) * 0.48, 0.18, sin(a) * 0.48, 0.09, 0.09, 0.09, 7)
  }
  mb.build(magic)
  magic.scale.setScalar(0.001)
  g.add(magic)

  return {
    group: g,
    particles: [0xffe14d, 0xa8ecff, 0xffffff, 0xff7aa2],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        const lift = sin(p * PI)
        hat.position.y = 1.28 + lift * 1.15
        hat.rotation.z = sin(p * PI * 2) * 0.45
        hat.rotation.y = p * TAU * 2
        magic.position.y = 1.26 + lift * 0.55
        magic.rotation.y = time * 8
        magic.scale.setScalar(max(0.001, lift * 1.2))
        arms.rotation.z = sin(time * 20) * 0.35
      } else if (nearT > 0) {
        const tip = sin((1 - nearT) * PI)
        hat.position.y = 1.28 + tip * 0.24
        hat.rotation.z = tip * 0.35
        magic.scale.setScalar(0.001)
        arms.rotation.z = sin(time * 12) * 0.2
      } else {
        hat.position.y = 1.28
        hat.rotation.set(0, 0, 0)
        magic.scale.setScalar(0.001)
        arms.rotation.z = sin(time * 2 + spot.x) * 0.05
      }
    }
  }
}

// 18. Skating Penguin (2 draw calls: body+beanie, flippers)
function makePenguin(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0x263244, 0, 0.44, 0, 0.34, 0.42, 0.32, 12)
  b.ball(0xffffff, 0, 0.40, 0.14, 0.25, 0.32, 0.22, 10)
  b.cone(0xff922b, 0, 0.64, 0.34, 0.08, 0.20, PI / 2, 0, 0, 7)
  b.eyes(0.11, 0.72, 0.26, 0.04, 0xff9eb8, 0.04)
  b.ball(0xe63946, 0, 0.84, 0, 0.24, 0.14, 0.24, 9) // beanie
  b.ball(0xffffff, 0, 0.99, 0, 0.08) // pompom
  for (const s of [-1, 1]) b.ball(0xff922b, s * 0.15, 0.06, 0.10, 0.12, 0.05, 0.18, 7)
  b.build(rig)

  const wings = new THREE.Group()
  wings.position.set(0, 0.50, 0)
  const wb = createBaker(mat)
  for (const s of [-1, 1]) wb.ball(0x263244, s * 0.36, -0.06, 0, 0.09, 0.26, 0.14, 8)
  wb.build(wings)
  rig.add(wings)

  return {
    group: g,
    particles: [0xa8ecff, 0xffffff, 0xffd23f],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 1.15
        rig.rotation.y = p * TAU * 3
        rig.rotation.x = sin(p * PI) * 0.55
        wings.rotation.z = sin(time * 28) * 0.45
      } else if (nearT > 0) {
        rig.rotation.z = sin(time * 14) * 0.25
        rig.position.y = abs(sin((1 - nearT) * PI * 2)) * 0.22
        wings.rotation.z = sin(time * 18) * 0.3
      } else {
        rig.position.y = 0
        rig.rotation.set(0, 0, sin(time * 2.5 + spot.x) * 0.08)
        wings.rotation.z = 0
      }
    }
  }
}

// 19. Sunset Camp Fox (2 draw calls: body+head, fluffy tail)
function makeFox(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xf26419, 0, 0.34, -0.04, 0.26, 0.25, 0.42, 10)
  b.ball(0xfff5e4, 0, 0.30, 0.16, 0.18, 0.20, 0.20, 8)
  b.ball(0xf26419, 0, 0.66, 0.22, 0.24, 0.21, 0.24, 10)
  b.cone(0xfff5e4, 0, 0.60, 0.46, 0.12, 0.24, PI / 2, 0, 0, 8)
  b.ball(0x1f2430, 0, 0.61, 0.58, 0.045)
  b.eyes(0.095, 0.70, 0.38, 0.038, 0xff9a76, 0.04)
  for (const s of [-1, 1]) {
    b.cone(0xf26419, s * 0.16, 0.92, 0.18, 0.09, 0.24, 0, 0, -s * 0.22, 6)
    b.cyl(0x282d38, s * 0.14, 0.14, 0.18, 0.045, 0.045, 0.28, 0, 0, 0, 6)
    b.cyl(0x282d38, s * 0.14, 0.14, -0.24, 0.045, 0.045, 0.28, 0, 0, 0, 6)
  }
  b.build(rig)

  const tail = new THREE.Group()
  tail.position.set(0, 0.34, -0.42)
  const tb = createBaker(mat)
  tb.ball(0xf26419, 0, 0.10, -0.22, 0.16, 0.16, 0.34, 8)
  tb.ball(0xfff5e4, 0, 0.14, -0.48, 0.12, 0.12, 0.16, 7)
  tb.build(tail)
  rig.add(tail)

  return {
    group: g,
    particles: [0xffb703, 0xff7b54, 0xffe89e],
    animate(time, nearT, hornT, lookYaw) {
      g.rotation.y = angleLerp(g.rotation.y, nearT > 0 || hornT > 0 ? lookYaw : spot.yaw, 0.08)
      tail.rotation.y = sin(time * (hornT > 0 ? 22 : 5)) * 0.5
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = abs(sin(p * PI * 3)) * 1.25
        rig.rotation.y = p * TAU * 2
      } else if (nearT > 0) {
        rig.position.y = abs(sin((1 - nearT) * PI)) * 0.42
        rig.rotation.y = 0
      } else {
        rig.position.y = 0
        rig.rotation.y = 0
      }
    }
  }
}

// 20. Dusk Campfire Owl (3 draw calls: stump+body, swivel head, wings)
function makeOwl(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const stump = createBaker(mat)
  stump.cyl(0x7d4e2d, 0, 0.22, 0, 0.34, 0.40, 0.44, 0, 0, 0, 9)
  stump.build(g)

  const rig = new THREE.Group()
  rig.position.set(0, 0.44, 0)
  g.add(rig)

  const body = createBaker(mat)
  body.ball(0x9b6642, 0, 0.30, 0, 0.28, 0.32, 0.26, 10)
  body.ball(0xf2dbb6, 0, 0.26, 0.12, 0.20, 0.22, 0.16, 8)
  body.build(rig)

  const head = new THREE.Group()
  head.position.set(0, 0.60, 0)
  const hb = createBaker(mat)
  hb.ball(0x9b6642, 0, 0.06, 0, 0.26, 0.22, 0.24, 10)
  for (const s of [-1, 1]) {
    hb.ball(0xfff4d9, s * 0.11, 0.08, 0.19, 0.11, 0.11, 0.06, 8)
    hb.ball(0x1b2230, s * 0.11, 0.08, 0.24, 0.058, 0.058, 0.03, 7)
    hb.cone(0x825132, s * 0.18, 0.26, 0.04, 0.06, 0.14, 0, 0, -s * 0.35, 5)
  }
  hb.cone(0xffb703, 0, 0.02, 0.26, 0.055, 0.12, PI / 2, 0, 0, 6)
  hb.build(head)
  rig.add(head)

  const wings = new THREE.Group()
  wings.position.set(0, 0.36, 0)
  const wb = createBaker(mat)
  for (const s of [-1, 1]) wb.ball(0x7c4f31, s * 0.32, -0.04, 0, 0.10, 0.24, 0.16, 8)
  wb.build(wings)
  rig.add(wings)

  return {
    group: g,
    particles: [0xffd166, 0xff9f1c, 0xfff3b0],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = 0.44 + sin(p * PI) * 1.45
        wings.rotation.z = sin(time * 28) * 0.65
        head.rotation.y = sin(p * TAU * 2) * 1.4
      } else if (nearT > 0) {
        head.rotation.y = sin((1 - nearT) * PI * 2) * 1.2
        wings.rotation.z = sin(time * 14) * 0.22
        rig.position.y = 0.44
      } else {
        head.rotation.y = sin(time * 1.5 + spot.x) * 0.35
        wings.rotation.z = 0
        rig.position.y = 0.44
      }
    }
  }
}

// 21. Night Glowing Firefly Lantern (2 draw calls: post, swinging glowing lantern+orbs)
function makeFireflyLantern(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw

  const post = createBaker(mat)
  post.cyl(0x52415c, 0, 0.85, 0, 0.07, 0.10, 1.7, 0, 0, 0, 8)
  post.box(0x52415c, 0, 1.66, 0.22, 0.09, 0.09, 0.56)
  post.build(g)

  const lamp = new THREE.Group()
  lamp.position.set(0, 1.62, 0.44)
  const lb = createBaker(glowMat)
  lb.oct(0xffe978, 0, -0.28, 0, 0.24, 0.9, 1.25, 0.9)
  lb.cyl(0x3a2e47, 0, -0.06, 0, 0.14, 0.20, 0.10, 0, 0, 0, 8)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU
    lb.ball(0xa6f7ff, cos(a) * 0.55, -0.25 + (i - 1) * 0.12, sin(a) * 0.55, 0.065, 0.065, 0.065, 6)
  }
  lb.build(lamp)
  g.add(lamp)

  return {
    group: g,
    particles: [0xffe978, 0xa6f7ff, 0xffc6ff],
    animate(time, nearT, hornT) {
      if (hornT > 0) {
        const p = 1 - hornT
        lamp.rotation.y = p * TAU * 4
        lamp.rotation.z = sin(time * 18) * 0.35 * hornT
        const s = 1 + sin(p * PI) * 0.45
        lamp.scale.setScalar(s)
      } else if (nearT > 0) {
        lamp.rotation.z = sin(time * 10) * 0.22 * nearT
        lamp.rotation.y = time * 2
        lamp.scale.setScalar(1 + nearT * 0.18)
      } else {
        lamp.rotation.y = time * 1.1
        lamp.rotation.z = sin(time * 2 + spot.x) * 0.08
        lamp.scale.setScalar(1)
      }
    }
  }
}

// 22. Night Moonlight Star-Bunny (3 draw calls: body, ears, glowing star wand)
function makeStarBunny(mat, glowMat, spot) {
  const g = new THREE.Group()
  g.position.set(spot.x, spot.y, spot.z)
  g.rotation.y = spot.yaw
  const rig = new THREE.Group()
  g.add(rig)

  const b = createBaker(mat)
  b.ball(0xd9ccff, 0, 0.34, 0, 0.32, 0.34, 0.34, 11)
  b.ball(0xe9e0ff, 0, 0.72, 0.06, 0.25, 0.24, 0.25, 11)
  b.eyes(0.10, 0.76, 0.28, 0.044, 0xff9ed2, 0.04)
  for (const s of [-1, 1]) b.ball(0xd9ccff, s * 0.12, 1.06, 0.02, 0.075, 0.24, 0.06, 8)
  b.build(rig)

  const wand = new THREE.Group()
  wand.position.set(0.32, 0.46, 0.18)
  const wb = createBaker(glowMat)
  wb.cyl(0xfff5c0, 0, 0.24, 0, 0.025, 0.025, 0.52, 0, 0, -0.25, 6)
  wb.oct(0xffe14d, 0.08, 0.56, 0, 0.18)
  wb.build(wand)
  rig.add(wand)

  return {
    group: g,
    particles: [0xffe14d, 0xc8b6ff, 0x9cf0ff],
    animate(time, nearT, hornT, lookYaw) {
      g.rotation.y = angleLerp(g.rotation.y, nearT > 0 || hornT > 0 ? lookYaw : spot.yaw, 0.08)
      if (hornT > 0) {
        const p = 1 - hornT
        rig.position.y = sin(p * PI) * 1.55
        rig.rotation.y = p * TAU * 2
        wand.rotation.z = sin(time * 24) * 0.6
      } else if (nearT > 0) {
        rig.position.y = sin((1 - nearT) * PI) * 0.4
        wand.rotation.z = sin(time * 14) * 0.45
      } else {
        rig.position.y = sin(time * 2.2 + spot.x) * 0.08 + 0.08
        rig.rotation.y = 0
        wand.rotation.z = sin(time * 2.5) * 0.15
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Theme rosters (10 distinct levels, each 4-5 surprises, ~14-24 draw calls)
// ---------------------------------------------------------------------------
function getRoster(level) {
  const theme = (level && level.theme) || "forest"
  switch (theme) {
    case "forest":
      return [
        { t: 0.20, side: 1, build: (m, g, s) => makeBunny(m, g, s, 0) },
        { t: 0.40, side: -1, build: (m, g, s) => makeToadstool(m, g, s) },
        { t: 0.56, side: 1, build: (m, g, s) => makeEscortFliers(m, g, s, "butterfly") },
        { t: 0.74, side: -1, build: (m, g, s) => makeBunny(m, g, s, 1) },
        { t: 0.88, side: 1, build: (m, g, s) => makeToadstool(m, g, s) }
      ]
    case "coast":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makeCrab(m, g, s) },
        { t: 0.38, side: -1, build: (m, g, s) => makeSeal(m, g, s) },
        { t: 0.58, side: 1, build: (m, g, s) => makeCrab(m, g, s) },
        { t: 0.78, side: -1, build: (m, g, s) => makeSeal(m, g, s) }
      ]
    case "farm":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makePinwheel(m, g, s, false) },
        { t: 0.38, side: -1, build: (m, g, s) => makeSheep(m, g, s) },
        { t: 0.58, side: 1, build: (m, g, s) => makeScarecrow(m, g, s) },
        { t: 0.78, side: -1, build: (m, g, s) => makePinwheel(m, g, s, false) },
        { t: 0.88, side: 1, build: (m, g, s) => makeSheep(m, g, s) }
      ]
    case "quarry":
      return [
        { t: 0.25, side: 1, build: (m, g, s) => makeGopher(m, g, s) },
        { t: 0.50, side: -1, build: (m, g, s) => makeConeBuddy(m, g, s) },
        { t: 0.75, side: 1, build: (m, g, s) => makeGopher(m, g, s) },
        { t: 0.85, side: -1, build: (m, g, s) => makeConeBuddy(m, g, s) }
      ]
    case "blossom":
      return [
        { t: 0.25, side: -1, build: (m, g, s) => makeShiba(m, g, s) },
        { t: 0.50, side: 1, build: (m, g, s) => makeWindChime(m, g, s) },
        { t: 0.65, side: -1, build: (m, g, s) => makeEscortFliers(m, g, s, "blossom") },
        { t: 0.80, side: 1, build: (m, g, s) => makeShiba(m, g, s) }
      ]
    case "town":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makeUmbrellaFrog(m, g, s) },
        { t: 0.36, side: -1, build: (m, g, s) => makeMailbox(m, g, s) },
        { t: 0.56, side: 1, build: (m, g, s) => makeUmbrellaFrog(m, g, s) },
        { t: 0.74, side: -1, build: (m, g, s) => makeMailbox(m, g, s) },
        { t: 0.88, side: 1, build: (m, g, s) => makeUmbrellaFrog(m, g, s) }
      ]
    case "autumn":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makeSquirrel(m, g, s) },
        { t: 0.38, side: -1, build: (m, g, s) => makeHedgehog(m, g, s) },
        { t: 0.58, side: 1, build: (m, g, s) => makePinwheel(m, g, s, true) },
        { t: 0.78, side: -1, build: (m, g, s) => makeSquirrel(m, g, s) }
      ]
    case "snow":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makeMagicSnowman(m, g, s) },
        { t: 0.38, side: -1, build: (m, g, s) => makePenguin(m, g, s) },
        { t: 0.58, side: 1, build: (m, g, s) => makeMagicSnowman(m, g, s) },
        { t: 0.78, side: -1, build: (m, g, s) => makePenguin(m, g, s) }
      ]
    case "dusk":
      return [
        { t: 0.18, side: 1, build: (m, g, s) => makeFox(m, g, s) },
        { t: 0.38, side: -1, build: (m, g, s) => makeOwl(m, g, s) },
        { t: 0.62, side: 1, build: (m, g, s) => makeFox(m, g, s) },
        { t: 0.82, side: -1, build: (m, g, s) => makeOwl(m, g, s) }
      ]
    case "night":
      return [
        { t: 0.16, side: 1, build: (m, g, s) => makeFireflyLantern(m, g, s) },
        { t: 0.34, side: -1, build: (m, g, s) => makeStarBunny(m, g, s) },
        { t: 0.52, side: 1, build: (m, g, s) => makeEscortFliers(m, g, s, "star") },
        { t: 0.70, side: -1, build: (m, g, s) => makeFireflyLantern(m, g, s) },
        { t: 0.86, side: 1, build: (m, g, s) => makeStarBunny(m, g, s) }
      ]
    default:
      return [
        { t: 0.25, side: 1, build: (m, g, s) => makeBunny(m, g, s, 0) },
        { t: 0.55, side: -1, build: (m, g, s) => makePinwheel(m, g, s, false) },
        { t: 0.80, side: 1, build: (m, g, s) => makeEscortFliers(m, g, s, "butterfly") }
      ]
  }
}

export function makeSurprises(level, height) {
  const heightFn = typeof height === "function" ? height : () => 0
  const root = new THREE.Group()
  root.name = `surprises-${(level && level.theme) || "default"}`

  const isNight = level && (level.theme === "night" || level.theme === "dusk")
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.06
  })
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.25,
    metalness: 0.08,
    emissive: new THREE.Color(isNight ? 0xffe48a : 0xffd266),
    emissiveIntensity: isNight ? 0.95 : 0.45
  })

  const placer = createPlacer(level, heightFn)
  const particles = createParticles(root, 64)
  const roster = getRoster(level)
  const rng = makeRng((level && level.seed) || 101)
  const actors = []

  for (const spec of roster) {
    const spot = placer.pick(spec.t, spec.side, 5.8 + rng() * 1.4)
    if (!spot) continue
    const actor = spec.build(mat, glowMat, spot)
    root.add(actor.group)
    actors.push({
      ...actor,
      spot,
      nearDone: false,
      nearT: 0,
      hornT: 0,
      hornCooldown: 0
    })
  }

  let prevHorn = false
  let elapsed = 0

  function update(dt, state = {}) {
    const hdt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    const x = Number.isFinite(state.x) ? state.x : 0
    const z = Number.isFinite(state.z) ? state.z : 0
    const yaw = Number.isFinite(state.yaw) ? state.yaw : 0
    const horn = !!state.horn
    const time = Number.isFinite(state.time) ? state.time : (elapsed += hdt)

    const hornEdge = horn && !prevHorn
    prevHorn = horn
    const car = { x, z, yaw, speed: Number.isFinite(state.speed) ? state.speed : 0 }

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i]
      const dx = x - a.spot.x
      const dz = z - a.spot.z
      const dist = hypot(dx, dz)

      if (a.hornCooldown > 0) a.hornCooldown = max(0, a.hornCooldown - hdt)
      if (a.nearT > 0) a.nearT = max(0, a.nearT - hdt / 1.15)
      if (a.hornT > 0) a.hornT = max(0, a.hornT - hdt / 2.2)

      // One-time small feedback when approaching
      if (!a.nearDone && dist < 9.5) {
        a.nearDone = true
        a.nearT = 1.0
        particles.emit(a.spot.x, a.spot.y + 1.1, a.spot.z, 4, a.particles, {
          speed: 1.6, lift: 2.3, dur: 0.7, scale: 0.75
        })
      }

      // Obvious exaggerated reaction when honking nearby
      if ((hornEdge || (horn && a.hornCooldown <= 0)) && dist < 22) {
        a.hornT = 1.0
        a.hornCooldown = 1.35
        particles.emit(a.spot.x, a.spot.y + 1.35, a.spot.z, 10, a.particles, {
          speed: 3.2, lift: 4.5, dur: 1.05, scale: 1.15
        })
      }

      const lookYaw = atan2(dx, dz)
      if (a.customUpdate) {
        a.customUpdate(hdt, time, a.nearT, a.hornT, car, heightFn)
      } else {
        a.animate(time, a.nearT, a.hornT, lookYaw, hdt)
      }
    }

    particles.update(hdt, time)
  }

  return { root, update }
}
