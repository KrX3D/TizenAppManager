// One-time storage migration from the names used before v2.0.0.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    migrateStorage, STORAGE_KEYS, RELEASE_META_PREFIX, APP_REPO
} from '../../client/ui/src/utils/storageMigration.js';
import { parseListPath } from '../../client/ui/src/utils/repoLists.js';

function memoryStorage(init) {
    const data = new Map(Object.entries(init || {}));
    return {
        get length() { return data.size; },
        key(i) { return Array.from(data.keys())[i] ?? null; },
        getItem(k) { return data.has(k) ? data.get(k) : null; },
        setItem(k, v) { data.set(k, String(v)); },
        removeItem(k) { data.delete(k); },
        dump() { return Object.fromEntries(data); }
    };
}

function oldList(path, extra) {
    return Object.assign({ enabled: true, parent: null, status: 'ok', count: 2, syncedAt: 1 }, parseListPath(path), extra);
}

describe('migrateStorage', () => {
    it('does nothing on a fresh install', () => {
        const s = memoryStorage();
        migrateStorage(s);
        assert.deepEqual(s.dump(), {});
    });

    it('moves the old keys and renames the app repo everywhere', () => {
        const top = oldList('KrX3D/TizenBrewInstaller/repos.md');
        const nested = oldList('KrX3D/TizenBrewInstaller/more/apps.md', { parent: top.id });
        const other = oldList('KrX3D/lists/tv.md');
        const s = memoryStorage({
            tizenBrewRepo: 'KrX3D/TizenBrewInstaller',
            tizenBrewRepoList: JSON.stringify(['reisxd/TizenBrew', 'KrX3D/TizenBrewInstaller', 'KrX3D/TizenTube']),
            tizenBrewRepoLists: JSON.stringify([top, nested, other]),
            tizenBrewRepoMeta: JSON.stringify({
                'KrX3D/TizenTube': { locked: false, sources: [top.id, other.id] },
                'KrX3D/TizenBrewInstaller': { locked: true, sources: [nested.id] }
            }),
            'tb-github-token': 'ghp_x',
            'tb-release-meta:krx3d/tizentube': '{"v":1}',
            'tb-release-meta:krx3d/tizenbrewinstaller': '{"v":2}',
            unrelated: 'keep'
        });
        migrateStorage(s);
        const d = s.dump();

        assert.equal(d[STORAGE_KEYS.activeRepo], APP_REPO);
        assert.deepEqual(JSON.parse(d[STORAGE_KEYS.repoList]), ['reisxd/TizenBrew', APP_REPO, 'KrX3D/TizenTube']);
        assert.equal(d[STORAGE_KEYS.githubToken], 'ghp_x');
        assert.equal(d[RELEASE_META_PREFIX + 'krx3d/tizentube'], '{"v":1}');
        assert.equal(d[RELEASE_META_PREFIX + 'krx3d/tizenbrewinstaller'], undefined);
        assert.equal(d.unrelated, 'keep');

        const lists = JSON.parse(d[STORAGE_KEYS.repoLists]);
        assert.deepEqual(lists.map(l => l.id), [
            'krx3d/tizenappmanager/repos.md', 'krx3d/tizenappmanager/more/apps.md', 'krx3d/lists/tv.md'
        ]);
        assert.equal(lists[0].repo, 'TizenAppManager');
        assert.equal(lists[0].status, 'ok');
        assert.equal(lists[1].parent, 'krx3d/tizenappmanager/repos.md');

        const meta = JSON.parse(d[STORAGE_KEYS.repoMeta]);
        assert.deepEqual(meta['KrX3D/TizenTube'].sources, ['krx3d/tizenappmanager/repos.md', 'krx3d/lists/tv.md']);
        assert.deepEqual(meta[APP_REPO], { locked: true, sources: ['krx3d/tizenappmanager/more/apps.md'] });

        assert.ok(!Object.keys(d).some(k => /^tizenBrew|^tb-/.test(k)), 'old keys removed');
    });

    it('merges the old default and the fork entry into one', () => {
        const s = memoryStorage({
            tizenBrewRepoList: JSON.stringify(['reisxd/TizenBrewInstaller', 'KrX3D/TizenBrewInstaller'])
        });
        migrateStorage(s);
        assert.deepEqual(JSON.parse(s.getItem(STORAGE_KEYS.repoList)), [APP_REPO]);
    });

    it('keeps an empty list list (the default list was deleted)', () => {
        const s = memoryStorage({ tizenBrewRepoLists: '[]' });
        migrateStorage(s);
        assert.equal(s.getItem(STORAGE_KEYS.repoLists), '[]');
    });

    it('never overwrites data already stored under the new keys', () => {
        const s = memoryStorage({ tizenBrewRepo: 'old/one', [STORAGE_KEYS.activeRepo]: 'new/one' });
        migrateStorage(s);
        assert.equal(s.getItem(STORAGE_KEYS.activeRepo), 'new/one');
        assert.equal(s.getItem('tizenBrewRepo'), null);
    });

    it('changes nothing on a second run', () => {
        const s = memoryStorage({
            tizenBrewRepoList: JSON.stringify(['KrX3D/TizenBrewInstaller']),
            tizenBrewRepoLists: JSON.stringify([oldList('KrX3D/TizenBrewInstaller/repos.md')])
        });
        migrateStorage(s);
        const first = JSON.stringify(s.dump());
        migrateStorage(s);
        assert.equal(JSON.stringify(s.dump()), first);
    });

    it('survives broken JSON', () => {
        const s = memoryStorage({ tizenBrewRepoList: '{not json', tizenBrewRepoMeta: '{"a":' });
        assert.doesNotThrow(() => migrateStorage(s));
        assert.equal(s.getItem(STORAGE_KEYS.repoList), '{not json');
    });
});
