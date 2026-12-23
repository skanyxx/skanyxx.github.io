// `light` makes the version for phones: fewer octaves of noise, and stars that take their brightness from the soft light
// already drawn instead of working out the dust once more for each star.
// All positions are page pixels until the last line of a vertex shader. "v" is the place across the river
// (0 in the middle, 1 at the bank), "a" the distance along it.

const common = light => `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uCourse, uNoise;
uniform vec2 uView, uCourseEnds;
uniform float uScroll, uDrift, uTime, uRatio;
uniform vec4 uQuiet[8];
uniform vec4 uShade[6]; /* an icon inside the river: x, y on the screen, reach, strength */

vec4 course(float y, int row) {
  float f = clamp((y - uCourseEnds.x) / (uCourseEnds.y - uCourseEnds.x), 0., 1.) * 1022.999;
  int i = int(f);
  return mix(texelFetch(uCourse, ivec2(i, row), 0), texelFetch(uCourse, ivec2(i + 1, row), 0), fract(f));
}
vec2 along(float y) {
  return normalize(vec2(course(y + 14., 0).x - course(y - 14., 0).x, 28.));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return textureLod(uNoise, (i + f + .5) / 256., 0.).r;
}
float fbm(vec2 p) {
  float sum = 0., gain = .5;
  mat2 turn = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < ${light ? 3 : 5}; i++) { sum += gain * noise(p); p = turn * p * 2.03 + 19.1; gain *= .5; }
  return sum / ${light ? '.875' : '.97'};
}

/* The band itself: x = light from stars too faint to see one by one, y = dust in front of it, z = how close to the core. */
vec3 band(float a, float v, float halfWidth) {
  vec2 p = vec2(v * halfWidth, a - uDrift) / 210.;
  float bend = fbm(p * .75 + 31.) - .5;
  float w = v + bend * 1.15;
  float clouds = smoothstep(.28, .78, fbm(p * 1.25 + 7.));
  float body = exp(-w * w * 1.5);
  float core = exp(-w * w * 6.5);
  float light = body * (.16 + .5 * clouds) + core * (.22 + .85 * clouds * clouds);

  float lane = w - (fbm(vec2(p.y * .62, 3.7)) - .5) * 1.5;
  float rift = exp(-lane * lane * 26.) * smoothstep(.36, .62, fbm(vec2(p.y * .5, 11.3)));
  float ridge = 1. - abs(2. * fbm(vec2(p.x * 1.9, p.y * 1.15) + 53.) - 1.);
  float threads = smoothstep(.8, .985, ridge) * exp(-w * w * 1.8);
  float knots = smoothstep(.56, .78, fbm(p * 2.6 + 90.)) * exp(-w * w * 3.);
  return vec3(light, min(1.5, rift * 1.35 + threads * .85 + knots * .6), core);
}

/* Behind words the sky is thicker with dust: soft, without an edge. x = the soft light, y = single stars (none at all
   inside the words, where one would read as a full stop). */
vec2 quiet(vec2 screen) {
  float open = 1.;
  float ragged = (noise(screen / 90. + 3.) - .5) * 90.;
  for (int i = 0; i < 8; i++) {
    vec4 box = uQuiet[i];
    vec2 d = max(max(box.xy - screen, screen - box.zw), 0.);
    if (box.z > box.x) open = min(open, smoothstep(${light ? '46., 150.' : '46., 236.'}, length(d) + ragged));
  }
  float shade = 1.;
  for (int i = 0; i < 6; i++) {
    vec2 d = (screen - uShade[i].xy) / max(uShade[i].z, 1.);
    shade *= 1. - uShade[i].w * exp(-dot(d, d) * 1.6);
  }
  return vec2(mix(.1, 1., open), open) * shade;
}
`;

export const FULLSCREEN = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;

export const nebula = light => `${common(light)}
uniform vec2 uTarget;
out vec4 colour;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uTarget.y - gl_FragCoord.y) / uTarget * uView;
  vec2 page = vec2(screen.x, screen.y + uScroll);

  /* Nearest point of the river's middle, in two steps. */
  float y = page.y;
  for (int i = 0; i < ${light ? 2 : 3}; i++) {
    vec2 t = along(y);
    vec2 away = page - vec2(course(y, 0).x, y);
    y += dot(away, t) * t.y;
  }
  vec4 here = course(y, 0);
  vec2 t = along(y);
  float across = dot(page - vec2(here.x, y), vec2(t.y, -t.x));
  float v = across / here.y;
  float ending = smoothstep(uCourseEnds.y + 10., uCourseEnds.y - 260., page.y);

  vec3 sky = vec3(.014, .017, .025) + vec3(.012, .016, .03) * fbm(page / 520. + 4.);
  vec3 light = vec3(0.);
  if (abs(v) < 4.) {
    vec3 b = band(here.w, v, here.y);
    vec4 tint = course(y, 1);
    vec3 cool = vec3(.40, .52, .86), warm = vec3(1., .83, .62);
    float heat = clamp(b.z * 1.15 * here.z, 0., 1.);
    vec3 hue = mix(cool, warm, heat);
    float glint = smoothstep(.56, .8, fbm(vec2(across, here.w - uDrift) / 330. + 70.));
    hue = mix(hue, vec3(.72, .95, .30), glint * .3);
    hue = mix(hue, tint.rgb, tint.a * .42);
    vec3 through = exp(-b.y * vec3(1.35, 1.75, 2.3));
    light = hue * b.x * through * here.z * .74;
    light += hue * exp(-v * v * .55) * .035 * here.z;
  }
  vec3 total = sky + light * ending * quiet(screen).x;
  total = 1. - exp(-total * 1.25);
  colour = vec4(total + (grain(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

export const COPY = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uTarget;
out vec4 colour;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { colour = vec4(texture(uImage, gl_FragCoord.xy / uTarget).rgb + (grain(gl_FragCoord.xy) - .5) / 170., 1.); }`;

const PLACE = `
void place(vec2 page, float size) {
  vec2 screen = vec2(page.x, page.y - uScroll);
  gl_Position = vec4(screen / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = size * uRatio;
}`;

export const stars = light => `${common(light)}
uniform sampler2D uImage;
in vec4 aPlace; /* along, across, brightness, hue */
in vec4 aKind;  /* depth, twinkle, chance, 1 = in the river, 0 = in the open sky */
out vec3 vColour;
out float vBig;
${PLACE}
const float PAD = ${light ? '170.' : '420.'};

vec3 starlight(float hue) {
  if (hue < .34) return mix(vec3(.62, .75, 1.), vec3(.84, .90, 1.), hue / .34);
  if (hue < .72) return mix(vec3(.90, .94, 1.), vec3(1., .95, .87), (hue - .34) / .38);
  if (hue < .955) return mix(vec3(1., .90, .74), vec3(1., .72, .48), (hue - .72) / .235);
  return vec3(.80, .98, .32);
}

void main() {
  bool inRiver = aKind.w > .5;
  float near = aKind.x;
  float pace = inRiver ? mix(.74, 1.22, near) : mix(.18, .5, near);
  float span = uView.y + 2. * PAD;
  float flow = uDrift * (inRiver ? mix(.75, 2.1, near) : .12);
  float row = mod(aPlace.x * span - uScroll * pace + flow, span) - PAD;
  float y = row + uScroll;

  float flux = .085 * pow(aPlace.z, -.62);
  vec3 hue = starlight(aPlace.w);
  vec2 page;
  float shine;

  if (inRiver) {
    vec4 here = course(y, 0);
    vec2 t = along(y);
    page = vec2(here.x, y) + vec2(t.y, -t.x) * aPlace.y * here.y;
    ${light ? `
    vec3 soft = textureLod(uImage, vec2(page.x, uView.y - row) / uView, 0.).rgb;
    float seen = max(0., -log(1. - min(.98, max(soft.r, soft.b))) * 1.08 - .035);
    shine = (.06 + 2.7 * seen) / max(.55, t.y);` : `
    vec3 b = band(here.w, aPlace.y, here.y);
    float through = exp(-b.y * 1.9 * (1. - .55 * near));
    shine = (.10 + 1.55 * b.x) * through * here.z / max(.55, t.y);`}
    shine *= smoothstep(uCourseEnds.y, uCourseEnds.y - 60., y) * step(uCourseEnds.x, y);
    vec4 tint = course(y, 1);
    hue = mix(hue, tint.rgb * 1.15, tint.a * step(aKind.z, .62) * .85);
    ${light ? '' : 'hue = mix(hue, hue * vec3(1., .82, .62), clamp(b.y * .7, 0., 1.));'}
  } else {
    page = vec2(aPlace.y * uView.x, y);
    shine = .55;
  }

  flux *= shine * quiet(vec2(page.x, page.y - uScroll)).y;
  float twinkle = 1. + .28 * sin(uTime * (.6 + 2.2 * aKind.y) + aKind.y * 60.) * step(.4, aKind.z);
  float size = 1.05 + 1.35 * sqrt(flux);
  vBig = smoothstep(2.3, 3.7, size);
  size = min(size * (1. + 3.4 * vBig), 24.);
  vColour = hue * min(flux * 1.75 * twinkle, 1.05);
  place(page, size * mix(1., 1.35, near * near));
}`;

export const STAR_LIGHT = `#version 300 es
precision highp float;
in vec3 vColour;
in float vBig;
out vec4 colour;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float d = dot(p, p);
  if (d > 1.) discard;
  float disc = 1. - smoothstep(.15, 1., d);
  float r = sqrt(d);
  float glow = exp(-d * 60.) * 1.9 + exp(-r * 7.5) * .5 * (1. - r);
  float haze = exp(-d * 3.2) * (1. - d);
  colour = vec4(vColour * (vBig > 1.5 ? haze : mix(disc, glow, vBig)), 1.);
}`;

/* Shared by the icons and the mark: brightness and size of one star, from its chance and how near the outline it is. */
const SHINE = `
const float HAZE = 2.;
vec2 starSize(float chance, float outline) { /* light, size */
  float flux = (.16 + .30 * outline) * pow(max(chance, .002), -.52);
  return vec2(min(flux * 1.75, 1.35), 1.05 + 1.0 * sqrt(flux));
}
`;

export const icon = light => `${common(light)}
in vec4 aShape; /* x, y in the icon (-.5 to .5), outline, chance */
in vec4 aLuck;  /* three chances, kind: 0 = the stream that brings the icon, 1 = a star, 2 = soft haze */
uniform vec2 uHold;      /* where the icon arrives, page pixels */
uniform float uEdge;     /* x outside the screen where it comes from */
uniform float uProgress; /* screens scrolled since it appeared */
uniform float uCarry;    /* page pixels it is carried down per screen */
uniform float uSize;
uniform vec3 uTint;
out vec3 vColour;
out float vBig;
${PLACE}${SHINE}

/* Like quiet(), without the dust that gathers round the icon itself. */
float quietAround(vec2 page) {
  vec2 screen = vec2(page.x, page.y - uScroll);
  float open = 1.;
  for (int i = 0; i < 8; i++) {
    vec4 box = uQuiet[i];
    vec2 d = max(max(box.xy - screen, screen - box.zw), 0.);
    if (box.z > box.x) open = min(open, smoothstep(2., 90., length(d)));
  }
  return open;
}

vec2 inRiver(float y, float across) {
  vec2 t = along(y);
  return vec2(course(y, 0).x, y) + vec2(t.y, -t.x) * across;
}

void main() {
  float p = uProgress;
  float middleY = uHold.y + uCarry * p;
  float side = sign(uEdge - uHold.x);
  float arrive = 1. - pow(1. - clamp(p / .34, 0., 1.), 3.);
  float bank = course(middleY, 0).x;
  float nudge = smoothstep(.30, .85, p) * .45;
  vec2 middle = vec2(mix(mix(uEdge, uHold.x, arrive), bank, nudge), middleY - (1. - arrive) * 130.);
  vec3 hue = mix(uTint, vec3(1.), .55 * aLuck.x * aLuck.x * aLuck.x);
  float light, size;
  vec2 page;

  if (aLuck.w < .5) {
    float s = fract(aShape.w + uDrift * .0009);
    float bend = s * s * (3. - 2. * s);
    page = vec2(mix(uEdge, bank, bend), middleY - 150. + 330. * s + 26. * sin(s * 9. + uHold.y));
    page += (vec2(noise(vec2(aLuck.x * 50., s * 6.)), noise(vec2(aLuck.y * 50., s * 6. + 20.))) - .5) * mix(34., 120., s);
    light = smoothstep(0., .3, p) * (1. - smoothstep(.7, 1.15, p)) * smoothstep(0., .12, s) * (1. - smoothstep(.86, 1., s));
    vec2 star = starSize(aLuck.z, .3);
    light *= star.x;
    size = star.y;
  } else {
    float lead = clamp(.5 - aShape.x * side, 0., 1.);
    float leaves = .40 + .22 * (1. - lead) + .10 * aLuck.y;
    if (aLuck.z < .13) leaves = .22 + .34 * aLuck.y + .1 * (1. - lead);
    float gone = smoothstep(leaves, leaves + .34, p);

    /* Before: a shape that hangs together loosely, looser on the side of the river. */
    vec2 loose = vec2(noise(aLuck.xy * 90.), noise(aLuck.yx * 90. + 5.)) - .5;
    float slack = 170. * (1. - arrive) + 3. + 70. * lead * pow(aLuck.x, 7.);
    vec2 formed = middle + aShape.xy * uSize + loose * slack;

    /* After: the same shape lying in the current, drawn out by it, then lost in it. */
    float stretch = 1. + 1.5 * smoothstep(.75, 1.5, p);
    float lost = smoothstep(.92, 1.62, p + .34 * (aLuck.y - .5));
    float y = middleY + .04 * uCarry + aShape.y * uSize * .92 * stretch + lost * (aLuck.x - .25) * 560.;
    float bankWidth = course(y, 0).y;
    float across = aShape.x * uSize * .8 / sqrt(stretch);
    across = mix(across, (aLuck.x + aLuck.z - 1.) * bankWidth * 1.1, lost * lost);
    vec2 carried = inRiver(y, across) + loose * (5. + 60. * lost);
    page = mix(formed, carried, gone);
    page += (vec2(noise(page / 80. + 2.), noise(page / 80. + 40.)) - .5) * 80. * sin(3.1416 * gone) * (.3 + aLuck.x);

    float seen = smoothstep(0., .22, p) * (1. - smoothstep(1.2, 1.75, p + .3 * (aLuck.z - .5)));
    if (aLuck.w > 1.5) {
      light = .05 * seen * (1. - .6 * lost);
      size = 74.;
      hue = uTint;
    } else {
      vec2 star = starSize(aShape.w, aShape.z);
      light = star.x * seen * (1. + .3 * sin(uTime * (.8 + 2. * aLuck.y) + aLuck.x * 60.));
      size = star.y;
    }
  }
  vBig = aLuck.w > 1.5 ? HAZE : smoothstep(2.05, 2.9, size);
  if (aLuck.w < 1.5) size *= 1. + 2.8 * vBig;
  vColour = hue * light * quietAround(page);
  place(page, size);
}`;

export const mark = light => `${common(light)}
in vec4 aShape; /* x, y in the mark, outline, chance */
in vec4 aLuck;  /* place along the S (0 at the river, 1 at the far end), two chances, kind: 1 = a star, 2 = soft haze */
uniform vec2 uMark;
uniform float uProgress, uSize;
out vec3 vColour;
out float vBig;
${PLACE}${SHINE}

void main() {
  float p = uProgress;
  float starts = .60 * (1. - aLuck.x) + .10 * aLuck.y;
  float home = smoothstep(starts, starts + .28, p);
  vec2 loose = vec2(noise(aLuck.yz * 90.), noise(aLuck.zy * 90. + 5.)) - .5;
  vec2 formed = uMark + aShape.xy * uSize + loose * (3. + 46. * pow(aLuck.z, 9.));

  float y = uCourseEnds.y - (1. - home) * (200. + 900. * aLuck.y);
  vec4 here = course(y, 0);
  vec2 t = along(y);
  vec2 upstream = vec2(here.x, y) + vec2(t.y, -t.x) * (aLuck.y + aLuck.z - 1.) * here.y;
  vec2 page = mix(upstream, formed, smoothstep(.55, 1., home));

  float wave = pow(.5 + .5 * sin(6.2832 * (aLuck.x * 1.2 - uTime * .14)), 6.);
  vec2 star = starSize(aShape.w, aShape.z);
  vec3 lime = vec3(.80, .98, .30);
  vec3 hue = mix(lime, vec3(1., 1., .93), clamp(.6 * pow(aLuck.y, 3.) + .45 * wave, 0., 1.));
  float light = star.x * (1. + .8 * wave) * smoothstep(0., .15, home);
  float size = star.y;
  vBig = smoothstep(2.05, 2.9, size);
  size *= 1. + 2.8 * vBig;
  if (aLuck.w > 1.5) { vBig = HAZE; size = 92.; hue = lime; light = .05 * home * (1. + .7 * wave); }
  vColour = hue * light;
  place(page, size);
}`;
