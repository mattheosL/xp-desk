import type { ReactNode } from 'react';

interface ProfilePanelProps {
  title: string;
  icon?: ReactNode;
  bodyClassName?: string;
  children: ReactNode;
}

export function ProfilePanel({
  title,
  icon,
  bodyClassName = '',
  children,
}: ProfilePanelProps) {
  return (
    <section className="xp-box">
      <div className="xp-box__bar">
        {icon}
        <h2>{title}</h2>
      </div>
      <div className={`xp-box__body ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}