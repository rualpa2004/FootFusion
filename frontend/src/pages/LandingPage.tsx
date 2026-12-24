import { Link, useLoaderData, useNavigation } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { CompetitionLogo } from "../components/league/CompetitionLogo";
import { CtaBand } from "../components/public/CtaBand";
import { FILTER_BAR_CLASSES, filterOptionClasses } from "../components/public/filter-styles";
import { FormPlayersList } from "../components/public/FormPlayersList";
import { HowItWorks } from "../components/public/HowItWorks";
import { LandingHero } from "../components/public/LandingHero";
import { NextMatchdayCard } from "../components/public/NextMatchdayCard";
import { RecordsSection } from "../components/public/RecordsSection";
import { SeasonLeaders } from "../components/public/SeasonLeaders";
import { TeamOfTheMatchdayPitch } from "../components/public/TeamOfTheMatchdayPitch";
import { COMPETITION_PARAM, type landingLoader } from "../router/loaders/public";
import type { PublicStats } from "../services/public.service";

// "Todas" or one competition. It changes ?competicion=ID, so the back button and shared links work.
function CompetitionFilter({competitions, competitionId}: Readonly<Pick<PublicStats, 'competitions' | 'competitionId'>>) {
    return (
        <nav aria-label="Ver datos de" className={`mx-4 sm:mx-14 ${FILTER_BAR_CLASSES}`}>
            <span aria-hidden className="mr-1 text-xs font-bold text-muted">Ver datos de</span>
            <Link to="/" preventScrollReset aria-current={competitionId === null ? 'true' : undefined} className={filterOptionClasses(competitionId === null)}>
                Todas
            </Link>
            {competitions.map((competition) => (
                <Link
                    key={competition.id}
                    to={`/?${COMPETITION_PARAM}=${competition.id}`}
                    preventScrollReset
                    aria-current={competitionId === competition.id ? 'true' : undefined}
                    className={filterOptionClasses(competitionId === competition.id)}
                >
                    <CompetitionLogo competition={competition}/>{competition.name}
                </Link>
            ))}
        </nav>
    );
}

function LandingStats({stats}: Readonly<{stats: PublicStats}>) {
    // While another competition loads, the data shown still belongs to the previous one
    const navigation = useNavigation();
    const isFiltering = navigation.state === 'loading' && navigation.location.pathname === '/';
    const fading = `transition-opacity ${isFiltering ? 'opacity-50' : ''}`;

    return (
        <>
            <CompetitionFilter competitions={stats.competitions} competitionId={stats.competitionId}/>
            <div className="grid gap-7 px-4 py-7 sm:px-14 lg:grid-cols-[minmax(0,1fr)_400px]">
                <div className={fading} aria-busy={isFiltering}><FormPlayersList formPlayers={stats.formPlayers}/></div>
                <NextMatchdayCard matchday={stats.nextMatchday} clockOffsetMs={stats.clockOffsetMs}/>
            </div>
            <div className={`grid items-start gap-7 px-4 py-7 sm:px-14 xl:grid-cols-[520px_minmax(0,1fr)] ${fading}`} aria-busy={isFiltering}>
                <TeamOfTheMatchdayPitch team={stats.teamOfTheMatchday}/>
                <SeasonLeaders leaders={stats.leaders} competitions={stats.competitions}/>
            </div>
            <RecordsSection records={stats.records}/>
        </>
    );
}

// Public page: presents the app with the global stats. It also works without them if they fail to load.
export function LandingPage() {
    const {signedIn, stats} = useLoaderData<typeof landingLoader>();

    return (
        <PublicLayout signedIn={signedIn}>
            <LandingHero signedIn={signedIn} counters={stats?.counters}/>
            {stats && <LandingStats stats={stats}/>}
            <HowItWorks/>
            {signedIn ? (
                <CtaBand title="Tu once te espera" text="Revisa tu alineación antes del cierre de la próxima jornada." to="/home" label="Ir a mi inicio"/>
            ) : (
                <CtaBand
                    title="¿Te atreves a ganar a tus amigos?"
                    text="Crea tu cuenta y monta tu primera liga en menos de un minuto."
                    to="/register"
                    label="Crear cuenta gratis"
                />
            )}
        </PublicLayout>
    );
}
