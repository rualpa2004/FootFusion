import { AlertCircle, ArrowRight, CheckCircle2, Clock, Shirt, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LINEUP_SIZE } from "../../config/lineup.constants";
import { MATCHDAY_PARAM } from "../../router/loaders/league";
import { hasIncompleteLineup, hasProvisionalPoints, type HomeLeague } from "../../router/loaders/home";
import { formatMatchdayTime, formatMillions, formatNumber, formatPoints, formatPointsDelta, formatRank, formatReward } from "../../utils/format";
import { PRIMARY_BUTTON_CLASSES, SECONDARY_BUTTON_CLASSES } from "../form/button-styles";

const CHIP_CLASSES = 'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-extrabold tracking-wide';

function StateChip({league}: Readonly<{league: HomeLeague}>) {
    const {current, next} = league;
    if (!current) {
        return (
            <span className={`${CHIP_CLASSES} bg-surface-raised text-muted`}>
                {next ? `EMPIEZA EN LA J${next.number}` : 'SIN CALENDARIO'}
            </span>
        );
    }
    if (current.final) {
        return <span className={`${CHIP_CLASSES} bg-primary-soft text-primary`}><CheckCircle2 className="size-3.5" aria-hidden/>J{current.matchday.number} FINAL</span>;
    }
    return (
        <span className={`${CHIP_CLASSES} bg-danger/12 text-[#FF8A82]`}>
            <span aria-hidden className="size-2 rounded-full bg-danger"/>
            J{current.matchday.number} {current.matchday.status === 'LIVE' ? 'EN DIRECTO' : 'PENDIENTE DE CIERRE'}
        </span>
    );
}

function Kpi({label, value, note, highlight = false}: Readonly<{label: string; value: ReactNode; note: string; highlight?: boolean}>) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-line bg-background p-3">
            <span className="text-[11px] text-muted">{label}</span>
            <b className={`font-display text-[22px] font-extrabold ${highlight ? 'text-primary' : 'text-white'}`}>{value}</b>
            <span className="truncate text-[11px] text-subtle">{note}</span>
        </div>
    );
}

/** Points of the last started matchday; the whole box links to the ranking of that matchday. */
function MatchdayKpi({leagueId, matchday, points, note}: Readonly<{leagueId: number; matchday: number; points: number; note: string}>) {
    return (
        <Link
            to={`/leagues/${leagueId}?${MATCHDAY_PARAM}=${matchday}`}
            aria-label={`Jornada ${matchday}: ${formatPoints(points)} puntos. Ver la clasificación de la jornada`}
            className="group flex min-w-0 flex-col gap-0.5 rounded-xl border border-line-strong bg-background p-3 transition-colors hover:border-primary focus-visible:border-primary focus-visible:outline-none"
        >
            <span className="text-[11px] text-muted">Jornada {matchday}</span>
            <b className="font-display text-[22px] font-extrabold text-white">{formatPoints(points)}</b>
            <span className="truncate text-[11px] text-subtle group-hover:hidden group-focus-visible:hidden">{note || ' '}</span>
            <span className="hidden items-center gap-1 text-[11px] font-bold text-primary group-hover:flex group-focus-visible:flex">
                Ver clasificación<ArrowRight className="size-3" aria-hidden/>
            </span>
        </Link>
    );
}

function matchdayNote(league: HomeLeague): string {
    const {current} = league;
    if (!current) return '';
    if (!current.complete) return 'alineación incompleta';
    if (!current.final) return 'provisionales';
    return current.reward === null ? '' : formatReward(current.reward);
}

// The border says why the league goes first: yellow for an incomplete lineup, red for provisional points.
function borderClasses(league: HomeLeague): string {
    if (hasIncompleteLineup(league)) return 'border-warning/45';
    return hasProvisionalPoints(league) ? 'border-danger/35' : 'border-line';
}

/** Summary of one of the user's leagues: position, points, last matchday and the next lineup lock. */
export function HomeLeagueCard({league}: Readonly<{league: HomeLeague}>) {
    const {current, next, nextStarters} = league;
    const provisional = hasProvisionalPoints(league);
    const nextIncomplete = hasIncompleteLineup(league);

    return (
        <article className={`flex flex-col gap-4 rounded-2xl border bg-surface p-5 ${borderClasses(league)}`} aria-labelledby={`home-league-${league.id}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 id={`home-league-${league.id}`} className="truncate font-display text-lg font-extrabold text-white">{league.name}</h2>
                    <p className="truncate text-xs text-muted">{[league.teamName, ...league.competitionNames].join(' · ')}</p>
                </div>
                <StateChip league={league}/>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
                <Kpi
                    label="Posición"
                    value={league.position === null ? '—' : formatRank(league.position)}
                    note={league.position === null ? 'sin jornadas jugadas' : `de ${league.membersCount} equipos`}
                    highlight={league.position === 1}
                />
                <Kpi
                    label="Puntos totales"
                    value={formatNumber(league.totalPoints + league.livePoints)}
                    note={provisional ? `${formatNumber(league.totalPoints)} ${formatPointsDelta(league.livePoints)} en directo` : ' '}
                />
                {current ? (
                    <MatchdayKpi leagueId={league.id} matchday={current.matchday.number} points={current.points} note={matchdayNote(league)}/>
                ) : (
                    <Kpi label="Presupuesto" value={formatMillions(league.budget)} note=" "/>
                )}
            </div>

            {next && (
                <p className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[12.5px] ${nextIncomplete ? 'bg-warning/8' : 'bg-background'}`}>
                    <span className="flex items-center gap-2 text-muted">
                        {nextIncomplete
                            ? <><AlertCircle className="size-4 text-warning" aria-hidden/>Jornada {next.number} · <span className="font-bold text-warning">incompleta ({nextStarters} de {LINEUP_SIZE})</span></>
                            : <><Clock className="size-4 text-warning" aria-hidden/>Jornada {next.number} · cierre de alineaciones</>}
                    </span>
                    <b className="text-white">{formatMatchdayTime(next.locksAt)}</b>
                </p>
            )}

            <div className="flex flex-wrap gap-2.5">
                <Link to={`/leagues/${league.id}`} className={SECONDARY_BUTTON_CLASSES}>
                    <Trophy className="size-4" aria-hidden/>Ver clasificación
                </Link>
                {nextIncomplete ? (
                    <Link to={`/leagues/${league.id}/team`} className={PRIMARY_BUTTON_CLASSES}>
                        <Shirt className="size-4" aria-hidden/>Completar alineación
                    </Link>
                ) : (
                    <Link
                        to={current ? `/leagues/${league.id}/team?${MATCHDAY_PARAM}=${current.matchday.number}` : `/leagues/${league.id}/team`}
                        className={SECONDARY_BUTTON_CLASSES}
                    >
                        <Shirt className="size-4" aria-hidden/>{current ? `Ver puntos de la J${current.matchday.number}` : 'Preparar alineación'}
                    </Link>
                )}
            </div>
        </article>
    );
}
