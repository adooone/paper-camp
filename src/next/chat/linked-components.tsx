import { Children, type ReactNode } from 'react';
import type { Components } from 'react-markdown';
import { LinkedText } from './linked-text';

/** Markdown pieces that turn the idea ids in their text into links. */
export function linkedComponents(onOpenIdea?: (ideaId: string) => void): Components {
  const linked = (children: ReactNode) =>
    Children.map(children, (child) =>
      typeof child === 'string' ? <LinkedText text={child} onOpenIdea={onOpenIdea} /> : child,
    );
  return {
    p: ({ children }) => <p>{linked(children)}</p>,
    li: ({ children }) => <li>{linked(children)}</li>,
    strong: ({ children }) => <strong>{linked(children)}</strong>,
    em: ({ children }) => <em>{linked(children)}</em>,
    td: ({ children }) => <td>{linked(children)}</td>,
  };
}
