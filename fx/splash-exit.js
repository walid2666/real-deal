/* Real Deal: how the opening screen disappears (Walid, 2026-12-27).
   Six ways, a different one each time: paper, water, whirlpool, curtains, price tag, gold.
   The opening screen is turned into one picture, drawn on a see-through canvas over the app,
   and WebGL makes it go. If anything is missing or slow, run() answers false and the page
   uses its plain fade, so the app always opens. */
(() => {
  "use strict";
  const HERE = (document.currentScript && document.currentScript.src || "fx/splash-exit.js").replace(/[^/]*$/, "");
  const WAIT = 900;                    // longest wait for the picture after the button is pressed
  const STYLES = [
    { name: "paper", end: 1.5 }, { name: "water", end: 1.65 }, { name: "whirl", end: 1.5 },
    { name: "curtain", end: 1.7 }, { name: "tag", end: 1.6 }, { name: "gold", end: 1.6 }
  ];

  const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; v.y = 1.-v.y; gl_Position = vec4(p,0.,1.); }`;
  /* every function answers a premultiplied colour: alpha 0 shows the app underneath */
  const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D uSplash;
uniform float uTime, uEnd, uStyle, uTall;

vec3 pic(vec2 q){ return texture2D(uSplash, clamp(vec2(q.x, q.y/uTall),0.,1.)).rgb; }
vec4 shade(float a){ return vec4(0.,0.,0.,clamp(a,0.,1.)); }
float onPage(vec2 q){ return step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,uTall); }
float ease(float k){ k = clamp(k,0.,1.); return k*k*(3.-2.*k); }
float noise(vec2 q){
  vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
  vec4 n = fract(sin(vec4(dot(i,vec2(127.1,311.7)), dot(i+vec2(1.,0.),vec2(127.1,311.7)),
                          dot(i+vec2(0.,1.),vec2(127.1,311.7)), dot(i+1.,vec2(127.1,311.7))))*43758.5453);
  return mix(mix(n.x,n.y,f.x), mix(n.z,n.w,f.x), f.y);
}

/* a sheet of paper peeled from its bottom corner */
vec4 paperBack(vec2 at, float angle){
  return vec4(mix(vec3(.95,.93,.89), pic(at), .13)*(.52+.48*smoothstep(1.3,2.8,angle)), 1.);
}
vec4 paper(vec2 q){
  vec2 d = normalize(vec2(-1.,-1.25)), corner = vec2(1.,uTall);
  float k = clamp(uTime/uEnd,0.,1.), R = .13+.05*k;
  float full = dot(-corner,d), a = (full+R+.03)*mix(k,k*k,.45), s = dot(q-corner,d);
  if (s < a-R) return shade(.55*exp(-(a-R-s)*9.)*(1.-k*k));
  if (s < a) {
    float th = asin(clamp((a-s)/R,0.,1.)), over = 3.14159-th;
    vec2 top = q+d*(a-over*R-s), under = q+d*(a-th*R-s);
    if (onPage(top) > .5) return paperBack(top, over);
    if (onPage(under) > .5) return vec4(pic(under)*(1.-.45*th/1.57), 1.);
    return shade(.38);
  }
  vec2 flap = q+d*(a-3.14159*R-(s-a)-s);
  if (onPage(flap) > .5) return paperBack(flap, 3.14159);
  return vec4(pic(q)*(1.-.5*exp(-(s-a)*8.)*smoothstep(0.,.1,k)), 1.);
}
/* a drop falls on the screen; the app comes up inside the rings */
vec4 water(vec2 q){
  vec2 away = q-vec2(.5,.52*uTall);
  float dist = length(away), t = uTime; vec2 dir = away/max(dist,.0001);
  float lead = t*1.45, rim = max(0.,t-.22)*1.05; rim *= .55+rim*.75;
  float calm = 1.-smoothstep(uEnd*.62,uEnd,t), up = smoothstep(.22,.37,t);
  float x = dist-lead, near = exp(-abs(x)*5.)*step(x,.12);
  float y = dist-rim, close = exp(-abs(y)*7.)*up;
  float slope = (cos(x*46.)*near*.6 + cos(y*30.)*close)*calm;
  vec2 bent = q + dir*(sin(x*46.)*near*.022 + sin(y*30.)*close*.045)*calm;
  float wob = (noise(vec2(atan(away.y,away.x)*2.5+9.,t*3.))-.5)*.05;
  float open = smoothstep(.012,-.012, y+wob)*step(.22,t);
  float light = dot(dir, vec2(-.507,-.862))*slope, dim = max(0.,-light)*.35;
  vec4 col = vec4(pic(clamp(bent,vec2(.001),vec2(.999,uTall-.001)))*(1.-dim)*(1.-open), 1.-open+open*dim);
  col.rgb += vec3(.75,.92,1.)*max(0.,light)*.42*mix(1.,.6,open);
  col.rgb += vec3(.8,.95,1.)*exp(-abs(y+wob)*70.)*.45*calm*step(.22,t) + exp(-dist*30.)*exp(-t*9.)*.9;
  return col;
}
/* the picture twists and is swallowed by the middle of the screen */
vec4 whirl(vec2 q){
  vec2 c = vec2(.5,.5*uTall), away = q-c;
  float k = clamp(uTime/uEnd,0.,1.), dist = length(away), pull = pow(k,2.1), size = max(.0001,1.-pull);
  float turn = pull*(3.2+5.5*exp(-dist*2.6)) + ease(k*1.6)*.9*exp(-dist*5.);
  vec2 p = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*away/size*(1.+pull*1.4*dist);
  float gap = length(max(abs(p)-vec2(.5,.5*uTall),0.))*size;
  if (onPage(p+c) < .5) return shade(1.-(.30+.70*ease(k*1.15-.12))*(1.-.6*exp(-gap*16.)*(1.-k)));
  float arm = .5+.5*sin(atan(away.y,away.x)*3.+dist*16.+turn*3.);
  return vec4(pic(p+c)*(1.-.45*pull*arm)*(1.-.25*pull), 1.);
}
/* a pair of stage curtains */
vec4 curtain(){
  float left = step(v.x,.5), x = left > .5 ? v.x : 1.-v.x;
  float k = uTime/uEnd, o = ease((k-.14-.13*v.y*v.y)/.73);
  float edge = .5*(1.-o*1.06)+sin(v.y*5.+uTime*7.)*.012*sin(o*3.14159);
  if (x > edge) return shade(1.-(.45+.55*smoothstep(0.,.9,o))*(1.-.6*exp((edge-x)*16.)*(1.-o)));
  float fold = smoothstep(0.,.16,k)*(.35+.65*o);
  float m = x/max(edge,.0001)*.5, ph = m*56.5486+sin(v.y*3.)*.5;
  float mx = clamp(m+sin(ph)*.012*fold,0.,.5), lit = .5+.5*cos(ph);
  vec3 col = pic(vec2(left > .5 ? mx : 1.-mx, clamp(v.y-abs(sin(ph*.5))*.006*fold,0.,1.)*uTall));
  col = col*mix(1.,.38+.78*lit,fold) + vec3(1.,.95,.88)*pow(lit,7.)*.10*fold;
  return vec4(col*(1.-.35*exp((x-edge)*60.)*fold), 1.);
}
/* a window in the shape of the app's price tag opens, and we fly through it */
float tagShape(vec2 p){                       /* below 0 inside; units of the 64-wide logo */
  vec2 w = p+33.;
  float body = max(max(14.-w.x,14.-w.y), max((w.x+w.y-83.3)*.7071, abs(w.x-w.y)*.7071-12.2));
  return max(body, 3.6-length(w-22.));
}
vec4 tag(vec2 q){
  vec2 c = vec2(.5,.5*uTall), away = q-c;
  float k = uTime/uEnd, pop = clamp(k/.34,0.,1.), fly = clamp((k-.46)/.54,0.,1.);
  float size = .0115*(1.-exp(-6.5*pop)*cos(pop*9.))*(1.+38.*pow(fly,3.2));
  float turn = (1.-pop)*(1.-pop)*-1.6 + fly*fly*.35;
  float e = tagShape(mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*away/max(size,.00001))*size;
  float rim = .016*(1.+3.*fly);
  if (e < 0.) return shade(.45*exp(e*14.)*(1.-fly));
  if (e < rim) return vec4(mix(vec3(1.,.72,.25), vec3(1.,.56,.06), e/rim), 1.);
  float glow = exp((rim-e)*11.);
  return vec4(pic(c+away/(1.+.55*pow(fly,2.2)))*(1.-.42*pop*(1.-glow*.3)) + vec3(1.,.55,.10)*glow*.40*pop, 1.);
}
/* a gold light sweeps down; behind it the picture has turned into sparks */
vec4 gold(vec2 q){
  float slope = v.x*.35+v.y, front = mix(-.22,1.80,uTime/uEnd);
  float e = front-slope+(noise(q*9.)*.6+noise(q*34.)*.4-.5)*.20, ahead = slope-front;
  vec4 col = e > 0. ? vec4(0.) : vec4(pic(q),1.);
  vec3 g = vec3(1.,.70,.22);
  col.rgb += vec3(1.,.86,.55)*exp(-pow((ahead-.10)/.055,2.))*.34;
  col.rgb += g*exp(-abs(e)*26.)*1.1 + vec3(1.,.95,.75)*exp(-abs(e)*110.);
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 p = q; p.y += uTime*(.10+.07*n); p.x += sin(uTime*3.+n*2.+q.y*5.)*.02;
    p = p*(7.+n*6.)+n*17.3;
    vec2 id = floor(p), at = vec2(noise(id*7.1+n), noise(id*5.3+40.))*.7+.15;
    float len = length(fract(p)-at), age = front-slope+noise(id*3.7+9.)*.12;
    float live = smoothstep(-.02,.03,age)*(1.-smoothstep(.15,.45,age))*step(.42,noise(id*11.7+3.));
    col.rgb += (g*exp(-len*11.)*.9 + vec3(1.,.93,.7)*smoothstep(.13,.04,len))*live*(.55+.45*sin(uTime*34.+noise(id*2.3)*60.));
  }
  return col;
}
void main(){
  vec2 q = vec2(v.x, v.y*uTall);
  if (uTime <= 0.) gl_FragColor = vec4(pic(q),1.);
  else if (uTime >= uEnd) gl_FragColor = vec4(0.);
  else if (uStyle < .5) gl_FragColor = paper(q);
  else if (uStyle < 1.5) gl_FragColor = water(q);
  else if (uStyle < 2.5) gl_FragColor = whirl(q);
  else if (uStyle < 3.5) gl_FragColor = curtain();
  else if (uStyle < 4.5) gl_FragColor = tag(q);
  else gl_FragColor = gold(q);
}`;

  /* ---------- the picture of the opening screen ---------- */
  const files = new Map();             // address -> promise of a data address
  const asData = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  const viaImage = (src) => new Promise((ok, no) => {
    const i = new Image(); i.onerror = no;
    i.onload = () => { try { const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); ok(c.toDataURL("image/png")); } catch (e) { no(e); } };
    i.src = src;
  });
  const data = (src) => {
    if (!src || src.startsWith("data:")) return Promise.resolve(src);
    if (!files.has(src)) {
      const p = fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.blob(); }).then(asData).catch(() => viaImage(src));
      p.catch(() => files.delete(src)); files.set(src, p);
    }
    return files.get(src);
  };
  let fontCss = null;
  const fonts = () => fontCss || (fontCss = fetch(HERE + "splash-fonts.css").then((r) => { if (!r.ok) throw new Error("fonts"); return r.text(); }).catch((e) => { fontCss = null; throw e; }));

  /* copy the screen exactly as it stands now: moving things are frozen where they are */
  async function photograph(sp) {
    const W = sp.clientWidth, H = sp.clientHeight, jobs = [], from = [sp, ...sp.querySelectorAll("*")];
    const copy = sp.cloneNode(true), to = [copy, ...copy.querySelectorAll("*")];
    from.forEach((el, i) => {
      const c = to[i];
      if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") return;
      const s = getComputedStyle(el);
      for (const k of ["opacity", "visibility", "transform", "translate", "rotate", "scale", "line-height"]) c.style.setProperty(k, s.getPropertyValue(k), "important");
      if (s.display !== "inline" && s.display !== "contents") for (const k of ["width", "height"]) if (/px$/.test(s[k])) for (const m of ["", "min-", "max-"]) c.style.setProperty(m + k, s[k], "important");
      if (el.tagName === "IMG") jobs.push(data(el.currentSrc || el.src).then((d) => c.setAttribute("src", d)));
      const mask = el.style.getPropertyValue("--m").match(/url\(["']?(.*?)["']?\)/);
      if (mask) jobs.push(data(new URL(mask[1], document.baseURI).href).then((d) => c.style.setProperty("--m", 'url("' + d + '")')));
    });
    const own = getComputedStyle(sp), body = getComputedStyle(document.body);
    for (const [k, val] of [["position", "absolute"], ["inset", "0"], ["width", W + "px"], ["height", H + "px"], ["padding", own.padding], ["box-sizing", "border-box"]]) copy.style.setProperty(k, val, "important");
    const css = [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    const [faces] = await Promise.all([fonts(), ...jobs]);
    const box = document.createElement("div");
    box.setAttribute("dir", document.documentElement.dir || "rtl"); box.setAttribute("lang", document.documentElement.lang || "ar");
    box.style.cssText = "position:relative;overflow:hidden;width:" + W + "px;height:" + H + "px;font:" + body.font + ";color:" + body.color;
    const st = document.createElement("style");
    st.textContent = faces + "\n" + css + "\n*,*::before,*::after{animation:none!important;transition:none!important}";
    box.append(st, copy);
    const xml = new XMLSerializer().serializeToString(box).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
    const pic = new Image();
    pic.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + "</foreignObject></svg>");
    await pic.decode();
    const d = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement("canvas");
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    const c2 = cv.getContext("2d", { willReadFrequently: true });
    c2.drawImage(pic, 0, 0, cv.width, cv.height);
    /* an empty or unreadable picture must never replace the screen */
    const mid = c2.getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data;
    if (mid[3] < 250) throw new Error("empty picture");
    cv.W = W; cv.H = H;
    return cv;
  }

  /* ---------- drawing ---------- */
  let gpu = null;
  function engine() {
    if (gpu && !gpu.gl.isContextLost()) return gpu;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:101;pointer-events:none;display:block";
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error("no webgl");
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("shader");
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, val] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[val]);
    const u = (n) => gl.getUniformLocation(prog, n), U = { t: u("uTime"), e: u("uEnd"), s: u("uStyle"), h: u("uTall") };
    return (gpu = {
      gl, canvas,
      load(pic) {
        canvas.width = pic.width; canvas.height = pic.height; gl.viewport(0, 0, pic.width, pic.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
        gl.uniform1f(U.h, pic.height / pic.width);
        if (gl.getError()) throw new Error("texture");
      },
      draw(i, t) { gl.uniform1f(U.s, i); gl.uniform1f(U.e, STYLES[i].end); gl.uniform1f(U.t, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    });
  }

  /* a shuffled deck, so none comes back before all six have been seen */
  function next() {
    const n = STYLES.length, mix = () => { const d = STYLES.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
    let s = null; try { s = JSON.parse(localStorage.getItem("deals:spExit")); } catch (e) { /* no storage */ }
    if (!s || !Array.isArray(s.d) || s.d.length !== n || new Set(s.d).size !== n || !s.d.every((x) => STYLES[x])) s = { d: mix(), p: 0 };
    if (!(s.p < n)) { const last = s.d[n - 1]; s = { d: mix(), p: 0 }; if (s.d[0] === last) s.d.reverse(); }
    const pick = s.d[s.p]; s.p++;
    try { localStorage.setItem("deals:spExit", JSON.stringify(s)); } catch (e) { /* no storage */ }
    return pick;
  }

  const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ready = null;                    // { sp, pic } once the screen has settled

  /* do the slow parts while the screen is standing */
  function prepare(sp) {
    if (!sp || calm()) return;
    ready = null;
    fonts().catch(() => {});
    setTimeout(() => { try { engine(); } catch (e) { /* run() will say no */ } }, 900);
    const t0 = Date.now();
    const look = () => {
      if (!sp.isConnected || sp.exiting) return;
      if (sp.classList.contains("hold") && Date.now() - t0 < 12000) return void setTimeout(look, 300);
      setTimeout(() => {               // the falling shop tiles need a moment to leave
        if (!sp.isConnected || sp.exiting) return;
        photograph(sp).then((pic) => { ready = { sp, pic }; }).catch(() => {});
      }, 1700);
    };
    look();
  }

  /* answers true when the screen has gone, false when the page should fade it itself */
  async function run(sp, force) {
    if (sp.exiting) return true;
    sp.exiting = true;
    if (calm()) return false;
    let late = false;
    const limit = new Promise((_, no) => setTimeout(() => { late = true; no(new Error("slow")); }, WAIT));
    try {
      const e = engine();
      const have = ready && ready.sp === sp && ready.pic.W === sp.clientWidth && ready.pic.H === sp.clientHeight;
      const pic = have ? ready.pic : await Promise.race([photograph(sp), limit]);
      limit.catch(() => {}); ready = null;
      if (late || !sp.isConnected) return false;
      const i = force === undefined ? next() : force, end = STYLES[i].end;
      e.load(pic); e.draw(i, 0);
      document.body.append(e.canvas);
      await new Promise((ok) => {
        let start = 0;
        const stop = setTimeout(ok, end * 1000 + 1500);   // never stay longer, even if frames stop
        const frame = (now) => {
          if (!start) { start = now; sp.style.display = "none"; }
          const t = (now - start) / 1000;
          e.draw(i, Math.max(.0001, t));
          if (t >= end) { clearTimeout(stop); ok(); } else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
      e.canvas.remove();
      return true;
    } catch (err) {
      limit.catch(() => {});
      if (gpu) gpu.canvas.remove();
      sp.style.display = "";
      return false;
    }
  }

  window.SplashExit = { prepare, run, photograph, engine, STYLES };
  prepare(document.getElementById("splash"));
})();
