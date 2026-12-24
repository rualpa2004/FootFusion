import type { PlayerRecord, PublicRecords } from "../../services/public.service";
import { formatPoints } from "../../utils/format";
import { PublicSection } from "./PublicSection";

function holder({name, matchday}: PlayerRecord): string {
    return matchday === null ? name : `${name}, J${matchday}`;
}

/** Records of every league, without users or fantasy teams. Hidden until a league closes its first matchday. */
export function RecordsSection({records}: Readonly<{records: PublicRecords}>) {
    const {bestTeamMatchday, bestPlayerMatchday, bestCaptainMatchday, mostPicked} = records;
    const items: {value: string; text: string}[] = [];
    if (bestTeamMatchday !== null) {
        items.push({value: `${formatPoints(bestTeamMatchday)} pts`, text: 'Mejor jornada de un equipo'});
    }
    if (bestPlayerMatchday) {
        items.push({value: `${formatPoints(bestPlayerMatchday.points)} pts`, text: `Mejor jornada de un jugador (${holder(bestPlayerMatchday)})`});
    }
    if (bestCaptainMatchday) {
        items.push({value: `${formatPoints(bestCaptainMatchday.points)} pts`, text: `Mejor capitán de una jornada (${holder(bestCaptainMatchday)}, con el ×1,5)`});
    }
    if (mostPicked) {
        items.push({value: `${mostPicked.percentage} %`, text: `de las ligas tuvieron a ${mostPicked.name} de titular en su última jornada, el jugador más alineado`});
    }
    if (items.length === 0) return null;

    return (
        <PublicSection title="Récords de FootFusion" className="px-4 py-7 sm:px-14">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {items.map(({value, text}) => (
                    <li key={text} className="rounded-[14px] border border-line bg-surface p-4">
                        <b className="block font-display text-[26px] leading-tight font-extrabold text-warning">{value}</b>
                        <span className="text-xs leading-normal text-muted">{text}</span>
                    </li>
                ))}
            </ul>
        </PublicSection>
    );
}
