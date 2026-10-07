import { type ReactNode, useId } from "react";

interface SummaryCardProps {
  icon: ReactNode;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}

export const SummaryCard = ({ icon, title, aside, children }: SummaryCardProps) => {
  const headingId = useId();
  return (
    <section className="summary-card" aria-labelledby={headingId}>
      <header className="summary-card-head">
        <h2 id={headingId}>
          {icon}
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
};
