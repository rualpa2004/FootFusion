import { AlertCircle, ArrowRight, CheckCircle2, ChevronDown, Clock, RotateCw } from "lucide-react";
import { Form, Link, useSubmit } from "react-router-dom";
import { MATCHDAY_PARAM } from "../../router/loaders/league";
import type { MatchdayScores } from "../../services/matchday.service";
import type { Matchday } from "../../services/team.service";
import { formatClockTime, formatNumber, formatPointsDelta, formatReward } from "../../utils/format";
import { PODIUM_SIZE, shouldShowPodium, type Standing } from "../../utils/league";
import type { MatchdayStanding } from "../../utils/matchday";
import { UserAvatar } from "../UserAvatar";

function managerLabel(userName: string, isCurrentUser: boolean): string {
    return isCurrentUser ? `${userName} (Tú)` : userName;
}

function Podium({standings}: Readonly<{standings: Standing[]}>) {
    // Second, first and third, so the leader is in the centre
    const places = [standings[1], standings[0], standings[2]];

    return (
        <ol className="flex items-end justify-center gap-3 sm:gap-5" aria-label="Podio">
            {places.map((standing) => {
                const isFirst = standing.position === 1;
                return (
                    <li
                        key={standing.member.teamId}
                        className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl bg-surface text-center ${
                            isFirst ? 'border-2 border-primary p-5' : 'border border-line p-4'
                        }`}
                    >
                        <UserAvatar name={standing.member.userName} className={isFirst ? 'size-13' : 'size-11'}/>
                        <span className="w-full truncate text-sm font-bold text-white">{managerLabel(standing.member.userName, standing.isCurrentUser)}</span>
                        <span className="w-full truncate text-[11px] text-muted">{standing.member.teamName}</span>
                        <span className={`rounded-md px-2.5 py-0.5 font-display text-xs font-extrabold ${
                            isFirst ? 'bg-primary-soft text-primary' : 'bg-surface-raised text-muted'
                        }`}>
                            #{standing.position}
                        </span>
                        <span className={isFirst ? 'text-[13px] text-primary' : 'text-xs text-muted'}>
                            {formatNumber(standing.points)} pts
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

/** In the season total, the matchday being played links to its own ranking. */
function PendingMatchdayLink({matchday, loadedAt}: Readonly<{matchday: Matchday; loadedAt: string}>) {
    const label = matchday.status === 'LIVE' ? `JORNADA ${matchday.number} EN DIRECTO` : `JORNADA ${matchday.number} · PENDIENTE DE CIERRE`;
    return (
        <div className="flex flex-wrap items-center gap-2.5">
            <Link
                to={`?${MATCHDAY_PARAM}=${matchday.number}`}
                className="flex items-center gap-2 rounded-md bg-danger/12 py-1 pr-1 pl-2.5 text-[11px] font-extrabold tracking-wide text-[#FF8A82] hover:bg-danger/20"
            >
                <span aria-hidden className="size-2 rounded-full bg-danger shadow-[0_0_0_4px_rgba(255,59,48,.18)]"/>
                {label}
                <span className="flex items-center gap-1 rounded bg-danger/25 px-1.5 py-0.5 tracking-normal text-white">
                    Ver jornada<ArrowRight className="size-3" aria-hidden/>
                </span>
            </Link>
            <span className="flex items-center gap-1.5 text-[11.5px] text-subtle">
                <RotateCw className="size-3.5" aria-hidden/>Actualizado a las {formatClockTime(loadedAt)}
            </span>
        </div>
    );
}

/** State of the points shown: being played, waiting to be closed or final. */
function PointsState({matchday, final, loadedAt}: Readonly<{matchday: Matchday; final: boolean; loadedAt: string}>) {
    if (final) {
        return (
            <span className="flex w-fit items-center gap-1.5 rounded-md bg-primary-soft px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-primary">
                <CheckCircle2 className="size-3.5" aria-hidden/>JORNADA {matchday.number} · FINAL
            </span>
        );
    }
    const label = matchday.status === 'LIVE' ? `JORNADA ${matchday.number} EN DIRECTO` : `JORNADA ${matchday.number} · PENDIENTE DE CIERRE`;
    return (
        <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex items-center gap-2 rounded-md bg-danger/12 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#FF8A82]">
                <span aria-hidden className="size-2 rounded-full bg-danger shadow-[0_0_0_4px_rgba(255,59,48,.18)]"/>
                {label}
            </span>
            <span className="flex items-center gap-1.5 text-[11.5px] text-subtle">
                <RotateCw className="size-3.5" aria-hidden/>Actualizado a las {formatClockTime(loadedAt)}
            </span>
        </div>
    );
}

function rowClasses(isCurrentUser: boolean): string {
    return isCurrentUser ? 'bg-primary-soft' : 'bg-background';
}

function positionClasses(position: number): string {
    return `rounded-l-lg px-3 py-3 font-display font-extrabold ${position <= PODIUM_SIZE ? 'text-primary' : 'text-muted'}`;
}

function ManagerCell({to, userName, teamName, isCurrentUser, chip}: Readonly<{
    to: string; userName: string; teamName: string; isCurrentUser: boolean; chip?: string;
}>) {
    return (
        <td className="px-3 py-3">
            <Link to={to} title={isCurrentUser ? 'Ver mi alineación' : 'Ver su alineación'} className="group block">
                <span className="flex flex-wrap items-center gap-2 font-bold text-white group-hover:text-primary">
                    {managerLabel(userName, isCurrentUser)}
                    {chip && (
                        <span className="flex items-center gap-1 rounded bg-warning/10 px-1.5 py-0.5 text-[10.5px] font-bold text-warning">
                            <AlertCircle className="size-3" aria-hidden/>{chip}
                        </span>
                    )}
                </span>
                <span className="text-xs text-muted">{teamName}</span>
            </Link>
        </td>
    );
}

function TotalTable({standings, showLive}: Readonly<{standings: Standing[]; showLive: boolean}>) {
    return (
        <table className="w-full border-separate border-spacing-y-1 text-sm">
            <thead>
                <tr className="text-left text-xs font-bold text-muted">
                    <th scope="col" className="w-[60px] px-3 py-2">POS.</th>
                    <th scope="col" className="px-3 py-2">MÁNAGER Y EQUIPO</th>
                    <th scope="col" className="w-[130px] px-3 py-2">PUNTOS (TOTAL)</th>
                </tr>
            </thead>
            <tbody>
                {standings.map((standing) => (
                    <tr key={standing.member.teamId} aria-current={standing.isCurrentUser ? 'true' : undefined} className={rowClasses(standing.isCurrentUser)}>
                        <td className={positionClasses(standing.position)}>#{standing.position}</td>
                        <ManagerCell
                            to={standing.isCurrentUser ? 'team' : `teams/${standing.member.teamId}`}
                            userName={standing.member.userName}
                            teamName={standing.member.teamName}
                            isCurrentUser={standing.isCurrentUser}
                        />
                        <td className="rounded-r-lg px-3 py-3 font-display font-extrabold text-white">
                            {formatNumber(standing.points)} pts
                            {showLive && (
                                <span className={`block font-sans text-[11px] font-bold ${standing.livePoints === 0 ? 'text-subtle' : 'text-[#FF8A82]'}`}>
                                    {formatPointsDelta(standing.livePoints)} en directo
                                </span>
                            )}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function incompleteChip(standing: MatchdayStanding): string | undefined {
    if (!standing.hasLineup) return 'Sin alineación';
    return standing.complete ? undefined : 'Incompleta';
}

function MatchdayTable({standings, matchday, final}: Readonly<{standings: MatchdayStanding[]; matchday: number; final: boolean}>) {
    return (
        <table className="w-full border-separate border-spacing-y-1 text-sm">
            <thead>
                <tr className="text-left text-xs font-bold text-muted">
                    <th scope="col" className="w-[60px] px-3 py-2">POS.</th>
                    <th scope="col" className="px-3 py-2">MÁNAGER Y EQUIPO</th>
                    <th scope="col" className="w-[130px] px-3 py-2">PUNTOS (J{matchday})</th>
                </tr>
            </thead>
            <tbody>
                {standings.map((standing) => {
                    const scores = standing.hasLineup && standing.complete;
                    const teamPath = standing.isCurrentUser ? 'team' : `teams/${standing.teamId}`;
                    return (
                        <tr key={standing.teamId} aria-current={standing.isCurrentUser ? 'true' : undefined} className={rowClasses(standing.isCurrentUser)}>
                            <td className={positionClasses(standing.position)}>#{standing.position}</td>
                            <ManagerCell
                                to={`${teamPath}?${MATCHDAY_PARAM}=${matchday}`}
                                userName={standing.userName}
                                teamName={standing.hasLineup && !standing.complete ? `${standing.teamName} · ${standing.startersCount} de 11 titulares` : standing.teamName}
                                isCurrentUser={standing.isCurrentUser}
                                chip={incompleteChip(standing)}
                            />
                            <td className={`rounded-r-lg px-3 py-3 font-display font-extrabold ${scores ? 'text-white' : 'text-subtle'}`}>
                                {formatNumber(standing.points)} pts
                                {final && standing.reward !== null && (
                                    <span className="block font-sans text-[11px] font-semibold text-primary">
                                        {formatReward(standing.reward)} para ti
                                    </span>
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

const TAB_CLASSES = 'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] whitespace-nowrap sm:flex-none';
const ACTIVE_TAB_CLASSES = 'bg-primary-soft font-extrabold text-primary shadow-[inset_0_0_0_1px_var(--color-primary-line)]';

/** Short state of the matchday of the tab; nothing when it is closed and it is not known whether it is scored yet. */
function TabState({matchday, final}: Readonly<{matchday: Matchday; final: boolean | null}>) {
    if (matchday.status === 'LIVE') return <span className="text-[10.5px] font-extrabold tracking-wide text-[#FF8A82]">EN DIRECTO</span>;
    if (final === null) return null;
    return final
        ? <span className="text-[10.5px] font-extrabold tracking-wide text-primary">FINAL</span>
        : <span className="text-[10.5px] font-extrabold tracking-wide text-warning">PENDIENTE</span>;
}

/**
 * The two views used the most, always one click away: the season total and the last started matchday. The rest of the
 * matchdays stay in a selector. Both change ?jornada=N, so the back button and shared links keep working.
 */
function ViewSwitch({matchdays, selected, tabFinal}: Readonly<{matchdays: Matchday[]; selected: MatchdayScores | null; tabFinal: boolean | null}>) {
    const submit = useSubmit();
    const [tab, ...older] = matchdays;
    const selectedNumber = selected?.matchday.number ?? null;
    const olderSelected = older.some((matchday) => matchday.number === selectedNumber);

    return (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <nav aria-label="Vista de la clasificación" className="flex gap-1 rounded-[10px] border border-line bg-background p-1">
                <Link
                    to="."
                    aria-current={selectedNumber === null ? 'page' : undefined}
                    className={`${TAB_CLASSES} ${selectedNumber === null ? ACTIVE_TAB_CLASSES : 'font-semibold text-muted hover:text-white'}`}
                >
                    Temporada
                </Link>
                {tab && (
                    <Link
                        to={`?${MATCHDAY_PARAM}=${tab.number}`}
                        aria-current={selectedNumber === tab.number ? 'page' : undefined}
                        className={`${TAB_CLASSES} ${selectedNumber === tab.number ? ACTIVE_TAB_CLASSES : 'font-semibold text-muted hover:text-white'}`}
                    >
                        {tab.status === 'LIVE' && <span aria-hidden className="size-[7px] rounded-full bg-danger shadow-[0_0_0_3px_rgba(255,59,48,.18)]"/>}
                        Jornada {tab.number}
                        <TabState matchday={tab} final={tabFinal}/>
                    </Link>
                )}
            </nav>
            {older.length > 0 && (
                // GET form: choosing a matchday puts ?jornada=N in the URL and the loader reads it. The key resets the
                // option shown when the view changes from the tabs.
                <Form method="get" key={selectedNumber ?? 'total'}>
                    <label htmlFor="other-matchdays" className="sr-only">Otras jornadas</label>
                    <div className="relative">
                        <select
                            id="other-matchdays"
                            name={MATCHDAY_PARAM}
                            defaultValue={olderSelected ? String(selectedNumber) : ''}
                            onChange={(event) => submit(event.currentTarget.form)}
                            className={`h-11 w-full appearance-none rounded-[10px] border bg-background pr-9 pl-3 text-[13px] outline-none focus:border-primary sm:w-[170px] ${
                                olderSelected ? 'border-primary text-white' : 'border-line-strong text-muted'
                            }`}
                        >
                            <option value="" disabled>Otras jornadas</option>
                            {older.map((matchday) => <option key={matchday.number} value={matchday.number}>Jornada {matchday.number}</option>)}
                        </select>
                        <ChevronDown className="pointer-events-none absolute top-3.5 right-3 size-4 text-muted" aria-hidden/>
                    </div>
                </Form>
            )}
        </div>
    );
}

interface StandingsPanelProps {
    standings: Standing[];
    /** Started matchdays, the most recent first. */
    matchdays: Matchday[];
    tabFinal: boolean | null;
    /** Points of the selected matchday; null for the season total. */
    selected: MatchdayScores | null;
    matchdayStandings: MatchdayStanding[];
    /** Matchday whose provisional points are included in the total (being played or waiting to be closed). */
    pendingMatchday: Matchday | null;
    loadedAt: string;
}

/** League ranking with the season total, the points of each matchday and the live points. */
export function StandingsPanel({standings, matchdays, tabFinal, selected, matchdayStandings, pendingMatchday, loadedAt}: Readonly<StandingsPanelProps>) {
    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-2">
                    <h2 className="font-display text-lg font-bold text-white">CLASIFICACIÓN</h2>
                    {selected && <PointsState matchday={selected.matchday} final={selected.final} loadedAt={loadedAt}/>}
                    {!selected && pendingMatchday && <PendingMatchdayLink matchday={pendingMatchday} loadedAt={loadedAt}/>}
                    {matchdays.length === 0 && <p className="text-xs text-subtle">Aún no se ha disputado ninguna jornada.</p>}
                </div>
                <ViewSwitch matchdays={matchdays} selected={selected} tabFinal={tabFinal}/>
            </div>

            {selected ? (
                <>
                    {!selected.final && (
                        <p className="flex gap-2.5 rounded-lg border border-warning/35 bg-warning/8 px-3 py-2.5 text-xs leading-[1.55] text-[#FBE7A1]">
                            <Clock className="mt-px size-4 shrink-0 text-warning" aria-hidden/>
                            <span><b className="text-white">Puntos provisionales.</b> Solo cuentan los partidos ya terminados. La recompensa se reparte al cerrar la jornada.</span>
                        </p>
                    )}
                    <MatchdayTable standings={matchdayStandings} matchday={selected.matchday.number} final={selected.final}/>
                </>
            ) : (
                <>
                    {shouldShowPodium(standings) && <Podium standings={standings}/>}
                    <TotalTable standings={standings} showLive={pendingMatchday !== null}/>
                </>
            )}
        </section>
    );
}
