import { KeyRound, Plus, RotateCw, Trophy } from "lucide-react";
import { Link, useLoaderData } from "react-router-dom";
import { PRIMARY_BUTTON_CLASSES, SECONDARY_BUTTON_CLASSES } from "../components/form/button-styles";
import { HomeLeagueCard } from "../components/home/HomeLeagueCard";
import { PageHeader } from "../components/layout/PageHeader";
import { useAuth } from "../hooks/useAuth";
import { useLiveRevalidation } from "../hooks/useLiveRevalidation";
import type { homeLoader } from "../router/loaders/home";
import { JOIN_PARAM } from "../router/loaders/league";
import { formatClockTime } from "../utils/format";

function HomeActions() {
    return (
        <div className="flex flex-wrap gap-2.5">
            <Link to={`/leagues?${JOIN_PARAM}=1`} className={SECONDARY_BUTTON_CLASSES}>
                <KeyRound className="size-4" aria-hidden/>Unirse con código
            </Link>
            <Link to="/leagues/new" className={PRIMARY_BUTTON_CLASSES}>
                <Plus className="size-4" aria-hidden/>Crear liga
            </Link>
        </div>
    );
}

/** Home of the signed-in user: the main actions and a summary of each of their leagues. */
export function HomePage() {
    const {leagues, live, loadedAt} = useLoaderData<typeof homeLoader>();
    const {profile} = useAuth();
    useLiveRevalidation(live);

    return (
        <>
            <PageHeader title={`Hola, ${profile.name}`} subtitle={leagues.length > 0 ? 'Así van tus ligas' : 'Bienvenido a FootFusion'}/>

            {leagues.length === 0 ? (
                <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
                    <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                        <Trophy className="size-6" aria-hidden/>
                    </span>
                    <h2 className="font-display text-xl font-extrabold text-white">Todavía no juegas ninguna liga</h2>
                    <p className="max-w-md text-[13px] leading-relaxed text-muted">
                        Crea una liga con tus amigos o únete con un código para empezar a sumar puntos con los partidos reales.
                    </p>
                    <HomeActions/>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <HomeActions/>
                        {live && (
                            <span className="flex items-center gap-1.5 text-[11.5px] text-subtle">
                                <RotateCw className="size-3.5" aria-hidden/>Actualizado a las {formatClockTime(loadedAt)}
                            </span>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                        {leagues.map((league) => <HomeLeagueCard key={league.id} league={league}/>)}
                    </div>
                </>
            )}
        </>
    );
}
