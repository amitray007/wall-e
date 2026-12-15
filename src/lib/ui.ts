// Shared class strings for the rounded controls used across the redesigned layout.
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export const ui = {
  focus,
  solid: `inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[.98] transition ${focus}`,
  outline: `inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full text-sm font-medium ring-1 ring-inset ring-border hover:bg-muted active:scale-[.98] transition ${focus}`,
  pill: `inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap ring-1 ring-inset ring-border hover:bg-muted transition-colors ${focus}`,
  pillOn: 'bg-primary text-primary-foreground ring-0 hover:bg-primary/90',
  chip: `inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-sm font-medium whitespace-nowrap capitalize bg-muted hover:bg-muted/70 transition-colors ${focus}`,
  chipOn: 'bg-primary text-primary-foreground hover:bg-primary/90',
  icon: `inline-grid place-items-center w-9 h-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${focus}`,
  textLink: `text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground ${focus}`,
  count: 'font-mono text-xs text-muted-foreground',
};
