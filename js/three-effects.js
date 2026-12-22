/**
 * M-Physio Care – rustige three.js-effecten
 *
 *  .fx-silk (hero):    een zijden lint dat traag diagonaal achter de foto waait
 *  .fx-rain (contact): de praktijk wazig in de regen, met druppels op de lens
 *
 * - three.js wordt pas geladen als een effect in beeld komt
 * - de animatie pauzeert buiten beeld
 * - bij "minder beweging" (prefers-reduced-motion) één stilstaand beeld
 * - zonder WebGL gebeurt er niets: de hero blijft zoals ze was, contact houdt de wazige foto
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvases = [...document.querySelectorAll('canvas.fx-silk, canvas.fx-rain')];

function webglAvailable() {
    try {
        const c = document.createElement('canvas');
        return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) {
        return false;
    }
}

if (canvases.length && webglAvailable()) {
    const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            io.unobserve(entry.target);
            start(entry.target);
        });
    }, { rootMargin: '200px' });
    canvases.forEach((c) => io.observe(c));
}

async function start(canvas) {
    try {
        const THREE = await import('/js/vendor/three.module.min.js'); // eigen kopie (r186), geen extern script
        if (canvas.classList.contains('fx-rain')) await rain(THREE, canvas);
        else silk(THREE, canvas);
    } catch (e) {
        canvas.remove(); // effect mag nooit de pagina breken
    }
}

/* ---------- Gedeeld: renderer, formaat, lus die pauzeert buiten beeld ---------- */
function setup(THREE, canvas, { fov = 30, pos = [0, 0, 10], target = [0, 0, 0], maxDpr = 1.75, antialias = true } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.set(...pos);
    camera.lookAt(...target);

    let draw = null;
    function resize() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        if (draw) draw(); // setSize wist het canvas: stilstaand beeld opnieuw tekenen
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    function run(update) {
        const timer = new THREE.Timer();
        timer.connect(document);
        const frame = () => {
            timer.update();
            update(timer.getElapsed(), Math.min(timer.getDelta(), 1 / 20));
            renderer.render(scene, camera);
        };
        if (reduced) {
            draw = () => { update(4, 1 / 60); renderer.render(scene, camera); };
            draw();
            return;
        }
        new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(canvas);
    }
    canvas.classList.add('is-ready');
    return { renderer, scene, camera, run };
}

/* ---------- 1. Zijden lint: één strook stof die diagonaal waait, plooien en glans in de shader ---------- */
function silk(THREE, canvas) {
    const { scene, run } = setup(THREE, canvas, { fov: 32, pos: [0, 0, 10], target: [0, 0, 0] });
    const small = window.innerWidth < 768;
    const geo = new THREE.PlaneGeometry(22, 2.3, small ? 160 : 320, small ? 20 : 40);
    const uniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        // parelwit: ivoor op de toppen, parelmoer in het midden, warmgrijs in de plooien
        uCream: { value: new THREE.Color('#FFFDF9') },
        uPeach: { value: new THREE.Color('#EEE6DE') },
        uRose: { value: new THREE.Color('#BDB2A8') },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
            uniform float uTime; uniform vec2 uMouse;
            varying vec3 vPos; varying vec2 vUv; varying float vFold;
            void main() {
                vUv = uv;
                float t = uTime * 0.28;
                float x = position.x, y = position.y;
                // plooien die langs de stof lopen
                float fold = sin(x * 1.1 - t * 2.0 + y * 0.6) * 0.32 + sin(x * 2.6 + t * 1.3) * 0.08;
                // de stof draait om zijn lengteas en golft als geheel
                float twist = sin(x * 0.22 + t * 0.8) * 1.05;
                float c = cos(twist), s = sin(twist);
                vec3 p = vec3(x, y * c - fold * s, y * s + fold * c);
                p.y += sin(x * 0.28 + t) * 0.9;
                p.z += sin(x * 0.18 - t * 0.6) * 0.8;
                // de muis duwt de stof zachtjes weg
                float d = distance(p.xy, uMouse * vec2(9.0, 4.0));
                p.z -= exp(-d * d * 0.25) * 0.6;
                vFold = fold;
                vPos = (modelMatrix * vec4(p, 1.0)).xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uCream, uPeach, uRose;
            varying vec3 vPos; varying vec2 vUv; varying float vFold;
            void main() {
                vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
                if (!gl_FrontFacing) n = -n;
                vec3 L = normalize(vec3(-0.4, 0.65, 0.65));
                float diffuse = abs(dot(n, L));
                vec3 V = normalize(cameraPosition - vPos);
                float spec = pow(max(dot(reflect(-L, n), V), 0.0), 28.0);      // satijnglans
                float rim = pow(1.0 - abs(dot(n, V)), 2.0);                     // lichte rand in de plooien
                vec3 col = mix(uRose, uPeach, smoothstep(0.1, 0.6, diffuse));
                col = mix(col, uCream, smoothstep(0.55, 1.0, diffuse));
                col += spec * 0.55 + rim * 0.12;
                // alleen de uiteinden lopen weg; de lange randen blijven scherp zoals bij echte stof
                float ends = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
                gl_FragColor = vec4(col, 0.88 * ends);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    });
    const ribbon = new THREE.Mesh(geo, mat);
    ribbon.rotation.z = 0.32;                  // diagonaal: van linksonder naar rechtsboven
    ribbon.position.set(small ? 0 : 2.6, small ? -1.6 : -0.9, 0);
    scene.add(ribbon);

    const target = new THREE.Vector2();
    window.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        target.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    }, { passive: true });

    run((time) => {
        uniforms.uTime.value = time;
        uniforms.uMouse.value.lerp(target, 0.05);
    });
}

/* ---------- 2. Regen op de lens: vallende regen achter het glas, druppels die inslaan en naar beneden glijden ---------- */
async function rain(THREE, canvas) {
    // eerst de foto, dan pas tekenen (anders is het eerste beeld zwart)
    const photo = await new THREE.TextureLoader().loadAsync('/img/praktijk-hoek.jpg');
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.minFilter = THREE.LinearMipmapLinearFilter;

    const { scene, run } = setup(THREE, canvas, { maxDpr: 1, antialias: false }); // wazig beeld: lage resolutie volstaat
    const SLIDERS = 9, UNIT = 900; // 1 eenheid = 900 css-pixels, zodat druppels op elk scherm even groot zijn
    const sliders = Array.from({ length: SLIDERS }, () => new THREE.Vector4(-9, -9, 0.01, -9)); // x, y, straal, top van het spoor
    const panels = [new THREE.Vector4(), new THREE.Vector4()];                                   // links, onder, rechts, boven (css-pixels)
    const panelEls = [...canvas.parentElement.querySelectorAll('.contact-info, .contact-form')];
    const uniforms = {
        uImage: { value: photo },
        uImgAspect: { value: photo.image.width / photo.image.height },
        uSize: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uSliders: { value: sliders },
        uPanels: { value: panels },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms,
        depthTest: false,
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
            uniform sampler2D uImage; uniform float uImgAspect, uTime; uniform vec2 uSize;
            uniform vec4 uSliders[${SLIDERS}]; uniform vec4 uPanels[2];
            varying vec2 vUv;

            float hash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }

            // foto vult het vlak (zoals object-fit: cover), met de verlichte deur in beeld
            vec2 cover(vec2 uv) {
                float s = uSize.x / uSize.y / uImgAspect;
                vec2 o = uv - 0.5;
                if (s > 1.0) { o.y /= s; float half_ = 0.5 / s; return o + vec2(0.5, clamp(0.42, half_, 1.0 - half_)); }
                o.x *= s; return o + 0.5;
            }

            // vallende regen, onscherp achter het glas: elke kolom heeft een eigen tempo
            float streaks(vec2 px, float w, float cell, float len, float speed, float thick, float seed) {
                px.x += px.y * 0.09;
                float id = floor(px.x / w), h = hash(vec2(id, seed));
                float y = px.y + uTime * speed * (0.85 + 0.3 * h) + h * 4000.0;
                float k = hash(vec2(id + seed, floor(y / cell)));
                if (k > 0.6) return 0.0;
                float fx = abs(fract(px.x / w) - 0.25 - 0.5 * fract(k * 57.0)) * w, fy = mod(y, cell);
                return smoothstep(thick, 0.0, fx) * smoothstep(0.0, len * 0.2, fy) * smoothstep(len, len * 0.3, fy);
            }

            // een druppel: onregelmatige omtrek (bol), met de hoogte van het water als helling (n)
            void put(vec2 d, float r, float s, vec2 stretch, float ripple, inout vec4 drop, inout float shade) {
                vec2 q = d * vec2(1.0, d.y > 0.0 ? stretch.x : stretch.y);
                float len = length(q);
                if (len > r * 1.5) return;
                vec2 e = q / max(len, 1e-5);
                float a = s * 6.283, b = s * 39.7;
                float l = len / r / (1.0 + ripple * ((e.x * e.x - e.y * e.y) * cos(a) + 2.0 * e.x * e.y * sin(a)
                        + 0.6 * ((4.0 * e.x * e.x - 3.0) * e.x * cos(b) + (3.0 - 4.0 * e.y * e.y) * e.y * sin(b))));
                float m = smoothstep(1.0, 1.0 - clamp(1.6 / (r * ${UNIT.toFixed(1)}), 0.05, 0.5), l);
                shade = max(shade, smoothstep(1.32, 0.95, l) * clamp(0.35 - e.y, 0.0, 1.0));  // zacht schaduwtje eronder
                if (m > drop.w) drop = vec4(e * min(l, 1.0), r, m);
            }

            // druppels op het glas: slaan in, blijven liggen, verdampen, en vallen daarna ergens anders
            void drops(vec2 p, float cell, float seed, float density, float life, float small, float extra, inout vec4 drop, inout float shade) {
                vec2 g = p / cell, id = floor(g), f = fract(g) - 0.5;
                float n = uTime / life + hash(id + seed) * 7.0, age = fract(n), turn = mod(floor(n), 50.0) * 0.73;
                if (hash(id + seed + turn) > density) return;
                float h = hash(id + seed + 5.3 + turn), r = small + extra * h * h;
                vec2 c = (vec2(hash(id + seed + 1.7 + turn), hash(id + seed + 3.1 + turn)) - 0.5) * 2.0 * (0.46 - r * 1.15);
                float sec = age * life;
                r *= smoothstep(0.0, 0.09, sec) * (1.0 + 0.22 * exp(-sec * 8.0)) * (1.0 - 0.25 * age) * smoothstep(1.0, 0.9, age);
                if (r < 0.01) return;
                put((f - c) * cell, r * cell, fract(h * 17.0 + turn), vec2(0.86, 1.06), 0.08, drop, shade);
            }

            // water loopt nooit kaarsrecht
            float wander(float y, float i) { return sin(y * 17.0 + i * 2.1) * 0.0042 + sin(y * 43.0 + i * 5.0) * 0.0016; }

            void main() {
                vec2 px = vUv * uSize, p = px / ${UNIT.toFixed(1)}, uv = cover(vUv);
                vec3 warm = vec3(1.0, 0.93, 0.89);

                // achter de panelen: alleen de wazige foto, zodat de tekst rustig blijft (en het scheelt rekenwerk)
                for (int i = 0; i < 2; i++) {
                    vec4 b = uPanels[i];
                    if (px.x > b.x && px.y > b.y && px.x < b.z && px.y < b.w) {
                        gl_FragColor = vec4(mix(textureLod(uImage, uv, 5.0).rgb, warm, 0.12), 1.0);
                        #include <colorspace_fragment>
                        return;
                    }
                }

                vec4 drop = vec4(0.0); float shade = 0.0, clear = 0.0;           // drop: helling, straal, dekking
                drops(p, 0.03, 1.0, 0.13, 12.0, 0.1, 0.2, drop, shade);       // enkele kleine druppels
                drops(p, 0.085, 11.0, 0.16, 20.0, 0.14, 0.16, drop, shade);   // en een paar grotere

                // glijdende druppels met een helder spoor erachter
                for (int i = 0; i < ${SLIDERS}; i++) {
                    vec4 s = uSliders[i]; float k = float(i), x = s.x + wander(p.y, k), side = abs(p.x - x);
                    if (side > s.z * 2.2) continue;
                    float trail = step(s.y, p.y) * smoothstep(s.w, s.w - 0.16, p.y);
                    float width = s.z * mix(0.78, 0.34, clamp((p.y - s.y) / 0.16, 0.0, 1.0));
                    float wet = smoothstep(width, width * 0.55, side) * trail;
                    if (wet > 0.0) drop.w *= 1.0 - wet;                          // het spoor veegt de kleine druppels weg
                    clear = max(clear, wet);
                    float row = floor(p.y * 62.0);                               // druppeltjes die in het spoor achterblijven
                    if (hash(vec2(row, k)) > 0.66 && trail > 0.0) {
                        float ry = (row + 0.5) / 62.0;
                        put(p - vec2(s.x + wander(ry, k) + (hash(vec2(row, 9.0 + k)) - 0.5) * s.z * 0.5, ry), s.z * (0.14 + 0.2 * hash(vec2(row, 4.0 + k))) * trail, hash(vec2(row, k + 2.0)), vec2(0.85, 1.05), 0.08, drop, shade);
                    }
                    put(p - vec2(s.x + wander(s.y, k), s.y), s.z, 0.25, vec2(0.6, 1.08), 0.03, drop, shade);
                }

                vec3 back = textureLod(uImage, uv, mix(4.2, 1.8, clear)).rgb;
                float fall = streaks(px, 13.0, 230.0, 70.0, 1000.0, 1.6, 1.0) * 0.45
                           + streaks(px, 34.0, 380.0, 130.0, 1400.0, 2.6, 2.0) * 0.5
                           + streaks(px, 90.0, 700.0, 230.0, 1900.0, 5.0, 3.0) * 0.32;
                back += fall * 0.6 * (0.12 + dot(back, vec3(0.3, 0.55, 0.15)) * 0.7);
                back *= 1.0 - 0.22 * shade * (1.0 - drop.w);

                // binnenin: de straat, klein en omgekeerd; bovenaan donker, onderaan vangt de druppel het licht
                vec2 n = drop.xy; float l = length(n), size = drop.z * ${UNIT.toFixed(1)};
                vec2 look = -n * (0.35 + 0.65 * l * l) * (60.0 + size * 7.0);
                vec3 col = back;
                if (drop.w > 0.0) {
                    vec3 inside = textureLod(uImage, cover(clamp(vUv + look / uSize, 0.0, 1.0)), 3.0).rgb * 1.1;
                    float edge = smoothstep(0.3, 1.0, l);
                    inside *= 1.0 - 0.6 * edge * (0.3 + 0.7 * smoothstep(-0.45, 0.85, n.y));
                    inside += vec3(1.0, 0.95, 0.9) * 0.36 * smoothstep(0.35, 0.8, l) * smoothstep(1.02, 0.84, l) * pow(clamp(-n.y / max(l, 1e-4), 0.0, 1.0), 2.0);
                    float spot = length((n - vec2(-0.3, 0.42)) * vec2(1.0, 1.5) + vec2(0.0, n.x * 0.35));
                    inside += 0.85 * smoothstep(0.24, 0.07, spot) * smoothstep(2.5, 6.0, size);
                    col = mix(back, inside, drop.w);
                }
                gl_FragColor = vec4(mix(col, warm, 0.12), 1.0);
                #include <colorspace_fragment>
            }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    scene.add(quad);

    // glijders: blijven even hangen en schieten dan een stukje naar beneden, zoals echte druppels
    const state = [];
    function reset(s, w, h, first) {
        s.x = Math.random() * w;
        s.y = first ? h * (0.2 + Math.random() * 0.7) : h + 0.05;
        s.r = 0.014 + Math.random() * 0.013;
        s.top = s.y + (first ? 0.1 + Math.random() * 0.25 : 0);
        s.pause = Math.random() * 3;
        s.v = 0;
    }
    function measure() {
        const c = canvas.getBoundingClientRect();
        uniforms.uSize.value.set(c.width, c.height);
        panelEls.forEach((el, i) => { // 8px binnen de rand: dan valt het precies binnen de ronde hoeken
            const r = el.getBoundingClientRect();
            panels[i].set(r.left - c.left + 8, c.bottom - r.bottom + 8, r.right - c.left - 8, c.bottom - r.top - 8);
        });
    }
    const ro = new ResizeObserver(measure);
    [canvas, ...panelEls].forEach((el) => ro.observe(el));
    measure();

    run((time, dt) => {
        const w = uniforms.uSize.value.x / UNIT, h = uniforms.uSize.value.y / UNIT;
        uniforms.uTime.value = time;
        if (!state.length) for (let i = 0; i < SLIDERS; i++) { const s = {}; reset(s, w, h, true); state.push(s); }
        state.forEach((s, i) => {
            if (s.pause > 0) s.pause -= dt;
            else {
                s.v = Math.min(s.v + 1.4 * dt, 0.36 + s.r * 9);
                s.y -= s.v * dt;
                if (Math.random() < 0.6 * dt) { s.pause = 0.4 + Math.random() * 1.6; s.v = 0; }
            }
            if (s.y < -0.06) reset(s, w, h, false);
            sliders[i].set(s.x, s.y, s.r, s.top);
        });
    });
}
