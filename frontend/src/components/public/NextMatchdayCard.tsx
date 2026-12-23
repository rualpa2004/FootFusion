import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { NextMatchday } from "../../services/public.service";
import { formatDayRange } from "../../utils/format";
import { matchesSummary } from "../../utils/public-stats";
import { PRIMARY_BUTTON_CLASSES } from "../form/button-styles";
import { Countdown } from "./Countdown";

interface NextMatchdayCardProps {
    matchday: NextMatchday | null;
    clockOffsetMs?: number;
}

/** Next matchday of the public page: when the lineups lock and the link to all its matches. */
export function NextMatchdayCard({matchday, clockOffsetMs}: Readonly<NextMatchdayCardProps>) {
    if (!matchday) {
        return (
            <section aria-label="Próxima jornada" className="self-start rounded-2xl border border-line bg-surface p-5 text-[13px] text-muted">
                No quedan jornadas por jugar esta temporada.
            </section>
        );
    }

    const {matches} = matchday;
    return (
        <section aria-label="Próxima jornada" className="flex flex-col gap-3 self-start rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-extrabold text-white">Jornada {matchday.number}</h2>
            <Countdown locksAt={matchday.locksAt} clockOffsetMs={clockOffsetMs}/>
            <p className="text-[13px] leading-[1.6] text-muted">
                {matchesSummary(matches)}, {formatDayRange(matchday.locksAt, matches.at(-1)?.date ?? matchday.locksAt)}.
            </p>
            <Link to="/proxima-jornada" className={PRIMARY_BUTTON_CLASSES}>Ver la próxima jornada<ArrowRight className="size-4" aria-hidden/></Link>
        </section>
    );
}
