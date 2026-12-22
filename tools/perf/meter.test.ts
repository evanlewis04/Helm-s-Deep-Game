import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FrameMeter, type FrameStats } from '../../src/perf/index.ts'

const wall = (): FrameStats => ({
  phase: 'wall', active: 24, visible: 500, background: 435, squads: 84, renderScale: 1,
  drawCalls: 62, triangles: 821_000, simMs: 1.2, renderMs: 5.8,
})

test('interval attribution, independent counts and reused input objects', () => {
  const meter = new FrameMeter()
  const frame = wall()
  meter.frame(0, frame)
  frame.phase = 'breach'
  frame.active = 60
  frame.visible = 800
  frame.background = 720
  frame.renderMs = 14.2
  meter.frame(20, frame)
  meter.frame(100, frame)
  const { total, phases, slowest } = meter.snapshot()
  assert.equal(total.frames, 2)
  assert.equal(total.fps, 20)
  assert.equal(total.frameMs?.mean, 50)
  assert.equal(total.frameMs?.p95, 80)
  assert.equal(total.slow.over34, 1)
  assert.equal(total.slow.over100, 0)
  assert.deepEqual(total.counts.active, { min: 24, mean: 42, max: 60 })
  assert.equal(phases.wall.counts.visible?.mean, 500)
  assert.equal(phases.breach.counts.background?.mean, 720)
  assert.equal(phases.wall.frameMs?.mean, 20)
  assert.equal(phases.breach.renderMs?.mean, 14.2)
  assert.equal(total.gpuMs, null)
  assert.equal(slowest[0].phase, 'breach')
  assert.equal(slowest[0].elapsedMs, 20)
})

test('explicit pauses are separated, unpaused hitches are retained', () => {
  const meter = new FrameMeter()
  const frame = wall()
  meter.frame(0, frame)
  meter.frame(16, { ...frame, paused: true })
  meter.frame(6016, frame)
  meter.frame(6716.25, frame)
  meter.frame(7216.75, frame)
  const report = meter.snapshot()
  assert.equal(report.pausedMs, 6000)
  assert.equal(report.total.durationMs, 1216.75)
  assert.equal(report.total.slow.over250, 2)
  assert.equal(report.total.frameMs?.p50, 500.5)
  assert.equal(report.total.frameMs?.p99, 700.25)
  assert.equal(report.total.frameMs?.worst, 700.25)
  assert.deepEqual(report.slowest.map(s => s.frameMs), [700.25, 500.5, 16])
})

test('restart clears interval history and keeps load markers', () => {
  const meter = new FrameMeter()
  const config = { adapter: 'mock', backend: 'fake', preset: 'high', aa: 'off', width: 1280, height: 720 }
  meter.ready(config)
  meter.frame(100, wall())
  meter.frame(130, wall())
  const before = meter.snapshot()
  meter.reset()
  meter.frame(5000, wall())
  const after = meter.snapshot()
  assert.deepEqual(after.config, config)
  assert.deepEqual(after.load, before.load)
  assert.equal(after.total.frames, 0)
  assert.equal(after.total.fps, null)
  assert.deepEqual(after.phases, {})
  assert.deepEqual(after.windows, [])
  assert.deepEqual(after.slowest, [])
})

test('synthetic 30-minute timeline accounts for all windows without a sliding cutoff', () => {
  const meter = new FrameMeter()
  const frame = wall()
  for (let i = 0; i <= 90_000; i++) meter.frame(i * 20, frame)
  const report = meter.snapshot()
  assert.equal(report.total.frames, 90_000)
  assert.equal(report.total.durationMs, 1_800_000)
  assert.equal(report.total.fps, 50)
  assert.equal(report.windows.length, 60)
  assert.ok(report.windows.every(window => window.frames === 1500))
  assert.equal(report.windows.at(-1)?.startMs, 1_770_000)
  assert.equal(report.slowest.length, 10)
})
