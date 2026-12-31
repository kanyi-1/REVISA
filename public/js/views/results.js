import { api } from '../api.js';
import { button, el, errorState, loadingState } from '../ui.js';

export const renderResults = async ({ attemptId, navigate }) => {
  const root = el('div');
  root.append(loadingState('Marking your quiz…'));
  try {
    const result = await api(`/attempts/${attemptId}`);
    if (result.status !== 'submitted') throw new Error('This quiz has not been submitted yet.');
    const title = result.quiz?.title ?? sessionStorage.getItem('revisa-last-quiz') ?? 'Quiz result';
    const review = el('section', { className: 'review-list', 'aria-label': 'Answer review' });
    result.answers.forEach((answer, index) => {
      const picked = answer.selectedIndex === null || answer.selectedIndex === undefined ? 'No answer selected' : answer.options[answer.selectedIndex];
      const correct = answer.options[answer.correctIndex];
      review.append(el('article', { className: `review-item ${answer.correct ? '' : 'is-wrong'}` }, [
        el('p', { className: 'eyebrow' }, `Question ${index + 1} · ${answer.correct ? 'Correct' : 'Review this one'}`),
        el('h3', {}, answer.prompt),
        el('p', { className: 'review-answer' }, `Your answer: ${picked}`),
        answer.correct ? null : el('p', { className: 'review-answer' }, `Correct answer: ${correct}`)
      ]));
    });
    const subjectName = result.quiz?.subject?.name ?? '';
    let lessonPanel = null;
    const lesson = result.videoLink;
    if (lesson?.url) lessonPanel = el('section', { className: 'lesson-panel' }, [
      el('div', {}, [el('p', { className: 'eyebrow' }, 'Keep the learning going'), el('h3', {}, lesson.title), el('p', {}, subjectName ? `A short lesson to review ${result.quiz.topic}.` : 'A short lesson for this topic.')]),
      el('a', { className: 'button', href: lesson.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open YouTube lesson ↗')
    ]);
    root.replaceChildren(
      el('section', { className: 'result-hero' }, [
        el('div', {}, [el('p', { className: 'eyebrow' }, 'Quiz complete'), el('h1', {}, 'Nice work showing up.'), el('p', {}, title), el('p', { className: 'small' }, `You got ${result.score} out of ${result.total} questions right.`)]),
        el('div', { className: 'score-ring', 'aria-label': `${result.percentage} percent` }, [el('strong', {}, `${result.percentage}%`), el('span', {}, 'Your score')])
      ]),
      el('div', { className: 'section-heading' }, [el('h2', {}, 'Your answers'), el('p', {}, 'Use these to choose what to revise next.')]),
      review,
      lessonPanel,
      el('div', { className: 'result-actions' }, [
        button('Choose another quiz', { onClick: () => navigate('#/subjects') }),
        button('View my history', { variant: 'secondary', onClick: () => navigate('#/history') })
      ])
    );
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
