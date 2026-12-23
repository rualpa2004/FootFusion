/** Bar of the competition filter and its options (links in the public page, buttons in the next matchday). */
export const FILTER_BAR_CLASSES = 'flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-3';

export function filterOptionClasses(active: boolean): string {
    return `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        active
            ? 'border-primary bg-primary-soft font-extrabold text-primary'
            : 'border-line bg-background font-semibold text-muted not-disabled:hover:text-white'
    }`;
}
