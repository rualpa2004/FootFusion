import { AlertCircle, Shirt } from "lucide-react";
import { Link } from "react-router-dom";
import type { HomeLeague } from "../../router/loaders/home";
import { formatMatchdayTime } from "../../utils/format";
import { PRIMARY_BUTTON_CLASSES } from "../form/button-styles";

// Warning with the number of incomplete lineups and the first one to lock. `leagues` comes ordered by lock time.
export function IncompleteLineupsNotice({leagues}: Readonly<{leagues: HomeLeague[]}>) {
    const first = leagues.at(0);
    if (!first?.next) return null;
    const single = leagues.length === 1;
    const lock = formatMatchdayTime(first.next.locksAt);

    return (
        <section
            aria-label="Alineaciones pendientes"
            className="flex flex-col gap-3.5 rounded-2xl border border-warning/35 bg-warning/8 px-4.5 py-4 sm:flex-row sm:items-center"
        >
            <AlertCircle className="size-[22px] shrink-0 text-warning" aria-hidden/>
            <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-bold text-white">
                    {single ? 'Te falta 1 alineación por completar' : `Te faltan ${leagues.length} alineaciones por completar`}
                </h2>
                <p className="text-[13px] leading-normal break-words text-text">
                    {single ? `La de ${first.name} cierra el ${lock}.` : `La primera en cerrar es la de ${first.name}, el ${lock}.`}
                </p>
            </div>
            <Link to={`/leagues/${first.id}/team`} className={PRIMARY_BUTTON_CLASSES}>
                <Shirt className="size-4" aria-hidden/>{single ? 'Completar alineación' : 'Completar la primera'}
            </Link>
        </section>
    );
}
