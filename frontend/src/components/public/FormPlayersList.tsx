import type { FormPlayer, FormPlayers } from "../../services/public.service";
import { formatPoints, formatPositionLabel } from "../../utils/format";
import { POSITION_PILL_COLORS } from "../position-styles";
import { EmptyNote, PublicSection } from "./PublicSection";

const BAR_MAX_PX = 26;
const BAR_MIN_PX = 2;       //A matchday without points (or negative) keeps its place in the chart

function Bars({player, matchdays, max}: Readonly<{player: FormPlayer; matchdays: number[]; max: number}>) {
    const detail = matchdays.map((matchday, index) => `J${matchday}: ${formatPoints(player.pointsByMatchday[index])}`).join(' · ');
    return (
        <span role="img" aria-label={`Puntos por jornada: ${detail}`} title={detail} className="hidden h-[26px] items-end gap-1 sm:flex">
            {matchdays.map((matchday, index) => (
                <i
                    key={matchday}
                    className="w-3.5 rounded-t-[3px] bg-primary/75"
                    style={{height: Math.max(BAR_MIN_PX, Math.round(player.pointsByMatchday[index] / max * BAR_MAX_PX))}}
                />
            ))}
        </span>
    );
}

/** Players with the most points on the last closed matchdays, with a bar for each one. */
export function FormPlayersList({formPlayers: {matchdays, players}}: Readonly<{formPlayers: FormPlayers}>) {
    const max = Math.max(1, ...players.flatMap((player) => player.pointsByMatchday));
    const lead = matchdays.length > 1
        ? `Puntos FootFusion en las últimas ${matchdays.length} jornadas, con la puntuación por defecto`
        : 'Puntos FootFusion en la última jornada, con la puntuación por defecto';

    return (
        <PublicSection title="Los más en forma" lead={lead}>
            {players.length === 0 ? <EmptyNote>Todavía no hay jornadas terminadas.</EmptyNote> : (
                <ol className="flex flex-col gap-1.5">
                    {players.map((player, index) => (
                        <li key={player.externalPlayerId} className="grid grid-cols-[20px_40px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px] sm:grid-cols-[20px_40px_minmax(0,1fr)_60px_44px]">
                            <span className="font-display font-extrabold text-muted">{index + 1}</span>
                            {player.positionGroup ? (
                                <span className={`rounded px-1.5 py-0.5 text-center text-[10px] font-extrabold ${POSITION_PILL_COLORS[player.positionGroup]}`}>
                                    {formatPositionLabel(player.positionGroup)}
                                </span>
                            ) : <span/>}
                            <span className="min-w-0">
                                <b className="block truncate text-white">{player.name}</b>
                                <span className="block truncate text-[11px] text-muted">
                                    {[player.teamName, player.competitionName].filter(Boolean).join(' · ')}
                                </span>
                            </span>
                            <Bars player={player} matchdays={matchdays} max={max}/>
                            <span className="text-right font-display text-lg font-extrabold text-primary">{formatPoints(player.total)}</span>
                        </li>
                    ))}
                </ol>
            )}
        </PublicSection>
    );
}
