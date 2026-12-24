import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { PRIMARY_BUTTON_CLASSES } from "../form/button-styles";

interface CtaBandProps {
    title: string;
    text: string;
    to: string;
    label: string;
}

/** Closing band of the public pages with their main call to action. */
export function CtaBand({title, text, to, label}: Readonly<CtaBandProps>) {
    return (
        <aside className="mx-4 mt-3 flex flex-col items-start justify-between gap-5 rounded-2xl border border-primary-line bg-linear-120 from-primary/14 to-primary/3 px-6 py-7 sm:mx-14 sm:flex-row sm:items-center sm:px-8">
            <div>
                <h2 className="font-display text-[26px] leading-tight font-extrabold text-white">{title}</h2>
                <p className="mt-1 text-[13px] text-muted">{text}</p>
            </div>
            <Link to={to} className={PRIMARY_BUTTON_CLASSES}>{label}<ArrowRight className="size-4" aria-hidden/></Link>
        </aside>
    );
}
