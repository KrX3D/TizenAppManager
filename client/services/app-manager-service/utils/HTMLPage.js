// Page a phone or PC opens (port 4794) to paste the Samsung account access
// info while a Tizen 7+ TV creates its certificate. English and German.
const { LOGO_SVG, PAGE_CSS } = require('./pageStyle.js');

const accessInfoServerHtmlPage = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Samsung certificate - Tizen App Manager</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${PAGE_CSS}</style>
</head>
<body>
<div class="card">
    ${LOGO_SVG}
    <h1 data-t="title"></h1>
    <p class="muted" data-t="intro"></p>
    <textarea rows="5" autocomplete="off" spellcheck="false"></textarea>
    <input type="text" inputmode="numeric" maxlength="6" autocomplete="off" style="margin-top:12px">
    <button data-t="submit"></button>
    <p class="muted" data-t="wait"></p>
</div>
<script>
    var de = /^de/i.test(navigator.language || '');
    var T = de ? {
        title: 'Samsung-Zertifikat',
        intro: 'Füge hier die Zugangsdaten (JSON) aus der Samsung-Anmeldung ein. Damit erstellt der TV sein Zertifikat.',
        submit: 'Senden',
        wait: 'Das kann 30 bis 60 Sekunden dauern.',
        badJson: 'Das ist kein gültiges JSON.',
        empty: 'Bitte die Zugangsdaten einfügen.',
        done: 'Zugangsdaten gesendet.',
        failed: 'Senden fehlgeschlagen.',
        pinHint: 'PIN vom TV (6 Ziffern)',
        pin: 'Falsche PIN. Bitte die PIN vom TV prüfen.',
        pinLocked: 'Zu viele falsche PINs. Bitte eine Minute warten.',
        badAccessInfo: 'Das ist nicht die Antwort aus der Samsung-Anmeldung.',
        error: 'Fehler: '
    } : {
        title: 'Samsung certificate',
        intro: 'Paste the access info (JSON) from the Samsung sign-in here. The TV uses it to create its certificate.',
        submit: 'Submit',
        wait: 'This may take 30-60 seconds.',
        badJson: 'Invalid JSON format.',
        empty: 'Please enter your access information.',
        done: 'Access information submitted successfully.',
        failed: 'Failed to submit access information.',
        pinHint: 'PIN shown on the TV (6 digits)',
        error: 'An error occurred: '
    };
    document.documentElement.lang = de ? 'de' : 'en';
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = T[nodes[i].getAttribute('data-t')];

    // The device itself needs no PIN.
    const pinInput = document.querySelector('input');
    pinInput.placeholder = T.pinHint;
    if (/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname)) pinInput.style.display = 'none';

    document.querySelector('button').addEventListener('click', async () => {
        const input = document.querySelector('textarea').value.trim();
        if (input) {
            let json;
            try {
                json = JSON.parse(input);
            } catch (e) {
                alert(T.badJson);
                return;
            }
            try {
                const req = await fetch('/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    },
                    body: \`code=\${encodeURIComponent(JSON.stringify(json))}&pin=\${encodeURIComponent(pinInput.value.trim())}\`,
                    signal: AbortSignal.timeout(60000)
                });

                if (req.ok) {
                    alert(T.done);
                } else {
                    const res = await req.json();
                    alert(T[res.code] || (T.failed + '\\n' + res.error));
                }
            } catch (e) {
                alert(T.error + e.message);
            }
        } else {
            alert(T.empty);
        }
    });
</script>
</body>
</html>
`;

module.exports = accessInfoServerHtmlPage;
