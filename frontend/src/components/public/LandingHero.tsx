import { ArrowRight, House, LogIn } from "lucide-react";
import { Link } from "react-router-dom";
import type { PublicCounters } from "../../services/public.service";
import { formatNumber } from "../../utils/format";
import { PRIMARY_BUTTON_CLASSES, SECONDARY_BUTTON_CLASSES } from "../form/button-styles";

function Counter({value, one, many, highlight = false}: Readonly<{value: number; one: string; many: string; highlight?: boolean}>) {
    return (
        <li className="rounded-[14px] border border-line bg-surface p-[18px]">
            <b className={`block font-display text-[32px] leading-tight font-extrabold ${highlight ? 'text-primary' : 'text-white'}`}>{formatNumber(value)}</b>
            <span className="text-[12.5px] text-muted">{value === 1 ? one : many}</span>
        </li>
    );
}

/** Main message of the public page with the calls to action and the figures of the app. */
export function LandingHero({signedIn, counters}: Readonly<{signedIn: boolean; counters?: PublicCounters}>) {
    return (
        <section className="grid items-center gap-10 px-4 pt-10 pb-8 sm:px-14 sm:pt-14 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
            <div>
                <h1 className="font-display text-4xl leading-[1.04] font-extrabold text-white sm:text-[50px]">
                    Tu liga fantasy con los <span className="text-primary">partidos reales</span> de las 5 grandes ligas
                </h1>
                <p className="mt-4 max-w-[520px] text-[15px] leading-[1.65] text-muted">
                    Crea una liga con tus amigos, alinea a tu once cada semana y suma puntos con lo que pasa en LaLiga,
                    Premier League, Serie A, Bundesliga, Ligue 1 y Champions League.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                    {signedIn ? (
                        <Link to="/home" className={PRIMARY_BUTTON_CLASSES}><House className="size-4" aria-hidden/>Ir a mi inicio</Link>
                    ) : (
                        <>
                            <Link to="/register" className={PRIMARY_BUTTON_CLASSES}>Crear cuenta gratis<ArrowRight className="size-4" aria-hidden/></Link>
                            <Link to="/login" className={SECONDARY_BUTTON_CLASSES}><LogIn className="size-4" aria-hidden/>Ya tengo cuenta</Link>
                        </>
                    )}
                </div>
            </div>
            {counters && (
                <ul aria-label="FootFusion en cifras" className="grid grid-cols-2 gap-3">
                    <Counter value={counters.managers} one="mánager registrado" many="mánagers registrados" highlight/>
                    <Counter value={counters.leagues} one="liga creada" many="ligas creadas"/>
                    <Counter value={counters.competitions} one="competición cubierta" many="competiciones cubiertas"/>
                    <Counter value={counters.matchesWithStats} one="partido analizado esta temporada" many="partidos analizados esta temporada"/>
                </ul>
            )}
        </section>
    );
}
