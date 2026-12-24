import { Clock, Coins, Crown, SlidersHorizontal, Zap, type LucideIcon } from "lucide-react";
import { LEAGUE_MAX_COMPETITIONS, LEAGUE_MAX_TEAMS, SQUAD_SIZE } from "../../config/league.constants";
import { PublicSection } from "./PublicSection";

const STEPS = [
    {
        title: 'Crea o únete a una liga',
        text: `Elige hasta ${LEAGUE_MAX_COMPETITIONS} competiciones y cómo se puntúa. Invita a tus amigos con un código o un enlace: caben ${LEAGUE_MAX_TEAMS} equipos.`
    },
    {
        title: 'Alinea a tu once',
        text: `Recibes ${SQUAD_SIZE} jugadores reales. Antes de cada jornada, elige formación, titulares y capitán.`
    },
    {
        title: 'Suma con los partidos reales',
        text: 'Goles, asistencias, paradas o tarjetas se convierten en puntos y en dinero para mejorar tu plantilla.'
    }
];

const FEATURES: {icon: LucideIcon; text: string}[] = [
    {icon: SlidersHorizontal, text: 'Puntuación a medida de cada liga'},
    {icon: Crown, text: 'Capitán ×1,5'},
    {icon: Zap, text: 'Multiplicadores en las jornadas finales'},
    {icon: Clock, text: 'Clasificación en directo'},
    {icon: Coins, text: 'Recompensas por puntos'}
];

export function HowItWorks() {
    return (
        <PublicSection title="Cómo funciona" className="px-4 py-7 sm:px-14">
            <ol className="grid gap-3.5 md:grid-cols-3">
                {STEPS.map(({title, text}, index) => (
                    <li key={title} className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-5">
                        <span aria-hidden className="flex size-[30px] items-center justify-center rounded-full bg-primary-soft font-display font-extrabold text-primary">{index + 1}</span>
                        <h3 className="text-[15px] font-bold text-white">{title}</h3>
                        <p className="text-[12.5px] leading-[1.6] text-muted">{text}</p>
                    </li>
                ))}
            </ol>
            <ul className="flex flex-wrap gap-2.5">
                {FEATURES.map(({icon: Icon, text}) => (
                    <li key={text} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-[12.5px]">
                        <Icon className="size-[15px] text-primary" aria-hidden/>{text}
                    </li>
                ))}
            </ul>
        </PublicSection>
    );
}
