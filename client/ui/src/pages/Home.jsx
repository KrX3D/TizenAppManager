import { ArrowDownIcon, ArrowPathIcon, BookmarkIcon, KeyIcon, ComputerDesktopIcon } from '@heroicons/react/16/solid';
import { useContext, useRef, useState, useEffect } from 'preact/hooks';
import { GlobalStateContext } from '../components/ClientContext.jsx';
import Item from '../components/Item.jsx';
import SignInQrCode from '../assets/signInQrCode.png';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'preact-iso';
import { Events } from '../components/WebSocketClient.js';
import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import {
    repoLabel,
    isKnownRepo,
    getInstalledVersion,
    fetchLatestVersionInfo,
    isUpdateAvailable
} from '../utils/versionInfo.js';
import { useGitHubToken, maskToken } from '../utils/githubToken.js';

import { PKG, PKG_ID } from '../utils/knownApps.js';
import { APP_REPO } from '../utils/storageMigration.js';

export default function Home() {
    const isTizenApiAvailable = typeof tizen !== 'undefined' && tizen.application && tizen.application.getAppInfo;
    const context = useContext(GlobalStateContext);
    const { t } = useTranslation();
    const loc = useLocation();
    const didRunRef = useRef(false);

    if (!isTizenApiAvailable) loc.route('/ui/dist/index.html/desktop');

    const activeRepo = context.state.sharedData.activeRepo;
    const versionRefreshTick = context.state.sharedData.versionRefreshTick || 0;
    const label = repoLabel(activeRepo);
    const installedVersion = getInstalledVersion(activeRepo);
    const installed = installedVersion !== null;

    const [latestVersion, setLatestVersion] = useState(null);
    const [latestSource, setLatestSource] = useState('unavailable');
    const [loadingLatest, setLoadingLatest] = useState(false);
    const [latestError, setLatestError] = useState(null);
    const githubToken = useGitHubToken();

    // Only start the version fetch once the WebSocket client is confirmed alive,
    // and wait 2 s before the first attempt so the network stack has time to settle
    // (especially important after a cold reboot on Tizen).
    useEffect(() => {
        if (!activeRepo || !context.state.client) return;

        setLatestVersion(null);
        setLatestSource('unavailable');
        setLatestError(null);
        setLoadingLatest(true);

        let cancelled = false;
        let timer = null;

        function loadLatest(attempt) {
            fetchLatestVersionInfo(activeRepo)
                .then(info => {
                    if (cancelled) return;

                    // Retrying won't help against a rate limit or a bad token.
                    if ((info.latestSource || 'unavailable') === 'unavailable' && !info.error && attempt < 2) {
                        timer = setTimeout(() => loadLatest(attempt + 1), 3000);
                        return;
                    }

                    setLatestVersion(info.latestVersion);
                    setLatestSource(info.latestSource || 'unavailable');
                    setLatestError(info.error || null);
                    setLoadingLatest(false);
                })
                .catch(() => {
                    if (cancelled) return;
                    if (attempt < 2) {
                        timer = setTimeout(() => loadLatest(attempt + 1), 3000);
                    } else {
                        setLoadingLatest(false);
                    }
                });
        }

        // 2 s grace period on first load: lets the service finish starting and
        // gives the TV network stack time to come up before we hit the GitHub
        // API. Later refreshes (resume, install finished) go out immediately.
        timer = setTimeout(() => loadLatest(0), versionRefreshTick === 0 ? 2000 : 0);

        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeRepo, versionRefreshTick, context.state.client]);

    const updateAvailable = isUpdateAvailable(installedVersion, latestVersion);

    const ownPkgId = (() => {
        try { return tizen.application.getAppInfo().packageId; } catch (_) { return null; }
    })();

    useEffect(() => {
        const { client } = context.state;
        if (client !== null && client.socket && client.socket.readyState === WebSocket.OPEN && !didRunRef.current) {
            didRunRef.current = true;
            if (ownPkgId === PKG_ID.USB_BOOTSTRAP) {
                alert(t('installer.installingAgain'));
                client.send({ type: Events.InstallPackage, payload: { url: APP_REPO } });
            }
            try {
                if (ownPkgId === PKG_ID.APP_MANAGER) {
                    tizen.application.getAppInfo(PKG.USB_BOOTSTRAP);
                    alert(t('installer.alreadyInstalled'));
                }
            } catch (_) {}
        }
    }, [context.state.client]);

    useEffect(() => {
        const retries = [60, 180, 420, 900];
        retries.forEach(delay => {
            setTimeout(() => {
                if (window.location.pathname === '/ui/dist/index.html' || window.location.pathname === '/ui/dist/index.html/') {
                    setFocus('home-card-install');
                }
            }, delay);
        });
    }, []);

    return (
        <div className="relative isolate px-[3vw] pt-[2vh]">
            {context.state.sharedData.qrCodeShow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
                    <div className="p-8 rounded-2xl shadow-2xl max-w-full bg-slate-900 text-white">
                        <h3 className="text-3xl font-bold mb-4">{t('resigning.resigningRequired')}</h3>
                        <p className="text-xl mb-4 whitespace-pre">{t('resigning.resigningRequiredDesc')}</p>
                        <img src={SignInQrCode} alt="Sign In QR Code" className="mt-2 w-80 h-80 max-w-full max-h-[60vw] object-contain mx-auto border-8 rounded-lg" />
                        <p className="mt-4 text-lg">{t('resigning.resigningRequiredAccessInfo', { ip: webapis.network.getIp() })}</p>
                        <p className="mt-4 text-3xl font-bold">{t('resigning.resigningPin', { pin: context.state.sharedData.qrCodeShow.pin })}</p>
                        <p className="mt-4 text-lg">{t('resigning.resigningDeviceSameNetwork')}</p>
                    </div>
                </div>
            )}

            <Item
                focusKey="home-card-install"
                upFocusKey="nav-tab-apps"
                className="ember-banner no-zoom rounded-[3vh] h-[34vh] px-[3vw] py-[4vh] mb-[4vh] text-white"
                onClick={() => {
                    context.state.client.send({ type: Events.InstallPackage, payload: { url: activeRepo } });
                }}
            >
                <p className="uppercase tracking-widest font-bold text-[1.8vh] text-white/80">
                    {updateAvailable ? t('home.updateAvailable') : installed ? t('home.installed') : t('home.notInstalled')}
                </p>
                <h2 className="text-[5.2vh] leading-tight font-bold mt-[1vh] truncate">{label}</h2>
                <p className="text-[2.2vh] text-white/90 mt-[0.5vh] truncate">
                    {installed && installedVersion ? installedVersion : ''}
                    {installed && installedVersion && latestVersion && updateAvailable ? ' \u2192 ' + latestVersion : ''}
                    {installed && installedVersion ? ' \u00b7 ' : ''}
                    {latestVersion && latestSource === 'cache_fresh' ? t('home.cached') + ' \u00b7 ' : ''}
                    {latestVersion && latestSource === 'cache_stale' ? t('home.cachedStale') + ' \u00b7 ' : ''}
                    {activeRepo}
                </p>
                <div className="flex items-center mt-[2.5vh]">
                    <span className="inline-flex items-center rounded-full bg-white text-ink font-bold text-[2.2vh] px-[1.6vw] py-[1.2vh] mr-[1vw]">
                        {installed
                            ? <ArrowPathIcon className="h-[2.6vh] w-[2.6vh] mr-[0.5vw]" />
                            : <ArrowDownIcon className="h-[2.6vh] w-[2.6vh] mr-[0.5vw]" />}
                        {installed ? t('installer.update', { label }) : t('installer.install', { label })}
                    </span>
                    <span className="text-[1.8vh] text-white/80">
                        {latestVersion && !updateAvailable && installed && latestSource === 'online' ? '\u2713 ' + t('home.upToDate') : ''}
                        {loadingLatest && !latestVersion ? t('home.checking') : ''}
                    </span>
                </div>
                {!loadingLatest && !latestVersion && latestSource === 'unavailable' && (
                    <p className="text-[1.7vh] text-amber-200 mt-[1vh]">{latestError ? t(latestError.key, latestError.args) : t('installer.latestUnavailable')}</p>
                )}
                {latestVersion && latestError && (
                    <p className="text-[1.7vh] text-amber-200 mt-[1vh]">{t(latestError.key, latestError.args)}</p>
                )}
                {!isKnownRepo(activeRepo) && (
                    <p className="text-[1.7vh] text-white/70 mt-[1vh]">{t('installer.versionUnknown')}</p>
                )}
            </Item>

            <div className="flex flex-wrap">
                <Tile focusKey="home-card-saved" icon={BookmarkIcon} accent
                    title={t('savedRepos.button')}
                    sub={t('savedRepos.desc', { count: context.state.sharedData.repoList.length })}
                    onClick={() => loc.route('/ui/dist/index.html/saved-repos')} />
                <Tile focusKey="home-card-gh" icon={ArrowDownIcon}
                    title={t('installer.installFromGH')}
                    sub={t('home.ghDesc')}
                    onClick={() => loc.route('/ui/dist/index.html/install-from-gh')} />
                <Tile focusKey="home-card-usb" icon={ArrowDownIcon}
                    title={t('installer.installFromUSB')}
                    sub={t('home.usbDesc')}
                    onClick={() => loc.route('/ui/dist/index.html/install-from-usb')} />
                <Tile focusKey="home-card-remote" icon={ComputerDesktopIcon}
                    title={t('remoteAccess.button')}
                    sub={t('remoteAccess.desc')}
                    onClick={() => loc.route('/ui/dist/index.html/remote-access')} />
                <Tile focusKey="home-card-token" icon={KeyIcon} last
                    title={t('githubToken.button')}
                    sub={githubToken ? t('githubToken.saved', { token: maskToken(githubToken) }) : t('githubToken.none')}
                    subClass={githubToken ? 'text-emerald-400' : 'text-slate-400'}
                    onClick={() => loc.route('/ui/dist/index.html/github-token')} />
            </div>
        </div>
    );
}

function Tile({ focusKey, icon: Icon, title, sub, subClass, accent, last, onClick }) {
    return (
        <Item
            focusKey={focusKey}
            upFocusKey="home-card-install"
            stopRight={last}
            className="bg-slate-900 rounded-[2.4vh] p-[2.4vh] w-[17.8vw] h-[23vh] mr-[1.2vw] last:mr-0 mb-[2.4vh] overflow-hidden"
            onClick={onClick}
        >
            <div className={`flex items-center justify-center rounded-[1.6vh] h-[6.4vh] w-[6.4vh] ${accent ? 'ember-gradient text-white' : 'bg-slate-800 text-ember-400'}`}>
                <Icon className="h-[3.4vh] w-[3.4vh]" />
            </div>
            <h3 className="mt-[1.8vh] text-[2.3vh] font-semibold text-slate-100 leading-tight">{title}</h3>
            <p className={`mt-[0.6vh] text-[1.7vh] leading-snug ${subClass || 'text-slate-400'}`}>{sub}</p>
        </Item>
    );
}
