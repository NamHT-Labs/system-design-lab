'use client';

import { useEffect, useState } from 'react';
import { readStorage, writeStorage } from '@/lib/storage';

export default function PracticeView({
  lesson,
  moduleInfo,
  onOpenLab,
  onNextLesson,
  hasNext,
  isCompleted,
  onMarkComplete,
}) {
  const [answers, setAnswers] = useState({});
  const [note, setNote] = useState('');
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setAnswers({});
    setShowHint(false);
    setNote(readStorage(`note-${lesson.id}`, ''));
  }, [lesson.id]);

  const handleNoteChange = (val) => {
    setNote(val);
    writeStorage(`note-${lesson.id}`, val);
  };

  const quiz = lesson.quiz || [];
  const correctCount = quiz.filter((q, idx) => answers[idx] === q.answer).length;

  return (
    <div className="subview">
      <div className="lesson-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="lesson-head__crumb">
            Practice · {moduleInfo?.code}. {moduleInfo?.title}
          </div>
          <h1 className="lesson-head__title">{lesson.title}</h1>
          <p className="lesson-head__sub">
            Test your understanding of core System Design concepts and draft your architecture trade-offs.
          </p>
        </div>
        <div className="tags">
          <span className="tag tag--mint">
            Quiz: {correctCount}/{quiz.length}
          </span>
          {isCompleted && <span className="tag tag--violet">✓ Completed</span>}
        </div>
      </div>

      {quiz.length > 0 && (
        <section className="paper-box">
          <h2>1. Knowledge Check</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
            {quiz.map((item, qIdx) => {
              const picked = answers[qIdx];
              const answered = picked !== undefined;
              return (
                <div className="quiz-card" key={qIdx}>
                  <div className="quiz-card__q">
                    Question {qIdx + 1}: {item.question}
                  </div>
                  <div className="quiz-opts">
                    {item.options.map((opt, oIdx) => {
                      const isCorrect = answered && oIdx === item.answer;
                      const isWrong = answered && picked === oIdx && oIdx !== item.answer;
                      return (
                        <button
                          key={oIdx}
                          className={`quiz-opt ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        >
                          <span style={{ fontWeight: 800 }}>
                            {String.fromCharCode(65 + oIdx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div className="quiz-explain">
                      <strong>Explanation:</strong> {item.explain}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="paper-box">
        <h2>2. Design Exercise &amp; Scratchpad</h2>
        <p className="guide-card__text" style={{ marginTop: 6 }}>
          {lesson.exercise}
        </p>

        <textarea
          id={`practice-note-${lesson.id}`}
          name="practice-note"
          className="notes-area"
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          placeholder="Write down your traffic assumptions (QPS), bottlenecks, architecture choices, and trade-offs... (auto-saved locally)"
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <button className="btn-pop btn-pop--primary" style={{ height: 34, padding: '0 14px' }} onClick={onOpenLab}>
            Open 3D Design Lab →
          </button>
          <button
            className="btn-pop"
            style={{ height: 34, padding: '0 14px' }}
            onClick={() => setShowHint((v) => !v)}
          >
            {showHint ? 'Hide Rubric Hints' : 'Show Rubric Hints'}
          </button>
          {!isCompleted && (
            <button
              className="btn-pop"
              style={{ height: 34, padding: '0 14px' }}
              onClick={onMarkComplete}
            >
              ✓ Mark Lesson Complete
            </button>
          )}
          {hasNext && (
            <button
              className="btn-pop"
              style={{ height: 34, padding: '0 14px', marginLeft: 'auto' }}
              onClick={onNextLesson}
            >
              Next Lesson →
            </button>
          )}
        </div>

        {showHint && (
          <div className="callout callout--tip" style={{ marginTop: 14 }}>
            <div className="callout__icon">✓</div>
            <div>
              <div className="callout__head">Key Points to Cover</div>
              <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: 13 }}>
                {lesson.learnGoals.map((g, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
