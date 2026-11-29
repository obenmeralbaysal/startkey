<?php

/**
 * Standalone policy checks — no Laravel vendor, no database.
 */
require __DIR__.'/../../app/Support/CmsContentAccess.php';

use App\Support\CmsContentAccess;

$failed = 0;
$total = 0;

function check(string $name, bool $ok) {
    global $failed, $total;
    $total++;
    if ($ok) {
        echo "ok  $name\n";
        return;
    }
    $failed++;
    echo "FAIL  $name\n";
}

check('anonymous cannot read or write', ! CmsContentAccess::canRead(null) && ! CmsContentAccess::canWrite(null));
check('office owner is denied', ! CmsContentAccess::canRead(['role' => 'owner', 'is_admin' => false]) && ! CmsContentAccess::canWrite(['role' => 'owner', 'is_admin' => false]));
check('franchise_staff reads only', CmsContentAccess::canRead(['role' => 'franchise_staff']) && ! CmsContentAccess::canWrite(['role' => 'franchise_staff']));
check('franchise_admin writes', CmsContentAccess::canRead(['role' => 'franchise_admin']) && CmsContentAccess::canWrite(['role' => 'franchise_admin']));
check('is_admin writes even without franchise role', CmsContentAccess::canRead(['is_admin' => true]) && CmsContentAccess::canWrite(['is_admin' => true]));
check('empty user denied', ! CmsContentAccess::canRead([]) && ! CmsContentAccess::canWrite([]));
check('next id starts at a million when the table is empty', CmsContentAccess::nextExternalId(0) === 1_000_000);
check('next id stays above crawler ids', CmsContentAccess::nextExternalId(42) === 1_000_000);
check('next id increments after the floor', CmsContentAccess::nextExternalId(1_000_040) === 1_000_041);
check('path gets a leading slash', CmsContentAccess::normalizePath('tr/sayfa/x') === '/tr/sayfa/x');
check('blank path stays blank', CmsContentAccess::normalizePath('  ') === '');

echo $failed === 0 ? "CmsContentAccess: {$total}/{$total}\n" : "CmsContentAccess: ".($total - $failed)."/{$total} failed\n";
exit($failed === 0 ? 0 : 1);
