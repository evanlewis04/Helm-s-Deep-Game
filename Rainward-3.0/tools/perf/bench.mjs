#!/usr/bin/env node
/** Repeatable local gameplay benchmark. See reports/Results.md and --help. */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { browserGPU, sampleNvidia } from './hardware.mjs'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values: arg } = parseArgs({ options: {
  url: string, replay: string, side: string, mode: string, length: string, seed: string,
  phase: string, aa: string, preset: string, density: string, width: string, height: string,
  warmup: string, seconds: string, timeout: string, runs: string, browser: string,
  renderer: string, audio: flag, progress: flag, headed: flag, nvidia: flag, 'require-gpu': string, out: string, help: flag,
} })
if (arg.help) {
  console.log(`Start RAINWARD locally first. Run this tool from the project directory.

  npm run benchmark -- --replay stress --phase breach --aa off,fxaa,msaa --seconds 45 --out compare.json
  npm run benchmark -- --replay match --length full --side ward --mode chronicle --out full.json

--url          Local URL, default http://127.0.0.1:4184/
--replay       stress (one phase) or match (through result)
--phase        rain / wall / fuse / breach / retreat / sortie / dawn
--length       slice / short / full, default short
--side         ward / ash
--mode         chronicle / free
--seed         Integer, default 137
--preset       Quality preset, default high
--density      Crowd multiplier, default 1
--aa           off / fxaa / msaa, comma separated for successive trials
--width        CSS width at DPR 1, default 1920
--height       CSS height at DPR 1, default 1080
--warmup       Discard this many simulation seconds, default 5 for stress or 0 for match
--seconds      Measure this many simulation seconds, default 45 for stress or until result for match
--timeout      Wall-clock safety limit in seconds, excluding browser and initial page load
--runs         Number of repetitions per AA mode
--browser      chrome / edge, uses the locally installed browser
--headed       Show the browser window
--renderer     auto / webgl / webgpu
--audio        Enable the in-game Web Audio mix for this trial
--progress     Print a checkpoint every 30 seconds and on a phase change
--nvidia       Collect whole-device nvidia-smi samples every two seconds
--require-gpu  Reject a renderer not containing this text, e.g. "RTX 3050"
--out          JSON report path, defaults to standard output`)
  process.exit(0)
}

function choice(name, options, fallback) {
  const value = arg[name] ?? fallback
  if (value != null && !options.includes(value)) throw Error(`--${name} must be one of ${options.join(', ')}`)
  return value
}
function number(name, fallback, min, integer = false) {
  const value = Number(arg[name] ?? fallback)
  if (!Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    throw Error(`Invalid --${name}`)
  }
  return value
}
const base = new URL(arg.url ?? 'http://127.0.0.1:4184/')
if (base.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)
    || base.username || base.password) throw Error('Use the loopback HTTP game server.')
if (arg.out && !arg.out.toLowerCase().endsWith('.json')) throw Error('--out must end in .json')
const replay = choice('replay', ['stress', 'match'], 'stress')
const length = choice('length', ['slice', 'short', 'full'], 'short')
const phase = choice('phase', ['rain','wall','fuse','breach','retreat','sortie','dawn'], replay === 'stress' ? 'breach' : undefined)
const trial = {
  debug: 1, auto: 1, manual: 1, replay, length, renderer: choice('renderer', ['auto','webgl','webgpu'],base.searchParams.get('renderer') ?? 'auto'),
  side: choice('side', ['ward', 'ash'], 'ward'), mode: choice('mode', ['chronicle', 'free'], 'chronicle'),
  seed: number('seed', 137, 0, true), preset: arg.preset ?? 'high', density: number('density', 1, 0),
}
if (phase) trial.phase = phase
const modes = (arg.aa ?? 'fxaa').split(',').map(x => x.trim())
if (modes.some(aa => !['off','fxaa','msaa'].includes(aa))) throw Error('Use off, fxaa or msaa for --aa')
const channel = choice('browser', ['chrome', 'edge'], 'chrome') === 'edge' ? 'msedge' : 'chrome'
const viewport = { width: number('width', 1920, 1, true), height: number('height', 1080, 1, true) }
const warmup = number('warmup', replay === 'stress' ? 5 : 0, 0)
const seconds = number('seconds', replay === 'stress' ? 45 : 0, replay === 'stress' ? .01 : 0)
const timeout = number('timeout', seconds
  ? Math.max(120, 3 * (seconds + warmup) + 30)
  : { slice: 600, short: 1000, full: 3000 }[length], 1)
const runs = number('runs', 1, 1, true)
const args = ['--enable-gpu', '--disable-background-timer-throttling']
if (process.platform === 'win32') args.push('--use-angle=d3d11', '--force_high_performance_gpu')
const launch = { channel, headless: !arg.headed, chromiumSandbox: true, args }
const report = {
  format: 'rainward-benchmark-v1', timestamp: new Date().toISOString(), viewport, dpr: 1,
  launch, warmup, seconds: seconds || 'until-result', timeout, runs: [],
}

// Runs inside our own debug page. Sampling game state is deliberately sparse away
// from the warmup and end boundaries. Rendering and simulation keep their own clock.
async function measure({ warmup, seconds, timeout, progress }) {
  const game = window.rainward
  const state = () => {
    const s = game.state()
    if (!Number.isFinite(s.time)) throw Error('rainward.state().time is not finite')
    return { time: s.time, phase: s.phase, phaseTime: s.phaseTime, result: s.result,
      role:s.role, deaths:s.deaths, kills:s.kills, swaps:s.swaps, mounted:s.mounted,
      hp:s.hp, score:s.score, orders:s.orders, breach:s.breach, evacuated:s.evacuated,
      voicePeak:game.sound?.voices?.peak,musicStarts:game.sound?.score?.starts,mixClock:game.sound?.ctx?.currentTime,blastAt:game.b.d.blownAt,
      moves:[s.climbs,s.pushes], heardHorn:game.b.d.hornAt>=0, audio:game.sound?.ctx?.state ?? 'off' }
  }
  game.freeze(false)
  game.perf.reset()
  const initial = state()
  const startWall = performance.now()
  let start = warmup ? null : initial
  let warmupStats = null
  let nextSample = 0
  let checkpoints = []
  let previousPhase = null
  let nextCheckpoint = 0, nextLog = 0
  // Observe the frame meter after rendering. Match a chapter boundary to
  // the actual submitted frame, separately from the five-second samples.
  const transitions = [], stops = []
  let inPhase = '', sample = null, prevTime = null, prevPhase = '', prevTick = 0
  function observeFrame() {
    const p = game.perf, t = p.last, stats = p.previous
    if (t == null || !stats || t === prevTime) return
    const gap = t - prevTime
    if (prevTime != null && gap > 50 && stops.length < 1000) {
      stops.push({ phase:prevPhase, tick:prevTick, ms:+gap.toFixed(2), wallMs:Math.round(prevTime-startWall) })
    }
    if (sample && prevTime != null) {
      sample.push(+gap.toFixed(2))
      if(sample.length >= 12)sample = null
    }
    if (inPhase !== stats.phase) {
      inPhase = stats.phase
      sample = []
      transitions.push({ phase:inPhase, tick:game.b.tick, gameTime:game.b.time, wallMs:Math.round(t-startWall),
        simMs:+stats.simMs.toFixed(2), submitMs:+stats.renderMs.toFixed(2), blastAt:game.b.d.blownAt, firstFrames:sample })
    }
    prevTime=t; prevPhase=inPhase; prevTick=game.b.tick
  }
  return new Promise((resolve, reject) => {
    const poll = () => {
      try {
        const now = performance.now()
        if (!warmup) observeFrame()
        // Observe the result on its first frame. A sparse sample can otherwise
        // count time spent on the already-open results panel as a pause.
        if (now < nextSample && game.b.d.result == null) return requestAnimationFrame(poll)
        const current = state()
        const finished = current.result != null
        if (!start && current.time >= warmup) {
          warmupStats = game.perf.snapshot().total
          game.perf.reset()
          start = current
        }
        if (current.time >= nextCheckpoint || previousPhase !== current.phase) {
          checkpoints.push({ wallMs: Math.round(now - startWall), ...current })
          if(progress&&(previousPhase!==current.phase||current.time>=nextLog)){
            console.info('Progress '+Math.floor(current.time)+'s · '+current.phase+' · '+current.role+' · '+current.orders+' orders')
            nextLog=current.time+30
          }
          previousPhase = current.phase
          nextCheckpoint = current.time + 5
        }
        const timedOut = now - startWall >= timeout * 1000
        const reached = start && seconds && current.time >= warmup + seconds
        if (finished || reached || timedOut) {
          const endedBy = finished ? 'result' : reached ? 'duration' : 'timeout'
          const data = game.perf.snapshot()
          // The v1 and v2 frame meters both retain the histogram. Take it
          // only once after the final frame, leaving the timed path untouched.
          const histogram = game.perf.total?.frame
          if (histogram?.bins && data.total.frames > 0) {
            const tail = Math.ceil(data.total.frames / 100)
            const large = histogram.long.slice().sort((a, b) => b - a).slice(0, tail)
            let sum = large.reduce((a, b) => a + b, 0), left = tail - large.length
            for (let i = histogram.bins.length - 1; i >= 0 && left > 0; --i) {
              const n = Math.min(left, histogram.bins[i])
              left -= n
              sum += n * i / 10
            }
            if (left) throw Error('Frame meter and histogram disagree')
            data.total.onePercentLow = { fps: +(1000 * tail / sum).toFixed(2), frames: tail,
              method: '1000 divided by mean of slowest ceil(1%) frame times, 0.1 ms bins' }
          }
          const resources = performance.getEntriesByType('resource')
          const navigation = performance.getEntriesByType('navigation')[0]
          const canvas = [...document.querySelectorAll('canvas')].sort((a,b) => b.width*b.height - a.width*a.height)[0]
          resolve({
            transitions,stops,
            endedBy, initial, start, end: current, warmupStats, checkpoints,
            sound:{cuts:game.sound?.voices?.played,scoreParts:game.sound?.score?.lengths,peak:game.sound?.voices?.peak,stolen:game.sound?.voices?.stolen,skipped:game.sound?.voices?.skipped},
            ledger:game.b.d.ledger, visited:game.b.d.visited, firstUnlock:game.b.firstUnlock,
            browserViewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
            canvas: canvas && { width: canvas.width, height: canvas.height },
            network: { resources: resources.length, transferBytes: resources.reduce((n,r) => n + r.transferSize, navigation?.transferSize ?? 0) },
            ...data,
          })
          return
        }
        const boundary = start ? (seconds ? warmup + seconds : Infinity) : warmup
        nextSample = boundary - current.time < .35 ? 0 : now + 140
        requestAnimationFrame(poll)
      } catch (error) { reject(error) }
    }
    poll()
  })
}

async function run(aa, iteration) {
  const url = new URL(base)
  for (const [key,value] of Object.entries({ ...trial, aa })) url.searchParams.set(key, value)
  const data = { iteration, url: url.href, issues: [], logs: [] }
  let browser, stop, timer
  const log = (type, message) => {
    if (data.logs.length < 24) data.logs.push({ type, message: String(message).slice(0, 800) })
  }
  try {
    browser = await chromium.launch(launch)
    data.browserVersion = browser.version()
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
    page.on('pageerror', err => { log('exception', err.message) })
    page.on('console', message => {
      if (arg.progress && message.type()==='info' && message.text().startsWith('Progress ')) console.error(message.text())
      if (['error','warning'].includes(message.type())) log(message.type(), message.text())
    })
    page.on('requestfailed', req => log('requestfailed', req.url()))
    stop = sampleNvidia(arg.nvidia)
    const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    if (!response?.ok()) throw Error(`Game server responded ${response?.status()}`)
    await page.waitForFunction(() => window.rainward?.ready === true, undefined, { timeout: 120_000 })
    if(arg.audio){
      await page.keyboard.press('y')
      await page.waitForFunction(()=>rainward.sound.ready&&rainward.sound.ctx?.currentTime>.2,null,{timeout:30000})
      data.audio=await page.evaluate(()=>rainward.sound.ctx.state)
      if(data.audio!=='running')data.issues.push('Audio context did not start')
    }
    data.gpu = await browserGPU(browser)
    const { config, verification } = await page.evaluate(() => {
      const { view, perf } = window.rainward
      const grade = view?.light?.grade
      const info = view?.engine?.isWebGPU && view.engine._adapterInfo
      return {
        config: perf.snapshot().config,
        verification: {
          samples: (view?.light?.glow?.[0] ?? grade)?.inputTexture?.samples ?? null,
          effects: view?.camera?._postProcesses?.filter(Boolean).map(p => p.name) ?? [],
          webGPUAdapter: info ? { vendor: info.vendor, device: info.device,
            description: info.description, architecture: info.architecture, fallback: info.isFallbackAdapter } : null,
        },
      }
    })
    data.verification = verification
    data.config = config
    const adapter = config?.adapter?.trim()
    data.renderer = adapter && !/^(unknown|n\/a|unavailable)$/i.test(adapter) ? adapter :
      /webgl/i.test(config?.backend) ? data.gpu.angle : null
    if (arg['require-gpu'] && !data.renderer?.toLowerCase().includes(arg['require-gpu'].toLowerCase())) {
      throw Error(`Renderer "${data.renderer}" did not match --require-gpu "${arg['require-gpu']}"`)
    }
    if (!data.renderer || /swiftshader|llvmpipe|software|basic render/i.test(data.renderer))
      data.issues.push('No verified accelerated renderer')
    const backend = url.searchParams.get('renderer')
    if (backend && backend !== 'auto' && !config?.backend?.toLowerCase().startsWith(backend))
      throw Error(`Requested ${backend} but the game selected ${config?.backend}`)
    if (verification.samples !== (aa === 'msaa' ? 4 : 1)) data.issues.push('Unexpected or unknown render target sample count')
    if (verification.effects.includes('Final edge filter') !== (aa === 'fxaa')) data.issues.push('Unexpected FXAA pass state')
    const guard = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Browser stopped responding')), 1000 * (timeout + 15))
    })
    const result = await Promise.race([page.evaluate(measure, { warmup, seconds, timeout, progress:!!arg.progress }), guard])
    Object.assign(data, result)
    if (data.endedBy === 'timeout') throw Error('Simulation exceeded the wall-clock limit')
    if (!data.start || !data.total.frames || !data.total.onePercentLow) throw Error('Missing frame measurements')
    if (data.total.hidden || data.pausedMs) data.issues.push('Tab hidden or game paused during trial')
    if (data.config?.aa?.toLowerCase() !== aa) data.issues.push('Active AA did not match requested AA')
    if (data.config?.preset?.toLowerCase() !== trial.preset) data.issues.push('Active quality preset did not match request')
    if (data.canvas?.width !== viewport.width || data.canvas?.height !== viewport.height)
      data.issues.push('Drawing buffer differs from requested viewport')
    if (replay === 'stress' && (data.start.phase !== phase || data.end.phase !== phase || data.endedBy !== 'duration'))
      data.issues.push('Stress replay changed phase or ended early')
    if (data.logs.some(x => x.type === 'exception' || x.type === 'error')) data.issues.push('Check browser errors')
  } catch (err) {
    data.error = err.message
  } finally {
    clearTimeout(timer)
    data.nvidia = stop?.()
    await browser?.close()
  }
  return data
}

if (arg.out) await mkdir(dirname(arg.out), { recursive: true })
for (let n = 1; n <= runs; ++n) for (const aa of modes) {
  console.error(`Trial ${n}/${runs} · ${channel} · ${replay} · ${phase ?? 'all phases'} · ${aa}`)
  const result = await run(aa, n)
  report.runs.push(result)
  if (arg.out) await writeFile(arg.out, JSON.stringify(report, null, 2) + '\n')
  if (result.error) {
    console.error(result.error)
    process.exitCode = 1
    continue
  }
  const { fps, durationMs, frameMs: t, counts: c } = result.total
  console.error(`${result.renderer} · ${(durationMs / 1000).toFixed(2)}s · ${fps} FPS · median ${t.p50} ms · p95 ${t.p95} · p99 ${t.p99} · worst ${t.worst}`)
  console.error(`1% low ${result.total.onePercentLow.fps} FPS · peak full ${c.active?.max} · reduced ${c.squads?.max} · visible ${c.visible?.max} · of those distant ${c.background?.max}`)
  for (const issue of result.issues) console.error('Check:', issue)
}
if (arg.out) console.error('Report:', arg.out)
else console.log(JSON.stringify(report, null, 2))
