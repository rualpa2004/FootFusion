import { ArrowRight, House, LogIn } from "lucide-react";
import type { ReactNode } from "react";
import { Link, ScrollRestoration } from "react-router-dom";
import { BrandLogo } from "../BrandLogo";
import { PRIMARY_BUTTON_CLASSES, SECONDARY_BUTTON_CLASSES } from "../form/button-styles";
import { SiteFooter } from "./SiteFooter";

interface PublicLayoutProps {
    signedIn: boolean;
    children: ReactNode;
}

/** Frame of the public pages: header with the access to the app (or to the home, with a session) and footer. */
export function PublicLayout({signedIn, children}: Readonly<PublicLayoutProps>) {
    return (
        <div className="flex min-h-screen flex-col bg-background">
            <header className="border-b border-line">
                <div className="mx-auto flex h-[76px] w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-14">
                    <Link to="/" className="rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-primary">
                        <BrandLogo variant="circle" showName className="hidden sm:flex" imageClassName="size-10"/>
                        <BrandLogo variant="circle" className="sm:hidden" imageClassName="size-10"/>
                    </Link>
                    <nav aria-label="Acceso" className="flex items-center gap-2 sm:gap-3">
                        {signedIn ? (
                            <Link to="/home" className={PRIMARY_BUTTON_CLASSES}><House className="size-4" aria-hidden/>Ir a mi inicio</Link>
                        ) : (
                            <>
                                <Link to="/login" className={SECONDARY_BUTTON_CLASSES}>
                                    <LogIn className="hidden size-4 sm:block" aria-hidden/>Iniciar sesión
                                </Link>
                                <Link to="/register" className={PRIMARY_BUTTON_CLASSES}>
                                    Crear cuenta<ArrowRight className="hidden size-4 sm:block" aria-hidden/>
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>
            <main className="mx-auto w-full max-w-[1280px] flex-1 pb-10">{children}</main>
            <SiteFooter/>
            {/* A new page starts at the top; the filter keeps the position (preventScrollReset in its links) */}
            <ScrollRestoration/>
        </div>
    );
}
