import { api } from '../api.js';
import { button, el, field, statusMessage, toast } from '../ui.js';

const formValues = (form) => Object.fromEntries(new FormData(form).entries());
export const selectField = (labelText, name, options, value = '') => {
  const id = `select-${name}-${Math.random().toString(36).slice(2, 8)}`;
  const select = el('select', { id, name, className: 'select', required: true });
  options.forEach((option) => select.append(el('option', { value: option.value, selected: String(option.value) === String(value) }, option.label)));
  return el('div', { className: 'field' }, [el('label', { for: id }, labelText), select]);
};

const checkboxField = (label, name, checked) => el('label', { className: 'checkbox-line' }, [
  el('input', { type: 'checkbox', name, checked }), label
]);

export const makeSubjectForm = (onCreated) => {
  const form = el('form', { className: 'form-stack' });
  const message = el('div');
  form.append(field('Subject name', 'name', { min: 2, max: 80, required: true }), field('Description', 'description', { type: 'textarea', max: 500 }), message, button('Add subject', { type: 'submit' }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    message.replaceChildren();
    const values = formValues(form);
    try {
      await api('/admin/subjects', { method: 'POST', body: { name: values.name, description: values.description } });
      form.reset();
      toast('Subject added.');
      await onCreated();
    } catch (error) { message.replaceChildren(statusMessage(error.message)); }
    finally { submit.disabled = false; }
  });
  return form;
};

const questionEditor = (question = {}, index = 0) => {
  const card = el('section', { className: 'builder-question' });
  const prompt = field(`Question ${index + 1}`, 'prompt', { type: 'textarea', min: 3, max: 500, required: true });
  prompt.querySelector('textarea').value = question.prompt ?? '';
  const optionsWrap = el('div', { className: 'option-builder' });
  const options = question.options?.length ? question.options : ['', ''];
  const name = `correct-${Math.random().toString(36).slice(2, 9)}`;
  const addOption = (value = '', isCorrect = false) => {
    if (optionsWrap.children.length >= 6) return;
    const row = el('div', { className: 'option-builder-row' });
    const radio = el('input', { type: 'radio', name, checked: isCorrect, 'aria-label': 'Mark this as the correct option' });
    const option = el('input', { type: 'text', className: 'input', value, maxlength: '200', required: true, placeholder: `Option ${optionsWrap.children.length + 1}`, 'aria-label': `Question ${index + 1} answer option` });
    const remove = button('Remove', { variant: 'quiet', className: 'button-small', onClick: () => { if (optionsWrap.children.length > 2) row.remove(); } });
    row.append(radio, option, remove);
    optionsWrap.append(row);
  };
  const originalCorrect = Number.isInteger(question.correctIndex) ? question.correctIndex : 0;
  options.forEach((option, optionIndex) => addOption(option, optionIndex === originalCorrect));
  const addOptionButton = button('Add option', { variant: 'quiet', className: 'button-small', onClick: () => addOption() });
  card.append(el('div', { className: 'builder-question-head' }, [el('strong', {}, `Question ${index + 1}`), button('Remove question', { variant: 'quiet', className: 'button-small', onClick: () => card.remove() })]), prompt, optionsWrap, addOptionButton);
  card.getQuestionValue = () => {
    const optionRows = [...optionsWrap.children];
    const correctIndex = optionRows.findIndex((row) => row.querySelector('input[type="radio"]').checked);
    return {
      prompt: prompt.querySelector('textarea').value.trim(),
      options: optionRows.map((row) => row.querySelector('input[type="text"]').value.trim()),
      correctIndex
    };
  };
  return card;
};

export const makeQuizForm = (subjects, quizzes, onSaved) => {
  const form = el('form', { className: 'form-stack' });
  const idControl = el('input', { type: 'hidden', name: 'quizId' });
  const subject = selectField('Subject', 'subject', subjects.map((item) => ({ value: item._id, label: item.name })), subjects[0]?._id);
  const title = field('Quiz title', 'title', { min: 2, max: 120, required: true });
  const topic = field('Topic', 'topic', { min: 2, max: 120, required: true });
  const description = field('Short description', 'description', { type: 'textarea', max: 500 });
  const time = field('Time limit (minutes)', 'timeLimitMinutes', { type: 'number', min: 1, max: 180, hint: 'Leave blank for no timer.' });
  const maxAttempts = field('Maximum attempts', 'maxAttempts', { type: 'number', min: 1, max: 20, value: 3, required: true });
  const published = checkboxField('Published and visible to students', 'published', true);
  const questions = el('div', { className: 'question-builder' });
  const message = el('div');
  const editorHeading = el('h3', { className: 'editor-heading' }, 'New quiz');
  const addQuestion = button('Add question', { variant: 'secondary', onClick: () => questions.append(questionEditor({}, questions.children.length)) });
  const cancel = button('Cancel editing', { variant: 'quiet', onClick: () => reset() });
  const submit = button('Create quiz', { type: 'submit' });
  const reset = () => {
    form.reset();
    idControl.value = '';
    form.querySelector('[name="maxAttempts"]').value = '3';
    form.querySelector('[name="published"]').checked = true;
    questions.replaceChildren(questionEditor({}, 0));
    editorHeading.textContent = 'New quiz';
    submit.textContent = 'Create quiz';
    cancel.hidden = true;
    message.replaceChildren();
  };
  form.append(idControl, editorHeading, subject, title, topic, description, el('div', { className: 'form-grid' }, [time, maxAttempts]), published, el('div', { className: 'section-heading' }, [el('h3', {}, 'Questions'), addQuestion]), questions, message, el('div', { className: 'form-actions' }, [submit, cancel]));
  reset();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.replaceChildren();
    if (!form.reportValidity()) return;
    const values = formValues(form);
    const questionsValue = [...questions.children].map((card) => card.getQuestionValue());
    if (!questionsValue.length || questionsValue.some((item) => item.correctIndex < 0)) {
      message.replaceChildren(statusMessage('Keep at least one question and mark one correct option in each.'));
      return;
    }
    const payload = {
      subject: values.subject,
      title: values.title,
      topic: values.topic,
      description: values.description,
      maxAttempts: Number(values.maxAttempts),
      published: form.querySelector('[name="published"]').checked,
      questions: questionsValue
    };
    payload.timeLimitMinutes = values.timeLimitMinutes ? Number(values.timeLimitMinutes) : null;
    const id = idControl.value;
    submit.disabled = true;
    try {
      await api(id ? `/admin/quizzes/${id}` : '/admin/quizzes', { method: id ? 'PATCH' : 'POST', body: payload });
      toast(id ? 'Quiz updated.' : 'Quiz created.');
      reset();
      await onSaved();
    } catch (error) { message.replaceChildren(statusMessage(error.message)); }
    finally { submit.disabled = false; }
  });
  return { form, reset, edit: (quiz) => {
    idControl.value = quiz._id;
    form.querySelector('[name="subject"]').value = quiz.subject;
    form.querySelector('[name="title"]').value = quiz.title;
    form.querySelector('[name="topic"]').value = quiz.topic;
    form.querySelector('[name="description"]').value = quiz.description ?? '';
    form.querySelector('[name="timeLimitMinutes"]').value = quiz.timeLimitMinutes ?? '';
    form.querySelector('[name="maxAttempts"]').value = String(quiz.maxAttempts ?? 3);
    form.querySelector('[name="published"]').checked = quiz.published;
    questions.replaceChildren(...quiz.questions.map((item, index) => questionEditor(item, index)));
    editorHeading.textContent = 'Edit quiz';
    submit.textContent = 'Save quiz';
    cancel.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } };
};
