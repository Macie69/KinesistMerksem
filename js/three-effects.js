/**
 * M-Physio Care – rustige three.js-effecten
 *
 *  .fx-silk (hero):    een zijden lint dat traag diagonaal achter de foto waait
 *
 * - three.js wordt pas geladen als een effect in beeld komt
 * - de animatie pauzeert buiten beeld
 * - bij "minder beweging" (prefers-reduced-motion) één stilstaand beeld
 * - eerst de pagina, dan pas de effecten: starten gebeurt als de browser klaar is met laden
 * - zonder WebGL of zonder grafische kaart (dan zou het haperen) gebeurt er niets: de hero blijft zoals ze was
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvases = [...document.querySelectorAll('canvas.fx-silk')];

function webglAvailable() {
    try {
        return !!document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    } catch (e) {
        return false;
    }
}

function begin() {
    if (!canvases.length || !webglAvailable()) return;
    const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            io.unobserve(entry.target);
            start(entry.target);
        });
    }, { rootMargin: '200px' });
    canvases.forEach((c) => io.observe(c));
}

const straks = () => ('requestIdleCallback' in window ? requestIdleCallback(begin, { timeout: 2000 }) : setTimeout(begin, 200));
if (document.readyState === 'complete') straks();
else window.addEventListener('load', straks, { once: true });

async function start(canvas) {
    try {
        const THREE = await import('/js/vendor/three.module.min.js'); // eigen kopie (r186), geen extern script
        silk(THREE, canvas);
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
