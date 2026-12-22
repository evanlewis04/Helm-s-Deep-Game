import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

// Query only the browser this test launched. A GPU listed in Windows might not be
// the one that renders the game, particularly on laptops with hybrid graphics.
export async function browserGPU(browser) {
  const client = await browser.newBrowserCDPSession()
  try {
    const { gpu } = await client.send('SystemInfo.getInfo')
    return {
      angle: gpu.auxAttributes?.glRenderer ?? null,
      vendor: gpu.auxAttributes?.glVendor ?? null,
      webgl: gpu.featureStatus?.webgl, webgpu: gpu.featureStatus?.webgpu,
      devices: gpu.devices.map(({ vendorString, deviceString, driverVersion }) =>
        ({ vendorString, deviceString, driverVersion })),
    }
  } finally {
    await client.detach()
  }
}

/** Optional system-wide readings. Memory includes every app and the display. */
export function sampleNvidia(enabled) {
  if (!enabled) return () => undefined
  const values = []
  let error
  const start = Date.now()
  const proc = spawn('nvidia-smi', [
    '--query-gpu=index,name,memory.total,memory.used,utilization.gpu,temperature.gpu',
    '--format=csv,noheader,nounits', '-l', '2',
  ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  proc.once('error', err => { error = err.message })
  proc.stderr.on('data', buf => { error = String(buf).trim().slice(0, 300) })
  const lines = createInterface({ input: proc.stdout })
  const num = s => Number.isFinite(Number(s)) ? Number(s) : null
  lines.on('line', line => {
    const [id, name, total, used, util, temp] = line.split(',').map(s => s.trim())
    if (!/^\d+$/.test(id) || !name) return
    values.push({ elapsedMs: Date.now() - start, id: +id, name,
      totalMiB: num(total), usedMiB: num(used), utilizationPercent: num(util), temperatureC: num(temp) })
  })
  return () => {
    lines.close()
    if (proc.pid && proc.exitCode === null) proc.kill()
    const peakMiB = values.reduce((n, s) => Math.max(n, s.usedMiB ?? 0), 0)
    return { scope: 'whole device, including page load and other processes', error, peakMiB: peakMiB || null, values }
  }
}
