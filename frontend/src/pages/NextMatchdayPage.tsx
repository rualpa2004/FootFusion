import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useLoaderData } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { CompetitionLogo } from "../components/league/CompetitionLogo";
import { Countdown } from "../components/public/Countdown";
import { CtaBand } from "../components/public/CtaBand";
import { FILTER_BAR_CLASSES, filterOptionClasses } from "../components/public/filter-styles";
import { MatchRow } from "../components/public/MatchRow";
import type { nextMatchdayLoader } from "../router/loaders/public";
import type { NextMatchday, PublicCompetition } from "../services/public.service";
import { formatDayRange } from "../utils/format";
import { matchesByCompetition, matchesByDay, matchesSummary } from "../utils/public-stats";

/** Name of a filter option for screen readers: "La Liga: 9 partidos". */
function optionLabel(name: string, count: number): string {
    return `${name}: ${count} ${count === 1 ? 'partido' : 'partidos'}`;
}

function Count({value, active}: Readonly<{value: number; active: boolean}>) {
    return <span className={`rounded-full px-1.5 text-[10.5px] ${active ? 'bg-primary/18' : 'bg-surface-raised'}`}>{value}</span>;
}

// Matches of the matchday by day
function MatchList({matchday, competitions}: Readonly<{matchday: NextMatchday; competitions: PublicCompetition[]}>) {
    const [selected, setSelected] = useState<number | null>(null);
    const {matches} = matchday;
    const counts = matchesByCompetition(matches);
    const shown = selected === null ? matches : matches.filter((match) => match.competitionId === selected);

    return (
        <>
            <fieldset aria-label="Competición" className={`mx-4 min-w-0 mt-6 sm:mx-14 ${FILTER_BAR_CLASSES}`}>
                <span aria-hidden className="mr-1 text-xs font-bold text-muted">Competición</span>
                <button
                    type="button"
                    aria-label={optionLabel('Todas', matches.length)}
                    aria-pressed={selected === null}
                    onClick={() => setSelected(null)}
                    className={filterOptionClasses(selected === null)}
                >
                    Todas<Count value={matches.length} active={selected === null}/>
                </button>
                {competitions.map((competition) => {
                    const count = counts.get(competition.id) ?? 0;
                    const active = selected === competition.id;
                    return (
                        <button
                            key={competition.id}
                            type="button"
                            aria-label={optionLabel(competition.name, count)}
                            aria-pressed={active}
                            disabled={count === 0}
                            onClick={() => setSelected(competition.id)}
                            className={filterOptionClasses(active)}
                        >
                            <CompetitionLogo competition={competition}/>{competition.name}<Count value={count} active={active}/>
                        </button>
                    );
                })}
            </fieldset>
            <div className="flex flex-col gap-4 px-4 py-7 sm:px-14">
                {matchesByDay(shown).map(({day, matches: dayMatches}) => (
                    <section key={day} aria-label={day} className="flex flex-col gap-1.5">
                        <h2 className="text-xs font-extrabold tracking-wide text-muted uppercase">{day}</h2>
                        <ul className="flex flex-col gap-1.5">
                            {dayMatches.map((match, index) => (
                                <MatchRow
                                    key={`${match.date}-${match.home?.name ?? ''}-${match.away?.name ?? ''}-${index}`}
                                    match={match}
                                    competition={competitions.find(({id}) => id === match.competitionId)}
                                    locksLineups={match === matches[0]}
                                />
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </>
    );
}

/** Public page with every match of the next matchday (/proxima-jornada). */
export function NextMatchdayPage() {
    const {signedIn, competitions, nextMatchday, clockOffsetMs} = useLoaderData<typeof nextMatchdayLoader>();
    const lastDate = nextMatchday?.matches.at(-1)?.date ?? nextMatchday?.locksAt;

    return (
        <PublicLayout signedIn={signedIn}>
            <div className="flex flex-col gap-4 px-4 pt-7 sm:px-14">
                <Link to="/" className="flex w-fit items-center gap-1 text-[13px] font-semibold text-muted hover:text-white">
                    <ChevronLeft className="size-4" aria-hidden/>Volver al inicio
                </Link>
                {nextMatchday && lastDate ? (
                    <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
                        <div>
                            <h1 className="font-display text-[40px] leading-tight font-extrabold text-white">Jornada {nextMatchday.number}</h1>
                            <p className="mt-1.5 text-sm text-muted first-letter:uppercase">
                                {formatDayRange(nextMatchday.locksAt, lastDate)} · {matchesSummary(nextMatchday.matches)}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-line bg-surface p-4">
                            <Countdown locksAt={nextMatchday.locksAt} clockOffsetMs={clockOffsetMs}/>
                        </div>
                    </div>
                ) : (
                    <div className="py-8">
                        <h1 className="font-display text-[40px] leading-tight font-extrabold text-white">Próxima jornada</h1>
                        <p className="mt-1.5 text-sm text-muted">No quedan jornadas por jugar esta temporada.</p>
                    </div>
                )}
            </div>
            {nextMatchday && <MatchList matchday={nextMatchday} competitions={competitions}/>}
            {signedIn ? (
                <CtaBand title="Que no se te pase el cierre" text="Prepara tu once con estos partidos." to="/lineup" label="Preparar mi alineación"/>
            ) : (
                <CtaBand
                    title="¿Quieres puntuar con estos partidos?"
                    text="Crea tu cuenta y prepara tu once antes del cierre."
                    to="/register"
                    label="Crear cuenta gratis"
                />
            )}
        </PublicLayout>
    );
}
