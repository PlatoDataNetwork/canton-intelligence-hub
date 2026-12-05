import { useState, useEffect, useRef } from 'react';
import { Sparkles, ArrowUp, Square, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAgent } from '@/agent/useAgent';
import { Markdown } from '@/agent/markdown';
import type { WikiTopic } from './topics';
export function WikiAgent({ topic }: { topic: WikiTopic }) {
  const { turns, busy, status, ask, stop, reset } = useAgent();
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [turns, status]);
  const send = (q: string) => { if (!q.trim() || busy) return; void ask(`Canton Wiki topic: ${topic.title}. Question: ${q.trim()}\nReference context: ${topic.summary} ${topic.sections.map(s => s.text).join(' ')}\nSources to verify: ${topic.sources.map(s => s.url).join(', ')}. Verify claims with your tools and cite sources. Distinguish current observations from historical information.`); setDraft(''); };
  return <section className="wk-agent" aria-label="Wiki Agent">
    <header><Sparkles size={20}/><div><h2>Ask the Wiki Agent</h2><p>{topic.title} · Canton Signals</p></div><Button variant="ghost" size="icon" onClick={reset} disabled={busy} title="New conversation" aria-label="New conversation"><RotateCcw/></Button></header>
    <div className="wk-chat" ref={log} aria-live="polite">{!turns.length && <><h3>Follow your curiosity.</h3><p>What would you like to know about {topic.title}?</p><Button variant="outline" className="wk-prompt" onClick={() => send(topic.question)}>{topic.question}</Button><Button variant="outline" onClick={() => send('Explain this with a concrete example and cite the sources.')} className="wk-prompt">Give me a real-world example</Button></>}{turns.map((t,i) => <div className={`wk-turn ${t.role}`} key={i}><span>{t.role === 'user' ? 'You' : 'Canton Agent'}</span>{t.role === 'user' ? <p>{t.content.split('\nReference context:')[0]?.replace(/^Canton Wiki topic:.*?Question: /,'')}</p> : <Markdown text={t.content}/>} {t.error && <p role="alert">{t.error}</p>}</div>)}{busy && <p className="wk-thinking"><Sparkles size={14}/>{status || 'Researching sources…'}</p>}</div>
    <form onSubmit={e => { e.preventDefault(); send(draft); }}><textarea aria-label="Wiki question" placeholder={`Ask about ${topic.title}…`} value={draft} onChange={e => setDraft(e.target.value.slice(0,2000))} rows={3}/><div><small>AI answers may be incorrect. Check cited sources.</small>{busy ? <Button size="icon" onClick={stop} type="button" aria-label="Stop answer"><Square/></Button> : <Button size="icon" type="submit" disabled={!draft.trim()} aria-label="Send question"><ArrowUp/></Button>}</div></form>
  </section>;
}
