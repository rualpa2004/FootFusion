/** Footer of the pages outside the app (public and authentication ones). */
export function SiteFooter() {
    return (
        <footer className="flex flex-col items-center justify-between gap-2 px-4 py-6 sm:h-[72px] sm:flex-row sm:px-14 sm:py-0 short:sm:h-12">
            <span className="text-xs text-muted">© 2026 FootFusion</span>
            <nav className="flex items-center gap-5">
                {/* TODO: link to the legal pages once they exist (e.g. /terms and /privacy). */}
                <span className="text-xs text-muted">Términos del servicio</span>
                <span className="text-xs text-muted">Política de privacidad</span>
            </nav>
        </footer>
    );
}
