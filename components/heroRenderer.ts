import { landMask } from "./landMask";
import { scenes, shapes, shading } from "./heroScenes";


const SCENE_SECONDS = 180;
const FADE_SECONDS = 6;

// A closed tube around a trefoil. Independent waves change the depth,
// curvature and thickness of the strands while the camera stays fixed.
const vertex = `#version 300 es
uniform float time;
uniform highp int scene;
uniform bool links;
uniform vec3 pointer;
out vec2 grid;
out float light;
const float tau = 6.2831853;

${shapes}
vec3 path(float t) {
  float phase = 3.*t + .38*sin(2.*t - .63*time);
  float radius = 2.05 + .81*cos(phase) + .17*sin(5.*t + .72*time);
  float angle = 2.*t + .10*sin(3.*t + .42*time);
  return vec3(radius*cos(angle), radius*sin(angle),
              -1.15*sin(phase) + .32*sin(4.*t - .52*time));
}

// Travelling folds carry the threads across the width of the sheet.
vec3 cloth(vec2 uv) {
  float x = (uv.x-.5)*8.3;
  float v = uv.y*2.-1.;
  float wave = 1.18*x - .62*time;
  float fold = .85*x + .46*time + .42*sin(wave);
  float y = .84*sin(wave + .95*v) + .38*cos(.74*x + .51*time)
          + 1.18*v*cos(fold) + .53*sin(3.4*v + .77*x - .42*time);
  float z = 1.3*v*sin(fold) + .52*cos(wave + 1.8*v);
  return vec3(x, y, z);
}

void main() {
  vec2 uv = vec2(gl_VertexID / 49, gl_VertexID % 49) / vec2(320.,48.);
  vec3 p;
  if (scene >= 2) {
    grid = uv;
    p = shape();
  } else if (scene == 1) {
    p = cloth(uv);
  } else {
    float t = uv.x*tau;
    vec3 c = path(t);
    vec3 tangent = normalize(path(t+.001)-path(t-.001));
    vec3 side = normalize(cross(tangent, vec3(c.xy,0.)));
    float a = uv.y*tau + .42*sin(3.*t - .7*time);
    vec3 normal = side*cos(a) + cross(tangent,side)*sin(a);
    p = c + normal*(.61 + .065*sin(5.*t-.9*time));

    // Project into screen coordinates, then pull only nearby threads.
    p.yz = mat2(.606,.796,-.796,.606)*p.yz;
    p.xy = mat2(.974,.226,-.226,.974)*p.xy;
    p.xy -= vec2(.14,.12);
    grid = uv*vec2(240.,32.);
    light = .68 + .13*p.z - .072*p.y + .18*cos(4.*t-.85*time);
  }
  vec2 delta = pointer.xy - p.xy;
  float pull = pointer.z*exp(-.68*dot(delta,delta));
  p.xy += delta*pull*.55;
  p.z += pull*.6;

  gl_Position = vec4(p.xy/vec2(4.15,-3.38), -p.z*.18, 1.);
  if (scene == 1) {
    grid = uv*vec2(1.,72.);
    float shine = .5+.5*cos(1.65*p.x - .82*time + p.z);
    light = (.48 + .42*shine + .22*p.z + .48*pull)
          * smoothstep(0.,.19,min(uv.x,1.-uv.x));
  } else if (scene == 0) {
    light = clamp(light+.32*pull,.18,1.2);
  }
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 grid;
in float light;
uniform float density;
uniform highp int scene;
uniform bool links;
uniform float opacity;
out vec4 color;
${shading}
void main() {
  vec2 width = max(fwidth(grid), vec2(.0001));
  vec2 d = abs(fract(grid+.5)-.5)/width;
  vec2 line = (1.-smoothstep(vec2(0.),vec2(density),d))/(1.+width*.65);
  if (scene >= 2) { color = opacity*shade(); return; }
  if (scene == 1) {
    float glow = exp(-3.8*abs(fract(grid.y+.5)-.5));
    float ink = light*opacity*(.68*line.y + .26*glow + .035);
    color = vec4(vec3(1.,.68+.13*light,.065+.19*light)*ink, ink);
    return;
  }
  float ink = max(line.x,line.y);
  color = opacity*vec4(vec3(.045,.044,.035) + vec3(1.,.77,.075)*light*(ink+.035),1.);
}`;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

export function animate(canvas: HTMLCanvasElement, button: HTMLButtonElement) {
  const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "low-power" });
  if (!gl) return;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = createProgram(gl);
  if (!program) return;
  let stop: (() => void) | undefined;
  let frame = requestAnimationFrame(function complete() {
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      frame = requestAnimationFrame(complete);
      return;
    }
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) stop = render(canvas, button, gl, program);
  });
  return () => {
    cancelAnimationFrame(frame);
    stop?.();
    gl.deleteProgram(program);
  };
}

function render(canvas: HTMLCanvasElement, button: HTMLButtonElement, gl: WebGL2RenderingContext, program: WebGLProgram) {
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const indices = [];
  for (let i = 0; i < 320; i++) {
    for (let j = 0; j < 48; j++) {
      const a = i*49+j;
      indices.push(a,a+1,a+49,a+1,a+50,a+49);
    }
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const land = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, land);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 32, 128, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE,
    Uint8Array.from(atob(landMask), c => c.charCodeAt(0)));
  const pointCounts = [0, 0, 6800, 0, 16800, 14400, 21800, 23040, 0];
  const sceneId = gl.getUniformLocation(program, "scene");
  const links = gl.getUniformLocation(program, "links");
  const aspect = gl.getUniformLocation(program, "aspectCorrection");
  const scaleUniform = gl.getUniformLocation(program, "scale");
  const opacity = gl.getUniformLocation(program, "opacity");
  gl.blendFunc(gl.ONE, gl.ONE);
  let started = performance.now();
  // Keep shader IDs stable while putting the globe first in the playlist.
  const globe = scenes.indexOf("Holographic Globe");
  const playlist = [globe, ...scenes.map((_, id) => id).filter(id => id !== globe)];
  let current = playlist[0], previousScene = current, duration = 0;
  const nextScene = () => playlist[(playlist.indexOf(current) + 1) % playlist.length];
  function select(next: number, seconds: number, start = performance.now()) {
    previousScene = current;
    current = next;
    window.dispatchEvent(new CustomEvent("portfolio-scene", { detail: { name: scenes[next], manual: seconds < 1 } }));
    button.title = scenes[next] + " — Next animation";
    started = start;
    duration = seconds;
  }
  function switchScene() { select(nextScene(), .75); }
  window.dispatchEvent(new CustomEvent("portfolio-scene", { detail: { name: scenes[current], manual: false } }));
  button.title = scenes[current] + " — Next animation";
  button.addEventListener("click", switchScene);
  const time = gl.getUniformLocation(program, "time");
  const pointer = gl.getUniformLocation(program, "pointer");
  const density = gl.getUniformLocation(program, "density");
  let x = 0, y = 0, strength = 0, tx = 0, ty = 0, target = 0;
  let frame = 0, previous = 0, elapsed = 0;
  const hero = canvas.closest("section") ?? canvas;
  function move(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    tx = (event.clientX - rect.left - rect.width/2)*8.3/rect.width;
    ty = (event.clientY - rect.top - rect.height/2)*6.76/rect.height;
    if (Math.abs(tx) > 4.3 || Math.abs(ty) > 3.5) { leave(); return; }
    if (strength < .01) { x = tx; y = ty; }
    target = 1;
  }
  function release(event: PointerEvent) { if (event.pointerType !== "mouse") leave(); }
  function leave() { target = 0; }
  const renderScene = (id: number, weight: number) => {
    if (weight <= 0) return;
    gl.uniform1i(sceneId, id);
    gl.uniform1f(opacity, weight);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (pointCounts[id]) {
      gl.drawArrays(gl.POINTS, 0, pointCounts[id]);
    } else if (id === 3 || id === 8) {
      gl.uniform1i(links, 1);
      gl.drawArrays(gl.LINES, 0, id === 3 ? 96*96*2 : 480*24*2);
      gl.uniform1i(links, 0);
      gl.drawArrays(gl.POINTS, 0, id === 3 ? 96 : 480);
    } else {
      if (id === 0) {
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        if (weight === 1) gl.disable(gl.BLEND);
        else {
          // Only blend the nearest surface into the outgoing scene.
          gl.colorMask(false,false,false,false);
          gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
          gl.colorMask(true,true,true,true);
          gl.depthFunc(gl.EQUAL);
        }
      }
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      gl.depthFunc(gl.LESS);
    }
  };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    if (now - previous < 30) return;
    const dt = Math.min(.08, (now-previous)/1000);
    // Adapt resolution after sustained frame pressure, never during a crossfade.
    if (previous && now-previous < 250 && now-started > duration*1000) {
      interval += now-previous;
      if (++samples === 60) {
        const mean = interval/samples;
        window.dispatchEvent(new CustomEvent("portfolio-scene", { detail: { fps: Math.round(1000/mean) } }));
        const next = mean > 52 ? Math.max(.6,quality-.2) : mean < 38 ? Math.min(1,quality+.1) : quality;
        if (next !== quality) { quality = next; resizeCanvas(); }
        samples = interval = 0;
      }
    }
    previous = now;
    elapsed += dt;
    const ease = 1-Math.exp(-dt*7);
    x += (tx-x)*ease;
    y += (ty-y)*ease;
    strength += (target-strength)*ease;
    gl.uniform1f(time, elapsed);
    gl.uniform3f(pointer, x, y, strength);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Use wall time for scene changes even when off-screen rendering pauses.
    if (now-started >= SCENE_SECONDS*1000) {
      select(nextScene(), FADE_SECONDS, now);
    }
    const progress = duration ? Math.max(0, Math.min(1,(now-started)/(duration*1000))) : 1;
    const fade = progress*progress*(3-2*progress);
    renderScene(previousScene, 1-fade);
    renderScene(current, fade);
    if (!canvas.dataset.ready) canvas.dataset.ready = "true";
  };
  let quality = 1, samples = 0, interval = 0;
  const resizeCanvas = () => {
    const scale = quality*Math.min(1.75,window.devicePixelRatio,1000/Math.max(1,canvas.clientWidth));
    canvas.width = Math.round(canvas.clientWidth*scale);
    canvas.height = Math.round(canvas.clientHeight*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(aspect, 4.15/3.38*canvas.height/Math.max(1,canvas.width));
    gl.uniform1f(scaleUniform, scale*Math.max(.78,Math.min(1,canvas.clientWidth/480)));
    gl.uniform1f(density, .92*scale);
  };
  const resize = new ResizeObserver(resizeCanvas);
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(draw);
  });
  resize.observe(canvas);
  visibility.observe(canvas);
  hero.addEventListener("pointerup", release);
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerdown", move);
  hero.addEventListener("pointerleave", leave);
  hero.addEventListener("pointercancel", leave);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    visibility.disconnect();
    button.removeEventListener("click", switchScene);
    hero.removeEventListener("pointerup", release);
    hero.removeEventListener("pointermove", move);
    hero.removeEventListener("pointerdown", move);
    hero.removeEventListener("pointerleave", leave);
    hero.removeEventListener("pointercancel", leave);
    gl.deleteTexture(land);
    gl.deleteBuffer(buffer);
    delete canvas.dataset.ready;
  };
}
