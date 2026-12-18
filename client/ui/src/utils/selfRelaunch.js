// Installing the installer over itself closes the app. Before that happens,
// ask the system to start it again. The app usually closes about 5 s after
// this runs (1.5 s service delay + ~3 s install), so the first alarm fires
// shortly after that; the later ones cover slow installs or an alarm that
// fired while the package was still being replaced. An alarm that fires while
// the old app is still open only brings it to the front, so early is harmless.
// The fresh instance removes the leftover alarms on start (clearRelaunch).
// Experimental: whether alarms survive the package update depends on the firmware.
var DELAYS = [7, 12, 20, 40, 70];

function hasAlarm() {
    return typeof tizen !== 'undefined' && tizen.alarm && tizen.application;
}

function addAlarms(appId) {
    DELAYS.forEach(function(seconds) {
        tizen.alarm.add(new tizen.AlarmRelative(seconds), appId);
    });
}

// newAppId: the app ID inside the package being installed. It differs from
// the running one when an update changes the app ID (v1.x to v2.0.0); the
// firmware may refuse alarms for an app that is not installed yet, so the
// running app's ID is the fallback.
export function scheduleRelaunch(newAppId) {
    if (!hasAlarm()) return false;
    try {
        var ownId = tizen.application.getAppInfo().id;
        tizen.alarm.removeAll();
        if (newAppId && newAppId !== ownId) {
            try { addAlarms(newAppId); return true; } catch (_) { tizen.alarm.removeAll(); }
        }
        addAlarms(ownId);
        return true;
    } catch (err) {
        console.error('Could not schedule relaunch:', err);
        return false;
    }
}

export function clearRelaunch() {
    if (!hasAlarm()) return;
    try { tizen.alarm.removeAll(); } catch (_) {}
}
