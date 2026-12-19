import { PITCH_ROWS } from "../../config/league.constants";
import type { StarterScore } from "../../services/matchday.service";
import { formatPoints as signedPoints, formatPositionLabel } from "../../utils/format";
import { zoneLabel } from "../../utils/matchday";
import { slotPosition } from "../../utils/lineup";
import { POSITION_PILL_COLORS } from "../position-styles";

// Goalkeeper first, as in the squad table
const LIST_ORDER = [...PITCH_ROWS].reverse();

// Text under a player: club and, when it applies, why his points are different from his average.
function explanation(starter: StarterScore, factor: number | null): string {
    const parts = [starter.teamName ?? ''];
    if (starter.matchesPlayed === 0) parts.push('no jugó');
    if (starter.zone) parts.push(`${zoneLabel(starter.zone, factor).toLowerCase()}`);
    if (starter.captain) parts.push(`capitán ×1,5 (${signedPoints(starter.basePoints)} → ${signedPoints(starter.points)})`);
    return parts.filter(Boolean).join(' · ');
}

// Starters of a played matchday with their matches and points, readable without the pitch.
export function PointsList({starters, matchday, factor}: Readonly<{starters: StarterScore[]; matchday: number; factor: number | null}>) {
    const ordered = [...starters].sort((a, b) =>
        LIST_ORDER.indexOf(slotPosition(a.slot)) - LIST_ORDER.indexOf(slotPosition(b.slot)) || a.slot.localeCompare(b.slot));

    return (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5" aria-labelledby="points-title">
            <div>
                <h2 id="points-title" className="font-display text-lg font-bold text-white">PUNTOS DE LA JORNADA</h2>
                <p className="text-xs text-muted">Titulares de la jornada {matchday}</p>
            </div>
            {ordered.length === 0 ? (
                <p className="text-xs text-muted">No tenía ningún titular en esta jornada.</p>
            ) : (
                <table className="w-full text-[13px]">
                    <thead>
                        <tr className="text-left text-[11px] font-bold text-muted">
                            <th scope="col" className="py-1.5 pr-2">POS.</th>
                            <th scope="col" className="py-1.5 pr-2">JUGADOR</th>
                            <th scope="col" className="py-1.5 pr-2 text-center"><abbr title="Partidos jugados">PJ</abbr></th>
                            <th scope="col" className="py-1.5 text-right">PTS</th>
                        </tr>
                    </thead>
                    <tbody>
                        {ordered.map((starter) => {
                            const position = slotPosition(starter.slot);
                            return (
                                <tr key={starter.slot} className="border-t border-line">
                                    <td className="py-2 pr-2">
                                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${POSITION_PILL_COLORS[position]}`}>
                                            {formatPositionLabel(position)}
                                        </span>
                                    </td>
                                    <td className="max-w-0 py-2 pr-2">
                                        <b className="block truncate text-white">{starter.name}{starter.captain ? ' (C)' : ''}</b>
                                        <span className="block truncate text-[11px] text-muted">{explanation(starter, factor)}</span>
                                    </td>
                                    <td className="py-2 pr-2 text-center text-muted">{starter.matchesPlayed}</td>
                                    <td className={`py-2 text-right font-display font-extrabold ${starter.points < 0 ? 'text-[#FF8A82]' : 'text-white'}`}>
                                        {signedPoints(starter.points)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </section>
    );
}
