/**
 * Tests in een echte (onzichtbare) Chrome: menu, behandelkaarten, venster, formulier en animatie, op pc en gsm.
 * Starten: zie tests/alles.sh (of dubbelklik op tests/test.cmd). Geen installatie nodig, alleen Node en Chrome.
 *
 * De lokale site moet draaien op poort 8000. Het formulier wordt nagebootst: er vertrekt geen aanvraag of mail.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = process.env.SITE || 'http://localhost:8000';
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = [process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!chrome) { console.log('\nOvergeslagen: geen Chrome of Edge gevonden, de browsertests zijn NIET uitgevoerd.'); process.exit(2); }
if (!(await fetch(SITE + '/nl/').catch(() => null))?.ok) { console.log(`\nDe site draait niet op ${SITE}. Start eerst de website (zie README).`); process.exit(1); }

/** Opent een eigen Chrome en geeft hulpfuncties terug. */
async function browser() {
    const profiel = mkdtempSync(join(tmpdir(), 'mphysio-test-'));
    const proces = spawn(chrome, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profiel}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const poort = await new Promise((ok, fout) => {
        let uit = '';
        proces.stderr.on('data', (d) => { uit += d; const m = uit.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); });
        proces.on('exit', () => fout(new Error('Chrome start niet')));
    });
    let tab;
    for (let i = 0; i < 50 && !tab; i++) { tab = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find((t) => t.type === 'page'); if (!tab) await wacht(100); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    let id = 0; const open = {}; const meldingen = [];
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id) return open[m.id](m);
        if (m.method === 'Runtime.exceptionThrown') meldingen.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'JavaScript-fout');
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') meldingen.push(m.params.args.map((a) => a.value ?? '').join(' ').slice(0, 300));
        if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') meldingen.push(m.params.entry.text + ' ' + (m.params.entry.url ?? ''));
    };
    const stuur = (method, params = {}) => new Promise((r) => { open[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    /** Voert code uit in de pagina; $ en $$ zoeken elementen, tot(...) wacht tot iets waar is. */
    const js = async (code) => {
        const r = (await stuur('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
            const $ = (s, w = document) => w.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wacht = (ms) => new Promise((r) => setTimeout(r, ms));
            const tot = async (f, ms = 6000) => { const eind = Date.now() + ms; while (Date.now() < eind) { if (f()) return true; await wacht(40); } return false; };
            ${code} })()` })).result;
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'fout in de test');
        return r.result.value;
    };
    await Promise.all(['Page', 'Runtime', 'Log', 'Network'].map((d) => stuur(d + '.enable')));
    await stuur('Network.setCacheDisabled', { cacheDisabled: true });
    return {
        js, meldingen,
        async open(pad, breed, hoog, { gsm = false, rustig = false } = {}) {
            await stuur('Emulation.setDeviceMetricsOverride', { width: breed, height: hoog, deviceScaleFactor: 1, mobile: gsm });
            await stuur('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: rustig ? 'reduce' : 'no-preference' }] });
            await stuur('Page.navigate', { url: SITE + pad });
            await wacht(250);
            await js(`await tot(() => document.readyState === 'complete', 15000); $('.lang-banner-close')?.click(); document.documentElement.style.scrollBehavior = 'auto';`);
        },
        /** Schermbeeld van een stuk van het venster, als tekst om te vergelijken. */
        async beeld(x, y, width, height) {
            const boven = await js('return scrollY');
            return (await stuur('Page.captureScreenshot', { format: 'png', clip: { x, y: y + boven, width, height, scale: 1 } })).result.data;
        },
        toets: async (key, code) => { for (const type of ['keyDown', 'keyUp']) await stuur('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }); },
        async dicht() {
            await Promise.race([stuur('Browser.close'), wacht(1000)]);
            proces.kill(); await wacht(300);
            try { rmSync(profiel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows houdt het soms nog even vast */ }
        },
    };
}

// Vult het formulier in en geeft zelf een antwoord, zodat er niets echt verstuurd wordt
const nep = (antwoord) => `window.__post = []; window.fetch = async (u, o) => { window.__post.push([String(u), Object.fromEntries(o.body)]); ${antwoord === null ? "throw new Error('geen verbinding')" : `return new Response(${JSON.stringify(JSON.stringify(antwoord))})`}; };`;
const vul = `$('#name').value = 'Test'; $('#email').value = 'test@example.com'; $('#service').value = 'sport'; $('#contactForm [name=consent]').checked = true;`;
const verstuur = `$('#contactForm [type=submit]').click();`;

async function testTaal(taal) {
    const regels = []; let goed = 0; let fout = 0;
    const b = await browser();
    const test = async (naam, f) => {
        let ok = false; let uitleg = '';
        try { const r = await f(); ok = r === true; if (!ok) uitleg = JSON.stringify(r); } catch (e) { uitleg = e.message.split('\n')[0]; }
        ok ? goed++ : fout++;
        regels.push(`  ${ok ? 'ok   ' : 'FOUT '} ${naam}${uitleg ? '\n        ' + uitleg : ''}`);
    };
    const tekst = { nl: { klaar: 'Verstuurd!', mail: 'Check uw mail' }, pl: { klaar: 'Wysłano!', mail: 'Sprawdź pocztę' } }[taal];
    const pad = `/${taal}/`;
    try {
        regels.push(`\n${taal.toUpperCase()} op pc`);
        await b.open(pad, 1440, 900);
        await test('Alle foto\'s laden', () => b.js(`$$('img').forEach((i) => { i.loading = 'eager'; }); await tot(() => $$('img').every((i) => i.complete)); const stuk = $$('img').filter((i) => i.getAttribute('src') && i.getAttribute('src') !== 'data:,' && !i.naturalWidth).map((i) => i.src); return stuk.length ? stuk : true`));
        await test('Pagina past in het scherm', () => b.js(`return document.documentElement.scrollWidth <= 1440`));
        await test('Elke behandeling opent met de juiste tekst en sluit weer', () => b.js(`
            const d = $('#treatment'), fouten = [];
            for (const k of $$('.service-card')) {
                k.scrollIntoView({ block: 'center' }); $('.service-flip-btn', k).click();
                const open = await tot(() => d.open, 1500); await wacht(700);
                const titel = $('h3', k).textContent;
                if (!open || $('#treatment-title').textContent !== titel || !$('.treatment-for li', d) || !$('.treatment-photo img', d).naturalWidth) fouten.push(titel);
                $('[data-close]', d).click(); if (!await tot(() => !d.open, 1500)) fouten.push(titel + ' sluit niet');
            }
            return fouten.length ? fouten : true`));
        await test('Bladeren naar volgende en vorige behandeling', () => b.js(`
            const d = $('#treatment'), t = $$('.service-card').map((k) => $('h3', k).textContent), nu = () => $('#treatment-title').textContent;
            $('.service-flip-btn').click(); await tot(() => d.open); await wacht(700);
            $('[data-step="1"]', d).click(); const a = nu(); $('[data-step="-1"]', d).click(); $('[data-step="-1"]', d).click();
            return a === t[1] && nu() === t.at(-1)`));
        await b.toets('Escape', 27);
        await test('Escape sluit het venster', () => b.js(`return tot(() => !$('#treatment').open, 1500)`));
        await test('"Afspraak maken" vult de behandeling in', () => b.js(`
            const k = $$('.service-card')[2]; $('.service-flip-btn', k).click(); await tot(() => $('#treatment').open); await wacht(700);
            $('.treatment-book').click(); return tot(() => $('#service').value === k.dataset.service && $('#contact').getBoundingClientRect().top < innerHeight, 3000)`));
        await test('Skelet naast het formulier: pijltje wisselt de kledij, ook in het formulier', () => b.js(`$('#contact').scrollIntoView();
            if (!await tot(() => $('.sk-toneel') && !$('.sk-toneel').classList.contains('laadt'), 15000)) return 'het skelet laadt niet';
            const fouten = [];
            for (const s of ['hoed', 'bril', 'boven', 'broek', 'schoen']) {
                const naam = () => $('[data-waarde=' + s + ']').textContent, veld = () => $('#contactForm [name=skelet]').value, was = [naam(), veld()];
                $('[data-soort=' + s + '][data-stap="1"]').click();
                if (!await tot(() => naam() !== was[0] && veld() !== was[1], 3000)) fouten.push(s);
            }
            return fouten.length ? fouten : true`));

        regels.push(`\n${taal.toUpperCase()} formulier`);
        await test('Een leeg formulier wordt niet verstuurd', () => b.js(`${nep({ ok: true })} $('#contactForm').reset(); ${verstuur} await wacht(300); return window.__post.length === 0 && !$('.sent')`));
        await test('Zonder toestemming wordt het niet verstuurd', () => b.js(`${vul} $('#contactForm [name=consent]').checked = false; ${verstuur} await wacht(300); return window.__post.length === 0`));
        await test('Een fout van de server is te lezen en de tekst blijft staan', () => b.js(`${nep({ ok: false, message: 'Testfout' })} ${vul} ${verstuur} await tot(() => $('#formMessage').textContent); return $('#formMessage').textContent === 'Testfout' && $('#name').value === 'Test' && !$('#contactForm [type=submit]').disabled`));
        await test('Zonder internet verschijnt het telefoonnummer', () => b.js(`${nep(null)} ${verstuur} return tot(() => $('#formMessage').textContent.includes('+32 483 18 26 63'))`));
        await test('Versturen: het skelet bedankt en er staat "' + tekst.klaar + '"', () => b.js(`${nep({ ok: true, mail: true, message: 'Bedankt' })} ${vul} ${verstuur}
            const skelet = await tot(() => $('#contact').classList.contains('verstuurd'), 3000), klaar = await tot(() => $('.sent h3')?.textContent === '${tekst.klaar}');
            const [url, velden] = window.__post[0];
            return skelet && klaar && window.__post.length === 1 && url.endsWith('/api/contact.php') && velden.lang === '${taal}' && velden.service === 'sport' && velden.consent === '1'
                && $('.sent').textContent.includes('${tekst.mail}') && $('.sent').textContent.includes('test@example.com')`));
        await test('Daarna kan er nog een aanvraag vertrekken', () => b.js(`$('.sent-again').click(); return $('#name').offsetHeight > 0 && $('#name').value === '' && !$('.sent')`));

        await b.open(pad, 1440, 900, { rustig: true });
        await test('Met "minder beweging" komt de melding meteen', () => b.js(`${nep({ ok: true, mail: false, message: 'Bedankt' })} ${vul} ${verstuur} const k = await tot(() => $('.sent'), 1500); return k && !$('.sent').textContent.includes('${tekst.mail}')`));

        regels.push(`\n${taal.toUpperCase()} op gsm`);
        await b.open(pad, 390, 844, { gsm: true });
        await test('Pagina past in het scherm (niet zijwaarts schuiven)', () => b.js(`return document.documentElement.scrollWidth <= 390 || document.documentElement.scrollWidth`));
        await test('Menu opent en sluit', () => b.js(`const k = $('#navToggle'), n = $('#nav'); k.click(); await wacht(400); const open = n.classList.contains('active') && k.getAttribute('aria-expanded') === 'true'; $('a[href^="#"]', n).click(); await wacht(400); return open && !n.classList.contains('active')`));
        await test('Elke behandelkaart draait om en weer terug', () => b.js(`
            const fouten = [];
            for (const k of $$('.service-card')) {
                k.scrollIntoView({ block: 'center' }); $('.service-flip-btn', k).click();
                const zichtbaar = await tot(() => getComputedStyle($('.service-back', k)).opacity === '1');
                if (!zichtbaar || !k.classList.contains('is-flipped') || $('#treatment').open) fouten.push($('h3', k).textContent);
                $('.service-back-title', k).click(); await wacht(80); if (k.classList.contains('is-flipped')) fouten.push($('h3', k).textContent + ' draait niet terug');
            }
            return fouten.length ? fouten : true`));

        regels.push('');
        await test('Geen foutmeldingen in de browser', async () => (b.meldingen.length ? [...new Set(b.meldingen)] : true));
    } finally { await b.dicht(); }
    return { regels, goed, fout };
}

const uitslagen = await Promise.all(['nl', 'pl'].map(testTaal));
uitslagen.forEach((u) => console.log(u.regels.join('\n')));
const fout = uitslagen.reduce((n, u) => n + u.fout, 0), goed = uitslagen.reduce((n, u) => n + u.goed, 0);
console.log(`\n${fout ? fout + ' FOUT, ' : ''}${goed} goed.`);
process.exit(fout ? 1 : 0);
