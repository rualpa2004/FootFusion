import { Link, Outlet, useLocation } from "react-router-dom";
import { BrandLogo } from "../BrandLogo";
import { HeroPanel } from "../auth/HeroPanel";
import { SiteFooter } from "./SiteFooter";

function HeaderLogo() {
    return (
        <>
            <BrandLogo variant="circle" showName className="hidden xl:flex"/>
            <BrandLogo variant="horizontal" className="h-10 w-auto xl:hidden"/>
        </>
    );
}

/**
 * Shared frame of /login, /register and /completar-perfil: header, hero panel and footer.
 * The form card of each page is rendered through <Outlet/>.
 */
export function AuthLayout() {
    // In /completar-perfil the logo is not a link: leaving the page discards the unfinished Google sign-up
    const isSignUpUnfinished = useLocation().pathname === '/completar-perfil';

    return (
        <div className="flex min-h-screen flex-col bg-background">
            <header className="flex h-[88px] items-center justify-between px-4 short:h-16 sm:px-14">
                {isSignUpUnfinished ? <HeaderLogo/> : (
                    <Link
                        to="/"
                        title="Ir a la página pública de FootFusion"
                        className="-m-1.5 rounded-lg p-1.5 outline-none focus-visible:outline-2 focus-visible:outline-primary"
                    >
                        <HeaderLogo/>
                    </Link>
                )}
                <span className="hidden text-xs text-muted sm:inline">El Fantasy de fútbol definitivo</span>
            </header>

            <main className="flex flex-1 items-center gap-[100px] px-4 py-4 short:py-2 sm:px-14">
                <div className="hidden xl:block">
                    <HeroPanel/>
                </div>
                <div className="flex flex-1 justify-center">
                    <Outlet/>
                </div>
            </main>

            <SiteFooter/>
        </div>
    );
}
