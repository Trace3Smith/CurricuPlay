import MovementTimer from './MovementTimerPanel';
import { movementDuration, movementDurations, type MovementDuration } from './movementTimer';
import TeamName from '../../assessment/TeamName';
import { presentCornerSession } from './teams';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AssessmentView from '../../assessment/AssessmentView';
import AssessmentDialog from '../../assessment/AssessmentDialog';
import SessionHistory from '../../assessment/SessionHistory';
import { summarizeSession } from '../../assessment/engine';
import { saveCompletedSession } from '../../assessment/storage';
import { grades } from '../../types';
import { gradeTopics, topicFor, topicLabels } from './engine';
import { bank, buildQueue, beginGame, advanceRound, finishEarly, isTeamMode, toggleCorrectTeam, eligible, freshState, gradeLabel, loadState, mixes, roundOptions, saveState, subjectLabel, validSession, contentLabels, type CornerState } from './engine';
import { schoolDate } from '../../curriculum/eligibility';
import { currentWindow, planningAhead, PLANNING_AHEAD, shortDate } from '../../curriculum/pacing';
import type { PacedRange } from '../../types';
import SpokenWord from './SpokenWord';
import { canSpeak, SPOKEN_BANNER, SPOKEN_HINT, SPOKEN_SCORING } from './spoken';
import './four-corners.css';
import '../board-mode.css';
import './four-corners-board.css';

// Printed-letter rounds label the corners with shapes instead of letters. On those questions the
// choices are themselves letters, and a five-year-old cannot reliably tell the letter naming the
// corner from the letter being asked about. Every other question keeps plain A/B/C/D.
const CORNER_TOKENS = ['\u25cf', '\u25b2', '\u25a0', '\u25c6'];
const isPrintRound = (delivery?: string) => delivery === 'look-at-print';

// Presentation only: the question and the corner answers start large and shrink just enough to fit their areas.
// One scale is shared by all four corners, so their styling never hints at the answer before reveal.
const MIN_TEXT_SCALE = .55;
function fitScale(host: HTMLElement, variable: string, boxes: HTMLElement[]) {
  let scale = 1;
  host.style.setProperty(variable, '1');
  const overflowing = () => boxes.some(box => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1);
  while (scale > MIN_TEXT_SCALE && overflowing()) { scale = Math.round((scale - .05) * 100) / 100; host.style.setProperty(variable, String(scale)); }
}

export default function FourCorners({ onHome, onClassroom }: { onHome: () => void; onClassroom: () => void }) {
  const [state, setState] = useState(loadState);
  const [saved, setSaved] = useState(true);
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<'reset' | 'grade' | 'end' | null>(null);
  const [panel, setPanel] = useState<'live' | 'history' | null>(null);
  const [historyError, setHistoryError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const game = useRef<HTMLElement>(null);
  useEffect(() => { setSaved(saveState(state)); }, [state]);
  useEffect(() => { if (state.session?.endedAt) setHistoryError(saveCompletedSession(state.session)); }, [state.session]);
  useEffect(() => { title.current?.focus(); }, [state.screen, state.currentRound]);
  // A spoken word never carries over to the next question or screen.
  useEffect(() => { if (canSpeak()) window.speechSynthesis.cancel(); }, [state.screen, state.currentRound]);
  useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel(); }, []);
  useEffect(() => { if (confirm) dialog.current?.showModal(); else dialog.current?.close(); }, [confirm]);
  useEffect(() => {
    const check = () => setState(s => s.screen !== 'setup' && !validSession(s) ? { ...freshState(), grade: s.grade, mix: s.mix, rounds: s.rounds, mode: s.mode ?? 'classic', teamCount: s.teamCount ?? 6, movementDuration: movementDuration(s.movementDuration), content: s.content ?? 'mixed', topic: topicFor(s.grade, s.topic) } : s);
    window.addEventListener('storage', check); window.addEventListener('focus', check);
    return () => { window.removeEventListener('storage', check); window.removeEventListener('focus', check); };
  }, []);
  const content = state.content ?? 'mixed', asOf = state.asOf ?? schoolDate(), topic = topicFor(state.grade, state.topic);
  const offeredTopics = gradeTopics(state.grade);
  const pool = eligible(state.grade, state.mix, content, asOf, topic);
  const currentCount = eligible(state.grade, state.mix, 'current', asOf, topic).length;
  const pacingWindow = currentWindow(asOf);
  const required = state.rounds === 'all' ? 1 : state.rounds;
  // Said beside Start (not as an extra row) so the setup still fits one board screen.
  const shortPool = topic !== 'all'
    ? `${topicLabels[topic]} has ${pool.length} ${pool.length === 1 ? 'question' : 'questions'} for ${gradeLabel(state.grade)} so far; ${required} ${required === 1 ? 'is' : 'are'} needed. Choose fewer rounds or Topic All.`
    : `${state.mix} has ${pool.length} supported questions for ${gradeLabel(state.grade)}; ${required} ${required === 1 ? 'is' : 'are'} needed. ${state.mix !== 'Mixed Academic' ? 'Choose Mixed Academic for a balanced game.' : 'Select an available round count.'}`;
  const question = bank.find(q => q.id === state.questionIds[state.currentRound]);
  const active = state.screen === 'play' && question;
  const teamMode = isTeamMode(state);
  // Spoken sight-word rounds print no word outside the four corners before Reveal (see spoken.ts).
  const spokenRound = !!(active && question.spokenTarget);
  const timerSeconds = movementDuration(state.movementDuration);
  const timerKey = `${state.session?.id ?? 'legacy'}:${question?.id ?? ''}`;
  const displaySession = state.session ? presentCornerSession(state.session) : undefined;
  const assessment = displaySession ? summarizeSession(displaySession) : null;
  useLayoutEffect(() => {
    const main = game.current;
    if (!main) return;
    const prompt = main.querySelector<HTMLElement>('.fc-prompt'), answers = main.querySelector<HTMLElement>('.fc-answers');
    const fit = () => {
      if (prompt) fitScale(main, '--fc-question-scale', [prompt]);
      fitScale(main, '--fc-answer-scale', [...main.querySelectorAll<HTMLElement>('.fc-choice')]);
    };
    fit();
    void document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(fit);
    [prompt, answers].forEach(box => box && observer.observe(box));
    return () => observer.disconnect();
  }, [question?.id, state.revealed, teamMode, active]);
  function update(patch: Partial<CornerState>) { setState(s => ({ ...s, ...patch })); }
  function start() {
    const available = eligible(state.grade, state.mix, content, asOf, topic);
    const questionIds = buildQueue(available, state.rounds === 'all' ? available.length : state.rounds);
    if (!questionIds.length) return;
    setState(beginGame({ ...state, content, asOf, topic }, questionIds, crypto.randomUUID(), new Date().toISOString()));
    setHistoryError('');
  }
  function next() { setState(s => advanceRound(s, new Date().toISOString())); }
  function confirmAction() {
    const now = new Date().toISOString();
    if (confirm === 'end') setState(s => finishEarly(s, now));
    else {
      // Preserve committed work before resetting or changing grade.
      if (state.session) {
        const error = saveCompletedSession(state.session.endedAt ? state.session : finishEarly(state, now).session!);
        if (error) { setHistoryError(error); setConfirm(null); return; }
      }
      if (confirm === 'reset') start();
      else setState({ ...freshState(), grade: state.grade, mix: state.mix, rounds: state.rounds, mode: state.mode ?? 'classic', teamCount: state.teamCount ?? 6, movementDuration: movementDuration(state.movementDuration), content, asOf, topic });
    }
    setConfirm(null);
  }
  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { setNotice('Use your browser’s full-screen control (usually F11).'); }
  }
  return <div className={`app fc-app board-mode ${active ? 'fc-playing' : ''} ${active && teamMode ? 'fc-team-playing' : ''}`}>
    <header><button className="wordmark" onClick={onHome} aria-label="ClassThread Games home"><img src="/branding/classthread-logo-dark.png" alt="" width="800" height="155" /></button>
      <div className="header-actions"><button onClick={onClassroom} aria-label="My Classroom">{spokenRound ? 'Classroom' : 'My Classroom'}</button>{active && <><button onClick={() => setConfirm('end')}>End Game</button>{teamMode && <button onClick={() => setPanel('live')}>Assessment</button>}</>}{!active && <button onClick={() => setPanel('history')}>Session History</button>}{state.screen !== 'setup' && <><button onClick={() => setConfirm('grade')}>Change Grade</button><button onClick={() => setConfirm('reset')}>Reset Game</button></>}<button onClick={onHome}>Home</button><button onClick={fullscreen}>Full Screen</button></div>
    </header>
    {!saved && <p role="alert" className="warning">Progress cannot be saved in this browser. Keep this tab open during class.</p>}
    {historyError && <p role="alert" className="warning">{historyError} {state.session?.endedAt && <button onClick={() => setHistoryError(saveCompletedSession(state.session!))}>Retry Save</button>}</p>}
    {notice && <p role="status" className="warning">{notice}</p>}
    {state.screen === 'setup' && <main className="setup fc-setup">
      <div className="eyebrow">FOUR CORNERS / QUICK SETUP</div><h1 ref={title} tabIndex={-1}>Think. Choose a corner. Learn together.</h1>
      <p className="fc-instructions">Label your gym corners A, B, C, and D. Read, move, then reveal. Everyone stays in the game.</p>
      <fieldset className="fc-mode"><legend>Game mode</legend><div className="fc-mode-options"><button aria-pressed={teamMode} onClick={() => update({ mode: 'team', rounds: 'all', teamCount: state.teamCount ?? 6 })}>Team Mode · Recommended for PE</button><button aria-pressed={!teamMode} onClick={() => update({ mode: 'classic', rounds: 15 })}>Classic Mode</button>{teamMode && <label>Teams <select aria-label="Team count" value={state.teamCount ?? 6} onChange={e => update({ teamCount: Number(e.target.value) })}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></label>}{teamMode && <label>Movement timer <select aria-label="Movement timer duration" value={timerSeconds} onChange={e => update({ movementDuration: Number(e.target.value) as MovementDuration })}>{movementDurations.map(seconds => <option key={seconds} value={seconds}>{seconds === 0 ? 'Off' : `${seconds} seconds`}</option>)}</select></label>}</div><p>{teamMode ? 'One runner per team. Answer independently—no team discussion. Correct = 1 point. Teacher rotates runners; no names stored.' : 'Whole-class movement. No team scoring required.'}</p></fieldset>
      <fieldset><legend>1 <span>Select grade</span></legend><div className="grade-options">{grades.map(g => <button key={g} aria-pressed={state.grade === g} onClick={() => update({ grade: g, topic: topicFor(g, state.topic) })}>{gradeLabel(g)}</button>)}</div></fieldset>
      <fieldset><legend>2 <span>Select question mix</span></legend><div className="fc-mixes">{mixes.map(mix => <button key={mix} disabled={topic !== 'all'} aria-pressed={state.mix === mix} onClick={() => update({ mix })}>{mix}</button>)}</div></fieldset>
      {offeredTopics.length > 1 && <fieldset className="fc-topic"><legend>3 <span>Select topic</span></legend><div className="fc-mixes">{offeredTopics.map(t => <button key={t} aria-pressed={topic === t} onClick={() => update({ topic: t })}>{topicLabels[t]}</button>)}{topic !== 'all' && <p className="fc-topic-note">{topicLabels[topic]} only · Reading / ELA</p>}</div></fieldset>}
      <fieldset><legend>{offeredTopics.length > 1 ? 4 : 3} <span>Select content</span></legend><div className="fc-mixes">{(Object.keys(contentLabels) as PacedRange[]).map(c => <button key={c} aria-pressed={content === c} onClick={() => update({ content: c })}>{contentLabels[c]}</button>)}</div>
        <p className="pacing-note" data-testid="fc-pacing-window">{pacingWindow ? <>Current = taught {shortDate(pacingWindow.start)} – {shortDate(pacingWindow.end)}. Review = taught before {shortDate(pacingWindow.start)}.</> : 'Choose a valid date.'} Week-only evidence counts as taught on that week’s Friday.</p>
        {planningAhead(asOf) && <p className="content-notice" role="status" data-testid="planning-ahead">{PLANNING_AHEAD}</p>}
        {!currentCount && <p className="content-notice" role="status">No Current {topic !== 'all' ? `${topicLabels[topic]} ` : ''}questions yet for {gradeLabel(state.grade)} on this date.{content !== 'current' ? ' Review questions are available.' : ' Choose Review or Current + Review.'}</p>}</fieldset>
      <fieldset><legend>{offeredTopics.length > 1 ? 5 : 4} <span>Select rounds</span></legend><div className="fc-rounds">{roundOptions.map(rounds => <button key={rounds} disabled={pool.length < (rounds === 'all' ? 1 : rounds)} aria-pressed={state.rounds === rounds} onClick={() => update({ rounds })}>{rounds === 'all' ? 'Play Until I Stop' : `${rounds} rounds`}{rounds !== 'all' && pool.length < rounds && <small>Needs {rounds - pool.length} more questions</small>}</button>)}</div></fieldset>
      <div className="setup-bottom"><label>Teaching date <input aria-label="Teaching date" type="date" value={asOf} onChange={e => { if (e.target.value) update({ asOf: e.target.value }); }} /></label><p><strong>{pool.length} eligible unique questions</strong><br />{pool.length < required ? <span className="fc-short" role="status">{shortPool}</span> : <>{contentLabels[content]} · Content taught after this date is always excluded.</>}</p><button className="primary" disabled={pool.length < required} onClick={start}>Start Game →</button></div>
    </main>}
    {active && teamMode && <div className="fc-scoreboard" aria-label="Live scoreboard">{assessment?.teams.map(t => <span key={t.id} data-testid={`score-${t.id}`}><TeamName team={t} /> <b>{t.score + ((state.correctTeamIds ?? []).includes(t.id) ? 1 : 0)}</b></span>)}<small>{state.revealed ? 'Round marks pending Next Question' : 'LOOK → THINK → RUN → REVEAL → SCORE → ROTATE → NEXT'}</small></div>}
    {active && <main className="fc-game" ref={game}>
      <div className="fc-meta"><span>{gradeLabel(state.grade)} · {subjectLabel(question.subject)}</span><span>Round {state.currentRound + 1}{state.rounds !== 'all' && (spokenRound ? `/${state.rounds}` : ` of ${state.rounds}`)}</span></div>
      <div className="fc-prompt"><div>{question.spokenTarget ? <p className="fc-read fc-listen">{SPOKEN_BANNER}</p> : question.delivery === 'look-at-print' ? <p className="fc-read">LOOK AT THE PRINTED LETTERS · TEACHER READS THE QUESTION ONLY</p> : question.teacherRead && <p className="fc-read">TEACHER READS QUESTION ALOUD</p>}<h1 ref={title} tabIndex={-1}>{question.question}</h1></div>{question.visual && <img src={question.visual.src} alt={question.visual.alt} />}</div>
      <div className="fc-answers">{question.choices.map((choice, index) => <div key={index} className={`fc-choice ${isPrintRound(question.delivery) ? 'fc-choice-print' : ''} ${state.revealed && index === question.correctIndex ? 'fc-correct' : ''}`}>{isPrintRound(question.delivery)
        ? <b className="fc-corner"><i className="fc-token" aria-hidden="true">{CORNER_TOKENS[index]}</i>Corner {'ABCD'[index]}</b>
        : <b>{'ABCD'[index]}</b>}<span className={isPrintRound(question.delivery) ? 'fc-letter' : undefined}>{choice}</span>{state.revealed && index === question.correctIndex && <strong className="fc-check">✓ Correct</strong>}</div>)}</div>
      {teamMode && timerSeconds > 0 && !state.revealed ? <MovementTimer key={timerKey} roundKey={timerKey} duration={timerSeconds} spoken={spokenRound} /> : teamMode && <section className="fc-round-scoring" aria-label="Score this round"><div><strong>{state.revealed ? 'Mark every correct team. Tap again to undo.' : spokenRound ? SPOKEN_SCORING : 'Reveal the answer to mark correct teams.'}</strong>{state.revealed && <button onClick={() => update({ correctTeamIds: [] })}>Clear Round</button>}</div><div className="fc-team-buttons">{displaySession?.teams.map(t => <button key={t.id} disabled={!state.revealed} aria-pressed={(state.correctTeamIds ?? []).includes(t.id)} onClick={() => setState(s => toggleCorrectTeam(s, t.id))}><TeamName team={t} />{(state.correctTeamIds ?? []).includes(t.id) ? ' ✓ +1' : ''}</button>)}</div></section>}
      <footer className="fc-controls"><p aria-live="polite">{state.revealed ? <>{'Correct answer: '}{isPrintRound(question.delivery) && <i className="fc-token fc-token-inline" aria-hidden="true">{CORNER_TOKENS[question.correctIndex]}</i>}{isPrintRound(question.delivery) ? ` corner ${'ABCD'[question.correctIndex]}` : 'ABCD'[question.correctIndex]}{question.explanation ? ` — ${question.explanation}` : ''}</> : spokenRound ? SPOKEN_HINT : 'Choose A, B, C, or D. Everyone stays in the game.'}</p>{question.spokenTarget && <SpokenWord key={question.id} word={question.spokenTarget} className="fc-spoken" />}{state.revealed ? <button className="primary" onClick={next}>{state.rounds !== 'all' && state.currentRound === state.questionIds.length - 1 ? 'Finish Game' : 'Next Question'}</button> : <button className="primary" onClick={() => update({ revealed: true })}>Reveal Answer</button>}</footer>
    </main>}
    {state.screen === 'complete' && <main className="assessment-report"><h2>{state.endedEarly ? 'Game ended.' : state.rounds === 'all' ? 'Every question explored!' : `All ${state.rounds} rounds complete!`}</h2>{state.rounds === 'all' && !state.endedEarly && <p>You've used every available question in this content pool.</p>}{state.session && <AssessmentView key={state.session.id} session={displaySession!} />}<div className="assessment-report-actions"><button className="primary" disabled={!!historyError} onClick={start}>Play Again</button><button disabled={!!historyError} onClick={() => update({ screen: 'setup' })}>Change Setup</button></div></main>}
    {panel && <AssessmentDialog onClose={() => setPanel(null)}>{panel === 'history' ? <SessionHistory presentSession={presentCornerSession} /> : state.session && <AssessmentView session={displaySession!} live />}</AssessmentDialog>}
    <dialog ref={dialog} onCancel={() => setConfirm(null)} aria-labelledby="fc-confirm"><h2 id="fc-confirm">{confirm === 'end' ? 'End this game?' : confirm === 'reset' ? 'Reset this game?' : 'Change grade?'}</h2><p>{confirm === 'end' ? 'Open the Session Report using completed rounds only. The current question and its pending points will not count.' : confirm === 'reset' ? 'Save completed rounds to History and start a new shuffled game with these settings. Pending points will be cleared.' : 'Save completed rounds to History and return to setup. Pending points will be cleared.'}</p><div className="dialog-actions"><button onClick={() => setConfirm(null)}>Cancel</button><button className="primary" onClick={confirmAction}>{confirm === 'end' ? 'End Game' : confirm === 'reset' ? 'Reset Game' : 'Change Grade'}</button></div></dialog>
  </div>;
}
