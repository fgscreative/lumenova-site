// Headless test support only (?capture=1): SwiftShader WebGPU canvases don't show in screenshots, so the frame is read
// back into a 2D canvas laid over it (same as preview/body.js).
export function capture() {
  window.__gdCapture = (encoder, texture, device, format) => {
    if (!window.__gdWant || window.__gdBusy) return;
    window.__gdWant = false; window.__gdBusy = true;
    const W = texture.width, H = texture.height, bpr = Math.ceil((W * 4) / 256) * 256;
    const buf = device.createBuffer({ size: bpr * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    encoder.copyTextureToBuffer({ texture }, { buffer: buf, bytesPerRow: bpr }, [W, H]);
    setTimeout(async () => {
      await buf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(buf.getMappedRange());
      const c = window.gd.dom.canvas;
      let cap = document.getElementById('gd-cap');
      if (!cap) { cap = document.createElement('canvas'); cap.id = 'gd-cap'; cap.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none'; c.after(cap); }
      c.style.opacity = '0'; cap.width = W; cap.height = H;
      const g = cap.getContext('2d'), img = g.createImageData(W, H), bgra = format === 'bgra8unorm';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * bpr + x * 4, o = (y * W + x) * 4, a = src[i + 3] / 255 || 1e-6;
        img.data[o] = Math.min(255, src[i + (bgra ? 2 : 0)] / a); img.data[o + 1] = Math.min(255, src[i + 1] / a); img.data[o + 2] = Math.min(255, src[i + (bgra ? 0 : 2)] / a); img.data[o + 3] = src[i + 3];
      }
      g.putImageData(img, 0, 0);
      buf.unmap(); buf.destroy();
      window.__gdBusy = false; window.__gdCaptured = (window.__gdCaptured || 0) + 1;
    }, 0);
  };
}
