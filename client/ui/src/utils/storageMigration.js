// One-time move from the storage names used before v2.0.0 (when the app had
// its old name) to the current ones. Runs before anything reads localStorage
// and is safe to run on every start: once the old keys are gone it does nothing.
// It also points saved entries for this app's old repo at the renamed repo.

export const STORAGE_KEYS = {
    activeRepo: 'tam.activeRepo',
    repoList: 'tam.repoList',
    repoLists: 'tam.repoLists',
    repoMeta: 'tam.repoMeta',
    githubToken: 'tam.githubToken'
};
export const RELEASE_META_PREFIX = 'tam.releaseMeta:';

export const APP_REPO = 'KrX3D/TizenAppManager';
export const DEFAULT_REPO_LIST = APP_REPO + '/repos.md';
export const DEFAULT_REPOS = ['KrX3D/TizenTube', APP_REPO];

// Storage names before v2.0.0 (do not change: they only exist to be migrated).
var LEGACY_KEYS = {
    tizenBrewRepo: STORAGE_KEYS.activeRepo,
    tizenBrewRepoList: STORAGE_KEYS.repoList,
    tizenBrewRepoLists: STORAGE_KEYS.repoLists,
    tizenBrewRepoMeta: STORAGE_KEYS.repoMeta,
    'tb-github-token': STORAGE_KEYS.githubToken
};
var LEGACY_RELEASE_META_PREFIX = 'tb-release-meta:';

// Repos that are this app under an earlier name (lowercase owner/repo).
var OLD_APP_REPOS = ['krx3d/tizenbrewinstaller', 'reisxd/tizenbrewinstaller'];

function isOldAppRepo(repo) {
    return typeof repo === 'string' && OLD_APP_REPOS.indexOf(repo.trim().toLowerCase()) >= 0;
}

export function renameRepo(repo) {
    return isOldAppRepo(repo) ? APP_REPO : repo;
}

export function migrateRepoList(list) {
    if (!Array.isArray(list)) return list;
    var out = [];
    list.forEach(function(r) {
        var n = renameRepo(r);
        if (out.indexOf(n) < 0) out.push(n);
    });
    return out;
}

// List IDs are "owner/repo/path[@ref]" with owner/repo in lowercase.
export function renameListId(id) {
    if (typeof id !== 'string') return id;
    var parts = id.split('/');
    if (parts.length < 3 || !isOldAppRepo(parts[0] + '/' + parts[1])) return id;
    return APP_REPO.toLowerCase() + '/' + parts.slice(2).join('/');
}

export function migrateRepoMeta(meta) {
    if (!meta || typeof meta !== 'object') return meta;
    var out = {};
    Object.keys(meta).forEach(function(k) {
        var n = renameRepo(k);
        // A renamed entry never overwrites one that already uses the new name.
        if (n !== k && meta[n]) return;
        var m = meta[k];
        if (m && Array.isArray(m.sources)) {
            var sources = [];
            m.sources.forEach(function(id) {
                var r = renameListId(id);
                if (sources.indexOf(r) < 0) sources.push(r);
            });
            m = Object.assign({}, m, { sources: sources });
        }
        out[n] = m;
    });
    return out;
}

export function migrateRepoLists(lists) {
    if (!Array.isArray(lists)) return lists;
    var seen = {};
    var out = [];
    lists.forEach(function(l) {
        if (!l) return;
        var next = l;
        if (isOldAppRepo(l.owner + '/' + l.repo)) {
            var slash = APP_REPO.indexOf('/');
            next = Object.assign({}, l, {
                id: renameListId(l.id),
                owner: APP_REPO.slice(0, slash),
                repo: APP_REPO.slice(slash + 1)
            });
        }
        if (next.parent) next = Object.assign({}, next, { parent: renameListId(next.parent) });
        if (seen[next.id]) return;
        seen[next.id] = true;
        out.push(next);
    });
    return out;
}

function readJson(storage, key) {
    try {
        var raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
}

function rewriteJson(storage, key, fn) {
    var value = readJson(storage, key);
    if (value === null) return;
    storage.setItem(key, JSON.stringify(fn(value)));
}

export function migrateStorage(storage) {
    if (!storage) return;
    try {
        Object.keys(LEGACY_KEYS).forEach(function(oldKey) {
            var value = storage.getItem(oldKey);
            if (value === null || value === undefined) return;
            var newKey = LEGACY_KEYS[oldKey];
            if (storage.getItem(newKey) === null) storage.setItem(newKey, value);
            storage.removeItem(oldKey);
        });

        var oldMeta = [];
        for (var i = 0; i < storage.length; i++) {
            var k = storage.key(i);
            if (k && k.indexOf(LEGACY_RELEASE_META_PREFIX) === 0) oldMeta.push(k);
        }
        oldMeta.forEach(function(k) {
            var repo = k.slice(LEGACY_RELEASE_META_PREFIX.length);
            // Cached release info of a renamed repo is dropped and fetched again.
            if (!isOldAppRepo(repo)) {
                var newKey = RELEASE_META_PREFIX + repo;
                if (storage.getItem(newKey) === null) storage.setItem(newKey, storage.getItem(k));
            }
            storage.removeItem(k);
        });

        rewriteJson(storage, STORAGE_KEYS.repoList, migrateRepoList);
        rewriteJson(storage, STORAGE_KEYS.repoMeta, migrateRepoMeta);
        rewriteJson(storage, STORAGE_KEYS.repoLists, migrateRepoLists);
        var active = storage.getItem(STORAGE_KEYS.activeRepo);
        if (active && isOldAppRepo(active)) storage.setItem(STORAGE_KEYS.activeRepo, APP_REPO);
    } catch (_) {}
}
