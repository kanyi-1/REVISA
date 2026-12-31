import { api } from '../api.js';
import { button, el, field, statusMessage, toast } from '../ui.js';

const formValues = (form) => Object.fromEntries(new FormData(form).entries());
const checkboxField = (label, name, checked) => el('label', { className: 'checkbox-line' }, [el('input', { type: 'checkbox', name, checked }), label]);

export const subjectRow = (subject, onChanged) => {
  const row = el('article', { className: 'admin-row' });
  const form = el('form', { className: 'form-stack admin-row-content' });
  const name = field('Name', 'name', { min: 2, max: 80, required: true, value: subject.name });
  const description = field('Description', 'description', { type: 'textarea', max: 500, value: subject.description ?? '' });
  const active = checkboxField('Active', 'active', subject.active);
  const message = el('div');
  form.append(name, description, active, message, button('Save subject', { type: 'submit', className: 'button-small' }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = formValues(form);
    try {
      await api(`/admin/subjects/${subject._id}`, { method: 'PATCH', body: { name: values.name, description: values.description, active: form.querySelector('[name="active"]').checked } });
      toast('Subject updated.');
      await onChanged();
    } catch (error) { message.replaceChildren(statusMessage(error.message)); }
  });
  const actions = el('div', { className: 'admin-row-actions' }, button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
    if (!window.confirm(`Permanently delete “${subject.name}” and all its quizzes, tutorials, review links, attempts, and results? This cannot be undone.`)) return;
    try { await api(`/admin/subjects/${subject._id}`, { method: 'DELETE' }); toast('Subject deleted.'); await onChanged(); }
    catch (error) { toast(error.message, 'error'); }
  } }));
  row.append(form, actions);
  return row;
};

export const quizRow = (quiz, editor, onChanged) => el('article', { className: 'admin-row' }, [
  el('div', { className: 'admin-row-content' }, [
    el('div', { className: 'meta-row' }, [el('span', { className: 'meta-tag' }, quiz.topic), el('span', { className: `status-badge ${quiz.published ? '' : 'is-muted'}` }, quiz.published ? 'Published' : 'Draft')]),
    el('h3', {}, quiz.title),
    el('p', { className: 'small muted' }, `${quiz.questions.length} questions · ${quiz.maxAttempts} attempts allowed`)
  ]),
  el('div', { className: 'admin-row-actions' }, [
    button('Edit', { variant: 'secondary', className: 'button-small', onClick: () => editor.edit(quiz) }),
    button(quiz.published ? 'Unpublish' : 'Publish', { variant: 'quiet', className: 'button-small', onClick: async () => {
      try { await api(`/admin/quizzes/${quiz._id}`, { method: 'PATCH', body: { published: !quiz.published } }); toast(quiz.published ? 'Quiz unpublished.' : 'Quiz published.'); await onChanged(); }
      catch (error) { toast(error.message, 'error'); }
    } }),
    button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
      if (!window.confirm(`Permanently delete “${quiz.title}”, its review link, and all student attempts and results? This cannot be undone.`)) return;
      try { await api(`/admin/quizzes/${quiz._id}`, { method: 'DELETE' }); toast('Quiz and its attempt history deleted.'); await onChanged(); }
      catch (error) { toast(error.message, 'error'); }
    } })
  ])
]);

export const videoRow = (link, onChanged) => {
  const row = el('article', { className: 'admin-row' });
  const form = el('form', { className: 'form-stack admin-row-content' });
  const title = field('Lesson title', 'title', { min: 2, max: 120, required: true, value: link.title });
  const url = field('YouTube URL', 'url', { type: 'url', max: 2048, required: true, value: link.url });
  const published = checkboxField('Published', 'published', link.published);
  const message = el('div');
  form.append(el('p', { className: 'small muted' }, link.quiz?.title ?? 'Quiz lesson'), title, url, published, message, button('Save lesson', { type: 'submit', className: 'button-small' }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = formValues(form);
    try {
      await api(`/admin/video-links/${link._id}`, { method: 'PATCH', body: { title: values.title, url: values.url, published: form.querySelector('[name="published"]').checked } });
      toast('Lesson link updated.');
      await onChanged();
    } catch (error) { message.replaceChildren(statusMessage(error.message)); }
  });
  const remove = button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
    if (!window.confirm(`Remove “${link.title}”?`)) return;
    try { await api(`/admin/video-links/${link._id}`, { method: 'DELETE' }); toast('Lesson link removed.'); await onChanged(); }
    catch (error) { toast(error.message, 'error'); }
  } });
  row.append(form, el('div', { className: 'admin-row-actions' }, remove));
  return row;
};
