import { AlertCircle, ArrowRight, CheckCircle2, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { DEFAULT_FORMATION, LINEUP_SIZE } from "../../config/lineup.constants";
import { MATCHDAY_PARAM } from "../../router/loaders/league";
import type { MatchdayScores, TeamMatchdayScore } from "../../services/matchday.service";
import { formatClockTime, formatPoints as signedPoints, formatRank, formatReward } from "../../utils/format";
import { emptyDraft, isFormation, slotPosition, type LineupDraft } from "../../utils/lineup";
import { matchdayAverage, type MatchdayStanding } from "../../utils/matchday";
import { LineupPitch } from "../lineup/LineupPitch";
import { PointsList } from "./PointsList";
import { ScoredPlayer } from "./ScoredPlayer";

interface MatchdayPointsBoardProps {
    leagueId: number;
    teamId: number;
    isMine: boolean;
    scores: MatchdayScores;
    standings: MatchdayStanding[];
    /** Multiplier of the league in the final matchdays (null without multipliers). */
    factor: number | null;
    loadedAt: string;
}

/** Pitch of the lineup the team played with: its formation and the starter of each slot. */
function playedDraft(team: TeamMatchdayScore | undefined): LineupDraft {
    const draft = emptyDraft(team && isFormation(team.formation) ? team.formation : DEFAULT_FORMATION);
    for (const starter of team?.starters ?? []) {
        if (starter.slot in draft.slots) draft.slots[starter.slot] = starter.playerPropertyId;
    }
    return draft;
}

function StateChip({team, scores, loadedAt}: Readonly<{team: TeamMatchdayScore | undefined; scores: MatchdayScores; loadedAt: string}>) {
    const base = 'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-extrabold tracking-wide';
    if (!team || !team.complete) {
        return <span className={`${base} bg-warning/10 text-warning`}><AlertCircle className="size-3.5" aria-hidden/>{team ? 'INCOMPLETA' : 'SIN ALINEACIÓN'}</span>;
    }
    if (scores.final) {
        return <span className={`${base} bg-primary-soft text-primary`}><CheckCircle2 className="size-3.5" aria-hidden/>FINAL</span>;
    }
    return (
        <span className="flex flex-wrap items-center gap-2.5">
            <span className={`${base} bg-danger/12 text-[#FF8A82]`}>
                <span aria-hidden className="size-2 rounded-full bg-danger"/>
                {scores.matchday.status === 'LIVE' ? 'EN DIRECTO' : 'PENDIENTE DE CIERRE'}
            </span>
            <span className="flex items-center gap-1.5 text-[11.5px] text-subtle">
                <RotateCw className="size-3.5" aria-hidden/>Actualizado a las {formatClockTime(loadedAt)}
            </span>
        </span>
    );
}

function Fact({label, children}: Readonly<{label: string; children: ReactNode}>) {
    return (
        <div className="flex flex-col gap-0.5 text-[11px] text-muted">
            {label}
            <b className="font-display text-[17px] text-white">{children}</b>
        </div>
    );
}

/** Why a team scores 0 although its starters have points. */
function zeroReason(team: TeamMatchdayScore | undefined): string | null {
    if (!team) return 'No tenía alineación al empezar la jornada, así que no puntúa.';
    if (!team.complete) {
        return `Solo tenía ${team.starters.length} de ${LINEUP_SIZE} titulares al empezar la jornada, así que el equipo no puntúa. Cada titular muestra igualmente sus puntos.`;
    }
    return null;
}

// Points of a team on a started matchday: the lineup it played with, read only, with the points of every starter. The reward is only shown to the owner of the team.
export function MatchdayPointsBoard({leagueId, teamId, isMine, scores, standings, factor, loadedAt}: Readonly<MatchdayPointsBoardProps>) {
    const team = scores.teams.find((item) => item.teamId === teamId);
    const standing = standings.find((item) => item.teamId === teamId);
    const startersBySlot = new Map((team?.starters ?? []).map((starter) => [starter.slot, starter]));
    const reason = zeroReason(team);

    return (
        <div className="flex flex-col gap-5">
            <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-line bg-surface px-5 py-4" aria-label={`Resumen de la jornada ${scores.matchday.number}`}>
                <StateChip team={team} scores={scores} loadedAt={loadedAt}/>
                <p className={`font-display text-[40px] leading-none font-extrabold ${reason ? 'text-subtle' : 'text-white'}`}>
                    {signedPoints(team?.points ?? 0)}<span className="ml-1 text-[15px] text-muted">{scores.final || reason ? 'pts' : 'pts provisionales'}</span>
                </p>
                {reason && <p className="max-w-md text-xs leading-[1.55] text-muted">{reason}</p>}
                <div className="flex flex-wrap gap-6 sm:ml-auto">
                    {standing && (
                        <Fact label={scores.final ? 'Posición en la jornada' : 'Posición provisional'}>
                            <Link
                                to={`/leagues/${leagueId}?${MATCHDAY_PARAM}=${scores.matchday.number}`}
                                title={`Ver la clasificación de la jornada ${scores.matchday.number}`}
                                className="inline-flex items-center gap-1 underline decoration-primary underline-offset-4 hover:text-primary"
                            >
                                {formatRank(standing.position)} de {standings.length}<ArrowRight className="size-3.5 text-primary" aria-hidden/>
                            </Link>
                        </Fact>
                    )}
                    {isMine && scores.final && <Fact label="Recompensa">{formatReward(team?.reward ?? 0)}</Fact>}
                    {team && <Fact label="Formación">{team.formation}</Fact>}
                    <Fact label="Media de la liga">{matchdayAverage(standings)} pts</Fact>
                </div>
            </section>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
                <LineupPitch
                    draft={playedDraft(team)}
                    renderSlot={(slot) => <ScoredPlayer position={slotPosition(slot)} starter={startersBySlot.get(slot)} factor={factor}/>}
                />
                <PointsList starters={team?.starters ?? []} matchday={scores.matchday.number} factor={factor}/>
            </div>
        </div>
    );
}
