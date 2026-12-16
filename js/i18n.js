(function (SC) {
  'use strict';

  const DICT = {
    ru: {
      title: 'StudyScore — калькулятор GPA, процентов, РК и итоговой оценки',
      heroTitle: 'Успеваемость под контролем: <span class="text-gradient">от GPA до экзамена</span>',
      heroLead: 'Четыре калькулятора в одном месте — GPA, проценты, рубежный контроль и итоговая оценка. Узнайте, сколько баллов нужно на экзамене, за пару секунд.',
      start: 'Начать расчёт',
      howTo: 'Как пользоваться',
      calc: 'Калькуляторы',
      calcSub: 'Результат пересчитывается сразу при вводе. Данные сохраняются автоматически.',
      tabs: { gpa: 'GPA', pct: 'Проценты', rk: 'РК', final: 'Итоговая' },
      addSubject: 'Добавить предмет',
      addTask: 'Добавить задание',
      save: 'Сохранить',
      reset: 'Сбросить',
      export: 'Экспорт',
      import: 'Импорт',
      result: 'Ваш GPA',
      noData: 'Нет данных',
      faq: 'Частые вопросы',
    },
    kz: {
      title: 'StudyScore — GPA, пайыз, РК және қорытынды баға калькуляторы',
      heroTitle: 'Үлгерім бақылауда: <span class="text-gradient">GPA-дан емтиханға дейін</span>',
      heroLead: 'Төрт калькулятор бір жерде — GPA, пайыздар, аралық бақылау және қорытынды баға. Емтиханға қанша балл керек екенін бірнеше секундта біліңіз.',
      start: 'Есептеуді бастау',
      howTo: 'Қалай қолдану керек',
      calc: 'Калькуляторлар',
      calcSub: 'Нәтиже енгізу кезінде бірден қайта есептеледі. Деректер автоматты түрде сақталады.',
      tabs: { gpa: 'GPA', pct: 'Пайыз', rk: 'РК', final: 'Қорытынды' },
      addSubject: 'Пән қосу',
      addTask: 'Тапсырма қосу',
      save: 'Сақтау',
      reset: 'Тазалау',
      export: 'Экспорт',
      import: 'Импорт',
      result: 'Сіздің GPA',
      noData: 'Деректер жоқ',
      faq: 'Жиі қойылатын сұрақтар',
    }
  };

  let lang = localStorage.getItem('sc.lang') || 'ru';

  function apply() {
    const d = DICT[lang];
    document.documentElement.lang = lang === 'kz' ? 'kk' : 'ru';
    document.title = d.title;

    const set = (sel, text) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = text;
    };

    // кнопка переключения
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = lang === 'ru' ? 'KZ' : 'RU';

    // Заголовок hero (там есть span, поэтому innerHTML)
    const h1 = document.querySelector('.hero__title');
    if (h1) h1.innerHTML = d.heroTitle;

    set('.hero__lead', d.heroLead);
    set('.hero__actions .btn--primary', d.start);
    set('.hero__actions .btn--secondary', d.howTo);
    set('#calc-title', d.calc);
    set('#calc-title + .muted', d.calcSub);
    set('#gpa-add', d.addSubject);
    set('#pct-add', d.addTask);
    set('#btn-save', d.save);
    set('#btn-reset', d.reset);
    set('#btn-export', d.export);
    set('#btn-import', d.import);
    set('#faq-title', d.faq);

    // Вкладки
    document.querySelectorAll('[data-tab]').forEach(tab => {
      const t = tab.dataset.tab;
      const title = tab.querySelector('.tab__title');
      if (title && d.tabs[t]) title.textContent = d.tabs[t];
    });

    // Результат GPA
    const resTitle = document.querySelector('#gpa-result .eyebrow-sm');
    if (resTitle) resTitle.textContent = d.result;
  }

  function toggle() {
    lang = lang === 'ru' ? 'kz' : 'ru';
    localStorage.setItem('sc.lang', lang);
    apply();
  }

  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.addEventListener('click', toggle);
  });

  SC.i18n = { apply, toggle, get lang() { return lang; } };
})(window.SC = window.SC || {});
