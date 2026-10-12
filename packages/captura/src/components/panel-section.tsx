import type { ReactNode } from "react";

interface PanelSectionProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

export const PanelSection = ({ title, children, action }: PanelSectionProps) => (
  <section className="flex flex-col gap-3 border-b border-[var(--border-default)] px-4 py-4 last:border-b-0">
    <header className="flex items-center justify-between">
      <h3 className="text-headline font-medium">{title}</h3>
      {action}
    </header>
    {children}
  </section>
);
