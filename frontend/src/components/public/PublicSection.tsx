import type { ReactNode } from "react";

interface PublicSectionProps {
    title: string;
    lead?: string;
    className?: string;
    children: ReactNode;
}

/** Block of the public page with its title, named after it for screen readers. */
export function PublicSection({title, lead, className = '', children}: Readonly<PublicSectionProps>) {
    return (
        <section aria-label={title} className={`flex min-w-0 flex-col gap-4 ${className}`}>
            <div>
                <h2 className="font-display text-2xl font-extrabold text-white">{title}</h2>
                {lead && <p className="mt-1 text-[13px] text-muted">{lead}</p>}
            </div>
            {children}
        </section>
    );
}

/** Text of a section that has no data yet. */
export function EmptyNote({children}: Readonly<{children: ReactNode}>) {
    return <p className="rounded-xl border border-dashed border-line-strong p-5 text-[13px] text-muted">{children}</p>;
}
