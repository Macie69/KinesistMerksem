<?php
/**
 * Dagelijkse opruiming voor de cronjob: verwijdert aanvragen ouder dan 1 jaar, ook als niemand de site gebruikt.
 * Hostinger: hPanel -> Cron Jobs -> elke dag: php /home/<gebruiker>/public_html/api/opruimen.php
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

define('MPHYSIO', true);
require __DIR__ . '/bootstrap.php';
db(); // ruimt op bij het openen
