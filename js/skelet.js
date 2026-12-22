/**
 * M-Physio Care – het skelet bij "Maak een afspraak"
 *
 * Bezoekers kunnen het voor de lol aankleden; het formulier werkt ook zonder.
 * - decor en kleren passen bij het seizoen. Zelf bekijken: zet ?seizoen=halloween achter het adres
 *   (kerst, winter, lente, pasen, zomer, halloween of herfst)
 * - alles laadt pas als dit deel van de pagina in de buurt komt
 * - bewegen gebeurt alleen met transform; op een trage computer valt de sneeuw vanzelf weg
 * - geluid komt pas na een klik en is uit te zetten
 *
 * Nieuwe kleren? Beeld in img/skelet, naam hieronder, laag in api/skelet en code in api/skelet.php.
 */
(function() {
    'use strict';

    const sk = document.querySelector('.sk');
    const form = document.getElementById('contactForm');
    if (!sk || !form || !sk.animate || !('IntersectionObserver' in window)) return;

    const pl = document.documentElement.lang === 'pl';
    const rustig = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wacht = ms => new Promise(r => setTimeout(r, ms));
    const kies = lijst => lijst[Math.floor(Math.random() * lijst.length)];

    // [code, Nederlands, Pools]
    const KAST = {
        hoed: [['strohoed', 'Strohoed', 'Słomkowy kapelusz'], ['bolhoed', 'Bolhoed', 'Melonik'], ['muts', 'Roze muts', 'Różowa czapka'], ['mutsblauw', 'Blauwe muts', 'Niebieska czapka'], ['mutsgeel', 'Gele muts', 'Żółta czapka'],
            ['pet', 'Roze pet', 'Różowa bejsbolówka'], ['petzwart', 'Zwarte pet', 'Czarna bejsbolówka'], ['petwit', 'Witte pet', 'Biała bejsbolówka'], ['petblauw', 'Blauwe pet', 'Niebieska bejsbolówka'],
            ['zweetband', 'Zweetband', 'Opaska'], ['kerstmuts', 'Kerstmuts', 'Czapka Mikołaja'], ['gewei', 'Gewei', 'Rogi renifera'], ['heksenhoed', 'Heksenhoed', 'Kapelusz wiedźmy'], ['konijnenoren', 'Konijnenoren', 'Królicze uszy'],
            ['bloemenkrans', 'Bloemenkrans', 'Wianek'], ['feesthoed', 'Feesthoedje', 'Czapeczka imprezowa']],
        bril: [['rondebril', 'Ronde bril', 'Okrągłe okulary'], ['zwartebril', 'Zwarte bril', 'Czarne okulary'], ['zonnebril', 'Zonnebril', 'Okulary słoneczne'], ['spiegelbril', 'Spiegelbril', 'Lustrzanki'], ['hartjesbril', 'Hartjesbril', 'Okulary w serca'], ['rodebril', 'Rode bril', 'Czerwone okulary']],
        boven: [['shirtwit', 'M-Physio T-shirt', 'Koszulka M-Physio'], ['shirtzwart', 'Zwart T-shirt', 'Czarna koszulka'], ['shirtroze', 'Roze T-shirt', 'Różowa koszulka'], ['shirtblauw', 'Blauw T-shirt', 'Niebieska koszulka'], ['shirtgroen', 'Groen T-shirt', 'Zielona koszulka'],
            ['shirtgeel', 'Geel T-shirt', 'Żółta koszulka'], ['shirtstreep', 'Streepjesshirt', 'Koszulka w paski'], ['hawaii', 'Hawaïhemd', 'Koszula hawajska'], ['bloemenshirt', 'Bloemenhemd', 'Koszula w kwiaty'], ['houthakker', 'Geruit hemd', 'Koszula w kratę'],
            ['truisjaal', 'Trui met sjaal', 'Sweter z szalikiem'], ['kersttrui', 'Kersttrui', 'Świąteczny sweter'], ['donsjas', 'Winterjas', 'Kurtka zimowa'], ['pakblauw', 'Blauw pak', 'Granatowy garnitur'], ['pakzand', 'Zandkleurig pak', 'Beżowy garnitur'],
            ['pompoen', 'Pompoenpak', 'Strój dyni'], ['vampier', 'Vampier', 'Wampir']],
        broek: [['jeansblauw', 'Blauwe jeans', 'Niebieskie dżinsy'], ['jeanslicht', 'Lichte jeans', 'Jasne dżinsy'], ['jeanszwart', 'Zwarte jeans', 'Czarne dżinsy'], ['broekblauw', 'Blauwe pantalon', 'Granatowe spodnie'], ['broekzand', 'Beige pantalon', 'Beżowe spodnie'],
            ['jogging', 'Joggingbroek', 'Dresy'], ['short', 'Sportshort', 'Szorty sportowe'], ['shortblauw', 'Blauwe short', 'Niebieskie szorty'], ['shortzand', 'Beige short', 'Beżowe szorty'], ['zwemshort', 'Zwemshort', 'Kąpielówki']],
        schoen: [['sneakers', 'Witte sneakers', 'Białe sneakersy'], ['sneakerszwart', 'Zwarte sneakers', 'Czarne sneakersy'], ['sneakersgroen', 'Groene sneakers', 'Zielone sneakersy'], ['nettes', 'Nette schoenen', 'Eleganckie buty'],
            ['laarzen', 'Regenlaarzen', 'Kalosze'], ['laarzenblauw', 'Blauwe laarzen', 'Niebieskie kalosze'], ['sloffen', 'Konijnensloffen', 'Kapcie króliczki'], ['slippers', 'Teenslippers', 'Klapki']]
    };
    const SOORTEN = Object.keys(KAST);
    const NAAM = pl ? { hoed: 'Głowa', bril: 'Okulary', boven: 'Góra', broek: 'Spodnie', schoen: 'Buty' } : { hoed: 'Hoed', bril: 'Bril', boven: 'Boven', broek: 'Broek', schoen: 'Schoenen' };
    const T = pl
        ? { niets: 'Nic', vorige: 'Poprzednie', volgende: 'Następne', verras: 'Zaskocz mnie', om: 'Obróć', opnieuw: 'Od nowa', geluid: 'Dźwięk', hoeft: 'Ubierzesz mnie? Nie musisz!', dank: 'Dziękuję, do zobaczenia!' }
        : { niets: 'Niets', vorige: 'Vorige', volgende: 'Volgende', verras: 'Verras mij', om: 'Draai om', opnieuw: 'Opnieuw', geluid: 'Geluid', hoeft: 'Kleedt u mij aan? Hoeft niet!', dank: 'Bedankt, tot snel!' };
    const MOUW = ['pakblauw', 'pakzand', 'kersttrui', 'truisjaal', 'donsjas', 'houthakker', 'vampier'];
    const KORT = ['', 'short', 'shortblauw', 'shortzand', 'zwemshort'];
    // plaats van de pijltjes op het toneel: links, rechts, hoogte
    const PLEK = { hoed: [1508, 1752, 330], bril: [1508, 1752, 446], boven: [1452, 1822, 770], broek: [1452, 1822, 1010], schoen: [1452, 1822, 1282] };

    // ------------------------------------------------------------------ Seizoen
    const OUTFIT = {
        kerst: ['kerstmuts', '', 'kersttrui', 'jeanslicht', 'nettes'],
        winter: ['mutsblauw', '', 'donsjas', 'jeansblauw', 'sneakerszwart'],
        lente: ['bloemenkrans', '', 'bloemenshirt', 'broekzand', 'sneakersgroen'],
        pasen: ['konijnenoren', '', 'shirtgeel', 'jeanslicht', 'sloffen'],
        zomer: ['strohoed', 'zonnebril', 'hawaii', 'zwemshort', ''],
        halloween: ['heksenhoed', '', 'vampier', 'jeanszwart', 'nettes'],
        herfst: ['mutsgeel', '', 'houthakker', 'jeansblauw', 'nettes']
    };
    function paasdag(j) {
        const a = j % 19, b = Math.floor(j / 100), c = j % 100;
        const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
        const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
        const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
        return new Date(j, Math.floor(n / 31) - 1, n % 31 + 1);
    }
    function seizoenVan(dag) {
        const md = (dag.getMonth() + 1) * 100 + dag.getDate();
        const totPasen = Math.round((paasdag(dag.getFullYear()) - new Date(dag.getFullYear(), dag.getMonth(), dag.getDate())) / 864e5);
        if (totPasen <= 10 && totPasen >= -1) return 'pasen';
        if (md >= 1201 || md <= 106) return 'kerst';
        if (md < 301) return 'winter';
        if (md < 601) return 'lente';
        if (md < 901) return 'zomer';
        return md >= 1015 && md <= 1102 ? 'halloween' : 'herfst';
    }
    const gevraagd = new URLSearchParams(location.search).get('seizoen');
    const seizoen = Object.hasOwn(OUTFIT, gevraagd) ? gevraagd : seizoenVan(new Date());
    sk.dataset.seizoen = seizoen;

    // ------------------------------------------------------------------ Opbouw
    const svg = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
    const beeld = sk.querySelector('.sk-beeld');
    const plaats = sk.querySelector('.sk-plaats');
    const img = (klas, laag) => '<img alt="" decoding="async" class="' + klas + '"' + (laag ? ' data-laag="' + laag + '"' : '') + ' hidden>';
    beeld.innerHTML = '<div class="sk-toneel laadt">' + img('sk-decor') + '<div class="sk-schaduw"></div>' + img('sk-lijf', 'onder') + img('sk-lijf sk-voeten') + img('sk-lijf sk-figuur') +
        img('sk-lijf sk-stuk', 'schoen') + img('sk-lijf sk-stuk', 'broek') + img('sk-lijf sk-stuk', 'boven') +
        '<div class="sk-lijf sk-arm">' + img('sk-been') + img('sk-stuk', 'mouw') + '</div>' +
        '<div class="sk-lijf sk-hoofd">' + img('sk-kaak') + img('sk-kop') + img('sk-stuk', 'bril') + img('sk-stuk', 'hoed') + '</div>' +
        (seizoen === 'zomer' ? img('sk-decor sk-water') : '') + '<p class="sk-ballon"></p></div><div class="sk-lucht"></div>';
    const toneel = beeld.firstChild;
    const vind = s => toneel.querySelector(s);
    const klein = sk.querySelector('.sk-mini');      // hetzelfde skelet in het klein, naast "Stuur mijn skelet mee"
    klein.append(toneel.cloneNode(true));
    klein.querySelectorAll('.sk-kaak, .sk-ballon, .sk-schaduw').forEach(e => e.remove());
    const overal = s => [toneel, klein.firstChild].map(t => t.querySelector(s));
    const arm = vind('.sk-arm'), hoofd = vind('.sk-hoofd'), kop = vind('.sk-kop'), kaak = vind('.sk-kaak'), ballon = vind('.sk-ballon');

    const voor = document.createElement('div');
    voor.className = 'sk-voor';
    voor.innerHTML = '<div class="sk-toneel">' + SOORTEN.map(s => {
        const knop = (stap, d) => '<button type="button" class="sk-pijl" data-soort="' + s + '" data-stap="' + stap + '" aria-label="' + (stap < 0 ? T.vorige : T.volgende) + ': ' + NAAM[s] + '">' + svg('<path d="' + d + '"/>') + '</button>';
        return '<div class="sk-rij" role="group" aria-label="' + NAAM[s] + '" style="--l:' + PLEK[s][0] + ';--r:' + PLEK[s][1] + ';--y:' + PLEK[s][2] + '">' +
            knop(-1, 'M14.5 5.5 8 12l6.5 6.5') + knop(1, 'M9.5 5.5 16 12l-6.5 6.5') + '<span class="sk-label" aria-live="polite"><b>' + NAAM[s] + '</b><span data-waarde="' + s + '"></span></span></div>';
    }).join('') + '</div>';
    beeld.after(voor);

    const acties = document.createElement('div');
    acties.className = 'sk-acties';
    acties.innerHTML = '<button type="button" data-doe="verras">' + T.verras + '</button><button type="button" data-doe="om" hidden>' + T.om + '</button>' +
        '<button type="button" class="sk-rond" data-doe="opnieuw" aria-label="' + T.opnieuw + '" title="' + T.opnieuw + '" hidden>' + svg('<path d="M4 4v5h5M4.6 9a8 8 0 1 1-.5 4.5"/>') + '</button>' +
        '<button type="button" class="sk-rond" data-doe="geluid" aria-label="' + T.geluid + '" title="' + T.geluid + '"></button>';
    plaats.prepend(acties);
    plaats.hidden = false;
    const doe = naam => acties.querySelector('[data-doe=' + naam + ']');

    const mee = form.querySelector('.sk-mee'), vink = mee.querySelector('[type=checkbox]'), veld = mee.querySelector('[name=skelet]');
    mee.hidden = false;
    let zelfGekozen = false;
    vink.addEventListener('change', () => { zelfGekozen = true; });

    // ------------------------------------------------------------------ Beelden
    const bron = naam => '/img/skelet/' + naam + '.webp';
    const gehaald = {};
    const haal = naam => gehaald[naam] || (gehaald[naam] = new Promise(klaar => {
        const i = new Image();
        i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => klaar(true));
        i.onerror = () => { delete gehaald[naam]; klaar(false); };
        i.src = bron(naam);
    }));
    let gestart = false, geladen = false, klaarOmTeTonen = null;
    /** Wisselt een laag pas als het nieuwe beeld binnen is: geen flits, ook niet op traag internet. */
    const zet = (waar, naam) => Promise.all(overal(waar).map(el => el && zetEen(el, naam)));
    function zetEen(el, naam) {
        if ((el.dataset.wil || '') === naam) return Promise.resolve();
        el.dataset.wil = naam;
        if (!naam) { el.hidden = true; el.removeAttribute('data-n'); return Promise.resolve(); }
        return haal(naam).then(ok => {
            if (!ok || el.dataset.wil !== naam) return;
            el.src = bron(naam); el.dataset.n = naam; el.hidden = false;
            if (gestart) { el.classList.remove('nieuw'); void el.offsetWidth; el.classList.add('nieuw'); }
        });
    }

    const aan = {};
    const LOGO = ['', '', 'shirtwit', '', ''];
    const naarOutfit = lijst => SOORTEN.forEach((s, i) => { aan[s] = lijst[i]; });
    const isOutfit = lijst => SOORTEN.every((s, i) => aan[s] === lijst[i]);
    naarOutfit(OUTFIT[seizoen]);

    function toon() {
        const laars = aan.schoen.startsWith('laarzen'), inLaars = laars && !KORT.includes(aan.broek);
        SOORTEN.forEach(s => {
            const stuk = KAST[s].find(x => x[0] === aan[s]);
            voor.querySelector('[data-waarde=' + s + ']').textContent = stuk ? stuk[pl ? 2 : 1] : T.niets;
        });
        const eigen = !isOutfit(OUTFIT[seizoen]);
        doe('opnieuw').hidden = !eigen;
        doe('om').hidden = !(filmpje() && kanFilm);
        if (!zelfGekozen) vink.checked = eigen;
        veld.value = SOORTEN.map(s => aan[s]).concat(seizoen).join(',');
        if (!geladen) return Promise.resolve();
        const klaar = SOORTEN.map(s => zet('[data-laag=' + s + ']', aan[s] && aan[s] + (s === 'schoen' && inLaars ? '-broek' : '')));
        klaar[4].then(() => {
            const l = aan.schoen.startsWith('laarzen');
            overal('[data-laag=broek]').forEach(e => { e.parentNode.classList.toggle('laarzen', l); e.classList.toggle('in-laars', l && !KORT.includes(aan.broek)); });
        });
        return Promise.all(klaar.concat(zet('[data-laag=mouw]', MOUW.includes(aan.boven) ? aan.boven + '-mouw' : ''),
            zet('[data-laag=onder]', aan.boven === 'vampier' ? 'vampier-onder' : ''),        // de cape loopt achter de benen door
            zet('.sk-voeten', aan.schoen && aan.schoen !== 'slippers' ? '' : 'voeten')));
    }

    // ------------------------------------------------------------------ Geluid (geen bestanden: alles wordt ter plekke gemaakt)
    let ac = null, stil = false;
    function knopGeluid() {
        const k = doe('geluid');
        k.setAttribute('aria-pressed', String(!stil));
        k.innerHTML = svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (stil ? '<path d="m16 9.5 5 5m0-5-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'));
    }
    function klank(straks, hz, duur, volume, soort, naarHz) {
        if (!ac || stil) return;
        const t = ac.currentTime + 0.02 + straks, o = ac.createOscillator(), g = ac.createGain();
        o.type = soort || 'triangle';
        o.frequency.setValueAtTime(hz, t);
        if (naarHz) o.frequency.exponentialRampToValueAtTime(naarHz, t + duur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(volume, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + duur + 0.02);
    }
    const geluid = {
        rammel(t) { for (let i = 0; i < 5; i++) klank(t + i * 0.042 + Math.random() * 0.014, 900 + Math.random() * 1000, 0.045, 0.08); },
        kleed() { klank(0, 260, 0.13, 0.08, 'sine', 620); klank(0.09, 1250, 0.05, 0.05); },
        val() { klank(0, 1150, 0.42, 0.06, 'sine', 210); klank(0.46, 620, 0.07, 0.16); klank(0.49, 980, 0.05, 0.1); },
        klik() { klank(0, 1500, 0.05, 0.14); klank(0.07, 760, 0.07, 0.16); },
        draai() { klank(0, 200, 0.55, 0.05, 'sine', 640); klank(0.6, 640, 0.5, 0.05, 'sine', 230); },
        dank() { [523, 659, 784, 1047, 784, 1047].forEach((hz, i) => { klank(i * 0.13, hz, 0.22, 0.12); klank(i * 0.13, hz * 4, 0.05, 0.03); }); }
    };
    knopGeluid();
    // Een browser laat pas geluid toe na een klik; voor die tijd maken we niets aan
    sk.addEventListener('click', e => {
        if (stil || !e.target.closest('.sk-pijl, .sk-acties, [type=submit]')) return;
        try {
            ac = ac || new (window.AudioContext || window.webkitAudioContext)();
            if (ac.state !== 'running') ac.resume();
        } catch (_) { stil = true; knopGeluid(); }
    }, true);

    // ------------------------------------------------------------------ Bewegen
    let bezig = 0;                                   // elke nieuwe handeling stopt de vorige
    const lopend = new Set();
    function speel(el, frames, opties) {
        const a = el.animate(frames, opties);
        lopend.add(a);
        a.onfinish = () => lopend.delete(a);
        return a.finished.catch(() => {});         // geannuleerd is ook klaar
    }
    function stop() {
        [...lopend].forEach(a => a.cancel());
        lopend.clear();
        kaak.hidden = true;
        if (kop.dataset.n) kop.src = bron('kop');
        return ++bezig;
    }
    // [graden, moment, procent omlaag]
    const graden = lijst => lijst.map(([g, offset, dy]) => ({ transform: 'translateY(' + (dy || 0) + '%) rotate(' + g + 'deg)', offset, easing: 'ease-in-out' }));

    /** Zwaaien: de onderarm draait om de elleboog, het hoofd wiegt mee. */
    function zwaai(keer) {
        if (rustig.matches) return;
        const h = [0];
        for (let i = 0; i < keer; i++) h.push(17, -9);
        h.push(0);
        const n = h.length - 1;
        speel(arm, graden(h.map((g, i) => [g, i / n])), { duration: 340 * n });
        speel(hoofd, graden(h.map((g, i) => [i && i < n ? 4 + g * 0.12 : 0, i / n])), { duration: 340 * n });
        for (let i = 0; i < keer * 2; i++) geluid.rammel(0.12 + i * 0.34);
    }

    /** Zichzelf bekijken: hand in de zij, kijken wat hij aanheeft, en dan tevreden knikken. */
    function bekijk() {
        const laag = 3.5, kant = Math.random() < 0.5 ? 1 : -1;
        speel(arm, graden([[0, 0], [-196, 0.2], [-190, 0.5], [-196, 0.8], [0, 1]]), { duration: 2900 });
        speel(hoofd, graden([[0, 0], [9 * kant, 0.2, laag], [11 * kant, 0.36, laag], [-7 * kant, 0.52, laag * 0.8], [0, 0.64], [0, 0.71, 4], [0, 0.78], [0, 0.85, 4], [0, 1]]), { duration: 2900 });
        geluid.rammel(0.1); geluid.rammel(2.05); geluid.rammel(2.45);
    }

    /** Oeps: de kaak valt, stuitert op, de hand vangt hem en klikt hem weer vast. */
    async function kaakEraf(ik) {
        const klaar = await Promise.all([haal('schedel'), haal('kaak')]);
        if (!klaar.every(Boolean) || ik !== bezig) return;
        // Rekenen in eenheden van het toneel: elleboog, hand in rust (vanaf de elleboog) en de kaak op zijn plek
        const p = toneel.offsetWidth / 2600, E = [1401, 643], H = [-56, -158], M = [1623, 472];
        const hand = g => {
            const r = g * Math.PI / 180;
            return [E[0] + H[0] * Math.cos(r) - H[1] * Math.sin(r), E[1] + H[0] * Math.sin(r) + H[1] * Math.cos(r)];
        };
        const op = ([x, y], draai) => 'translate(' + (x - M[0]) * p + 'px,' + (y - M[1]) * p + 'px) rotate(' + draai + 'deg)';
        const VAL = 480, HOP = 620, RUST = 260, HEF = 900, ERIN = 200, TERUG = 480, VANG = -172, MOND = -288;   // milliseconden en graden
        const duur = VAL + HOP + RUST + HEF + ERIN, heel = duur + TERUG, gevangen = VAL + HOP, vang = hand(VANG);
        const k = [
            { offset: 0, transform: 'none', easing: 'cubic-bezier(.5,0,.9,.6)' },
            { offset: VAL / duur, transform: op([1500, 1345], 170), easing: 'cubic-bezier(.1,.5,.5,1)' },
            { offset: (VAL + HOP * 0.6) / duur, transform: op([1430, vang[1] - 60], 300), easing: 'cubic-bezier(.5,0,.9,.6)' },
            { offset: gevangen / duur, transform: op(vang, 360), easing: 'linear' },
            { offset: (gevangen + RUST) / duur, transform: op(vang, 360), easing: 'linear' }
        ];
        const a = [
            { offset: 0, transform: 'rotate(0deg)', easing: 'ease-in' },
            { offset: 0.05, transform: 'rotate(10deg)', easing: 'ease-in-out' },
            { offset: (VAL + HOP * 0.75) / heel, transform: 'rotate(' + VANG + 'deg)', easing: 'linear' },
            { offset: (gevangen + RUST) / heel, transform: 'rotate(' + VANG + 'deg)', easing: 'linear' }
        ];
        // hand en kaak gaan samen omhoog, in kleine stapjes over dezelfde boog
        for (let i = 1; i <= 12; i++) {
            const g = VANG + (MOND - VANG) * (0.5 - 0.5 * Math.cos(Math.PI * i / 12)), t = gevangen + RUST + HEF * i / 12;
            k.push({ offset: t / duur, transform: op(hand(g), 360), easing: 'linear' });
            a.push({ offset: t / heel, transform: 'rotate(' + g + 'deg)', easing: 'linear' });
        }
        k.push({ offset: 1, transform: op(M, 360) });
        a.push({ offset: duur / heel, transform: 'rotate(' + MOND + 'deg)', easing: 'ease-in-out' }, { offset: 1, transform: 'rotate(-360deg)' });
        kaak.src = bron('kaak'); kaak.hidden = false;
        kop.src = bron('schedel');
        speel(arm, a, { duration: heel });
        const vast = speel(kaak, k, { duration: duur, fill: 'forwards' });
        geluid.val(); geluid.rammel(0.95);
        await vast;
        if (ik !== bezig) return;
        geluid.klik();
        kaak.hidden = true;
        kop.src = bron('kop');
        speel(hoofd, graden([[0, 0], [6, 0.25], [-5, 0.6], [0, 1]]), { duration: 520 });
    }

    /** Af en toe doet het skelet uit zichzelf iets, los van de klikken: eerst valt de kaak eraf, daarna wisselt het. */
    let laatsteKlik = 0, laatste = '';
    function straks(ms) {
        setTimeout(() => {
            const kan = !lopend.size && !toneel.classList.contains('draait') && !sk.classList.contains('uit-beeld') && !sk.classList.contains('verstuurd') && !document.hidden && Date.now() - laatsteKlik > 2500;
            if (!kan) { straks(3000); return; }
            laatste = laatste ? kies(['kaak', 'bekijk', 'zwaai'].filter(x => x !== laatste)) : 'kaak';
            if (laatste === 'kaak') kaakEraf(bezig); else if (laatste === 'bekijk') bekijk(); else zwaai(2);
            straks(18000 + Math.random() * 17000);
        }, ms);
    }

    // ------------------------------------------------------------------ Omdraaien (filmpjes van ruim een seconde, 60 beelden per seconde)
    let kanFilm = !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'), rug = false;
    const films = {};
    function filmpje() { return isOutfit(OUTFIT[seizoen]) ? 'draai-' + seizoen : isOutfit(LOGO) ? 'draai-logo-' + seizoen : ''; }
    function haalFilms() {
        const naam = filmpje();
        if (!naam || !kanFilm) return null;
        films[naam] = films[naam] || ['heen', 'terug'].map(kant => {
            const v = document.createElement('video');
            v.muted = true; v.playsInline = true; v.preload = 'auto'; v.hidden = true; v.disablePictureInPicture = true; v.tabIndex = -1;
            v.src = '/img/skelet/' + naam + '-' + kant + '.mp4';
            v.addEventListener('error', () => { kanFilm = false; naarVoor(); toon(); });
            hoofd.after(v);
            return v;
        });
        return films[naam];
    }
    function naarVoor() {
        rug = false;
        toneel.classList.remove('draait');
        toneel.querySelectorAll('video').forEach(v => { v.pause(); v.hidden = true; });
    }
    async function draaiOm() {
        const paar = haalFilms();
        if (!paar) return;
        const ik = stop();
        ballon.classList.remove('aan');
        const film = paar[rug ? 1 : 0], ander = paar[rug ? 0 : 1];
        if (film.readyState < 4) await Promise.race([new Promise(r => film.addEventListener('canplaythrough', r, { once: true })), wacht(6000)]);
        if (ik !== bezig || !kanFilm) return;
        film.currentTime = rustig.matches ? Math.max(0, film.duration - 0.02) : 0;
        film.style.zIndex = 4; ander.style.zIndex = 3;
        film.hidden = false;
        const eerste = new Promise(r => (film.requestVideoFrameCallback && !rustig.matches ? film.requestVideoFrameCallback(r) : setTimeout(r, 80)));
        if (!rustig.matches) {
            try { await film.play(); } catch (_) { return; }
            geluid.draai();
        }
        await eerste;                                // pas wisselen als het eerste beeld er echt staat
        if (ik !== bezig) return;
        toneel.classList.add('draait');
        ander.hidden = true;
        rug = !rug;
        if (rug) return;
        if (!rustig.matches && !film.ended) await new Promise(r => film.addEventListener('ended', r, { once: true }));
        if (ik !== bezig) return;
        naarVoor();
        zwaai(1);
    }

    // ------------------------------------------------------------------ Knoppen
    const rij = s => [''].concat(KAST[s].map(x => x[0]));
    const naast = (s, stap) => { const l = rij(s); return l[(l.indexOf(aan[s]) + stap + l.length) % l.length]; };
    /** Alvast klaarzetten wat er bij de volgende klik nodig is. */
    function buren(s) {
        [1, -1].forEach(stap => {
            const n = naast(s, stap);
            if (!n) return;
            haal(n);
            if (MOUW.includes(n)) haal(n + '-mouw');
            if (n.startsWith('laarzen')) haal(n + '-broek');
        });
    }
    function begin() {
        laatsteKlik = Date.now();
        if (toneel.querySelector('video:not([hidden])')) { stop(); naarVoor(); }
        ballon.classList.remove('aan');
    }
    voor.addEventListener('click', e => {
        const k = e.target.closest('.sk-pijl');
        if (!k) return;
        const s = k.dataset.soort;
        begin();
        aan[s] = naast(s, +k.dataset.stap);
        toon().then(() => buren(s));
        geluid.kleed();
        if (!lopend.size && !rustig.matches && (s === 'hoed' || s === 'bril')) speel(hoofd, graden([[0, 0], [4 * k.dataset.stap, 0.5], [0, 1]]), { duration: 420 });
    });
    voor.addEventListener('pointerover', e => { const k = e.target.closest('.sk-pijl'); if (k && geladen) buren(k.dataset.soort); });
    doe('verras').addEventListener('click', () => {
        begin();
        SOORTEN.forEach(s => { aan[s] = kies(KAST[s].filter(x => x[0] !== aan[s]))[0]; });
        geluid.kleed();
        toon().then(() => { if (!lopend.size) zwaai(1); });
    });
    doe('opnieuw').addEventListener('click', () => {
        begin();
        naarOutfit(OUTFIT[seizoen]);
        zelfGekozen = false;
        geluid.kleed();
        toon();
        doe('verras').focus({ preventScroll: true });
    });
    doe('om').addEventListener('click', draaiOm);
    doe('om').addEventListener('pointerenter', haalFilms);
    doe('om').addEventListener('focus', haalFilms);
    doe('geluid').addEventListener('click', () => { stil = !stil; knopGeluid(); geluid.kleed(); });

    // ------------------------------------------------------------------ Na het versturen zwaait het skelet
    const links = sk.querySelector('.sk-links');
    document.addEventListener('aanvraag-verstuurd', () => {
        links.style.minHeight = window.innerWidth >= 1100 ? links.offsetHeight + 'px' : '';
        begin();
        stop();
        naarVoor();
        laad();
        toon();                                      // het formulier is leeggemaakt: vinkje en veld weer juist zetten
        links.classList.add('is-klaar');
        sk.classList.add('verstuurd');
        ballon.textContent = T.dank;
        ballon.classList.add('aan');
        if (window.innerWidth < 1100) sk.scrollIntoView({ behavior: rustig.matches ? 'auto' : 'smooth' });
        zwaai(4);
        geluid.dank();
    });
    document.addEventListener('aanvraag-opnieuw', () => {
        links.classList.remove('is-klaar');
        links.style.minHeight = '';
        sk.classList.remove('verstuurd');
        ballon.classList.remove('aan');
        toon();
        if (window.innerWidth < 1100) links.scrollIntoView();
    });

    // ------------------------------------------------------------------ Laden als het in de buurt komt, starten als het te zien is
    function laad() {
        if (geladen) return;
        geladen = true;
        zet('.sk-decor', 'decor-' + seizoen + (window.innerWidth < 600 ? '-gsm' : ''));
        if (seizoen === 'zomer') zet('.sk-water', 'voor-zomer');
        // het skelet verschijnt in één keer, als alle lagen binnen zijn
        klaarOmTeTonen = Promise.all([zet('.sk-figuur', 'figuur'), zet('.sk-been', 'arm'), zet('.sk-kop', 'kop'), toon()]).then(() => { toneel.classList.remove('laadt'); klein.firstChild.classList.remove('laadt'); });
    }
    function vulLucht() {
        const [n, van, tot] = { kerst: [34, 4, 11], winter: [34, 4, 11], herfst: [14, 9, 17], lente: [16, 7, 13], pasen: [12, 7, 12], halloween: [14, 5, 11] }[seizoen] || [0];
        const lucht = beeld.querySelector('.sk-lucht'), r = (a, b) => a + Math.random() * (b - a);
        for (let i = 0; i < (window.innerWidth < 600 ? n * 0.6 : n); i++) {
            const e = document.createElement('i'), t = r(8, 17);
            e.style.cssText = 'left:' + r(-4, 100).toFixed(1) + '%;--d:' + r(van, tot).toFixed(1) + 'px;--t:' + t.toFixed(1) + 's;--w:-' + r(0, t).toFixed(1) + 's;--x:' + r(-60, 90).toFixed(0) + 'px;--r:' + r(180, 700).toFixed(0) + 'deg';
            lucht.append(e);
        }
    }
    /** Haalt deze computer minder dan 40 beelden per seconde? Dan geen sneeuw of blaadjes. */
    function meet() {
        let n = 0, van = 0;
        const tel = t => {
            if (sk.classList.contains('uit-beeld')) { setTimeout(meet, 1500); return; }
            van = van || t;
            if (n++ < 60) { requestAnimationFrame(tel); return; }
            if ((t - van) / 60 > 25) sk.classList.add('kalm');
        };
        requestAnimationFrame(tel);
    }
    toon();
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); laad(); } }, { rootMargin: '900px 0px' }).observe(sk);
    new IntersectionObserver(e => { sk.classList.toggle('uit-beeld', !e[0].isIntersecting); }).observe(sk);
    new IntersectionObserver((e, o) => {
        if (!e[0].isIntersecting) return;
        o.disconnect();
        laad();
        Promise.all([klaarOmTeTonen, wacht(400)]).then(() => {
            gestart = true;
            if (!rustig.matches) { vulLucht(); setTimeout(meet, 600); }
            if (sk.classList.contains('verstuurd') || laatsteKlik) { straks(9000); return; }
            ballon.textContent = T.hoeft;
            ballon.classList.add('aan');
            zwaai(2);
            straks(9000);
            setTimeout(() => { if (!sk.classList.contains('verstuurd')) ballon.classList.remove('aan'); }, 7000);
        });
    }, { threshold: 0.3 }).observe(plaats);
})();
