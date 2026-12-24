import { Sparkles, Trophy, type LucideIcon } from "lucide-react";
import type { Leader, PublicCompetition, PublicStats } from "../../services/public.service";
import { CompetitionLogo } from "../league/CompetitionLogo";
import { EmptyNote, PublicSection } from "./PublicSection";

interface LeaderCardProps {
    title: string;
    icon: LucideIcon;
    leaders: Leader[];
    competitions: PublicCompetition[];
}

function LeaderCard({title, icon: Icon, leaders, competitions}: Readonly<LeaderCardProps>) {
    return (
        <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-surface p-4">
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-white"><Icon className="size-4 text-primary" aria-hidden/>{title}</h3>
            <ol aria-label={title} className="flex flex-col gap-2">
                {leaders.map((leader) => {
                    const competition = competitions.find(({id}) => id === leader.competitionId);
                    return (
                        <li key={leader.externalPlayerId} className="flex items-center justify-between gap-2 text-[12.5px]">
                            <span className="flex min-w-0 items-center gap-1.5" title={[leader.teamName, competition?.name].filter(Boolean).join(' · ')}>
                                {competition && <CompetitionLogo competition={competition}/>}
                                <b className="truncate font-semibold text-white">{leader.name}</b>
                            </span>
                            <span className="font-display font-extrabold text-primary">{leader.value}</span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}

/** Top scorers and assisters of the season in the competitions of the filter. */
export function SeasonLeaders({leaders, competitions}: Readonly<Pick<PublicStats, 'leaders' | 'competitions'>>) {
    return (
        <PublicSection title="Líderes de la temporada" lead="Goles y asistencias en las competiciones elegidas en el filtro">
            {leaders.goals.length === 0 && leaders.assists.length === 0
                ? <EmptyNote>Todavía no se ha jugado ningún partido.</EmptyNote>
                : (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                        <LeaderCard title="Goleadores" icon={Trophy} leaders={leaders.goals} competitions={competitions}/>
                        <LeaderCard title="Asistentes" icon={Sparkles} leaders={leaders.assists} competitions={competitions}/>
                    </div>
                )}
        </PublicSection>
    );
}
