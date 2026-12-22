<?php
/**
 * Tests voor pagina's, contactformulier, mails, beheer en beveiliging.
 * Starten: zie tests/alles.sh (of dubbelklik op tests/test.cmd).
 *
 * Alles draait op een kopie in een tijdelijke map, met een eigen database en een eigen testmailbox.
 * De echte aanvragen in data/ en je gewone testmailbox blijven dus onaangeraakt.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

const WEB  = 'http://127.0.0.1:8199';
const MAIL = 'http://127.0.0.1:8126';
const WACHTWOORD = 'alleen-voor-de-tests';

$bron = dirname(__DIR__);
$kopie = sys_get_temp_dir() . '/mphysio-test-' . getmypid();
$goed = 0;
$fouten = [];
$letop = [];
$processen = [];

// ======================= Hulpfuncties =======================

function kop(string $tekst): void
{
    echo "\n$tekst\n";
}

function test(string $naam, bool $ok, string $uitleg = ''): void
{
    global $goed, $fouten;
    if ($ok) {
        $goed++;
        echo "  ok    $naam\n";
        return;
    }
    $fouten[] = $naam;
    echo "  FOUT  $naam" . ($uitleg !== '' ? "\n        $uitleg" : '') . "\n";
}

/** Vraagt een pagina op zonder doorverwijzingen te volgen: ['code', 'headers', 'body']. */
function vraag(string $pad, ?array $post = null, array $headers = []): array
{
    if ($post !== null) {
        $headers[] = 'Content-Type: application/x-www-form-urlencoded';
    }
    $body = @file_get_contents((str_starts_with($pad, 'http') ? '' : WEB) . $pad, false, stream_context_create(['http' => [
        'method' => $post === null ? 'GET' : 'POST',
        'header' => implode("\r\n", $headers),
        'content' => $post === null ? '' : http_build_query($post),
        'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 15,
    ]]));
    $regels = $http_response_header ?? [];
    $kop = [];
    foreach ($regels as $regel) {
        if (str_contains($regel, ':')) {
            [$k, $v] = explode(':', $regel, 2);
            $kop[strtolower($k)] = trim($v);
        }
    }
    return ['code' => (int) (explode(' ', $regels[0] ?? '')[1] ?? 0), 'headers' => $kop, 'body' => (string) $body];
}

function aanvraag(array $anders = []): array
{
    $r = vraag('/api/contact.php', array_filter($anders + [
        'name' => 'Test Persoon', 'email' => 'test@example.com', 'phone' => '+32 400 00 00 00', 'service' => 'nek-kaak',
        'message' => 'Dit is een test.', 'consent' => '1', 'lang' => 'nl', 'website' => '', 'ts' => (string) (time() * 1000 - 10000),
    ], static fn($v) => $v !== null));
    return $r + ['json' => json_decode($r['body'], true) ?? []];
}

function database(): PDO
{
    global $kopie;
    return new PDO('sqlite:' . $kopie . '/data/aanvragen.sqlite', null, null, [PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
}

function aantal(): int
{
    return (int) database()->query('SELECT COUNT(*) FROM aanvragen')->fetchColumn();
}

function laatste(): array
{
    return database()->query('SELECT * FROM aanvragen ORDER BY id DESC LIMIT 1')->fetch() ?: [];
}

/** Alle mails sinds de vorige keer, met volledige inhoud. Daarna is de testmailbox weer leeg. */
function mails(): array
{
    $lijst = json_decode(vraag(MAIL . '/api/v1/messages')['body'], true)['messages'] ?? [];
    $mails = array_map(static fn($m) => json_decode(vraag(MAIL . '/api/v1/message/' . $m['ID'])['body'], true), $lijst);
    file_get_contents(MAIL . '/api/v1/messages', false, stream_context_create(['http' => ['method' => 'DELETE']]));
    return $mails;
}

function mail_aan(array $mails, string $adres): ?array
{
    foreach ($mails as $m) {
        if (($m['To'][0]['Address'] ?? '') === $adres) {
            return $m;
        }
    }
    return null;
}

function instellingen(array $anders = []): void
{
    global $kopie;
    file_put_contents($kopie . '/api/config.php', "<?php\nreturn " . var_export($anders + [
        'admin_password' => WACHTWOORD, 'secret_salt' => 'alleen-voor-de-tests-1234567890', 'rate_limit_per_hour' => 1000,
    ], true) . " + require __DIR__ . '/config.example.php';\n");
}

function start(array $opdracht, array $env = []): void
{
    global $processen, $kopie;
    $log = ['file', $kopie . '.log', 'a'];
    $processen[] = proc_open($opdracht, [['file', '/dev/null', 'r'], $log, $log], $pijpen, $kopie, $env + getenv());
}

function wacht_op(string $url): bool
{
    for ($i = 0; $i < 60; $i++) {
        if (vraag($url)['code'] > 0) {
            return true;
        }
        usleep(100000);
    }
    return false;
}

// ======================= Kopie klaarzetten =======================

register_shutdown_function(static function () use ($kopie): void {
    global $processen;
    foreach ($processen as $p) {
        proc_terminate($p);
    }
    exec('rm -rf ' . escapeshellarg($kopie) . ' ' . escapeshellarg($kopie . '.log'));
});

mkdir($kopie . '/data', 0750, true);
foreach (['api', 'beheer', 'css', 'js', 'img', 'nl', 'pl', '.devcontainer', 'index.html', 'favicon.ico', 'robots.txt', 'sitemap.xml', '.htaccess', 'README.md'] as $deel) {
    exec('cp -r ' . escapeshellarg("$bron/$deel") . ' ' . escapeshellarg("$kopie/$deel"), $_, $code);
    if ($code !== 0) {
        exit("Kon $deel niet kopiëren.\n");
    }
}
instellingen();
// Een eerdere, afgebroken test kan deze poorten nog bezet houden: dan zouden we de verkeerde kopie testen
foreach ([WEB, MAIL] as $adres) {
    if (vraag($adres . '/')['code'] > 0) {
        exit("Er draait al een test op $adres. Wacht even en probeer opnieuw (of herstart de container).\n");
    }
}
start(['mailpit', '--listen', '127.0.0.1:8126', '--smtp', '127.0.0.1:1126']);
start([PHP_BINARY, '-d', 'opcache.enable=0', '-d', 'sendmail_path=mailpit sendmail -S 127.0.0.1:1126', '-S', '127.0.0.1:8199', '.devcontainer/router.php'],
    ['XDEBUG_MODE' => 'off', 'PHP_CLI_SERVER_WORKERS' => '4']); // zonder cache: de tests veranderen onderweg de instellingen
if (!wacht_op(WEB . '/nl/') || !wacht_op(MAIL . '/')) {
    exit("De testserver start niet:\n" . file_get_contents($kopie . '.log'));
}

// ======================= PHP en bestanden =======================

kop('Bestanden');
$php = array_merge(glob("$kopie/api/*.php"), glob("$kopie/beheer/*.php"), glob("$kopie/api/lib/PHPMailer/*.php"));
$stuk = [];
foreach ($php as $bestand) {
    exec('XDEBUG_MODE=off ' . PHP_BINARY . ' -l ' . escapeshellarg($bestand) . ' 2>&1', $uit, $code);
    if ($code !== 0) {
        $stuk[] = basename($bestand);
    }
}
test('PHP zonder schrijffouten (' . count($php) . ' bestanden)', $stuk === [], implode(', ', $stuk));
$negeer = (string) file_get_contents("$bron/.gitignore");
test('config.php en de database gaan nooit naar GitHub', str_contains($negeer, "api/config.php") && str_contains($negeer, "data/*"));
$voorbeeld = require "$bron/api/config.example.php";
test('Geen wachtwoorden in config.example.php', $voorbeeld['smtp']['password'] === '' && $voorbeeld['admin_password'] === '');

// ======================= Pagina's =======================

kop("Pagina's");
$docs = [];
foreach (['/nl/' => 'nl', '/pl/' => 'pl', '/nl/privacy/' => 'nl', '/pl/prywatnosc/' => 'pl'] as $pad => $taal) {
    $r = vraag($pad);
    $doc = new DOMDocument();
    @$doc->loadHTML('<?xml encoding="UTF-8">' . $r['body']);
    $x = new DOMXPath($doc);
    $docs[$pad] = $x;
    test("$pad opent, in de juiste taal, met titel en omschrijving", $r['code'] === 200
        && $x->evaluate('string(/html/@lang)') === $taal
        && $x->evaluate('string(//title)') !== '' && $x->evaluate('count(//h1)') === 1.0
        && (!in_array($pad, ['/nl/', '/pl/'], true) || $x->evaluate('string(//meta[@name="description"]/@content)') !== ''));

    // Links, afbeeldingen, scripts en css op de eigen site
    $kapot = [];
    $adressen = [];
    foreach ($x->query('//@href | //@src') as $a) {
        $adressen[$a->value] = true;
    }
    foreach (array_keys($adressen) as $adres) {
        $adres = (string) $adres;
        if (str_starts_with($adres, '#')) {
            if ($adres !== '#' && $x->query('//*[@id="' . substr($adres, 1) . '"]')->length === 0) {
                $kapot[] = $adres;
            }
        } elseif (!preg_match('#^([a-z]+:|//)#i', $adres)) {
            $doel = strtok(str_starts_with($adres, '/') ? $adres : $pad . $adres, '#');
            if (vraag($doel)['code'] !== 200) {
                $kapot[] = $adres;
            }
        }
    }
    test("$pad heeft geen kapotte links of afbeeldingen (" . count($adressen) . ' gecontroleerd)', $kapot === [], implode(', ', $kapot));
    foreach ($x->query('//a[@href="#"]') as $a) {
        $letop[] = "$pad: de link \"" . trim($a->textContent) . '" gaat nergens heen.';
    }
    if (str_contains($r['body'], 'TODO')) {
        $letop[] = "$pad: er staat nog een TODO in (naam van Marta en KBO-nummer invullen).";
    }

    $ids = array_map(static fn($a) => $a->value, iterator_to_array($x->query('//@id')));
    $dubbel = array_unique(array_diff_assoc($ids, array_unique($ids)));
    test("$pad heeft geen dubbele id's en elke foto een alt-tekst", $dubbel === [] && $x->query('//img[not(@alt)]')->length === 0, implode(', ', $dubbel));
    // De beveiliging (CSP) blokkeert script in de pagina zelf: dat zou stil stukgaan
    test("$pad heeft geen script in de pagina zelf", $x->query('//script[not(@src) and not(contains(@type, "json"))] | //@*[starts-with(name(), "on")]')->length === 0);
}
$tel = static fn(string $pad, string $q): int => $docs[$pad]->query($q)->length;
$kaarten = '//*[contains(concat(" ", @class, " "), " service-card ")]';
test('NL en PL hebben evenveel behandelingen en formuliervelden', $tel('/nl/', $kaarten) > 0
    && $tel('/nl/', $kaarten) === $tel('/pl/', $kaarten)
    && $tel('/nl/', '//form//*[@name]') === $tel('/pl/', '//form//*[@name]'));
$keuzes = static fn(string $pad): array => array_map(static fn($a) => $a->value, iterator_to_array($docs[$pad]->query('//select[@id="service"]/option/@value')));
$diensten = array_map(static fn($a) => $a->value, iterator_to_array($docs['/nl/']->query($kaarten . '/@data-service')));
test('Elke behandelkaart bestaat ook als keuze in het formulier', array_diff($diensten, $keuzes('/nl/')) === [] && $keuzes('/nl/') === $keuzes('/pl/'));
$bedragen = static fn(string $pad): array => array_map(static fn($n) => $n->textContent, iterator_to_array($docs[$pad]->query('//section[@id="eerste-afspraak"]//dd')));
test('Blok "Uw eerste afspraak": NL en PL tonen dezelfde bedragen en evenveel vragen', count($bedragen('/nl/')) === 2
    && $bedragen('/nl/') === $bedragen('/pl/') && $tel('/nl/', '//details') > 0 && $tel('/nl/', '//details') === $tel('/pl/', '//details'));
if (date('Y') !== '2026') {
    $letop[] = 'Kijk na of het remgeld (€ 6,25 en € 2,50) dit jaar nog klopt op riziv.fgov.be, en zet daarna het jaar in tests/server.php op ' . date('Y') . '.';
}

kop('Vindbaar in Google');
$lokaal = static fn(string $url): string => (string) preg_replace('#^https://kinesistmerksem\.com#', '', $url);
foreach (['/nl/', '/pl/'] as $pad) {
    $x = $docs[$pad];
    $titel = mb_strlen($x->evaluate('string(//title)'));
    $oms = mb_strlen($x->evaluate('string(//meta[@name="description"]/@content)'));
    test("$pad titel en omschrijving passen in Google, Merksem staat in de titel en de h1", $titel <= 60 && $oms >= 70 && $oms <= 165
        && str_contains($x->evaluate('string(//title)'), 'Merksem') && str_contains($x->evaluate('string(//h1)'), 'Merksem'), "titel $titel, omschrijving $oms");
    $foto = $lokaal($x->evaluate('string(//meta[@property="og:image"]/@content)'));
    test("$pad heeft een voorbeeldfoto voor WhatsApp en Facebook", $foto !== '' && is_file($bron . $foto), $foto);
    // De gegevens voor Google moeten hetzelfde zeggen als de pagina zelf
    $data = json_decode($x->evaluate('string(//script[@type="application/ld+json"])'), true);
    $zaak = $data['@graph'][0] ?? [];
    $tekst = (string) preg_replace('/\s+/', ' ', $x->evaluate('string(//main)'));
    $uren = [];
    foreach ($x->query('//*[@class="hours-row"]') as $rij) {
        $uren[] = preg_match('/9:00 – (\d+:\d+)/u', $rij->textContent, $m) ? $m[1] : 'dicht';
    }
    $dagen = array_fill_keys(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], 'dicht'); // zaterdag = regel "Weekend"
    foreach ($zaak['openingHoursSpecification'] ?? [] as $blok) {
        foreach ((array) $blok['dayOfWeek'] as $dag) {
            $dagen[$dag] = $blok['closes'];
        }
    }
    test("$pad openingsuren, adres en telefoon voor Google kloppen met de pagina", $uren === array_values($dagen)
        && str_contains($tekst, $zaak['address']['streetAddress'] ?? '?') && $x->query('//a[@href="tel:' . ($zaak['telephone'] ?? '?') . '"]')->length > 0, implode(' ', $uren));
}
$kaart = new DOMDocument();
$geldig = @$kaart->loadXML(vraag('/sitemap.xml')['body']);
$urls = array_map(static fn($n) => $lokaal($n->textContent), $geldig ? iterator_to_array($kaart->getElementsByTagName('loc')) : []);
test('De sitemap bevat precies alle pagina\'s', $urls !== [] && array_diff(array_keys($docs), $urls) === [] && array_diff($urls, array_keys($docs)) === [], implode(' ', $urls));
$robots = vraag('/robots.txt')['body'];
test('robots.txt laat zoekmachines toe en noemt de sitemap', str_contains($robots, 'Sitemap: https://kinesistmerksem.com/sitemap.xml') && !preg_match('#^Disallow: /\s*$#m', $robots));
$extern = array_filter(array_keys($docs), static fn($pad) => preg_match('#(googleapis|gstatic)\.com#', vraag($pad)['body']));
test('Geen lettertypes van Google (de privacyverklaring noemt Google niet meer)', $extern === [], implode(' ', $extern));

kop('Doorverwijzen');
$naar = static fn(string $pad, array $h = []): string => vraag($pad, null, $h)['headers']['location'] ?? '';
test('Hoofdpagina gaat standaard naar Nederlands', $naar('/') === '/nl/');
test('Poolse browser gaat naar Pools', $naar('/', ['Accept-Language: pl-PL,pl;q=0.9']) === '/pl/');
test('Gekozen taal wint van de browsertaal', $naar('/', ['Accept-Language: pl-PL', 'Cookie: mp_lang=nl']) === '/nl/');
test('Oude link index-pl.html werkt nog', $naar('/index-pl.html') === '/pl/');

// ======================= Beveiliging =======================

kop('Beveiliging');
$h = vraag('/nl/')['headers'];
test('Beveiligingsheaders staan aan', str_contains($h['content-security-policy'] ?? '', "script-src 'self'")
    && ($h['x-frame-options'] ?? '') === 'DENY' && ($h['x-content-type-options'] ?? '') === 'nosniff' && !isset($h['x-powered-by']));
aanvraag(); // maakt de database aan
mails();
$open = [];
foreach (['/data/aanvragen.sqlite', '/data/', '/api/config.php', '/api/config.example.php', '/api/bootstrap.php', '/api/mails.php',
    '/api/lib/PHPMailer/SMTP.php', '/README.md', '/.git/config', '/.htaccess', '/nl/../data/aanvragen.sqlite', '/%64ata/aanvragen.sqlite'] as $pad) {
    if (!in_array(vraag($pad)['code'], [403, 404], true)) {
        $open[] = $pad;
    }
}
test('Database, wachtwoorden en instellingen zijn niet te openen', $open === [], implode(', ', $open));
test('Het opruimscript werkt niet via de browser', vraag('/api/opruimen.php')['code'] === 404);

// ======================= Contactformulier =======================

kop('Contactformulier');
$voor = aantal();
$r = aanvraag(['name' => 'jan peeters', 'email' => 'jan@example.com']);
$rij = laatste();
test('Aanvraag wordt aanvaard en opgeslagen', ($r['json']['ok'] ?? false) === true && aantal() === $voor + 1
    && $rij['naam'] === 'jan peeters' && $rij['email'] === 'jan@example.com' && $rij['behandeling'] === 'Nek- & kaakpijn'
    && $rij['bericht'] === 'Dit is een test.' && $rij['taal'] === 'nl' && $rij['status'] === 'nieuw', $r['body']);
$m = mails();
$praktijk = mail_aan($m, $voorbeeld['practice_email']);
$patient = mail_aan($m, 'jan@example.com');
test('De praktijk krijgt een mail, en antwoorden gaat naar de patiënt', $praktijk !== null
    && str_contains($praktijk['Subject'], 'Jan Peeters') && str_contains($praktijk['HTML'], 'Dit is een test.')
    && ($praktijk['ReplyTo'][0]['Address'] ?? '') === 'jan@example.com');
test('De patiënt krijgt een Nederlandse bevestiging', $patient !== null && str_contains($patient['Subject'], 'aanvraag ontvangen')
    && str_contains($patient['HTML'], 'Bedankt, Jan!') && ($r['json']['mail'] ?? false) === true);

$r = aanvraag(['email' => 'ania@example.com', 'name' => 'Ania Żółć', 'lang' => 'pl']);
$patient = mail_aan(mails(), 'ania@example.com');
test('Pools: melding en bevestiging in het Pools', str_starts_with($r['json']['message'] ?? '', 'Dziękujemy') && laatste()['naam'] === 'Ania Żółć'
    && $patient !== null && str_contains($patient['HTML'], 'Dziękujemy, Ania!') && str_contains($patient['HTML'], 'Ból szyi i szczęki'));

$voor = aantal();
foreach ([
    'Zonder naam' => ['name' => ''],
    'Naam met een link erin' => ['name' => 'www.reclame.com'],
    'Ongeldig e-mailadres' => ['email' => 'geen-adres'],
    'E-mailadres met een extra ontvanger' => ['email' => "a@example.com\r\nBcc: b@example.com"],
    'Zonder toestemming' => ['consent' => null],
    'Te lang bericht' => ['message' => str_repeat('a', 2001)],
] as $naam => $velden) {
    $r = aanvraag($velden);
    test("$naam wordt geweigerd", $r['code'] === 422 && ($r['json']['ok'] ?? true) === false && ($r['json']['message'] ?? '') !== '', $r['body']);
}
aanvraag(['website' => 'http://spam.example']);
aanvraag(['ts' => (string) (time() * 1000)]);
test('Spamrobots worden stil genegeerd', aantal() === $voor && mails() === []);
test('Het formulier alleen openen doet niets', vraag('/api/contact.php')['code'] === 405);

$sql = "'); DROP TABLE aanvragen; --";
aanvraag(['message' => $sql, 'email' => 'sql@example.com']);
test('SQL in een bericht is gewoon tekst', laatste()['bericht'] === $sql);
aanvraag(['message' => '<script>alert(1)</script>', 'email' => 'xss@example.com']);
$praktijk = mail_aan(mails(), $voorbeeld['practice_email']);
test('Code in een bericht wordt niet uitgevoerd in de mail', $praktijk !== null && !str_contains($praktijk['HTML'], '<script>alert')
    && str_contains($praktijk['HTML'], '&lt;script&gt;'));

aanvraag(['email' => 'vaak@example.com']);
aanvraag(['email' => 'vaak@example.com']);
$r = aanvraag(['email' => 'VAAK@example.com']);
$m = array_filter(mails(), static fn($m) => strtolower($m['To'][0]['Address']) === 'vaak@example.com');
test('Hoogstens 2 bevestigingen per dag naar hetzelfde adres', ($r['json']['ok'] ?? false) === true && ($r['json']['mail'] ?? true) === false && count($m) === 2);

instellingen(['rate_limit_per_hour' => aantal() + 1]);
$eerst = aanvraag(['email' => 'limiet@example.com']);
$dan = aanvraag(['email' => 'limiet@example.com']);
instellingen();
test('Te veel aanvragen per uur worden tegengehouden', $eerst['code'] === 200 && $dan['code'] === 429, $eerst['code'] . ' ' . $dan['code']);
mails();

// ======================= Beheer =======================

kop('Beheerpagina');
$r = vraag('/beheer/');
test('Zonder wachtwoord zie je geen aanvragen', $r['code'] === 200 && str_contains($r['body'], 'name="wachtwoord"') && !str_contains($r['body'], '@example.com'));
test('Ook de export vraagt een wachtwoord', !str_contains(vraag('/beheer/?export=1')['body'], '@example.com'));
$sessie = static function (array $r): string {
    return 'Cookie: ' . strtok($r['headers']['set-cookie'] ?? '', ';');
};
$fout = [];
for ($i = 0; $i < 6; $i++) {
    $fout[] = vraag('/beheer/', ['wachtwoord' => 'verkeerd-' . $i])['code'];
}
test('Na 5 foute wachtwoorden gaat het beheer op slot', $fout === [200, 200, 200, 200, 200, 429]
    && vraag('/beheer/', ['wachtwoord' => WACHTWOORD])['code'] === 429, implode(' ', $fout));
database()->exec('DELETE FROM inlogpogingen');

$in = vraag('/beheer/', ['wachtwoord' => WACHTWOORD]);
$koek = [$sessie($in)];
$r = vraag('/beheer/', null, $koek);
test('Inloggen met het juiste wachtwoord', $in['code'] === 302 && str_contains($r['body'], 'Uitloggen'));
test('Aanvragen staan in de lijst, code erin is onschadelijk', str_contains($r['body'], 'jan@example.com')
    && !str_contains($r['body'], '<script>alert') && str_contains($r['body'], '&lt;script&gt;'));
preg_match('/name="csrf" value="([a-f0-9]+)"/', $r['body'], $csrf);
$csrf = $csrf[1] ?? '';
$id = (int) laatste()['id'];
$status = static fn() => database()->query("SELECT status FROM aanvragen WHERE id = $id")->fetchColumn();
$doe = static fn(string $actie, string $code) => vraag('/beheer/', ['id' => $id, 'actie' => $actie, 'csrf' => $code], $koek)['code'];
test('Een vreemde site kan niets wissen', $doe('verwijder', 'vals') === 403 && $status() === 'nieuw');
$doe('afgehandeld', $csrf);
$af = $status();
$doe('heropen', $csrf);
test('Afhandelen en heropenen', $af === 'afgehandeld' && $status() === 'nieuw');
$doe('verwijder', $csrf);
test('Verwijderen', $status() === false);
aanvraag(['message' => '=1+1', 'email' => 'excel@example.com']);
$csv = vraag('/beheer/?export=1', null, $koek)['body'];
test('Export voor Excel klopt en formules erin zijn onschadelijk', str_starts_with($csv, "\xEF\xBB\xBFID;Datum;Naam") && str_contains($csv, "'=1+1") && str_contains($csv, 'Ania Żółć'));
vraag('/beheer/?uitloggen=1', null, $koek);
test('Na uitloggen is alles weer dicht', !str_contains(vraag('/beheer/', null, $koek)['body'], '@example.com'));

// ======================= Privacy =======================

kop('Bewaartermijn');
$zet = database()->prepare("INSERT INTO aanvragen (aangemaakt_op, naam, email, ip_hash) VALUES (?, ?, 'oud@example.com', 'abc')");
$zet->execute([date('Y-m-d H:i:s', strtotime('-1 year -2 days')), 'Te Oud']);
$zet->execute([date('Y-m-d H:i:s', strtotime('-3 days')), 'Van Eergisteren']);
unset($zet);
exec('XDEBUG_MODE=off ' . PHP_BINARY . ' ' . escapeshellarg("$kopie/api/opruimen.php"), $_, $code);
$rijen = database()->query("SELECT naam, ip_hash FROM aanvragen WHERE email = 'oud@example.com'")->fetchAll();
test('Aanvragen ouder dan 1 jaar verdwijnen, de IP-code na 1 dag', $code === 0 && $rijen === [['naam' => 'Van Eergisteren', 'ip_hash' => null]]);

// ======================= Uitslag =======================

if ($letop) {
    kop('Let op (geen fout, wel nog te doen)');
    foreach (array_unique($letop) as $regel) {
        echo "  -     $regel\n";
    }
}
echo "\n" . ($fouten ? count($fouten) . ' FOUT, ' : '') . "$goed goed.\n";
exit($fouten ? 1 : 0);
