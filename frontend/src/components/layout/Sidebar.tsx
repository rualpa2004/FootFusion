import { ArrowLeftRight, Calendar, ChartColumn, LayoutDashboard, Shirt, Trophy, type LucideIcon } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useManagerSummary } from "../../hooks/useManagerSummary";
import { hasProfilePage } from "../../utils/profile";
import { BrandLogo } from "../BrandLogo";
import { UserAvatar } from "../UserAvatar";
import { LogoutButton } from "./LogoutButton";

interface NavItem {
    label: string;
    icon: LucideIcon;
    /** Route of the section. Items without it are rendered disabled. */
    to?: string;
}

// Team pages (/leagues/5/team, /leagues/5/teams/7) belong to the "Alineación" section, not to "Ligas"
const TEAM_PAGE_PATTERN = /^\/leagues\/\d+\/teams?(\/|$)/;

// TODO: add `to` to each item as its page is created (e.g. '/market',
// '/matchday', '/stats') and register the route as a child of the protected layout in router/index.tsx.
const NAV_ITEMS: NavItem[] = [
    {label: 'Inicio', icon: LayoutDashboard, to: '/home'},
    // /lineup opens the lineup of the last league opened (or the list of leagues)
    {label: 'Alineación', icon: Shirt, to: '/lineup'},
    {label: 'Mercado', icon: ArrowLeftRight},
    {label: 'Ligas', icon: Trophy, to: '/leagues'},
    {label: 'Jornada', icon: Calendar},
    {label: 'Estadísticas', icon: ChartColumn}
];

const ITEM_BASE_CLASSES = 'flex items-center gap-3 rounded-lg px-4 py-3 text-sm';
const USER_BLOCK_CLASSES = '-m-1.5 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5';

function leaguesCountLabel(count: number): string {
    return count === 1 ? '1 liga' : `${count} ligas`;
}

export function Sidebar() {
    const {profile} = useAuth();
    const summary = useManagerSummary();
    const isTeamPage = TEAM_PAGE_PATTERN.test(useLocation().pathname);
    // The NavLink of "/leagues" also matches the team pages, and the one of "/lineup" never does (it redirects)
    const isItemActive = (to: string, isActive: boolean) => to === '/lineup' ? isTeamPage : isActive && !isTeamPage;

    const userSummary = (
        <>
            <UserAvatar name={profile.name} photoUrl={profile.profilePhoto}/>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold text-white">{profile.name}</span>
                {summary && <span className="text-[11px] text-primary">{leaguesCountLabel(summary.leaguesCount)}</span>}
            </div>
        </>
    );

    return (
        <aside className="hidden w-[220px] shrink-0 flex-col gap-8 border-r border-line bg-surface p-6 lg:flex">
            {/* The brand leads to the public page with the global stats, also with the session open */}
            <Link
                to="/"
                title="Ir a la página pública de FootFusion"
                className="-m-1.5 self-start rounded-lg p-1.5 outline-none focus-visible:outline-2 focus-visible:outline-primary"
            >
                <BrandLogo variant="circle" showName/>
            </Link>

            <nav className="flex flex-col gap-2">
                {NAV_ITEMS.map(({label, icon: Icon, to}) => to ? (
                    <NavLink
                        key={label}
                        to={to}
                        className={({isActive}) => `${ITEM_BASE_CLASSES} ${
                            isItemActive(to, isActive)
                                ? 'bg-primary-soft font-bold text-primary'
                                : 'font-medium text-text hover:bg-surface-raised'
                        }`}
                    >
                        {({isActive}) => (
                            <>
                                <Icon className={`size-[18px] ${isItemActive(to, isActive) ? 'text-primary' : 'text-muted'}`} aria-hidden/>
                                {label}
                            </>
                        )}
                    </NavLink>
                ) : (
                    <span
                        key={label}
                        aria-disabled
                        title="Próximamente"
                        className={`${ITEM_BASE_CLASSES} cursor-not-allowed font-medium text-text opacity-50`}
                    >
                        <Icon className="size-[18px] text-muted" aria-hidden/>
                        {label}
                    </span>
                ))}
            </nav>

            <div className="flex items-center gap-2 border-t border-line pt-6">
                {hasProfilePage(profile) ? (
                    <NavLink
                        to={'/profile'}
                        title="Mi perfil"
                        className={({isActive}) => `${USER_BLOCK_CLASSES} transition-colors ${
                            isActive ? 'bg-primary-soft' : 'hover:bg-surface-raised'
                        }`}
                    >
                        {userSummary}
                    </NavLink>
                ) : (
                    // The administrator has no profile page: the block only shows who is signed in
                    <div className={USER_BLOCK_CLASSES}>{userSummary}</div>
                )}
                <LogoutButton size="sm"/>
            </div>
        </aside>
    );
}