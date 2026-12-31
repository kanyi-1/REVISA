import { api, session } from '../api.js';
import { button, el, emptyState, errorState, field, loadingState, statusMessage, toast } from '../ui.js';
import { makeQuizForm, selectField } from './adminForms.js';

const sections = [
  { id: 'dashboard', label: 'Dashboard', icon: 'M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z', description: 'A snapshot of your learning platform.' },
  { id: 'subjects', label: 'Manage Subjects', icon: 'M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21z M4 4.5v16.5 M8 6h8 M8 10h8', description: 'Organize the subjects students can explore.' },
  { id: 'quizzes', label: 'Manage Quizzes', icon: 'M8 5h12 M8 12h12 M8 19h12 M3 5h.01 M3 12h.01 M3 19h.01', description: 'Create, publish, and review your quizzes.' },
  { id: 'tutorials', label: 'YouTube Tutorials', icon: 'M22 8.5a2.5 2.5 0 0 0-1.7-1.7C18.8 6.4 12 6.4 12 6.4s-6.8 0-8.3.4A2.5 2.5 0 0 0 2 8.5 26 26 0 0 0 1.6 13a26 26 0 0 0 .4 4.5 2.5 2.5 0 0 0 1.7 1.7c1.5.4 8.3.4 8.3.4s6.8 0 8.3-.4a2.5 2.5 0 0 0 1.7-1.7 26 26 0 0 0 .4-4.5 26 26 0 0 0-.4-4.5z M10 16l5-3-5-3z', description: 'Connect students with helpful video lessons.' },
  { id: 'students', label: 'Student Management', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6', description: 'View student accounts and learning activity.' },
  { id: 'results', label: 'Results & Performance', icon: 'M3 3v18h18 M8 15l4-4 4 3 5-7', description: 'Review quiz attempts and student progress.' },
  { id: 'settings', label: 'Settings', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 3.1-.2-.1a1.7 1.7 0 0 0-1.8 0l-.2.1h-3.6l-.1-.2a1.7 1.7 0 0 0-1.6-.9l-.2.1-3.1-1.8.1-.2a1.7 1.7 0 0 0 0-1.8l-.1-.2v-3.6l.2-.1a1.7 1.7 0 0 0 .9-1.6l-.1-.2 1.8-3.1.2.1a1.7 1.7 0 0 0 1.8 0l.2-.1h3.6l.1.2a1.7 1.7 0 0 0 1.6.9l.2-.1 3.1 1.8-.1.2a1.7 1.7 0 0 0 0 1.8l.1.2v3.6z', description: 'Adjust your teacher workspace preferences.' }
];

const titles = Object.fromEntries(sections.map(({ id, label }) => [id, label]));
const formValues = (form) => Object.fromEntries(new FormData(form).entries());
const dateLabel = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '—';
const personLabel = (person) => person?.name ?? person?.email ?? 'Student';

const icon = (path) => el('svg', { viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, el('path', { d: path }));

const fieldCheckbox = (label, name, checked) => el('label', { className: 'checkbox-line' }, [
  el('input', { type: 'checkbox', name, checked }), label
]);

const statusBadge = (active, onLabel = 'Active', offLabel = 'Inactive') =>
  el('span', { className: `status-badge ${active ? '' : 'is-muted'}` }, active ? onLabel : offLabel);

const createDialog = (root, title, content, { wide = false } = {}) => {
  const dialog = el('dialog', { className: `admin-modal ${wide ? 'admin-modal-wide' : ''}` });
  const headingId = `dialog-title-${Math.random().toString(36).slice(2, 8)}`;
  dialog.setAttribute('aria-labelledby', headingId);
  dialog.append(
    el('header', { className: 'admin-modal-header' }, [
      el('div', {}, [el('p', { className: 'eyebrow' }, 'Revisa workspace'), el('h2', { id: headingId }, title)]),
      button('Close', { variant: 'quiet', className: 'admin-modal-close', onClick: () => dialog.close(), title: 'Close dialog' })
    ]),
    el('div', { className: 'admin-modal-content' }, content)
  );
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  root.append(dialog);
  dialog.showModal();
  return dialog;
};

const tutorialVideoId = (value) => {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    let id = '';
    if (url.hostname === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] ?? '';
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') ?? '';
      else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1] ?? '';
    }
    return /^[\w-]{11}$/.test(id) ? id : '';
  } catch { return ''; }
};

const addIcons = {
  student: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2 M19 8v6 M22 11h-6',
  plus: 'M12 5v14 M5 12h14'
};

export const renderAdmin = async ({ navigate, section = 'dashboard' }) => {
  const selected = sections.some((item) => item.id === section) ? section : 'dashboard';
  const root = el('div', { className: 'admin-shell' });
  root.append(loadingState('Loading your teacher workspace…'));
  try {
    const [subjectResult, recentSubjectResult, quizResult, tutorialResult, videoResult, studentResult, attemptResult] = await Promise.all([
      api('/admin/subjects?limit=100'),
      api('/admin/subjects?limit=5&sort=recent'),
      api('/admin/quizzes?limit=100'),
      api('/admin/tutorials?limit=100'),
      api('/admin/video-links?limit=100'),
      api('/admin/students?limit=100'),
      api('/admin/attempts?limit=100')
    ]);
    const subjects = subjectResult.items;
    const quizzes = quizResult.items;
    const tutorials = tutorialResult.items;
    const videoLinks = videoResult.items;
    const students = studentResult.items;
    const attempts = attemptResult.items;
    const subjectNames = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
    const refresh = async () => {
      const next = await renderAdmin({ navigate, section: selected });
      root.replaceWith(next);
    };

    const sidebar = el('aside', { className: 'admin-sidebar', 'aria-label': 'Teacher workspace navigation' });
    const sidebarNav = el('nav', { className: 'admin-sidebar-nav', 'aria-label': 'Dashboard sections' });
    sections.forEach((item) => sidebarNav.append(el('a', {
      className: `admin-nav-link ${selected === item.id ? 'is-current' : ''}`,
      href: `#/admin/${item.id}`,
      ...(selected === item.id ? { 'aria-current': 'page' } : {}),
      title: item.label
    }, [icon(item.icon), el('span', { className: 'admin-nav-label' }, item.label)])));
    // One-click shortcuts that open the matching form on whichever page is showing.
    const addAction = (label, path, onClick) => el('button', {
      type: 'button',
      className: 'admin-add-button',
      title: label,
      'aria-label': label,
      onClick: () => {
        root.classList.remove('is-drawer-open');
        onClick();
      }
    }, [icon(path), el('span', { className: 'admin-nav-label' }, label)]);
    const addMenu = el('div', { className: 'admin-add-menu', role: 'group', 'aria-label': 'Add new' }, [
      el('p', { className: 'admin-menu-title' }, 'Add new'),
      addAction('Add student', addIcons.student, () => openStudentEditor()),
      addAction('Add quiz', addIcons.plus, () => openQuizEditor()),
      addAction('Add tutorial', addIcons.plus, () => openTutorialEditor()),
      addAction('Add subject', addIcons.plus, () => openSubjectEditor())
    ]);
    const signOut = button('Log out', {
      variant: 'quiet', className: 'admin-sign-out', onClick: async () => {
        try { await api('/auth/logout', { method: 'POST' }); }
        catch { /* The local session still ends if the network is unavailable. */ }
        session.clear();
        toast('You are logged out.');
        navigate('#/login');
      }
    });
    const collapsed = localStorage.getItem('revisa-admin-sidebar-collapsed') === 'true';
    let collapsedStatusBadge;
    const collapseButton = button(collapsed ? 'Expand sidebar' : 'Collapse sidebar', {
      variant: 'quiet', className: 'admin-sidebar-collapse', onClick: () => {
        const isCollapsed = root.classList.toggle('is-collapsed');
        localStorage.setItem('revisa-admin-sidebar-collapsed', String(isCollapsed));
        if (collapsedStatusBadge) collapsedStatusBadge.textContent = isCollapsed ? 'Collapsed' : 'Expanded';
        collapseButton.setAttribute('aria-label', isCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
        collapseButton.title = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
        collapseButton.textContent = isCollapsed ? '›' : '‹';
      }
    });
    collapseButton.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    collapseButton.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    collapseButton.textContent = collapsed ? '›' : '‹';
    const mobileToggle = button('Menu', { className: 'admin-mobile-toggle', onClick: () => {
      const opened = root.classList.toggle('is-drawer-open');
      mobileToggle.setAttribute('aria-expanded', String(opened));
    } });
    const drawerBackdrop = button('Close navigation', { className: 'admin-drawer-backdrop', onClick: () => {
      root.classList.remove('is-drawer-open');
      mobileToggle.setAttribute('aria-expanded', 'false');
    } });
    sidebar.append(
      el('a', { className: 'admin-brand', href: '#/admin/dashboard' }, [
        el('span', { className: 'admin-brand-mark', 'aria-hidden': 'true' }, 'R'),
        el('span', { className: 'admin-brand-copy' }, [el('strong', {}, 'revisa'), el('small', {}, 'TEACHER PORTAL')])
      ]),
      addMenu,
      el('p', { className: 'admin-menu-title' }, 'Manage'),
      sidebarNav,
      el('div', { className: 'admin-sidebar-links' }, [
        el('a', { className: 'admin-site-link', href: '#/subjects' }, 'View student site'),
        signOut
      ]),
      el('div', { className: 'admin-sidebar-bottom' }, [
        el('div', { className: 'admin-user-chip' }, [
          el('span', { className: 'admin-avatar', 'aria-hidden': 'true' }, (session.user?.name ?? 'T').slice(0, 1).toUpperCase()),
          el('span', { className: 'admin-user-copy' }, [el('strong', {}, session.user?.name ?? 'Teacher'), el('small', {}, 'Administrator')])
        ]),
        collapseButton
      ])
    );

    const pageContent = el('div', { className: 'admin-main' });
    const pageHeader = el('header', { className: 'admin-page-header' }, [
      el('div', { className: 'admin-page-header-top' }, [
        mobileToggle,
        el('div', { className: 'admin-breadcrumb' }, ['Workspace', el('span', {}, '/'), titles[selected]])
      ]),
      el('div', { className: 'admin-page-heading' }, [
        el('div', {}, [
          el('p', { className: 'eyebrow' }, selected === 'dashboard' ? 'TEACHER OVERVIEW' : 'CONTENT MANAGEMENT'),
          el('h1', {}, selected === 'dashboard' ? `Good to see you, ${session.user?.name?.split(' ')[0] ?? 'Teacher'}` : titles[selected]),
          el('p', { className: 'admin-page-description' }, sections.find((item) => item.id === selected).description)
        ]),
        selected === 'subjects' ? button('＋  Add new subject', { onClick: () => openSubjectEditor() })
          : selected === 'quizzes' ? button('＋  Create new quiz', { onClick: () => openQuizEditor() })
            : selected === 'tutorials' ? button('＋  Add tutorial', { onClick: () => openTutorialEditor() })
              : selected === 'students' ? button('＋  Add student', { onClick: () => openStudentEditor() })
                : null
      ])
    ]);
    const workspace = el('div', { className: 'admin-workspace' });

    const openSubjectEditor = (subject = null) => {
      const form = el('form', { className: 'form-stack admin-editor-form' });
      const message = el('div');
      form.append(
        field('Subject name', 'name', { min: 2, max: 80, required: true, value: subject?.name ?? '' }),
        field('Description', 'description', { type: 'textarea', max: 500, value: subject?.description ?? '', placeholder: 'What will students learn in this subject?' }),
        fieldCheckbox('Active — visible to students', 'active', subject?.active ?? true),
        message,
        el('div', { className: 'form-actions' }, [
          button(subject ? 'Save changes' : 'Save subject', { type: 'submit', onClick: undefined }),
          button('Cancel', { variant: 'secondary', onClick: () => dialog.close() })
        ])
      );
      const dialog = createDialog(root, subject ? 'Edit subject' : 'Add a subject', form);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const values = formValues(form);
          await api(subject ? `/admin/subjects/${subject._id}` : '/admin/subjects', {
            method: subject ? 'PATCH' : 'POST',
            body: { name: values.name, description: values.description, active: form.querySelector('[name="active"]').checked }
          });
          toast(subject ? 'Subject updated.' : 'Subject added.');
          dialog.close();
          await refresh();
        } catch (error) {
          message.replaceChildren(statusMessage(error.message));
          submit.disabled = false;
        }
      });
    };

    const openQuizEditor = (quiz = null) => {
      if (!subjects.length) {
        toast('Add a subject before creating a quiz.', 'error');
        return;
      }
      const editor = makeQuizForm(subjects, quizzes, async () => {
        const dialog = root.querySelector('.admin-modal[open]');
        dialog?.close();
        await refresh();
      });
      if (quiz) editor.edit(quiz);
      createDialog(root, quiz ? 'Edit quiz' : 'Create a quiz', editor.form, { wide: true });
    };

    const openTutorialPreview = (id, title) => {
      const frame = el('iframe', {
        className: 'tutorial-preview-frame',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        title: `YouTube preview: ${title}`,
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
        allowfullscreen: true,
        referrerpolicy: 'strict-origin-when-cross-origin'
      });
      createDialog(root, 'Video preview', frame, { wide: true });
    };

    const openTutorialEditor = (tutorial = null) => {
      if (!subjects.length) {
        toast('Add a subject before creating a tutorial.', 'error');
        return;
      }
      const form = el('form', { className: 'form-stack admin-editor-form' });
      const message = el('div');
      const options = subjects.map((subject) => ({ value: subject._id, label: subject.name }));
      const subjectField = selectField('Subject', 'subject', options, tutorial?.subject?._id ?? tutorial?.subject ?? subjects[0]._id);
      const urlField = field('YouTube video URL', 'url', {
        type: 'url', max: 2048, required: true, value: tutorial?.url ?? '',
        hint: 'Supports youtube.com/watch, youtu.be, Shorts, live, and embed links.'
      });
      const previewActions = el('div', { className: 'tutorial-form-preview' });
      const previewButton = button('Preview video', {
        variant: 'secondary', disabled: !tutorialVideoId(tutorial?.url ?? ''),
        onClick: () => {
          const id = tutorialVideoId(urlField.querySelector('input').value);
          if (!id) {
            message.replaceChildren(statusMessage('Enter a supported YouTube video URL to preview it.'));
            return;
          }
          openTutorialPreview(id, form.querySelector('[name="title"]').value || 'Tutorial');
        }
      });
      previewActions.append(previewButton);
      urlField.querySelector('input').addEventListener('input', () => {
        previewButton.disabled = !tutorialVideoId(urlField.querySelector('input').value);
        message.replaceChildren();
      });
      form.append(
        field('Video title', 'title', { min: 2, max: 120, required: true, value: tutorial?.title ?? '' }),
        urlField,
        previewActions,
        subjectField,
        field('Topic covered', 'topic', { min: 2, max: 120, required: true, value: tutorial?.topic ?? '' }),
        field('Short description', 'description', { type: 'textarea', max: 500, value: tutorial?.description ?? '', placeholder: 'A short note to help students choose this video.' }),
        fieldCheckbox('Active — visible to students', 'active', tutorial?.active ?? true),
        message,
        el('div', { className: 'form-actions' }, [
          button(tutorial ? 'Save changes' : 'Save tutorial', { type: 'submit' }),
          button('Cancel', { variant: 'secondary', onClick: () => dialog.close() })
        ])
      );
      const dialog = createDialog(root, tutorial ? 'Edit tutorial' : 'Add a tutorial', form);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const values = formValues(form);
          await api(tutorial ? `/admin/tutorials/${tutorial._id}` : '/admin/tutorials', {
            method: tutorial ? 'PATCH' : 'POST',
            body: {
              title: values.title,
              url: values.url,
              subject: values.subject,
              topic: values.topic,
              description: values.description,
              active: form.querySelector('[name="active"]').checked
            }
          });
          toast(tutorial ? 'Tutorial updated.' : 'Tutorial added.');
          dialog.close();
          await refresh();
        } catch (error) {
          message.replaceChildren(statusMessage(error.message));
          submit.disabled = false;
        }
      });
    };

    const openStudentEditor = () => {
      const form = el('form', { className: 'form-stack admin-editor-form' });
      const message = el('div');
      form.append(
        field('Full name', 'name', { min: 2, max: 80, required: true }),
        field('Email', 'email', { type: 'email', max: 254, required: true }),
        field('Temporary password', 'password', { type: 'password', min: 10, max: 72, required: true, hint: 'At least 10 characters. Share it privately with the student.' }),
        message,
        el('div', { className: 'form-actions' }, [
          button('Add student', { type: 'submit' }),
          button('Cancel', { variant: 'secondary', onClick: () => dialog.close() })
        ])
      );
      form.querySelector('[name="password"]').setAttribute('autocomplete', 'new-password');
      const dialog = createDialog(root, 'Add a student', form);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const values = formValues(form);
          await api('/admin/students', { method: 'POST', body: { name: values.name, email: values.email, password: values.password } });
          toast('Student account created.');
          dialog.close();
          await refresh();
        } catch (error) {
          message.replaceChildren(statusMessage(error.message));
          submit.disabled = false;
        }
      });
    };

    const openVideoLinkEditor = (videoLink = null) => {
      const availableQuizzes = videoLink ? quizzes : quizzes.filter((quiz) =>
        !videoLinks.some((item) => String(item.quiz?._id ?? item.quiz) === String(quiz._id))
      );
      if (!availableQuizzes.length) {
        toast(quizzes.length ? 'Every quiz already has a review link. Edit an existing link instead.' : 'Create a quiz before adding a quiz review link.', 'error');
        return;
      }
      const form = el('form', { className: 'form-stack admin-editor-form' });
      const message = el('div');
      const quizOptions = [
        { value: '', label: 'Choose a quiz' },
        ...availableQuizzes.map((quiz) => ({ value: quiz._id, label: `${quiz.topic} — ${quiz.title}` }))
      ];
      form.append(
        selectField('Quiz', 'quiz', quizOptions, videoLink?.quiz?._id ?? videoLink?.quiz ?? ''),
        field('Lesson title', 'title', { min: 2, max: 120, required: true, value: videoLink?.title ?? '' }),
        field('YouTube URL', 'url', {
          type: 'url', max: 2048, required: true, value: videoLink?.url ?? '',
          hint: 'This lesson link appears with the corresponding quiz result.'
        }),
        fieldCheckbox('Published — visible to students', 'published', videoLink?.published ?? true),
        message,
        el('div', { className: 'form-actions' }, [
          button(videoLink ? 'Save changes' : 'Add lesson link', { type: 'submit' }),
          button('Cancel', { variant: 'secondary', onClick: () => dialog.close() })
        ])
      );
      const dialog = createDialog(root, videoLink ? 'Edit quiz review link' : 'Add a quiz review link', form);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const values = formValues(form);
          await api(videoLink ? `/admin/video-links/${videoLink._id}` : '/admin/video-links', {
            method: videoLink ? 'PATCH' : 'POST',
            body: {
              quiz: values.quiz,
              title: values.title,
              url: values.url,
              published: form.querySelector('[name="published"]').checked
            }
          });
          toast(videoLink ? 'Quiz review link updated.' : 'Quiz review link added.');
          dialog.close();
          await refresh();
        } catch (error) {
          message.replaceChildren(statusMessage(error.message));
          submit.disabled = false;
        }
      });
    };

    if (selected === 'dashboard') {
      const stats = [
        ['Total subjects', subjectResult.total, 'Subjects available in your workspace', 'subjects'],
        ['Total quizzes', quizResult.total, 'Across all of your subjects', 'quizzes'],
        ['Published quizzes', quizResult.publishedTotal, 'Visible to students right now', 'quizzes'],
        ['Total students', studentResult.total, 'Registered student accounts', 'students'],
        ['YouTube tutorials', tutorialResult.total + videoResult.total, 'Subject tutorials and quiz lessons', 'tutorials'],
        ['Quiz attempts', attemptResult.total, 'Student activity across quizzes', 'results']
      ];
      const statGrid = el('section', { className: 'admin-stat-grid', 'aria-label': 'Workspace statistics' });
      stats.forEach(([label, count, note, link], index) => statGrid.append(el('a', { className: `admin-stat-card stat-tone-${index % 4}`, href: `#/admin/${link}` }, [
        el('span', { className: 'admin-stat-icon', 'aria-hidden': 'true' }, icon(sections.find((item) => item.id === link)?.icon ?? sections[0].icon)),
        el('span', { className: 'admin-stat-label' }, label),
        el('strong', { className: 'admin-stat-value' }, String(count)),
        el('span', { className: 'admin-stat-note' }, note)
      ])));

      const recentQuizzes = [...quizzes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
      const recentSubjects = recentSubjectResult.items;
      const recentActivity = [...attempts].slice(0, 5);
      const recentQuizList = recentQuizzes.length ? el('div', { className: 'admin-recent-list' }, recentQuizzes.map((quiz) => el('a', { className: 'admin-recent-item', href: '#/admin/quizzes' }, [
        el('span', { className: 'admin-recent-mark' }, 'Q'),
        el('span', { className: 'admin-recent-copy' }, [el('strong', {}, quiz.title), el('small', {}, `${subjectNames.get(String(quiz.subject)) ?? 'Subject'} · ${quiz.questions.length} questions`)]),
        statusBadge(quiz.published, 'Published', 'Draft')
      ]))) : emptyState('No quizzes yet', 'Create a quiz to begin building your revision library.');
      const recentSubjectList = recentSubjects.length ? el('div', { className: 'admin-recent-list' }, recentSubjects.map((subject) => el('a', { className: 'admin-recent-item', href: '#/admin/subjects' }, [
        el('span', { className: 'admin-recent-mark is-subject' }, (subject.name ?? 'S').slice(0, 1).toUpperCase()),
        el('span', { className: 'admin-recent-copy' }, [el('strong', {}, subject.name), el('small', {}, `Added ${dateLabel(subject.createdAt)}`)]),
        statusBadge(subject.active)
      ]))) : emptyState('No subjects yet', 'Add a subject for your teaching materials.');
      const activityList = recentActivity.length ? el('div', { className: 'admin-recent-list' }, recentActivity.map((attempt) => el('article', { className: 'admin-recent-item' }, [
        el('span', { className: 'admin-avatar is-small' }, (personLabel(attempt.student).slice(0, 1) || 'S').toUpperCase()),
        el('span', { className: 'admin-recent-copy' }, [
          el('strong', {}, personLabel(attempt.student)),
          el('small', {}, `${attempt.quiz?.title ?? 'Quiz attempt'} · ${dateLabel(attempt.submittedAt ?? attempt.startedAt)}`)
        ]),
        el('span', { className: 'admin-activity-score' }, attempt.status === 'submitted' ? `${attempt.percentage}%` : 'In progress')
      ]))) : emptyState('No student activity yet', 'Attempts will appear here as students complete quizzes.');
      workspace.append(
        statGrid,
        el('div', { className: 'admin-overview-grid' }, [
          el('section', { className: 'surface admin-overview-panel' }, [el('div', { className: 'admin-panel-heading' }, [el('div', {}, [el('h2', {}, 'Recently updated quizzes'), el('p', {}, 'Your latest quiz content')]), el('a', { href: '#/admin/quizzes' }, 'View all')]), recentQuizList]),
          el('section', { className: 'surface admin-overview-panel' }, [el('div', { className: 'admin-panel-heading' }, [el('div', {}, [el('h2', {}, 'Recently added subjects'), el('p', {}, 'Your latest subject areas')]), el('a', { href: '#/admin/subjects' }, 'View all')]), recentSubjectList]),
          el('section', { className: 'surface admin-overview-panel' }, [el('div', { className: 'admin-panel-heading' }, [el('div', {}, [el('h2', {}, 'Recent student activity'), el('p', {}, 'A quick look at student progress')]), el('a', { href: '#/admin/results' }, 'Review results')]), activityList])
        ])
      );
    }

    if (selected === 'subjects') {
      const search = el('input', { className: 'input admin-search', type: 'search', placeholder: 'Search subjects…', 'aria-label': 'Search subjects' });
      const filter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter subjects by status' }, [
        el('option', { value: 'all' }, 'All statuses'),
        el('option', { value: 'active' }, 'Active'),
        el('option', { value: 'inactive' }, 'Inactive')
      ]);
      const list = el('div', { className: 'admin-card-list' });
      const paint = () => {
        const query = search.value.trim().toLowerCase();
        const items = subjects.filter((subject) => (filter.value === 'all' || subject.active === (filter.value === 'active')) &&
          `${subject.name} ${subject.description ?? ''}`.toLowerCase().includes(query));
        list.replaceChildren(...(items.length ? items.map((subject) => el('article', { className: 'admin-content-card subject-management-card' }, [
          el('div', { className: 'admin-content-card-head' }, [
            el('span', { className: 'admin-subject-mark' }, (subject.name ?? 'S').slice(0, 1).toUpperCase()),
            el('div', { className: 'admin-card-title' }, [el('h3', {}, subject.name), statusBadge(subject.active)]),
            el('div', { className: 'admin-card-actions' }, [
              button('Edit', { variant: 'secondary', className: 'button-small', onClick: () => openSubjectEditor(subject) }),
              button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
                if (!window.confirm(`Permanently delete “${subject.name}” and all its quizzes, tutorials, review links, attempts, and results? This cannot be undone.`)) return;
                try {
                  await api(`/admin/subjects/${subject._id}`, { method: 'DELETE' });
                  toast('Subject deleted.');
                  await refresh();
                } catch (error) { toast(error.message, 'error'); }
              } })
            ])
          ]),
          el('p', { className: 'admin-card-description' }, subject.description || 'No description provided.'),
          el('div', { className: 'admin-card-meta' }, [`${quizzes.filter((quiz) => String(quiz.subject) === String(subject._id)).length} quizzes`, `Created ${dateLabel(subject.createdAt)}`])
        ])) : [emptyState('No subjects match', 'Try another search or change the status filter.')]));
      };
      search.addEventListener('input', paint);
      filter.addEventListener('change', paint);
      paint();
      workspace.append(
        el('section', { className: 'admin-toolbar surface' }, [
          el('div', { className: 'admin-toolbar-copy' }, [el('strong', {}, `${subjectResult.total} subjects`), el('span', {}, 'Keep your learning library organized.')]),
          el('div', { className: 'admin-toolbar-controls' }, [search, filter])
        ]),
        list
      );
    }

    if (selected === 'quizzes') {
      const search = el('input', { className: 'input admin-search', type: 'search', placeholder: 'Search quizzes…', 'aria-label': 'Search quizzes' });
      const subjectFilter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter quizzes by subject' }, [
        el('option', { value: 'all' }, 'All subjects'),
        ...subjects.map((subject) => el('option', { value: subject._id }, subject.name))
      ]);
      const statusFilter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter quizzes by publication status' }, [
        el('option', { value: 'all' }, 'All statuses'),
        el('option', { value: 'published' }, 'Published'),
        el('option', { value: 'draft' }, 'Draft')
      ]);
      const list = el('div', { className: 'admin-card-list' });
      const paint = () => {
        const query = search.value.trim().toLowerCase();
        const items = quizzes.filter((quiz) => (subjectFilter.value === 'all' || String(quiz.subject) === subjectFilter.value) &&
          (statusFilter.value === 'all' || quiz.published === (statusFilter.value === 'published')) &&
          `${quiz.title} ${quiz.topic} ${subjectNames.get(String(quiz.subject)) ?? ''}`.toLowerCase().includes(query));
        list.replaceChildren(...(items.length ? items.map((quiz) => el('article', { className: 'admin-content-card quiz-management-card' }, [
          el('div', { className: 'admin-content-card-head' }, [
            el('span', { className: 'admin-quiz-mark', 'aria-hidden': 'true' }, 'Q'),
            el('div', { className: 'admin-card-title' }, [el('h3', {}, quiz.title), statusBadge(quiz.published, 'Published', 'Draft')]),
            el('div', { className: 'admin-card-actions' }, [
              button('Edit', { variant: 'secondary', className: 'button-small', onClick: () => openQuizEditor(quiz) }),
              button(quiz.published ? 'Unpublish' : 'Publish', { variant: 'quiet', className: 'button-small', onClick: async () => {
                try {
                  await api(`/admin/quizzes/${quiz._id}`, { method: 'PATCH', body: { published: !quiz.published } });
                  toast(quiz.published ? 'Quiz unpublished.' : 'Quiz published.');
                  await refresh();
                } catch (error) { toast(error.message, 'error'); }
              } }),
              button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
                if (!window.confirm(`Permanently delete “${quiz.title}”, its review link, and all student attempts and results? This cannot be undone.`)) return;
                try {
                  await api(`/admin/quizzes/${quiz._id}`, { method: 'DELETE' });
                  toast('Quiz and its attempt history deleted.');
                  await refresh();
                } catch (error) { toast(error.message, 'error'); }
              } })
            ])
          ]),
          el('p', { className: 'admin-card-description' }, quiz.description || `Topic: ${quiz.topic}`),
          el('div', { className: 'admin-card-meta' }, [
            subjectNames.get(String(quiz.subject)) ?? 'Unknown subject',
            `${quiz.questions.length} questions`,
            quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} min` : 'No time limit',
            `Max ${quiz.maxAttempts} attempts`
          ])
        ])) : [emptyState('No quizzes match', 'Try a different search or filter.')]));
      };
      [search, subjectFilter, statusFilter].forEach((control) => control.addEventListener(control === search ? 'input' : 'change', paint));
      paint();
      workspace.append(
        el('section', { className: 'admin-toolbar surface' }, [
          el('div', { className: 'admin-toolbar-copy' }, [el('strong', {}, `${quizResult.total} quizzes`), el('span', {}, 'Build focused checks for your students.')]),
          el('div', { className: 'admin-toolbar-controls' }, [search, subjectFilter, statusFilter])
        ]),
        list
      );
    }

    if (selected === 'tutorials') {
      const search = el('input', { className: 'input admin-search', type: 'search', placeholder: 'Search tutorials…', 'aria-label': 'Search tutorials' });
      const subjectFilter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter tutorials by subject' }, [
        el('option', { value: 'all' }, 'All subjects'),
        ...subjects.map((subject) => el('option', { value: subject._id }, subject.name))
      ]);
      const statusFilter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter tutorials by status' }, [
        el('option', { value: 'all' }, 'All statuses'),
        el('option', { value: 'active' }, 'Active'),
        el('option', { value: 'inactive' }, 'Inactive')
      ]);
      const list = el('div', { className: 'tutorial-card-grid' });
      const paint = () => {
        const query = search.value.trim().toLowerCase();
        const items = tutorials.filter((tutorial) => (subjectFilter.value === 'all' || String(tutorial.subject?._id ?? tutorial.subject) === subjectFilter.value) &&
          (statusFilter.value === 'all' || tutorial.active === (statusFilter.value === 'active')) &&
          `${tutorial.title} ${tutorial.topic} ${tutorial.description ?? ''} ${tutorial.subject?.name ?? ''}`.toLowerCase().includes(query));
        list.replaceChildren(...(items.length ? items.map((tutorial) => {
          const videoId = tutorial.videoId || tutorialVideoId(tutorial.url);
          return el('article', { className: 'admin-tutorial-card surface' }, [
            el('button', { className: 'tutorial-thumbnail', 'aria-label': `Preview ${tutorial.title}`, onClick: () => openTutorialPreview(videoId, tutorial.title) }, [
              el('img', { src: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, alt: '', loading: 'lazy' }),
              el('span', { className: 'tutorial-play-icon', 'aria-hidden': 'true' }, '▶')
            ]),
            el('div', { className: 'tutorial-card-body' }, [
              el('div', { className: 'admin-card-title' }, [el('h3', {}, tutorial.title), statusBadge(tutorial.active)]),
              el('p', { className: 'tutorial-subject-topic' }, `${tutorial.subject?.name ?? 'Subject'} · ${tutorial.topic}`),
              el('p', { className: 'admin-card-description' }, tutorial.description || 'No description provided.'),
              el('div', { className: 'tutorial-card-actions' }, [
                button('Preview', { variant: 'secondary', className: 'button-small', onClick: () => openTutorialPreview(videoId, tutorial.title) }),
                button('Edit', { variant: 'quiet', className: 'button-small', onClick: () => openTutorialEditor(tutorial) }),
                button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
                  if (!window.confirm(`Delete “${tutorial.title}”?`)) return;
                  try {
                    await api(`/admin/tutorials/${tutorial._id}`, { method: 'DELETE' });
                    toast('Tutorial deleted.');
                    await refresh();
                  } catch (error) { toast(error.message, 'error'); }
                } })
              ])
            ])
          ]);
        }) : [emptyState('No tutorials match', 'Add a tutorial or adjust your search and filters.')]));
      };
      [search, subjectFilter, statusFilter].forEach((control) => control.addEventListener(control === search ? 'input' : 'change', paint));
      paint();
      workspace.append(
        el('section', { className: 'admin-toolbar surface' }, [
          el('div', { className: 'admin-toolbar-copy' }, [el('strong', {}, `${tutorialResult.total} tutorials`), el('span', {}, 'Share clear, relevant video lessons.')]),
          el('div', { className: 'admin-toolbar-controls' }, [search, subjectFilter, statusFilter])
        ]),
        list
      );
      const legacyVideoList = videoLinks.length
        ? el('div', { className: 'admin-card-list' }, videoLinks.map((videoLink) => el('article', { className: 'admin-lesson-link-card surface' }, [
          el('div', { className: 'admin-content-card-head' }, [
            el('span', { className: 'admin-quiz-mark', 'aria-hidden': 'true' }, '▶'),
            el('div', { className: 'admin-card-title' }, [
              el('h3', {}, videoLink.title),
              statusBadge(videoLink.published, 'Published', 'Unpublished')
            ]),
            el('div', { className: 'admin-card-actions' }, [
              button('Edit', { variant: 'secondary', className: 'button-small', onClick: () => openVideoLinkEditor(videoLink) }),
              button('Delete', { variant: 'danger', className: 'button-small', onClick: async () => {
                if (!window.confirm(`Remove “${videoLink.title}”?`)) return;
                try {
                  await api(`/admin/video-links/${videoLink._id}`, { method: 'DELETE' });
                  toast('Quiz review link removed.');
                  await refresh();
                } catch (error) { toast(error.message, 'error'); }
              } })
            ])
          ]),
          el('div', { className: 'admin-card-meta' }, [
            `Quiz: ${videoLink.quiz?.title ?? 'Unknown quiz'}`,
            `Added ${dateLabel(videoLink.createdAt)}`,
            el('a', { href: videoLink.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open video')
          ])
        ])))
        : emptyState('No quiz review links yet', 'Add a YouTube lesson to a quiz so students can review after submitting.');
      workspace.append(el('section', { className: 'admin-legacy-lessons surface' }, [
        el('div', { className: 'admin-panel-heading' }, [
          el('div', {}, [el('h2', {}, 'Quiz review links'), el('p', {}, 'Existing quiz-linked lessons remain available here and in student results.')]),
          button('＋  Add lesson link', { variant: 'secondary', onClick: () => openVideoLinkEditor() })
        ]),
        legacyVideoList
      ]));
    }

    if (selected === 'students') {
      const search = el('input', { className: 'input admin-search', type: 'search', placeholder: 'Search by name or email…', 'aria-label': 'Search students' });
      const statusFilter = el('select', { className: 'select admin-filter', 'aria-label': 'Filter students by account status' }, [
        el('option', { value: 'all' }, 'All accounts'),
        el('option', { value: 'active' }, 'Active'),
        el('option', { value: 'inactive' }, 'Inactive')
      ]);
      const list = el('div', { className: 'admin-table-wrap surface' });
      const paint = () => {
        const query = search.value.trim().toLowerCase();
        const items = students.filter((student) => (statusFilter.value === 'all' || student.active === (statusFilter.value === 'active')) &&
          `${student.name} ${student.email}`.toLowerCase().includes(query));
        if (!items.length) {
          list.replaceChildren(emptyState('No students found', 'Try a different search or account filter.'));
          return;
        }
        const body = el('tbody');
        items.forEach((student) => body.append(el('tr', {}, [
          el('td', {}, el('div', { className: 'admin-student-name' }, [
            el('span', { className: 'admin-avatar is-small' }, (student.name || 'S').slice(0, 1).toUpperCase()),
            el('span', {}, [el('strong', {}, student.name), el('small', {}, student.email)])
          ])),
          el('td', {}, statusBadge(student.active)),
          el('td', {}, String(student.attempts)),
          el('td', {}, dateLabel(student.lastActivity)),
          el('td', {}, button(student.active ? 'Deactivate' : 'Activate', {
            variant: student.active ? 'danger' : 'secondary',
            className: 'button-small',
            onClick: async () => {
              const action = student.active ? 'deactivate' : 'activate';
              if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} ${student.name}’s account?`)) return;
              try {
                await api(`/admin/students/${student.id}`, { method: 'PATCH', body: { active: !student.active } });
                toast(`Student account ${student.active ? 'deactivated' : 'activated'}.`);
                await refresh();
              } catch (error) { toast(error.message, 'error'); }
            }
          }))
        ])));
        list.replaceChildren(el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, ['Student', 'Status', 'Quiz attempts', 'Last activity', 'Actions'].map((label) => el('th', { scope: 'col' }, label)))),
          body
        ]));
      };
      search.addEventListener('input', paint);
      statusFilter.addEventListener('change', paint);
      paint();
      workspace.append(
        el('section', { className: 'admin-toolbar surface' }, [
          el('div', { className: 'admin-toolbar-copy' }, [el('strong', {}, `${studentResult.total} students`), el('span', {}, 'Manage access and keep an eye on activity.')]),
          el('div', { className: 'admin-toolbar-controls' }, [search, statusFilter])
        ]),
        list
      );
    }

    if (selected === 'results') {
      const resultStats = el('div', { className: 'admin-result-summary' }, [
        ['Attempts', attemptResult.total], ['Submitted', attemptResult.summary.submitted], ['Average score', `${attemptResult.summary.averagePercentage}%`]
      ].map(([label, value]) => el('article', { className: 'admin-result-stat surface' }, [el('span', {}, label), el('strong', {}, String(value))])));
      const rows = el('div', { className: 'admin-table-wrap surface' });
      if (!attempts.length) rows.append(emptyState('No quiz results yet', 'Student attempts will appear here.'));
      else {
        const body = el('tbody');
        attempts.forEach((attempt) => {
          const detail = el('div');
          const review = button('Review', { variant: 'secondary', className: 'button-small', onClick: async () => {
            review.disabled = true;
            try {
              const result = await api(`/admin/attempts/${attempt.id}`);
              const dialogContent = el('div', { className: 'review-list' }, result.answers.map((answer, index) => el('article', { className: `review-item ${answer.correct ? '' : 'is-wrong'}` }, [
                el('p', { className: 'eyebrow' }, `Question ${index + 1} · ${answer.correct ? 'Correct' : 'Review'}`),
                el('p', {}, answer.prompt),
                el('p', { className: 'small muted' }, `Student selected: ${answer.selectedIndex == null || answer.selectedIndex < 0 ? 'No answer' : answer.options[answer.selectedIndex]}`),
                el('p', { className: 'small muted' }, `Correct answer: ${answer.options[answer.correctIndex]}`)
              ])));
              createDialog(root, 'Attempt review', dialogContent, { wide: true });
            } catch (error) {
              detail.replaceChildren(statusMessage(error.message));
            } finally { review.disabled = false; }
          } });
          body.append(el('tr', {}, [
            el('td', {}, personLabel(attempt.student)),
            el('td', {}, attempt.quiz?.title ?? 'Quiz'),
            el('td', {}, el('span', { className: `status-badge ${attempt.status === 'submitted' ? '' : 'is-muted'}` }, attempt.status === 'submitted' ? 'Submitted' : 'In progress')),
            el('td', {}, attempt.status === 'submitted' ? `${attempt.score}/${attempt.total} (${attempt.percentage}%)` : '—'),
            el('td', {}, dateLabel(attempt.submittedAt ?? attempt.startedAt)),
            el('td', {}, el('div', { className: 'admin-result-action' }, [review, detail]))
          ]));
        });
        rows.append(el('table', { className: 'admin-table' }, [
          el('thead', {}, el('tr', {}, ['Student', 'Quiz', 'Status', 'Score', 'Date', ''].map((label) => el('th', { scope: 'col' }, label)))),
          body
        ]));
      }
      workspace.append(resultStats, rows);
    }

    if (selected === 'settings') {
      const densityToggle = el('input', { type: 'checkbox', checked: localStorage.getItem('revisa-admin-compact') === 'true' });
      densityToggle.addEventListener('change', () => {
        root.classList.toggle('is-compact', densityToggle.checked);
        localStorage.setItem('revisa-admin-compact', String(densityToggle.checked));
        toast(`Compact layout ${densityToggle.checked ? 'enabled' : 'disabled'}.`);
      });
      root.classList.toggle('is-compact', densityToggle.checked);
      collapsedStatusBadge = el('span', { className: 'status-badge is-muted' }, collapsed ? 'Collapsed' : 'Expanded');
      workspace.append(
        el('section', { className: 'surface admin-settings-card' }, [
          el('div', { className: 'admin-panel-heading' }, [el('div', {}, [el('h2', {}, 'Workspace preferences'), el('p', {}, 'Personal display options are saved on this device.')])]),
          el('label', { className: 'admin-setting-row' }, [
            el('span', {}, [el('strong', {}, 'Compact layout'), el('small', {}, 'Reduce spacing across dashboard cards and lists.')]),
            densityToggle
          ]),
          el('label', { className: 'admin-setting-row' }, [
            el('span', {}, [el('strong', {}, 'Collapsed navigation'), el('small', {}, 'Use the control at the bottom of the sidebar to toggle it.')]),
            collapsedStatusBadge
          ])
        ]),
        el('section', { className: 'surface admin-settings-card' }, [
          el('div', { className: 'admin-panel-heading' }, [el('div', {}, [el('h2', {}, 'Teacher account'), el('p', {}, 'Signed-in account details')])]),
          el('div', { className: 'admin-account-details' }, [
            el('span', { className: 'admin-avatar' }, (session.user?.name ?? 'T').slice(0, 1).toUpperCase()),
            el('div', {}, [el('strong', {}, session.user?.name ?? 'Teacher'), el('p', {}, session.user?.email ?? ''), el('span', { className: 'status-badge' }, 'Administrator')])
          ])
        ])
      );
    }

    const closeDrawer = () => {
      root.classList.remove('is-drawer-open');
      mobileToggle.setAttribute('aria-expanded', 'false');
    };
    sidebar.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeDrawer();
    });
    sidebarNav.addEventListener('click', closeDrawer);
    mobileToggle.setAttribute('aria-expanded', 'false');
    pageContent.append(pageHeader, workspace);
    root.replaceChildren(drawerBackdrop, sidebar, pageContent);
    root.classList.toggle('is-collapsed', collapsed);
  } catch (error) {
    root.replaceChildren(errorState(error.message, () => window.dispatchEvent(new HashChangeEvent('hashchange'))));
  }
  return root;
};
