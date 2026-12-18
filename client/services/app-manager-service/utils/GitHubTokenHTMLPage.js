// Page a phone or PC opens (via the QR code in the installer) to hand over a
// GitHub token. English and German, picked from the browser language.
const { LOGO_SVG, PAGE_CSS } = require('./pageStyle.js');

const gitHubTokenHtmlPage = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>GitHub token - Tizen App Manager</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${PAGE_CSS}    </style>
</head>
<body>
<div class="card">
    ${LOGO_SVG}
    <h1 data-t="title"></h1>
    <p data-t="intro"></p>
    <ol>
        <li data-t="step1"></li>
        <li data-t="step2"></li>
        <li data-t="step3"></li>
    </ol>
    <a class="button" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=Tizen%20App%20Manager&description=Raises%20the%20GitHub%20API%20limit%20for%20the%20Tizen%20App%20Manager" data-t="create"></a>
    <input id="token" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="github_pat_... / ghp_...">
    <input id="pin" type="text" inputmode="numeric" maxlength="6" autocomplete="off" style="display:none;margin-top:12px">
    <button id="save" data-t="save"></button>
    <p id="status"></p>
    <a id="back" class="button" href="/remote" data-t="back"></a>
</div>
<script>
    var de = /^de/i.test(navigator.language || '');
    var T = de ? {
        title: 'GitHub-Token für Tizen App Manager',
        intro: 'Ohne Token erlaubt GitHub nur 60 Anfragen pro Stunde. Mit Token sind es 5000.',
        step1: 'Auf "Token auf GitHub erstellen" tippen und bei GitHub anmelden.',
        step2: 'Ablaufdatum wählen, "Public repositories" lassen, keine weiteren Rechte nötig. "Generate token" tippen.',
        step3: 'Token kopieren, unten einfügen und "Auf TV speichern" tippen.',
        create: 'Token auf GitHub erstellen',
        save: 'Auf TV speichern',
        empty: 'Bitte zuerst einen Token einfügen.',
        sending: 'Wird gesendet...',
        done: 'Gespeichert. Der Token ist jetzt auf dem TV, diese Seite kann geschlossen werden.',
        failed: 'Fehler: ',
        pinHint: 'PIN vom TV (6 Ziffern)',
        back: 'Zurück zur Übersicht',
        pin: 'Falsche PIN. Bitte die PIN vom TV prüfen.',
        pinLocked: 'Zu viele falsche PINs. Bitte eine Minute warten.',
        notOpen: 'Tizen App Manager ist auf dem TV nicht geöffnet. Bitte öffnen und erneut versuchen.',
        badToken: 'Das sieht nicht wie ein GitHub-Token aus.'
    } : {
        title: 'GitHub token for Tizen App Manager',
        intro: 'Without a token GitHub allows only 60 requests per hour. With one it allows 5000.',
        step1: 'Tap "Create token on GitHub" and sign in to GitHub.',
        step2: 'Pick an expiry, keep "Public repositories", no other permissions are needed. Tap "Generate token".',
        step3: 'Copy the token, paste it below and tap "Save on TV".',
        create: 'Create token on GitHub',
        save: 'Save on TV',
        empty: 'Paste a token first.',
        sending: 'Sending...',
        done: 'Saved. The token is on the TV now, you can close this page.',
        failed: 'Error: ',
        pinHint: 'PIN shown on the TV (6 digits)',
        back: 'Back to overview'
    };
    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = T[nodes[i].getAttribute('data-t')];
    var pinMatch = /[?&]pin=(\\d+)/.exec(location.search);
    var pinInput = document.getElementById('pin');
    pinInput.placeholder = T.pinHint;
    if (pinMatch) pinInput.value = pinMatch[1]; else pinInput.style.display = 'block';
    if (pinMatch) document.getElementById('back').href = '/remote?pin=' + pinMatch[1];
    var status = document.getElementById('status');
    document.getElementById('save').addEventListener('click', function () {
        var token = document.getElementById('token').value.trim();
        status.className = '';
        if (!token) { status.className = 'err'; status.textContent = T.empty; return; }
        status.textContent = T.sending;
        var xhr = new XMLHttpRequest();
        xhr.open('POST', location.pathname);
        xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
        xhr.onload = function () {
            var res = {};
            try { res = JSON.parse(xhr.responseText); } catch (e) {}
            if (xhr.status === 200 && res.ok) {
                status.className = 'ok';
                status.textContent = T.done;
                document.getElementById('token').value = '';
            } else {
                status.className = 'err';
                status.textContent = (res.code && T[res.code]) || (T.failed + (res.error || ('HTTP ' + xhr.status)));
            }
        };
        xhr.onerror = function () { status.className = 'err'; status.textContent = T.failed + 'network'; };
        xhr.send('token=' + encodeURIComponent(token) + '&pin=' + encodeURIComponent(pinInput.value.trim()));
    });
</script>
</body>
</html>
`;

module.exports = gitHubTokenHtmlPage;
