import { createContext } from 'preact';
import { useReducer } from 'preact/hooks';
import { applySyncResults, removeRepoList, addRepoList } from '../utils/repoLists.js';
import { migrateStorage, STORAGE_KEYS, DEFAULT_REPOS, DEFAULT_REPO_LIST } from '../utils/storageMigration.js';

// Must run before the initial state below reads localStorage.
migrateStorage(typeof localStorage !== 'undefined' ? localStorage : null);

const FALLBACK_REPO = DEFAULT_REPOS[0];

function loadRepoList() {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.repoList);
        if (stored) return JSON.parse(stored);
    } catch (_) {}
    saveRepoList(DEFAULT_REPOS);
    return DEFAULT_REPOS;
}

function saveRepoList(list) {
    try { localStorage.setItem(STORAGE_KEYS.repoList, JSON.stringify(list)); } catch (_) {}
}

function loadJson(key, fallback) {
    try {
        const stored = localStorage.getItem(key);
        if (stored) return JSON.parse(stored);
    } catch (_) {}
    return fallback;
}

// The default repo list (repos.md in this repo) is only seeded while the user
// has never had any lists; deleting it sticks.

function loadRepoLists() {
    const stored = loadJson(STORAGE_KEYS.repoLists, null);
    if (stored) return stored;
    const lists = addRepoList([], DEFAULT_REPO_LIST) || [];
    saveJson(STORAGE_KEYS.repoLists, lists);
    return lists;
}

function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}

// After a sync/remove the active repo may be gone: fall back like REMOVE_REPO.
function persistRepoState(state, next) {
    saveRepoList(next.repoList);
    saveJson(STORAGE_KEYS.repoLists, next.repoLists);
    saveJson(STORAGE_KEYS.repoMeta, next.repoMeta);
    const active = next.repoList.indexOf(state.sharedData.activeRepo) >= 0
        ? state.sharedData.activeRepo
        : (next.repoList[0] ?? FALLBACK_REPO);
    try { localStorage.setItem(STORAGE_KEYS.activeRepo, active); } catch (_) {}
    return { ...state, sharedData: { ...state.sharedData, ...next, activeRepo: active } };
}

const initialState = {
    sharedData: {
        activeRepo: localStorage.getItem(STORAGE_KEYS.activeRepo) || FALLBACK_REPO,
        repoList: loadRepoList(),
        repoLists: loadRepoLists(),
        repoMeta: loadJson(STORAGE_KEYS.repoMeta, {}),
        state: null,
        directory: [],
        error: { message: null, dissapear: false },
        qrCodeShow: false,
        connectedToTV: false,
        versionRefreshTick: 0,
        githubTokenUrls: [],
        remoteAccess: { urls: [], pin: '' }
    },
    client: null
};

function reducer(state, action) {
    switch (action.type) {
        case 'SET_SHARED_DATA':
            return { ...state, sharedData: action.payload };
        case 'SET_CLIENT':
            if (state.client) return state;
            return { ...state, client: action.payload };
        case 'SET_STATE':
            return { ...state, sharedData: { ...state.sharedData, state: action.payload } };
        case 'SET_ERROR':
            // Also drops the install step, which would otherwise stay on e.g. "downloading".
            return { ...state, sharedData: { ...state.sharedData, error: action.payload, state: null } };
        case 'SET_DIRECTORY':
            return { ...state, sharedData: { ...state.sharedData, directory: action.payload } };
        case 'SET_QR_CODE':
            return { ...state, sharedData: { ...state.sharedData, qrCodeShow: action.payload } };
        case 'SET_GITHUB_TOKEN_URLS':
            return { ...state, sharedData: { ...state.sharedData, githubTokenUrls: action.payload } };
        case 'SET_REMOTE_ACCESS':
            return { ...state, sharedData: { ...state.sharedData, remoteAccess: action.payload } };
        case 'SET_CONNECTED_TO_TV':
            return { ...state, sharedData: { ...state.sharedData, connectedToTV: action.payload } };
        case 'REFRESH_VERSIONS':
            return {
                ...state,
                sharedData: {
                    ...state.sharedData,
                    versionRefreshTick: (state.sharedData.versionRefreshTick || 0) + 1
                }
            };
        case 'SET_ACTIVE_REPO':
            localStorage.setItem(STORAGE_KEYS.activeRepo, action.payload);
            return { ...state, sharedData: { ...state.sharedData, activeRepo: action.payload } };
        case 'ADD_REPO': {
            const repo = action.payload.trim();
            if (!repo) return state;
            const existing = state.sharedData.repoList;
            if (existing.includes(repo)) {
                // Adding a list-managed repo by hand pins it.
                const m = state.sharedData.repoMeta[repo];
                if (!m || m.locked) return state;
                const repoMeta = { ...state.sharedData.repoMeta, [repo]: { ...m, locked: true } };
                saveJson(STORAGE_KEYS.repoMeta, repoMeta);
                return { ...state, sharedData: { ...state.sharedData, repoMeta } };
            }
            const next = [...existing, repo];
            saveRepoList(next);
            return { ...state, sharedData: { ...state.sharedData, repoList: next } };
        }
        case 'REMOVE_REPO': {
            const next = state.sharedData.repoList.filter(r => r !== action.payload);
            saveRepoList(next);
            if (state.sharedData.repoMeta[action.payload]) {
                const { [action.payload]: _gone, ...repoMeta } = state.sharedData.repoMeta;
                saveJson(STORAGE_KEYS.repoMeta, repoMeta);
                state = { ...state, sharedData: { ...state.sharedData, repoMeta } };
            }
            const activeRepo = state.sharedData.activeRepo === action.payload
                ? (next[0] ?? FALLBACK_REPO)
                : state.sharedData.activeRepo;
            localStorage.setItem(STORAGE_KEYS.activeRepo, activeRepo);
            return { ...state, sharedData: { ...state.sharedData, repoList: next, activeRepo } };
        }
        case 'TOGGLE_REPO_LOCK': {
            const repo = action.payload;
            const m = state.sharedData.repoMeta[repo];
            // No meta = added by hand = locked, so the first toggle unlocks it.
            const locked = m ? !m.locked : false;
            const repoMeta = { ...state.sharedData.repoMeta, [repo]: { sources: m ? m.sources : [], locked } };
            saveJson(STORAGE_KEYS.repoMeta, repoMeta);
            return { ...state, sharedData: { ...state.sharedData, repoMeta } };
        }
        case 'ADD_REPO_LIST': {
            const repoLists = addRepoList(state.sharedData.repoLists, action.payload);
            if (!repoLists) return state;
            saveJson(STORAGE_KEYS.repoLists, repoLists);
            return { ...state, sharedData: { ...state.sharedData, repoLists } };
        }
        case 'TOGGLE_REPO_LIST': {
            const repoLists = state.sharedData.repoLists.map(l => l.id === action.payload ? { ...l, enabled: !l.enabled } : l);
            saveJson(STORAGE_KEYS.repoLists, repoLists);
            return { ...state, sharedData: { ...state.sharedData, repoLists } };
        }
        case 'REMOVE_REPO_LIST': {
            const { repoList, repoLists, repoMeta } = state.sharedData;
            return persistRepoState(state, removeRepoList(repoList, repoLists, repoMeta, action.payload));
        }
        case 'RESTORE_SETTINGS': {
            const { repoList, repoLists, repoMeta, activeRepo } = action.payload;
            const restored = persistRepoState(state, { repoList, repoLists, repoMeta });
            if (activeRepo && repoList.indexOf(activeRepo) >= 0) {
                try { localStorage.setItem(STORAGE_KEYS.activeRepo, activeRepo); } catch (_) {}
                return { ...restored, sharedData: { ...restored.sharedData, activeRepo } };
            }
            return restored;
        }
        case 'APPLY_REPO_SYNC': {
            const { repoList, repoLists, repoMeta } = state.sharedData;
            return persistRepoState(state, applySyncResults(repoList, repoLists, repoMeta, action.payload.results, action.payload.now));
        }
        default:
            return state;
    }
}

export const GlobalStateContext = createContext();

export function GlobalStateProvider({ children }) {
    const [state, dispatch] = useReducer(reducer, initialState);
    return (
        <GlobalStateContext.Provider value={{ state, dispatch }}>
            {children}
        </GlobalStateContext.Provider>
    );
}
