import { api } from '../api.js';
import { button, el, emptyState, errorState, field, loadingState, statusMessage } from '../ui.js';
import { makeSubjectForm, makeQuizForm, selectField } from './adminForms.js';
import { subjectRow, quizRow, videoRow } from './adminRows.js';

export const renderAdmin = async ({ navigate }) => {
  const root = el('div');
  root.append(loadingState('Loading the teacher workspace…'));
  try {
    const [subjectResult, quizResult, videoResult, attemptResult] = await Promise.all([
      api('/admin/subjects?limit=100'), api('/admin/quizzes?limit=100'), api('/admin/video-links?limit=100'), api('/admin/attempts?limit=100')
    ]);
    const subjects = subjectResult.items;
    const quizzes = quizResult.items;
    const videos = videoResult.items;
    const refresh = async () => {
      const next = await renderAdmin({ navigate });
      root.replaceWith(next);
    };
    const createSubjectForm = makeSubjectForm(refresh);
    const editor = makeQuizForm(subjects, quizzes, refresh);
    const videoForm = el('form', { className: 'form-stack' });
    const videoMessage = el('div');
    const quizOptions = [{ value: '', label: 'Choose a quiz' }, ...quizzes.map((quiz) => ({ value: quiz._id, label: `${quiz.topic} — ${quiz.title}` }))];
    videoForm.append(selectField('Quiz', 'quiz', quizOptions), field('Lesson title', 'title', { min: 2, max: 120, required: true }), field('YouTube URL', 'url', { type: 'url', max: 2048, required: true, hint: 'Accepts youtube.com, youtu.be and YouTube Shorts links.' }), videoMessage, button('Add lesson link', { type: 'submit' }));
    videoForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const values = formValues(videoForm);
      try {
        await api('/admin/video-links', { method: 'POST', body: values });
        videoForm.reset();
        toast('Lesson link added.');
        await refresh();
      } catch (error) { videoMessage.replaceChildren(statusMessage(error.message)); }
    });
    const attemptList = el('div', { className: 'admin-list' });
    if (attemptResult.items.length) attemptResult.items.forEach((attempt) => {
      const quiz = attempt.quiz ?? {};
      const student = attempt.student ?? {};
      const row = el('article', { className: 'admin-row' });
      const content = el('div', { className: 'admin-row-content' }, [
        el('h3', {}, quiz.title ?? 'Quiz attempt'),
        el('p', { className: 'small muted' }, `${student.name ?? student.email ?? 'Student'} · ${quiz.topic ?? ''} · ${attempt.status}`),
        el('p', { className: 'small' }, attempt.status === 'submitted' ? `Score: ${attempt.score}/${attempt.total} (${attempt.percentage}%)` : 'Not submitted yet.')
      ]);
      const detail = el('div');
      const show = button('Review', { variant: 'secondary', className: 'button-small', onClick: async () => {
        show.disabled = true;
        try {
          const data = await api(`/admin/attempts/${attempt.id}`);
          detail.replaceChildren(...data.answers.map((answer, index) => el('div', { className: 'review-item' }, [
            el('p', { className: 'eyebrow' }, `Question ${index + 1} · ${answer.correct ? 'Correct' : 'Review'}`),
            el('p', {}, answer.prompt),
            el('p', { className: 'small muted' }, `Student selected: ${answer.selectedIndex == null || answer.selectedIndex < 0 ? 'No answer' : answer.options[answer.selectedIndex]}`),
            el('p', { className: 'small muted' }, `Correct answer: ${answer.options[answer.correctIndex]}`)
          ])));
          show.textContent = 'Reviewed';
        } catch (error) { detail.replaceChildren(statusMessage(error.message)); show.disabled = false; }
      } });
      row.append(content, el('div', { className: 'admin-row-actions' }, show));
      attemptList.append(row, detail);
    });

    root.replaceChildren(
      el('header', { className: 'page-heading' }, [el('div', {}, [el('p', { className: 'eyebrow' }, 'Teacher workspace'), el('h1', {}, 'Manage Revisa'), el('p', { className: 'lead' }, 'Keep topics clear, quizzes focused, and lessons easy to find.')])]),
      el('div', { className: 'admin-layout' }, [
        el('div', { className: 'admin-stack' }, [
          el('section', { className: 'surface panel admin-section', id: 'add-subject' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Add a subject'), el('p', {}, 'Students only see active subjects.')]), createSubjectForm]),
          el('section', { className: 'surface panel admin-section', id: 'quiz-editor' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Create or edit a quiz'), el('p', {}, 'Each question is worth one point.')]), editor.form]),
          el('section', { className: 'surface panel admin-section', id: 'add-lesson' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Add a lesson link'), el('p', {}, 'Link one YouTube lesson to a quiz.')]), quizzes.length ? videoForm : emptyState('Create a quiz first', 'Then add a lesson link for students to review.')])
        ]),
        el('div', { className: 'admin-stack' }, [
          el('section', { className: 'surface panel admin-section' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Subjects'), el('p', {}, `${subjects.length} subjects`) ]), subjects.length ? el('div', { className: 'admin-list' }, subjects.map((subject) => subjectRow(subject, refresh))) : emptyState('No subjects yet', 'Add the first subject to get started.')]),
          el('section', { className: 'surface panel admin-section' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Quizzes'), el('p', {}, `${quizzes.length} quizzes`) ]), quizzes.length ? el('div', { className: 'admin-list' }, quizzes.map((quiz) => quizRow(quiz, editor, refresh))) : emptyState('No quizzes yet', 'Create one with a topic and at least one question.')]),
          el('section', { className: 'surface panel admin-section' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Lesson links'), el('p', {}, `${videos.length} links`) ]), videos.length ? el('div', { className: 'admin-list' }, videos.map((video) => videoRow(video, refresh))) : emptyState('No lesson links yet', 'Add a YouTube link to a quiz.')]),
          el('section', { className: 'surface panel admin-section' }, [el('div', { className: 'panel-header' }, [el('h2', {}, 'Student attempts'), el('p', {}, `${attemptResult.total} attempts`) ]), attemptList.children.length ? attemptList : emptyState('No attempts to review', 'Student quiz submissions will show here.')])
        ])
      ])
    );
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
