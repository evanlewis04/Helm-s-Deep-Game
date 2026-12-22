/** In-process frame pacing for RAINWARD's local debug build. No network or GPU readbacks. */
export interface PerfConfig {
  adapter: string
  backend: string
  preset: string
  aa: string
  width: number
  height: number
}

export interface FrameStats {
  phase: string
  /** Number of fully simulated combatants, even when outside the camera. */
  active: number
  /** All visible combatants, including the distant formations. */
  visible: number
  /** Visible combatants belonging to distant formations. */
  background: number
  /** Fighters on the reduced-rate simulation. */
  squads: number
  renderScale: number
  drawCalls?: number
  triangles?: number
  simMs?: number
  /** CPU submission time only. GPU time, if available, is a separate field. */
  renderMs?: number
  gpuMs?: number
  paused?: boolean
}

const rounded = (n: number) => Math.round(n * 100) / 100
const counters = ['active', 'visible', 'background', 'squads', 'renderScale', 'drawCalls', 'triangles'] as const

class Range {
  n = 0
  sum = 0
  lo = Infinity
  hi = -Infinity
  add(value: number) {
    ++this.n
    this.sum += value
    this.lo = Math.min(this.lo, value)
    this.hi = Math.max(this.hi, value)
  }
  range() {
    return this.n ? { min: rounded(this.lo), mean: rounded(this.sum / this.n), max: rounded(this.hi) } : null
  }
}

// Streaming histograms, 0.1 ms resolution. Preserve actual outliers above 400 ms.
// Avoid allocating a JS object for every frame over a 30-minute battle.
class Timings extends Range {
  private bins = new Uint32Array(4001)
  private long: number[] = []
  add(value: number) {
    super.add(value)
    if (value > 400) this.long.push(value)
    else this.bins[Math.round(value * 10)]++
  }
  low() {
    if (!this.n) return null
    const frames = Math.ceil(this.n / 100)
    const outliers = this.long.slice().sort((a,b) => b-a).slice(0, frames)
    let left = frames - outliers.length, sum = outliers.reduce((a,b) => a+b,0)
    for (let i = this.bins.length - 1; i >= 0 && left; i--) {
      const n = Math.min(left, this.bins[i])
      sum += n * i / 10
      left -= n
    }
    return { frames, fps: sum ? rounded(1000 * frames / sum) : null,
      method: '1000 divided by mean of slowest ceil(1%) frame times, 0.1 ms bins' }
  }
  private percentile(q: number) {
    let rank = Math.ceil(this.n * q)
    for (let i = 0; i < this.bins.length; i++) {
      rank -= this.bins[i]
      if (rank <= 0) return i / 10
    }
    return rounded(this.long[rank - 1])
  }
  describe() {
    if (!this.n) return null
    this.long.sort((a, b) => a - b)
    return { mean: rounded(this.sum / this.n), p50: this.percentile(.5), p95: this.percentile(.95),
      p99: this.percentile(.99), p999: this.percentile(.999), worst: rounded(this.hi) }
  }
}

class Period {
  readonly frame = new Timings()
  private sim = new Timings()
  private render = new Timings()
  private gpu = new Timings()
  private counts = Object.fromEntries(counters.map(k => [k, new Range()])) as Record<typeof counters[number], Range>
  private slow = { over34: 0, over50: 0, over100: 0, over250: 0 }
  private hidden = 0
  record(dt: number, stats: FrameStats, hidden: boolean) {
    this.frame.add(dt)
    if (hidden) ++this.hidden
    if (dt > 34) ++this.slow.over34
    if (dt > 50) ++this.slow.over50
    if (dt > 100) ++this.slow.over100
    if (dt > 250) ++this.slow.over250
    if (stats.simMs != null && Number.isFinite(stats.simMs) && stats.simMs >= 0) this.sim.add(stats.simMs)
    if (stats.renderMs != null && Number.isFinite(stats.renderMs) && stats.renderMs >= 0) this.render.add(stats.renderMs)
    if (stats.gpuMs != null && Number.isFinite(stats.gpuMs) && stats.gpuMs >= 0) this.gpu.add(stats.gpuMs)
    for (const key of counters) {
      const value = stats[key]
      if (value != null && Number.isFinite(value)) this.counts[key].add(value)
    }
  }
  report() {
    return {
      frames: this.frame.n, durationMs: rounded(this.frame.sum),
      fps: this.frame.sum ? rounded(this.frame.n * 1000 / this.frame.sum) : null,
      frameMs: this.frame.describe(), onePercentLow: this.frame.low(), slow: { ...this.slow }, hidden: this.hidden,
      simMs: this.sim.describe(), renderMs: this.render.describe(), gpuMs: this.gpu.describe(),
      counts: Object.fromEntries(counters.map(k => [k, this.counts[k].range()])),
    }
  }
}

const intervalMs = 30_000
const worstCount = 10

export class FrameMeter {
  private readonly initializedMs = performance.now()
  private readyMs: number | null = null
  private firstFrameMs: number | null = null
  private config: PerfConfig | null = null
  private total = new Period()
  private phases = new Map<string, Period>()
  private windows = new Map<number, Period>()
  private slowest: Array<FrameStats & { frameMs: number; elapsedMs: number; hidden: boolean }> = []
  private pausedMs = 0
  private previous: FrameStats = { phase: '', active: 0, visible: 0, background: 0, squads: 0, renderScale: 1 }
  private previousHidden = false
  private last: number | null = null
  private overlay?: HTMLPreElement
  private updated = -Infinity
  private recent = new Float32Array(90)
  private collected = 0

  ready(config: PerfConfig) {
    this.config = { ...config }
    this.readyMs ??= performance.now()
  }

  /** Start fresh measurements while retaining the initial load and renderer identity. */
  reset() {
    this.total = new Period()
    this.phases.clear()
    this.windows.clear()
    this.slowest.length = this.pausedMs = this.collected = 0
    this.updated = -Infinity
    this.last = null
  }

  /** Supply the *unclamped* frame-start timestamp, even if simulation delta is clamped.
   * Attribute each interval to the work submitted on the preceding frame. */
  frame(timeMs: number, stats: FrameStats) {
    if (!Number.isFinite(timeMs)) return
    this.firstFrameMs ??= performance.now()
    const prev = this.previous
    const dt = this.last == null ? 0 : timeMs - this.last
    if (dt > 0 && prev.paused) this.pausedMs += dt
    else if (dt > 0) {
      const elapsed = this.total.frame.sum
      const window = Math.floor(elapsed / intervalMs)
      let byPhase = this.phases.get(prev.phase)
      let byWindow = this.windows.get(window)
      if (!byPhase) this.phases.set(prev.phase, byPhase = new Period())
      if (!byWindow) this.windows.set(window, byWindow = new Period())
      this.total.record(dt, prev, this.previousHidden)
      byPhase.record(dt, prev, this.previousHidden)
      byWindow.record(dt, prev, this.previousHidden)
      this.recent[this.collected++ % this.recent.length] = dt
      if (this.slowest.length < worstCount || dt > this.slowest[worstCount - 1].frameMs) {
        this.slowest.push({ ...prev, frameMs: dt, elapsedMs: rounded(elapsed), hidden: this.previousHidden })
        this.slowest.sort((a, b) => b.frameMs - a.frameMs)
        if (this.slowest.length > worstCount) this.slowest.pop()
      }
    }
    this.last = timeMs
    // Callers can reuse a single FrameStats object safely.
    prev.phase = stats.phase
    prev.active = stats.active
    prev.visible = stats.visible
    prev.background = stats.background
    prev.squads = stats.squads
    prev.renderScale = stats.renderScale
    prev.drawCalls = stats.drawCalls
    prev.triangles = stats.triangles
    prev.simMs = stats.simMs
    prev.renderMs = stats.renderMs
    prev.gpuMs = stats.gpuMs
    prev.paused = stats.paused
    this.previousHidden = typeof document !== 'undefined' && document.hidden
    if (this.overlay && timeMs - this.updated >= 400) {
      this.updated = timeMs
      this.paint(this.overlay, stats)
    }
  }

  /** Snapshot after a run. Hidden-tab hitches count, explicit pause intervals do not. */
  snapshot() {
    const load = {
      initializedMs: rounded(this.initializedMs),
      readyMs: this.readyMs == null ? null : rounded(this.readyMs),
      firstFrameMs: this.firstFrameMs == null ? null : rounded(this.firstFrameMs),
    }
    return {
      version: 1, config: this.config && { ...this.config }, load, pausedMs: rounded(this.pausedMs),
      total: this.total.report(),
      phases: Object.fromEntries(Array.from(this.phases, ([phase, p]) => [phase, p.report()])),
      windows: Array.from(this.windows, ([i, p]) => ({ startMs: i * intervalMs, ...p.report() })),
      slowest: this.slowest.map(item => ({ ...item, frameMs: rounded(item.frameMs) })),
    }
  }

  toggle(enabled = !this.overlay) {
    if (!enabled || typeof document === 'undefined') {
      this.overlay?.remove()
      this.overlay = undefined
      return false
    }
    if (!this.overlay) {
      const el = document.createElement('pre')
      el.id = 'rw-perf'
      el.setAttribute('aria-hidden', 'true')
      el.style.cssText = 'position:fixed;top:var(--perf-top,78px);right:18px;z-index:800;pointer-events:none;' +
        'margin:0;padding:9px 12px;background:#0a1015de;border-left:2px solid #c9a26b;color:#f4e5c9;' +
        'font:12px/1.4 Consolas,monospace;letter-spacing:0;text-transform:none;text-align:left;white-space:pre;'
      document.body.appendChild(el)
      this.overlay = el
      this.updated = -Infinity
    }
    return true
  }

  private paint(el: HTMLPreElement, s: FrameStats) {
    const values = this.recent.slice(0, Math.min(this.recent.length, this.collected)).sort()
    const average = values.reduce((a, b) => a + b, 0) / values.length
    const cfg = this.config
    const lines = [
      s.paused ? 'PAUSED' : values.length ?
        `${(1000 / average).toFixed(1)} fps · ${average.toFixed(1)} ms · p95 ${values[Math.ceil(values.length * .95) - 1].toFixed(1)}`
        : 'Measuring…',
      `${s.active} full · ${s.squads} reduced`,
      `${s.visible} in view · ${s.background} distant`,
    ]
    if (s.drawCalls != null) lines.push(`${s.drawCalls} draws` + (s.triangles == null ? '' : ` · ${Math.round(s.triangles / 1000)}k tris`))
    if (cfg) lines.push(`${cfg.backend} · ${cfg.aa} · ${Math.round(100 * s.renderScale)}%`)
    el.textContent = lines.join('\n')
  }
}
