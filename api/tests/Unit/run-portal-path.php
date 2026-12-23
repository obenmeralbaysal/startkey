<?php

require __DIR__ . '/../../app/Support/PortalPath.php';

use App\Support\PortalPath;

$fail = 0;
function expect($ok, $label) {
    global $fail;
    if (! $ok) {
        fwrite(STDERR, "FAIL: {$label}\n");
        $fail++;
    }
}

expect(PortalPath::office('hq-requests') === 'hq-requests', 'hq-requests list is allowed');
expect(PortalPath::office('hq-requests/18/photos/01-ab.jpg') === 'hq-requests/18/photos/01-ab.jpg', 'office photo preview is allowed');
expect(PortalPath::office('admin/portal-limit-requests') === 'admin/portal-limit-requests', 'hq decision list is allowed');
expect(PortalPath::office('admin/portal-limit-requests/18/decision') === 'admin/portal-limit-requests/18/decision', 'hq decision path is allowed');
expect(PortalPath::office('admin/portal-limit-requests/18/photos/01-ab.jpg') === 'admin/portal-limit-requests/18/photos/01-ab.jpg', 'hq photo preview is allowed');
expect(PortalPath::office('admin') === null, 'generic admin stays denied');
expect(PortalPath::office('admin/users') === null, 'other admin paths stay denied');
expect(PortalPath::office('hq-requests/18/photos/../secret') === null, 'traversal preview is rejected');
expect(PortalPath::office('notifications') === 'notifications', 'notifications stay allowed');
expect(PortalPath::office('notifications/4/read') === 'notifications/4/read', 'mark-read stays allowed');
expect(PortalPath::office('bulk-notifications/preview') === 'bulk-notifications/preview', 'bulk preview is allowed');
expect(PortalPath::office('conversations/3/messages') === 'conversations/3/messages', 'conversation messages are allowed');
expect(PortalPath::office('messaging/contacts') === 'messaging/contacts', 'messaging contacts are allowed');
expect(PortalPath::office('outbound-emails') === 'outbound-emails', 'outbound email is allowed');
expect(PortalPath::office('email-settings') === 'email-settings', 'email settings are allowed');
expect(PortalPath::office('notification-preferences') === 'notification-preferences', 'notification preferences are allowed');
expect(PortalPath::quiet('conversations/3/messages') === true, 'conversation paths stay quiet');
expect(PortalPath::quiet('email-settings') === true, 'email settings stay quiet');
expect(PortalPath::quiet('portfolios') === false, 'other paths are not quiet');
expect(PortalPath::office('portfolio-field-requirements') === 'portfolio-field-requirements', '#3166 draft field requirements path is allowed');
expect(PortalPath::office('portfolios/reos/portfolios/4/eids') === 'portfolios/reos/portfolios/4/eids', 'office eids read and write path is allowed');
expect(PortalPath::office('portfolios/reos/portfolios/4/eids/restart') === 'portfolios/reos/portfolios/4/eids/restart', 'office eids restart path is allowed');
expect(PortalPath::office('activities') === 'activities', 'activities is allowed');
expect(PortalPath::office('meetings') === 'meetings', 'meetings is allowed');
expect(PortalPath::office('tasks') === 'tasks', 'tasks is allowed');
expect(PortalPath::office('portfolio-extras') === 'portfolio-extras', 'portfolio-extras is allowed');
expect(PortalPath::office('portfolio-extras/projects') === 'portfolio-extras/projects', 'portfolio-extras child is allowed');
expect(PortalPath::office('office/permission-overrides') === 'office/permission-overrides', 'office permission overrides are allowed');
expect(PortalPath::office('portfolios/5/publish') === 'portfolios/5/publish', 'portfolio publish is allowed');
expect(PortalPath::office('portfolios/5/unpublish') === 'portfolios/5/unpublish', 'portfolio unpublish is allowed');

if ($fail > 0) {
    fwrite(STDERR, "{$fail} assertion(s) failed\n");
    exit(1);
}
echo "PortalPath: 29/29\n";
