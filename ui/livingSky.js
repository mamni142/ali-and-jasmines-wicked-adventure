// The four skies behind the talents: a volcano at dusk, a frozen midnight, an obsidian heaven, a storm over standing stones. One small WebGL canvas, one shader per path.
const HEAD = `#version 300 es
precision highp float; uniform sampler2D N, F; uniform vec2 R; uniform float t, px, rad; uniform vec4 nd[9], pop, bx; in vec2 uv; out vec4 o;
float n(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture(N, (i + f + .5) / 128.).r; }
vec4 H(vec2 c){ return texture(N, (floor(c) + .5) / 128.); }
/* four octaves in one look: the sum is worked out once, at the start, by BAKE */
float fb(vec2 p){ return texture(F, p / 16.).r; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float A;
/* a talent was just learned: the picture itself is bent by the ring that runs out from it */
float ripple(inout vec2 q){ if (pop.z > 1.) return 0.; vec2 d = q - vec2(pop.x * A, pop.y); float l = length(d), k = (l - pop.z * .75) * 15., w = exp(-k * k) * (1. - pop.z); q += d / max(l, .01) * w * .035; return w; }
void done(vec3 c, float w, vec3 tint){ c += tint * w * .55; vec2 v = (uv - bx.xy) / bx.zw - .5, Q = R * bx.zw; c *= 1. - dot(v, v) * .75; vec2 e = abs(v) * Q - Q * .5 + rad; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - rad, a = smoothstep(.5, -.5, d); o = vec4(max(c, 0.) * a, a); }
`;
const SKY = [`
void main(){ A = R.x / R.y; vec2 p = vec2(uv.x * A, uv.y), q = p; float w = ripple(q), near = 0., vein = 0.;
  for (int i = 0; i < 9; i++) { vec2 d = p - vec2(nd[i].x * A, nd[i].y); float k = nd[i].z * exp(-dot(d, d) * 46.) * (.8 + .2 * sin(t * 2.1 + float(i) * 1.7)); near += k; }
  float heat = smoothstep(.8, 0., p.y) + near; q += (vec2(n(vec2(p.x * 13., p.y * 11. - t * 1.7)), n(vec2(p.x * 13. + 40., p.y * 11. - t * 1.5))) - .5) * .014 * heat;
  vec3 c = mix(vec3(.23, .05, .025), vec3(.045, .02, .06), smoothstep(.1, .95, q.y));
  float s = fb(q * vec2(3.2, 4.) + vec2(t * .025, -t * .05)), s2 = fb(q * vec2(5., 6.) + vec2(-t * .03, -t * .09) + s * 1.6); c = mix(c, vec3(.33, .085, .03) * (1.2 - q.y), smoothstep(.42, .75, s2) * .6); c *= .65 + s * .7;
  /* the mountain, its open throat, and what runs out of it */
  float hy = .13 + (n(vec2(q.x * 7., 11.)) - .5) * .05, in2 = smoothstep(.004, -.004, q.y - hy);
  c += vec3(1., .3, .06) * exp(-length((q - vec2(A * .52, .4)) * vec2(1.3, 1.)) * 7.) * (.62 + .12 * sin(t * 1.3) + .2 * n(vec2(t * 1.1, 2.)));
  if (q.y < .4 && in2 < 1.) { float m = abs(q.x - A * .52), rise = .52 - m * 1.15 + (fb(q * 9.) - .5) * .09, cone = min(rise, .37 + (n(vec2(q.x * 30., 3.)) - .5) * .02), in1 = smoothstep(.006, -.006, q.y - cone);
  vec3 rock = vec3(.055, .024, .035) * (.6 + fb(q * 14.) * .9) + vec3(.2, .05, .02) * smoothstep(.1, .37, q.y) * .35;
  float r1 = abs(q.x - A * .52 + (n(vec2(q.y * 13., 1.)) - .5) * .13 * (1. - q.y * 1.6)), r2 = abs(q.x - A * .52 - (.37 - q.y) * .38 + (n(vec2(q.y * 17., 8.)) - .5) * .09), r3 = abs(q.x - A * .52 + (.37 - q.y) * .47 + (n(vec2(q.y * 15., 5.)) - .5) * .1), run = min(r1, min(r2 * 1.4, r3 * 1.5)), fl = .6 + .7 * n(vec2(q.x * 22., q.y * 16. + t * .9));
  rock += (vec3(1., .22, .03) * smoothstep(.03, .0, run) * .42 + vec3(1., .62, .2) * smoothstep(.0075, .001, run) * fl) * smoothstep(.05, .16, q.y);
  c = mix(c, rock, in1); }
  /* the field at its foot: black crust drifting on fire */
  if (in2 > 0.) { vec2 g = vec2((q.x - A * .5) / (hy - q.y + .09), 1. / (hy - q.y + .09)) * .55 + vec2(0., t * .03); float cr = abs(fb(g * 2.6) - .47), cr2 = abs(n(g * 5.5 + 3.) - .5);
  vec3 crust = vec3(.05, .02, .025) + vec3(1., .2, .02) * smoothstep(.07, .0, cr) * .75 + vec3(1., .65, .22) * smoothstep(.016, .0, cr) + vec3(.8, .13, .01) * smoothstep(.05, 0., cr2) * .3; c = mix(c, crust, in2); } c += vec3(.7, .16, .03) * exp(-abs(q.y - hy) * 26.) * .4;
  /* molten light seeps out round every talent that is known */
  if (near > .01) vein = smoothstep(.05, .0, abs(fb(p * 11. + vec2(0., t * .04)) - .47)); near = near / (1. + near * .6); c += vec3(.62, .13, .025) * near * .5 + vec3(1., .5, .14) * vein * min(near, 1.) * .8;
  for (int k = 0; k < 4; k++) { float f = float(k), sc = 7. + f * 4.6; vec2 e = q * sc; e.y -= t * (.42 + .16 * f) * (1.4 - f * .12) * 1.6; e.x += sin(e.y * 1.1 + f * 2. + t * .4) * .32; vec2 i = floor(e), u = e - i - .5; vec4 r = H(i + f * 19.); float d = length((u - (r.xy - .5) * .6) * vec2(1., .8)), on = step(.7, r.z), tw = .55 + .45 * sin(t * (3. + r.w * 7.) + r.x * 40.); c += on * tw * (vec3(1., .75, .38) * smoothstep(.075, .015, d) * 1.2 + vec3(1., .3, .05) * exp(-d * d * 34.) * .42) * smoothstep(1.05, .5, p.y); }
  c *= .86; done(c, w, vec3(1., .5, .15)); }`, `
float spikes(vec2 q, float s, float hgt, float sd, out float f){ float x = q.x * s + sd, i = floor(x), best = -1.; f = 0.; for (float k = -1.; k < 2.; k++) { vec4 r = H(vec2(i + k, sd * 7. + 3.)); float cx = i + k + .5 + (r.x - .5) * .5, h = hgt * (.35 + r.y), wd = .34 + r.z * .3, lean = (r.w - .5) * .5, u = (x - cx - lean * q.y / hgt * .6) / wd, e = h * (1. - abs(u) * .9 - max(0., abs(u) - .72) * 5.) - q.y; if (e > best) { best = e; f = u < (r.w - .5) * .5 ? .95 : .35; f += smoothstep(.012, .0, abs(u - (r.w - .5) * .5) * .1) * .5; f *= .55 + .6 * q.y / h; } } return best; }
void main(){ A = R.x / R.y; vec2 p = vec2(uv.x * A, uv.y), q = p; float w = ripple(q), near = 0., rime = 0.;
  for (int i = 0; i < 9; i++) { vec2 d = p - vec2(nd[i].x * A, nd[i].y); float l = length(d), k = nd[i].z; if (k * exp(-l * l * 48.) < .003) continue; near += k * exp(-l * l * 48.); if (l > .14 || l < .03) continue; vec2 e = d / max(l, .001); float r1 = n(e * 11. + float(i) * 7.), r2 = n(e * 34. + float(i) * 3.), len = .062 + .05 * r1 * r1 + .02 * r2, u = clamp((l - .04) / (len - .04), 0., 1.); rime += k * (1. - u) * smoothstep(.03, .045, l) * (.35 + .9 * smoothstep(.45, .8, r2)) * (.6 + .6 * n(p * 120.)); }
  /* panes of ice between us and the sky: each face shows it a little displaced */
  vec2 g = q * 3.4, gi = floor(g), gf = g - gi; float d1 = 9., d2 = 9.; vec2 id = vec2(0.); for (float y = -1.; y < 2.; y++) for (float x = -1.; x < 2.; x++) { vec4 r = H(gi + vec2(x, y) + 40.); vec2 e = vec2(x, y) + r.xy * .9 - gf; float l = dot(e, e); if (l < d1) { d2 = d1; d1 = l; id = r.zw; } else d2 = min(d2, l); } float edge = sqrt(d2) - sqrt(d1), pane = smoothstep(.22, .5, length(uv - .5)); vec2 s = q + (id - .5) * .05 * pane;
  vec3 c = mix(vec3(.028, .11, .19), vec3(.022, .026, .11), smoothstep(0., .8, s.y));
  for (int k = 0; k < 3; k++) { float f = float(k), x = s.x * (1.5 + f * .4), yy = .62 + f * .12 + (n(vec2(x * 1.7 + f * 9., t * .05)) - .5) * .32 + sin(x * 3. + t * .11 + f * 2.) * .035, u = s.y - yy, ray = .45 + .9 * n(vec2(x * 17. + n(vec2(x * 5., t * .1)) * 4., t * .16 + f)) * n(vec2(x * 41., t * .1 + f * 3.)) * 1.7, k1 = smoothstep(-.015, .02, u) * exp(-max(u, 0.) * 6.5); c += mix(vec3(.1, .95, .72), vec3(.36, .3, 1.), clamp(u * 4.2, 0., 1.)) * k1 * ray * (.4 - f * .09); }
  { vec2 e = s * 34.; vec4 r = H(e); float d = length(e - floor(e) - .5 - (r.xy - .5) * .5); c += vec3(.75, .9, 1.) * step(.9, r.z) * smoothstep(.15, .02, d) * (.45 + .45 * sin(t * (1. + r.w * 3.) + r.x * 30.)) * smoothstep(.35, .7, s.y); }
  float f1, f2, e2 = spikes(s, 7., .3, 2.3, f2), e1 = spikes(s, 4.6, .19, 5.7, f1); c = mix(c, vec3(.03, .13, .24) + vec3(.1, .3, .44) * f2 * .55, smoothstep(0., .006, e2)); c += vec3(.4, .85, 1.) * smoothstep(.008, .0, abs(e2)) * .28;
  float mist = fb(vec2(q.x * 2.4 + t * .04, q.y * 5. - t * .012)); c = mix(c, vec3(.2, .44, .58), smoothstep(.3, .0, q.y + (mist - .5) * .3) * .55); c = mix(c, vec3(.035, .17, .3) + vec3(.2, .5, .66) * f1 * .7, smoothstep(0., .005, e1)); c += vec3(.75, 1., 1.) * smoothstep(.007, .0, abs(e1)) * .5;
  float sweep = pow(.5 + .5 * sin(id.x * 30. + t * .8 + id.y * 9.), 14.); c += (vec3(.5, .9, 1.) * smoothstep(.05, .0, edge) * .26 + vec3(.45, .85, 1.) * sweep * .13) * pane;
  c += vec3(.1, .46, .66) * near * .26 + vec3(.62, .95, 1.) * rime * .55;
  for (int k = 0; k < 4; k++) { float f = float(k), sc = 15. - f * 3.4; vec2 e = p * sc; e.y += t * (.55 + f * .16); e.x += sin(e.y * .7 + f * 3. + t * .25) * .5 + t * .1; vec2 i = floor(e), u = e - i - .5; vec4 r = H(i + f * 23.); u -= (r.xy - .5) * .5; float d = length(u); if (r.z < (k < 2 ? .68 : .86)) continue; if (k < 2) c += vec3(.8, .95, 1.) * smoothstep(.11, .02, d) * (.3 + f * .18); else { u *= rot(t * (r.w - .5) * 1.6 + r.x * 6.); float an = atan(u.y, u.x), a6 = abs(mod(an, 1.0472) - .5236), y = d * sin(.5236 - a6), x = d * cos(.5236 - a6), sz = .11 + r.w * .09, fl = smoothstep(.02, .004, y) * step(x, sz); fl += smoothstep(.016, .003, abs(y - (x - sz * .5) * .8)) * step(sz * .5, x) * step(x, sz * .82) + smoothstep(.016, .003, abs(y - (x - sz * .22) * .8)) * step(sz * .22, x) * step(x, sz * .5); c += vec3(.8, .97, 1.) * (min(fl, 1.) * (.12 + .26 * r.x) + exp(-d * d * 60.) * .07); } }
  done(c, w, vec3(.5, .95, 1.)); }`, `
const vec2 P[13] = vec2[13](vec2(-.23, .3), vec2(-.1, .36), vec2(.03, .27), vec2(.2, .33), vec2(.29, .17), vec2(.12, .1), vec2(-.05, .06), vec2(-.25, .08), vec2(-.32, -.12), vec2(-.12, -.19), vec2(.08, -.13), vec2(.26, -.22), vec2(.05, -.36));
const ivec2 L[14] = ivec2[14](ivec2(0, 1), ivec2(1, 2), ivec2(2, 3), ivec2(3, 4), ivec2(4, 5), ivec2(5, 2), ivec2(5, 6), ivec2(6, 7), ivec2(7, 8), ivec2(8, 9), ivec2(9, 6), ivec2(9, 10), ivec2(10, 11), ivec2(11, 12));
void main(){ A = R.x / R.y; vec2 p = vec2(uv.x * A, uv.y), q = p; float w = ripple(q), near = 0., orb = 0.;
  for (int i = 0; i < 9; i++) { vec2 d = p - vec2(nd[i].x * A, nd[i].y); float l = length(d), k = nd[i].z; if (k * exp(-l * l * 46.) < .003) continue; near += k * exp(-l * l * 46.); q -= d * k * exp(-l * l * 90.) * .3; for (float j = 0.; j < 2.; j++) { float a = t * (.7 + j * .35) + float(i) * 1.3 + j * 3.; vec2 e = d * rot(.5) ; e.y *= 2.1; if (l < .24) orb += k * exp(-dot(e - vec2(cos(a), sin(a)) * .088, e - vec2(cos(a), sin(a)) * .088) * 14000.); orb += k * smoothstep(.0035, .0, abs(length(e) - .088)) * .16; } }
  vec2 z = q - vec2(A * .5, .52); float l = length(z), an = atan(z.y, z.x) + log(l + .06) * 1.25 - t * .035; vec2 sp = vec2(cos(an), sin(an)) * l; float a = fb(sp * 4.2 + 9.), b = fb(sp * 8.5 + a * 1.8 + vec2(t * .02, 0.)), arm = .5 + .5 * cos(an * 2.);
  vec3 c = mix(vec3(.05, .02, .1), vec3(.012, .006, .028), smoothstep(0., .62, l)); c += mix(vec3(.3, .05, .56), vec3(.85, .16, .58), smoothstep(.45, .75, b)) * smoothstep(.36, .8, a * .6 + b * .4 + arm * .14 - l * .22) * .85 * (.4 + b); c += vec3(1., .72, .36) * pow(max(b * a, 0.), 4.) * 2.4 * arm; c += vec3(.55, .28, 1.) * exp(-l * 9.) * .3; c *= 1. - smoothstep(.52, .74, fb(sp * 6. + 31.)) * .5;
  for (int k = 0; k < 3; k++) { float f = float(k), sc = 34. - f * 11.; vec2 e = (q - vec2(A * .5, .52)) * rot(t * (.006 + f * .004)) * sc + 50.; vec2 i = floor(e), u = e - i - .5; vec4 r = H(i + f * 17.); u -= (r.xy - .5) * .6; float d = length(u), tw = .35 + .65 * pow(.5 + .5 * sin(t * (1. + r.w * 3.4) + r.x * 50.), 2.), on = step(.8 - f * .02, r.z); vec3 hue = mix(vec3(.72, .78, 1.), vec3(1., .82, .55), step(.6, r.y)); c += on * tw * hue * (smoothstep(.1 + f * .02, .0, d) * (.5 + f * .35) + (k == 2 ? (smoothstep(.02, .0, abs(u.x)) + smoothstep(.02, .0, abs(u.y))) * smoothstep(.36, .0, d) * .4 : 0.)); }
  /* the old astrolabe: figures drawn between the stars, and two graduated rings turning against each other */
  float ln = 9., st = 0.; vec2 y = z * rot(t * .028) * 1.02; for (int i = 0; i < 14; i++) ln = min(ln, seg(y, P[L[i].x], P[L[i].y])); for (int i = 0; i < 13; i++) { vec2 e = y - P[i]; float d = dot(e, e); st += .0000085 / (d + .0000085) * (.7 + .3 * sin(t * 1.4 + float(i) * 2.3)) + exp(-d * 1500.) * .13 + (smoothstep(.0016, .0, abs(e.x)) + smoothstep(.0016, .0, abs(e.y))) * smoothstep(.026, .0, sqrt(d)) * .5; }
  float dash = .55 + .45 * n(y * 40. + t * .3); c += vec3(.82, .68, 1.) * (smoothstep(px * 1.3, 0., ln) * .5 * dash + exp(-ln * 150.) * .1) + vec3(1., .93, .8) * st;
  float r1 = abs(l - .43), a1 = atan(z.y, z.x) + t * .02, r2 = abs(l - .4), a2 = atan(z.y, z.x) - t * .035; c += vec3(1., .78, .42) * (smoothstep(px * 1.2, 0., r1) * .34 + smoothstep(px * 1.2, 0., r2) * .16 + step(abs(l - .4185), .0065) * smoothstep(.24, .1, abs(fract(a1 * 60. / 6.2832) - .5)) * .13 + step(abs(l - .387), .01) * smoothstep(.12, .04, abs(fract(a2 * 12. / 6.2832) - .5)) * .3);
  c += vec3(.62, .22, .95) * near * .32 + vec3(1., .88, .72) * min(orb, 1.);
  for (int k = 0; k < 2; k++) { float f = float(k), sc = 8. + f * 5.; vec2 e = p * sc; e.y -= t * (.12 + f * .05); e.x += sin(e.y + t * .3 + f * 4.) * .4; vec2 i = floor(e), u = e - i - .5; vec4 r = H(i + 70. + f * 9.); float d = length(u - (r.xy - .5) * .6); c += step(.74, r.z) * (.5 + .5 * sin(t * 2. + r.w * 40.)) * mix(vec3(.9, .5, 1.), vec3(1., .8, .45), step(.5, r.w)) * (smoothstep(.05, .01, d) * .9 + exp(-d * d * 50.) * .2); }
  done(c, w, vec3(1., .6, 1.)); }`, `
/* one stroke from the cloud to the crag: its line wanders in three sizes, and it only lives a moment */
float bolt(vec2 q, float x, float y0, float y1, float sd, out float core){ core = 0.; if (q.y < y0 || q.y > y1) return 0.; float k = (y1 - q.y) / (y1 - y0), X = x + (n(vec2(q.y * 7., sd)) - .5) * .2 * k + (n(vec2(q.y * 23., sd + 5.)) - .5) * .07 + (n(vec2(q.y * 71., sd + 9.)) - .5) * .022, d = abs(q.x - X); core = smoothstep(.0045, .0008, d) * (.55 + .45 * k); return exp(-d * 34.) * .5; }
void main(){ A = R.x / R.y; vec2 p = vec2(uv.x * A, uv.y), q = p; float w = ripple(q), near = 0., arc = 0.;
  for (int i = 0; i < 9; i++) { vec2 d = p - vec2(nd[i].x * A, nd[i].y); float l = length(d), k = nd[i].z; if (k * exp(-l * l * 46.) < .003) continue; near += k * exp(-l * l * 46.); if (l > .15 || l < .04) continue; vec2 e = d / l; float beat = floor(t * 9. + float(i) * 1.7), r1 = .078 + (n(e * 5. + beat * 3.1) - .5) * .05 + (n(e * 19. + beat * 7.7) - .5) * .02; arc += k * smoothstep(.0045, .0006, abs(l - r1)) * smoothstep(.5, .72, n(e * 2.6 + beat * 1.3 + float(i) * 9.)); }
  /* two strokes take turns; each lights the clouds it came from */
  float s0 = t * .31, s1 = t * .23 + .5, i0 = floor(s0), i1 = floor(s1), f0 = fract(s0), f1 = fract(s1), x0 = A * (.08 + .84 * H(vec2(i0, 3.)).x), x1 = A * (.08 + .84 * H(vec2(i1, 9.)).y), on0 = exp(-f0 * 17.) * (.65 + .35 * step(.5, fract(f0 * 34.))), on1 = exp(-f1 * 20.) * (.65 + .35 * step(.5, fract(f1 * 41.)));
  vec3 c = mix(vec3(.085, .1, .19), vec3(.022, .026, .062), smoothstep(.12, .95, q.y));
  float a = fb(q * vec2(1.7, 3.) + vec2(t * .02, 0.)), b = fb(q * vec2(3.4, 6.2) + vec2(t * .038, -t * .006) + a * 1.7), hang = smoothstep(.34, .66, b * .62 + a * .5 + (q.y - .62) * .55), under = fb(q * vec2(3.4, 6.2) + vec2(t * .038, .22 - t * .006) + a * 1.7) - b;
  vec3 cl = mix(vec3(.045, .05, .1), vec3(.2, .23, .38), smoothstep(.3, .8, b)) + vec3(.34, .4, .6) * max(-under, 0.) * 1.1; cl += vec3(.55, .7, 1.) * (on0 * exp(-abs(q.x - x0) * 3.6) + on1 * exp(-abs(q.x - x1) * 3.6)) * (.25 + b) * 1.15; c = mix(c, cl, hang * smoothstep(.2, .52, q.y));
  float k0, k1, g0 = bolt(q, x0, .2, .74, i0 * 3.7, k0), g1 = bolt(q, x1, .17, .7, i1 * 5.3 + 40., k1); c += (vec3(.35, .55, 1.) * g0 + vec3(.92, .97, 1.) * k0) * on0 * 1.5 + (vec3(.45, .45, 1.) * g1 + vec3(.95, .95, 1.) * k1) * on1 * 1.5;
  /* crags behind, standing stones in front, wet on the side the light comes from */
  float far = .19 + (fb(vec2(q.x * 2.1, 3.)) - .5) * .34 + (n(vec2(q.x * 21., 5.)) - .5) * .022, m1 = smoothstep(.004, -.004, q.y - far); vec3 rk = mix(vec3(.05, .06, .11), vec3(.09, .11, .19), fb(q * vec2(9., 4.))) + vec3(.3, .42, .7) * (on0 + on1) * .16; c = mix(c, rk, m1); c += vec3(.4, .55, .9) * smoothstep(.006, .0, abs(q.y - far)) * (.12 + on0 * .5 + on1 * .5);
  float ground = .085 + (n(vec2(q.x * 5., 21.)) - .5) * .05, st = 0., lit = 0., rune = 0.; for (float k = 0.; k < 2.; k++) { float sc = 3.1 + k * 1.7, x = q.x * sc + k * 11., i = floor(x); vec4 r = H(vec2(i, 31. + k)); if (r.z < .35) continue; float lean = (r.w - .5) * .16, u = (x - i - .5 - (r.x - .5) * .3) / sc - lean * (q.y - ground), hw = .022 + r.y * .016, top = ground + .09 + r.x * .1 - abs(u) * .5 + (n(vec2(q.x * 60., i)) - .5) * .012, e = min(hw * (1.1 - (q.y - ground) * 1.6) - abs(u) + (n(q * 48.) - .5) * .006, top - q.y); float in0 = smoothstep(.0, .003, e); st = max(st, in0); lit = max(lit, in0 * (smoothstep(.007, .001, e) * .8 + .18)); vec2 y = vec2(u, q.y - ground - .055) * 90.; rune = max(rune, in0 * smoothstep(.34, .1, abs(max(abs(y.x) + abs(y.y) * .62, 0.) - 1.35)) * (.5 + .5 * sin(t * 1.3 + r.y * 20.))); }
  float gr = smoothstep(.004, -.004, q.y - ground); c = mix(c, vec3(.04, .05, .09) + vec3(.07, .09, .14) * fb(q * 13.), max(st, gr)); c += vec3(.3, .42, .72) * lit * st * (.5 + on0 + on1) + vec3(.3, .62, 1.) * rune * .8; c += vec3(.24, .32, .5) * exp(-max(q.y - ground, 0.) * 13.) * (.12 + .2 * fb(vec2(q.x * 2. - t * .05, q.y * 5.)));
  /* rain, slanting, in three depths */
  for (int k = 0; k < 3; k++) { float f = float(k), sc = 58. - f * 17.; vec2 e = vec2((p.x + p.y * .2) * sc, p.y * (3.6 - f * .7) + t * (4.6 + f * 1.3)); float i = floor(e.x); e.y += H(vec2(i, 50. + f)).x * 9.; vec4 r = H(vec2(i, floor(e.y) + f * 13.)); float u = fract(e.x) - .5, v = fract(e.y); c += vec3(.55, .68, .95) * step(.66, r.z) * smoothstep(.13, .02, abs(u)) * smoothstep(0., .1, v) * smoothstep(.55, .12, v) * (.09 + f * .05) * (1. + (on0 + on1) * 2.); }
  c += vec3(.12, .26, .75) * near * .3 + vec3(.8, .92, 1.) * min(arc, 1.) * .9; done(c, w, vec3(.55, .75, 1.)); }`];
const BAKE = `#version 300 es
precision highp float; uniform sampler2D N; in vec2 uv; out vec4 o;
float h(vec2 i, float m){ return texelFetch(N, ivec2(mod(i, m)), 0).r; }
float n(vec2 p, float m){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i, m), h(i + vec2(1., 0.), m), f.x), mix(h(i + vec2(0., 1.), m), h(i + 1., m), f.x), f.y); }
void main(){ vec2 p = uv * 16.; o = vec4(n(p, 16.) * .5 + n(p * 2. + 7.3, 32.) * .27 + n(p * 4. + 3.1, 64.) * .15 + n(p * 8. + 1.7, 128.) * .08); }`;
const VERT = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

export class LivingSky {
  constructor(canvas) {
    this.c = canvas; this.t = 40; this.pop = [0, 1, 2].map(() => ({ x: 0, y: 0, t: 9 })); this.lit = [0, 1, 2].map(() => new Float32Array(36)); this.want = [0, 1, 2].map(() => new Float32Array(9)); this.boxes = [];
  }
  /** A picture of its own needs its own graphics engine: started when there is time for it, and the driver compiles beside us. */
  async open() {
    if (this.gl || this.opening) return this.ok; this.opening = true; const canvas = this.c, g = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return false; // without it the painted CSS backdrop stays
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; }); canvas.addEventListener('webglcontextrestored', () => this.build()); await this.build(); return this.ok;
  }
  async build() {
    const g = this.gl, par = g.getExtension('KHR_parallel_shader_compile'), sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
    const made = SKY.map(src => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); const f = sh(g.FRAGMENT_SHADER, HEAD + src); g.attachShader(p, f); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); return [p, f]; }); if (par) for (let i = 0; i < 200 && made.some(([p]) => !g.getProgramParameter(p, par.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 30));
    this.P = made.map(([p, f]) => { if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.error('Talent sky: ' + g.getShaderInfoLog(f) + g.getProgramInfoLog(p)); return null; } return { p, u: Object.fromEntries(['N', 'F', 'R', 't', 'px', 'rad', 'nd', 'pop', 'bx'].map(k => [k, g.getUniformLocation(p, k)])) }; });
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const d = new Uint8Array(128 * 128 * 4); let s = 7; for (let i = 0; i < d.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; d[i] = (s ^ s >>> 13) >>> 0 & 255; } g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 128, 128, 0, g.RGBA, g.UNSIGNED_BYTE, d); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT]]) g.texParameteri(g.TEXTURE_2D, k, v);
    const S = 1024, T = g.createTexture(), fbo = g.createFramebuffer(), fine = g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'), bake = g.createProgram(); g.attachShader(bake, sh(g.VERTEX_SHADER, VERT)); g.attachShader(bake, sh(g.FRAGMENT_SHADER, BAKE)); g.bindAttribLocation(bake, 0, 'a'); g.linkProgram(bake);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, T); g.texStorage2D(g.TEXTURE_2D, 1, fine ? g.RGBA16F : g.RGBA8, S, S); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT]]) g.texParameteri(g.TEXTURE_2D, k, v);
    g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, fbo); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T, 0); g.viewport(0, 0, S, S); g.useProgram(bake); g.uniform1i(g.getUniformLocation(bake, 'N'), 0); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(fbo); g.bindTexture(g.TEXTURE_2D, T);
    for (const P of this.P) if (P) { g.useProgram(P.p); g.uniform1i(P.u.N, 0); g.uniform1i(P.u.F, 1); }
    this.ok = this.P.every(Boolean);
  }
  /** Which land lies behind the windows: 0 the volcano, 1 the frozen night, 2 the obsidian heaven, 3 the storm. */
  land(k) { this.kind = k; this.t = 40; for (const L of this.lit) L.fill(0); }
  /** boxes: the three windows in CSS pixels inside a field of w by h; spots: nine talents each, 0..1 from the top left. */
  layout(w, h, boxes, spots) { this.w = w; this.h = h; this.boxes = boxes; this.spots = spots; const k = this.k = Math.min(1.25, devicePixelRatio || 1); this.c.width = Math.round(w * k); this.c.height = Math.round(h * k); this.c.style.width = w + 'px'; this.c.style.height = h + 'px'; }
  ring(p, x, y) { this.pop[p] = { x, y: 1 - y, t: 0 }; }
  draw(dt, seen = () => true) {
    const g = this.gl; if (!g || !this.ok || !this.boxes.length) return; this.t += dt; const k = this.k; g.disable(g.BLEND);
    this.boxes.forEach((b, i) => {
      const row = this.boxes.length > 1 && Math.abs(this.boxes[1].y - b.y) < 9, B0 = row ? this.boxes[0] : b, B9 = row ? this.boxes.at(-1) : b, wide = B9.x + B9.w - B0.x, u0 = (b.x - B0.x) / wide, uw = b.w / wide, L = this.lit[i], P = this.P[this.kind || 0], q = this.pop[i]; /* side by side they look out on one and the same land */ q.t += dt * 1.15; for (let j = 0; j < 9; j++) { L[j * 4] = u0 + this.spots[i][j][0] * uw; L[j * 4 + 1] = 1 - this.spots[i][j][1]; L[j * 4 + 2] += (this.want[i][j] - L[j * 4 + 2]) * Math.min(1, dt * 4); } if (!seen(i)) return;
      const x = Math.round(b.x * k), y = Math.round(b.y * k), w = Math.round(b.w * k), h = Math.round(b.h * k); const X = Math.round(B0.x * k), W = Math.round(wide * k); g.enable(g.SCISSOR_TEST); g.scissor(x, this.c.height - y - h, w, h); g.viewport(X, this.c.height - y - h, W, h); g.useProgram(P.p); g.uniform2f(P.u.R, W, h); g.uniform4f(P.u.bx, u0, 0, uw, 1); g.uniform1f(P.u.t, this.t); g.uniform1f(P.u.px, 1.5 / h); g.uniform1f(P.u.rad, 10 * k); g.uniform4fv(P.u.nd, L); g.uniform4f(P.u.pop, u0 + q.x * uw, q.y, q.t, 0); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.SCISSOR_TEST);
    });
  }
}
