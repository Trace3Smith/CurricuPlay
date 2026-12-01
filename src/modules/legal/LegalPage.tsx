import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import privacy from './privacy.md?raw';
import terms from './terms.md?raw';

export const SUPPORT_EMAIL = 'support@classthread.app';
const documents = { privacy, terms } as const;

/** Bold spans, and the support address as a mailto link. Nothing else in the text needs markup. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((part, i) => {
    const bold = part.startsWith('**') && part.endsWith('**');
    const content = (bold ? part.slice(2, -2) : part).split(SUPPORT_EMAIL).flatMap((piece, j) => j ? [<a key={`m${j}`} href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>, piece] : [piece]);
    return bold ? <strong key={i}>{content}</strong> : <Fragment key={i}>{content}</Fragment>;
  });
}

/** Renders the policy text exactly as written: ## title, ### section, a bold-only line as a sub-heading, "- " bullets, and paragraphs. */
function render(source: string) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { const items = list; blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>); list = []; } };
  for (const line of source.split('\n').map(line => line.trim())) {
    if (line.startsWith('- ')) { list.push(line.slice(2)); continue; }
    flush();
    if (!line) continue;
    const key = blocks.length;
    if (line.startsWith('## ')) blocks.push(<h1 key={key}>{line.slice(3)}</h1>);
    else if (line.startsWith('### ')) blocks.push(<h2 key={key}>{line.slice(4)}</h2>);
    else if (/^\*\*Last updated:[^*]+\*\*$/.test(line)) blocks.push(<p key={key} className="ct-legal-updated">{line.slice(2, -2)}</p>);
    else if (/^\*\*[^*]+\*\*$/.test(line) && !line.includes('@')) blocks.push(<h3 key={key}>{line.slice(2, -2)}</h3>);
    else blocks.push(<p key={key}>{inline(line)}</p>);
  }
  flush();
  return blocks;
}

export function LegalFooter({ className = 'ct-legal-footer' }: { className?: string }) {
  return <nav className={className} aria-label="Legal">
    <Link to="/privacy">Privacy</Link><span aria-hidden="true"> · </span><Link to="/terms">Terms</Link><span aria-hidden="true"> · </span><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
  </nav>;
}

export default function LegalPage({ document: name }: { document: keyof typeof documents }) {
  return <article className="ct-legal" data-testid={`legal-${name}`}>
    {render(documents[name])}
    <LegalFooter />
  </article>;
}
