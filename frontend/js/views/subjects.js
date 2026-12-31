import { api, session } from '../api.js';
import { button, el, emptyState, errorState, loadingState } from '../ui.js';

const iconText = (name) => name.trim().slice(0, 1).toUpperCase();

const subjectCard = (subject, quizCount, index) => el('article', { className: `subject-card subject-tone-${index % 4}` }, [
  el('div', { className: 'subject-art', 'aria-hidden': 'true' }, [
    el('span', { className: 'subject-art-letter' }, iconText(subject.name)),
    el('span', { className: 'subject-art-orbit' }),
    el('span', { className: 'subject-art-dot' })
  ]),
  el('div', { className: 'subject-card-copy' }, [
    el('p', { className: 'eyebrow' }, `${quizCount} ${quizCount === 1 ? 'quiz' : 'quizzes'}`),
    el('h2', {}, subject.name),
    el('p', { className: 'subject-description' }, subject.description || 'Build confidence one topic at a time.'),
    el('a', { className: 'card-link', href: `#/subjects/${subject._id}` }, ['Explore subject', el('span', { 'aria-hidden': 'true' }, '↗')])
  ])
]);

const quizRow = (quiz, index) => el('article', { className: 'quiz-row' }, [
  el('span', { className: `quiz-row-icon quiz-tone-${index % 4}`, 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
  el('div', { className: 'quiz-row-copy' }, [
    el('p', { className: 'eyebrow' }, quiz.topic),
    el('h3', {}, quiz.title),
    el('p', { className: 'muted' }, quiz.description || `A focused check on ${quiz.topic}.`)
  ]),
  el('div', { className: 'quiz-row-meta' }, [
    el('span', { className: 'question-count' }, `${quiz.questions.length} ${quiz.questions.length === 1 ? 'question' : 'questions'}`),
    quiz.timeLimitMinutes ? el('span', { className: 'question-count' }, `${quiz.timeLimitMinutes} min`) : null,
    el('a', { className: 'button', href: `#/quiz/${quiz._id}` }, 'Open quiz')
  ])
]);

const pageHeading = (subject = null) => el('header', { className: 'page-heading subject-heading' }, [
  el('div', { className: 'page-heading-copy' }, [
    el('p', { className: 'eyebrow' }, subject ? 'Choose one topic' : 'Your revision space'),
    el('h1', {}, subject ? subject.name : `Hi, ${session.user?.name?.split(' ')[0] ?? 'there'}.`),
    el('p', { className: 'lead' }, subject?.description || (subject ? 'Pick a short quiz and see what you want to revisit.' : 'Pick a subject and start with a short quiz. Small steps add up.'))
  ]),
  subject ? button('All subjects', { variant: 'secondary', onClick: () => { window.location.hash = '#/subjects'; } }) : null
]);

export const renderSubjects = async ({ subjectId } = {}) => {
  const root = el('div');
  root.append(loadingState('Finding your subjects…'));
  try {
    if (!subjectId) {
      const result = await api('/subjects?limit=100', { authenticated: false });
      const counts = await Promise.all(result.items.map(async (subject) => {
        const quizzes = await api(`/quizzes?subject=${encodeURIComponent(subject._id)}&limit=1`, { authenticated: false });
        return quizzes.total;
      }));
      root.replaceChildren(pageHeading());
      if (!result.items.length) root.append(emptyState('No subjects yet', 'Your teacher has not published any subjects. Check back soon.'));
      else root.append(el('section', { className: 'subject-grid', 'aria-label': 'Available subjects' }, result.items.map((subject, index) => subjectCard(subject, counts[index], index))));
      return root;
    }
    const [subject, quizResult] = await Promise.all([
      api(`/subjects/${subjectId}`, { authenticated: false }),
      api(`/quizzes?subject=${encodeURIComponent(subjectId)}&limit=100`, { authenticated: false })
    ]);
    root.replaceChildren(pageHeading(subject));
    root.append(el('div', { className: 'section-heading' }, [
      el('h2', {}, 'Short quizzes'),
      el('p', {}, `${quizResult.total} ${quizResult.total === 1 ? 'topic' : 'topics'} to explore`)
    ]));
    root.append(quizResult.items.length
      ? el('section', { className: 'quiz-list', 'aria-label': 'Published quizzes' }, quizResult.items.map(quizRow))
      : emptyState('Nothing published yet', 'There are no quizzes for this subject yet. Try another subject.'));
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
