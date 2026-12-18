import { HomeIcon, QuestionMarkCircleIcon } from '@heroicons/react/16/solid';
import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useContext } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { GlobalStateContext } from './ClientContext.jsx';
import Logo from '../assets/logo.svg';
import { useTranslation } from 'react-i18next';

function onHome() {
    return window.location.pathname === '/ui/dist/index.html' || window.location.pathname === '/ui/dist/index.html/';
}
// Down from the top bar on Home goes to the banner, not to whatever tile is
// nearest below.
function headerArrow(dir) {
    if (dir === 'down' && onHome()) {
        setFocus('home-card-install');
        return false;
    }
    return true;
}

function Button({ children, route, focus, focusKey }) {
    const location = useLocation();
    const goToRoute = () => location.route(`/ui/dist/index.html${route}`);
    const { ref, focusSelf, focused } = useFocusable({
        focusKey,
        onEnterPress: goToRoute,
        onArrowPress: headerArrow
    });

    if (focus) {
        useEffect(() => {
            focusSelf();
        }, []);
    }
    return (
        <button
            ref={ref}
            className={`flex items-center justify-center p-[1vh] ml-[0.6vw] rounded-full bg-slate-900 hover:bg-slate-700 text-slate-100 hover-effect ${focused ? 'focus' : ''}`}
            onClick={goToRoute}
        >
            {children}
        </button>
    );
}
// Sections shown as pills in the top bar; reachable with the remote (Up from
// the page, then Left/Right) and the mouse.
function Tab({ tab, on, label, first }) {
    const location = useLocation();
    const goToRoute = () => location.route(`/ui/dist/index.html${tab.route}`);
    const { ref, focused } = useFocusable({
        focusKey: 'nav-tab-' + tab.key,
        onEnterPress: goToRoute,
        onArrowPress: (dir) => (dir === 'left' && first ? false : headerArrow(dir))
    });
    return (
        <span
            ref={ref}
            onClick={goToRoute}
            className={`cursor-pointer whitespace-nowrap rounded-full px-[1.2vw] py-[0.8vh] mr-[0.4vw] text-[2.1vh] ${on ? 'bg-slate-100 text-ink font-bold' : 'text-slate-400 hover:text-slate-100'} ${focused ? 'focus' : ''}`}
        >
            {label}
        </span>
    );
}

// The PC installer (no Tizen APIs) only needs its own page: no tabs there.
const isDesktop = typeof tizen === 'undefined';

const TABS = [
    { key: 'apps', route: '/', match: ['', '/', '/saved-repos', '/add-repo-list'] },
    { key: 'install', route: '/install-from-gh', match: ['/install-from-gh', '/install-from-usb'] },
    { key: 'browser', route: '/remote-access', match: ['/remote-access'] },
    { key: 'settings', route: '/github-token', match: ['/github-token', '/about'] }
];

export default function Header() {
    const { state } = useContext(GlobalStateContext);
    const { t } = useTranslation();
    const location = useLocation();
    const sub = (location.path || '').replace('/ui/dist/index.html', '');

    return (
        <header className="inset-x-0 top-0 bg-ink h-[11vh] px-[3vw]">
            <nav aria-label="Global" className="flex items-center h-full">
                <img src={Logo} className="h-[6vh] w-[6vh]" />
                <span className="ml-[1vw] text-[3vh] font-semibold text-slate-100 whitespace-nowrap">Tizen App Manager</span>
                {!isDesktop && (
                    <div className="hidden lg:flex items-center ml-[3vw]">
                        {TABS.map((tab, i) => (
                            <Tab key={tab.key} tab={tab} first={i === 0} on={tab.match.indexOf(sub) >= 0} label={t('nav.' + tab.key)} />
                        ))}
                    </div>
                )}
                <div className="ml-auto flex items-center">
                    <span className="hidden md:inline-block mr-[1vw] text-[1.9vh] text-slate-400 whitespace-nowrap">
                        {t(state?.sharedData?.state || '...')}
                    </span>
                    <Button route="/" focus={true} focusKey="sn:focusable-item-1">
                        <HomeIcon className="h-[3.6vh] w-[3.6vh]" />
                    </Button>
                    <Button route="/about" focusKey="sn:focusable-item-2">
                        <QuestionMarkCircleIcon className="h-[3.6vh] w-[3.6vh]" />
                    </Button>
                </div>
            </nav>
        </header>
    );
}
