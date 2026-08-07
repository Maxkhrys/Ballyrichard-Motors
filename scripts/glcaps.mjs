import { chromium } from 'playwright';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'],
});
const page = await browser.newPage();
await page.goto('about:blank');
const caps = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    pointSizeRange: Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)),
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    floatColour: Boolean(gl.getExtension('EXT_color_buffer_float')),
    floatLinear: Boolean(gl.getExtension('OES_texture_float_linear')),
  };
});
console.log(JSON.stringify(caps, null, 1));
await browser.close();
