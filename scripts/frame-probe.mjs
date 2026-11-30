// Measure real WebGL frames once per animation tick, including instanced draws.
export function observeFrames() {
  const probe = window.huiFrames = { frames: [], capture: false, total: 0 }
  let currentFrame
  let lastFrame
  const nativeFrame = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => nativeFrame(time => {
    currentFrame = time
    try { callback(time) } finally { currentFrame = undefined }
  })
  const gl = WebGL2RenderingContext.prototype
  for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const original = gl[method]
    gl[method] = function (...args) {
      const frame = currentFrame ?? performance.now()
      if (frame !== lastFrame) {
        lastFrame = frame
        probe.total++
        if (probe.capture) probe.frames.push(frame)
      }
      return original.apply(this, args)
    }
  }
}
