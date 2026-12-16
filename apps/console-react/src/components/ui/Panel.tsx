import type { ReactNode } from 'react';

export interface PanelProps {
  title: string;
  tag?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: 'section' | 'aside';
  ariaLabel?: string;
}

/** Shared panel chrome: mono eyebrow, title, right-aligned actions, flexible body. */
export function Panel({ title, tag, actions, children, className, as = 'section', ariaLabel }: PanelProps) {
  const Tag = as;
  const classes = className ? `panel ${className}` : 'panel';
  return (
    <Tag className={classes} aria-label={ariaLabel ?? title}>
      <header className="panel__head">
        {tag ? <span className="panel__tag">{tag}</span> : null}
        <h2 className="panel__title">{title}</h2>
        {actions ? <div className="panel__actions">{actions}</div> : null}
      </header>
      <div className="panel__body">{children}</div>
    </Tag>
  );
}
