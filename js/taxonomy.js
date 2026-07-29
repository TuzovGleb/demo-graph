/* Словари: подразделения, продукты, навыки (с синонимами), хобби, статусы, имена.
   Синонимы решают две задачи сразу — поиск («ИскИн» находит «ИИ»)
   и дедуп при вводе нового навыка. */

(function (X) {
  'use strict';

  /* ---------- Подразделения ---------- */

  X.DEPTS = [
    { id: 'platform', name: 'Платформа',      color: '#5b8cff', groups: ['backend', 'infra'] },
    { id: 'ai',       name: 'Данные и ИИ',    color: '#3ddc97', groups: ['ai', 'data'] },
    { id: 'sec',      name: 'Безопасность',   color: '#ff6b5b', groups: ['sec', 'infra'] },
    { id: 'mobile',   name: 'Мобильная разработка', color: '#b57bff', groups: ['mobile', 'frontend'] },
    { id: 'design',   name: 'Дизайн',         color: '#ff9ecb', groups: ['design', 'frontend'] },
    { id: 'product',  name: 'Продукт',        color: '#ffd166', groups: ['product', 'data'] },
    { id: 'media',    name: 'Медиа и контент',color: '#59d6e6', groups: ['media', 'design'] },
    { id: 'growth',   name: 'Рост и аналитика', color: '#a3e635', groups: ['product', 'data'] }
  ];

  /* ---------- Продукты ---------- */

  X.PRODUCTS = [
    { id: 'live',     name: 'Live Assistant',      color: '#5b8cff' },
    { id: 'invite',   name: 'Invite',              color: '#3ddc97' },
    { id: 'stayfit',  name: 'StayFit',             color: '#a3e635' },
    { id: 'microdrama', name: 'Микродрамы',        color: '#ff9ecb' },
    { id: 'rag',      name: 'RAG Bot',             color: '#b57bff' },
    { id: 'companion',name: 'AI-компаньон',        color: '#59d6e6' },
    { id: 'panoptics',name: 'Паноптикс',           color: '#ff6b5b' },
    { id: 'vertical', name: 'Вертикальные видео',  color: '#ffd166' }
  ];

  /* ---------- Навыки ----------
     syn — синонимы и частые написания. Работают и в поиске, и в дедупе. */

  X.SKILL_GROUPS = [
    { id: 'backend', title: 'Бэкенд', skills: [
      { name: 'Python',            syn: ['питон', 'пайтон', 'python3'] },
      { name: 'Go',                syn: ['голанг', 'golang'] },
      { name: 'PostgreSQL',        syn: ['постгрес', 'postgres', 'psql'] },
      { name: 'Kafka',             syn: ['кафка'] },
      { name: 'gRPC',              syn: ['грпц'] },
      { name: 'Микросервисы',      syn: ['microservices'] },
      { name: 'Highload',          syn: ['хайлоад', 'высокие нагрузки'] },
      { name: 'Java',              syn: ['джава'] }
    ]},
    { id: 'infra', title: 'Инфраструктура', skills: [
      { name: 'Kubernetes',        syn: ['кубер', 'k8s', 'кубернетес'] },
      { name: 'Docker',            syn: ['докер'] },
      { name: 'CI/CD',             syn: ['сиай', 'дженкинс', 'pipelines'] },
      { name: 'Terraform',         syn: ['терраформ', 'iac'] },
      { name: 'Наблюдаемость',     syn: ['observability', 'мониторинг', 'графана'] },
      { name: 'Сетевые технологии',syn: ['networking', 'сети'] }
    ]},
    { id: 'ai', title: 'ИИ и модели', skills: [
      { name: 'Машинное обучение', syn: ['ml', 'мл', 'machine learning'] },
      { name: 'Искусственный интеллект', syn: ['ии', 'искин', 'ai', 'аи'] },
      { name: 'LLM и промптинг',   syn: ['ллм', 'llm', 'промпты', 'промт', 'gpt'] },
      { name: 'RAG',               syn: ['раг', 'retrieval augmented'] },
      { name: 'Computer Vision',   syn: ['cv', 'компьютерное зрение'] },
      { name: 'NLP',               syn: ['нлп', 'обработка языка'] },
      { name: 'Рекомендательные системы', syn: ['рекомендашки', 'recsys'] },
      { name: 'MLOps',             syn: ['млопс'] }
    ]},
    { id: 'data', title: 'Данные', skills: [
      { name: 'SQL',               syn: ['скуль', 'скл'] },
      { name: 'Временные ряды',    syn: ['time series', 'таймсерии'] },
      { name: 'A/B-тесты',         syn: ['аб тесты', 'сплит-тесты', 'ab'] },
      { name: 'Визуализация данных', syn: ['dataviz', 'дашборды'] },
      { name: 'Дата-инженерия',    syn: ['data engineering', 'etl'] },
      { name: 'Статистика',        syn: ['statistics', 'матстат'] }
    ]},
    { id: 'sec', title: 'Безопасность', skills: [
      { name: 'Криптография',      syn: ['крипта', 'crypto', 'шифрование', 'cryptography'] },
      { name: 'Белый хакинг',      syn: ['white hat', 'этичный хакинг'] },
      { name: 'Пентест',           syn: ['pentest', 'тестирование на проникновение'] },
      { name: 'Application Security', syn: ['appsec', 'безопасность приложений'] },
      { name: 'Реверс-инжиниринг', syn: ['reverse', 'реверс'] },
      { name: 'Безопасность мобильных приложений', syn: ['mobile security'] },
      { name: 'Блокчейн',          syn: ['blockchain', 'web3'] }
    ]},
    { id: 'mobile', title: 'Мобильная разработка', skills: [
      { name: 'iOS / Swift',       syn: ['свифт', 'swift', 'айос'] },
      { name: 'Android / Kotlin',  syn: ['котлин', 'kotlin', 'андроид'] },
      { name: 'React Native',      syn: ['рн', 'rn'] },
      { name: 'Flutter',           syn: ['флаттер', 'dart'] },
      { name: 'Мобильный перформанс', syn: ['performance', 'оптимизация'] }
    ]},
    { id: 'frontend', title: 'Фронтенд', skills: [
      { name: 'React',             syn: ['реакт'] },
      { name: 'TypeScript',        syn: ['тайпскрипт', 'ts'] },
      { name: 'WebGL',             syn: ['вебгл', 'three.js', 'шейдеры'] },
      { name: 'Анимация интерфейсов', syn: ['motion', 'ui animation'] },
      { name: 'Доступность',       syn: ['a11y', 'accessibility'] }
    ]},
    { id: 'design', title: 'Дизайн', skills: [
      { name: 'Продуктовый дизайн',syn: ['product design', 'ux'] },
      { name: 'Дизайн-система',    syn: ['design system', 'дс'] },
      { name: 'Моушн-дизайн',      syn: ['motion design', 'моушен'] },
      { name: 'UX-исследования',   syn: ['ux research', 'юзабилити'] },
      { name: 'Иллюстрация',       syn: ['illustration', 'графика'] },
      { name: '3D и VR',           syn: ['vr', 'ar', 'вр', 'ar/vr', 'виар'] }
    ]},
    { id: 'product', title: 'Продукт', skills: [
      { name: 'Продуктовая стратегия', syn: ['product strategy', 'стратегия'] },
      { name: 'Юнит-экономика',    syn: ['unit economics', 'юниты'] },
      { name: 'Кастдев',           syn: ['custdev', 'customer development', 'интервью'] },
      { name: 'Прайсинг',          syn: ['pricing', 'ценообразование'] },
      { name: 'Метрики и аналитика', syn: ['analytics', 'продуктовые метрики'] },
      { name: 'Гроус-хакинг',      syn: ['growth', 'рост'] }
    ]},
    { id: 'media', title: 'Медиа', skills: [
      { name: 'Сценаристика',      syn: ['сценарии', 'storytelling', 'драматургия'] },
      { name: 'Монтаж',            syn: ['editing', 'премьер'] },
      { name: 'Вертикальное видео',syn: ['shorts', 'reels', 'вертикалки'] },
      { name: 'Саунд-дизайн',      syn: ['sound design', 'звук'] },
      { name: 'Геймдизайн',        syn: ['game design', 'геймдев'] },
      { name: 'Тонизация',         syn: ['tone of voice', 'тон оф войс'] }
    ]}
  ];

  /* Плоский список всех навыков + индекс по имени */
  X.ALL_SKILLS = [];
  X.SKILL_BY_GROUP = {};
  X.SKILL_GROUPS.forEach(function (g) {
    X.SKILL_BY_GROUP[g.id] = [];
    g.skills.forEach(function (s) {
      var rec = { name: s.name, syn: s.syn || [], group: g.id, groupTitle: g.title };
      X.ALL_SKILLS.push(rec);
      X.SKILL_BY_GROUP[g.id].push(rec);
    });
  });

  /* ---------- Что люди читают и советуют ----------
     Из доки: «знаешь, что эксперт Икс крутой, но компостировать ему мозг
     вопросом что почитать — неуважение. А посмотреть, что он считает
     полезным, — интересно». Источники привязаны к области навыка. */

  /* Иконки — свои контуры, а не эмодзи: цветные эмодзи есть не в каждой
     системе, а на показе не должно быть ни одного шанса увидеть квадратик. */
  X.READING_KINDS = {
    book: {
      label: 'Книги', color: '#5b8cff',
      path: 'M4 5a2 2 0 0 1 2-2h4v18H6a2 2 0 0 1-2-2V5zm10-2h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4V3z'
    },
    channel: {
      label: 'Каналы и подкасты', color: '#b57bff',
      path: 'M8 5.2v13.6a.6.6 0 0 0 .92.5l10.5-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2z'
    },
    news: {
      label: 'Новости и рассылки', color: '#59d6e6',
      path: 'M3 4h14v16H5.5A2.5 2.5 0 0 1 3 17.5V4zm2.5 2.5v2.2h9V6.5h-9zm0 4.2v1.8h9v-1.8h-9zm0 3.8v1.8h5.5v-1.8H5.5zM19 8.5h2V17a3 3 0 0 1-3 3 3 3 0 0 0 1-2.2V8.5z'
    },
    course: {
      label: 'Курсы', color: '#3ddc97',
      path: 'M12 3l10 4.8-10 4.8L2 7.8 12 3zm-6 8.1l6 2.9 6-2.9v3.7c0 1.7-2.7 3-6 3s-6-1.3-6-3v-3.7z'
    },
    repo: {
      label: 'Репозитории и доки', color: '#ffd166',
      path: 'M9.6 4v2H7.4a1 1 0 0 0-1 1v2.3A3 3 0 0 1 5 12a3 3 0 0 1 1.4 2.7V17a1 1 0 0 0 1 1h2.2v2H7.4a3 3 0 0 1-3-3v-2.3a1.4 1.4 0 0 0-1.4-1.3v-2.8a1.4 1.4 0 0 0 1.4-1.3V7a3 3 0 0 1 3-3h2.2zm4.8 0h2.2a3 3 0 0 1 3 3v2.3A1.4 1.4 0 0 0 21 10.6v2.8a1.4 1.4 0 0 0-1.4 1.3V17a3 3 0 0 1-3 3h-2.2v-2h2.2a1 1 0 0 0 1-1v-2.3A3 3 0 0 1 19 12a3 3 0 0 1-1.4-2.7V7a1 1 0 0 0-1-1h-2.2V4z'
    }
  };
  X.READING_ORDER = ['book', 'channel', 'news', 'course', 'repo'];

  X.READING = {
    backend: [
      { kind:'book',    title:'Designing Data-Intensive Applications', by:'Мартин Клеппман', src:'Литрес' },
      { kind:'book',    title:'Чистая архитектура',            by:'Роберт Мартин',    src:'Литрес' },
      { kind:'book',    title:'Совершенный код',               by:'Стив Макконнелл',  src:'Литрес' },
      { kind:'channel', title:'ByteByteGo',                    by:'системный дизайн', src:'YouTube' },
      { kind:'news',    title:'Postgres Weekly',               by:'еженедельно',      src:'рассылка' },
      { kind:'course',  title:'MIT 6.824 Distributed Systems', by:'открытый курс',    src:'MIT' },
      { kind:'repo',    title:'awesome-scalability',           by:'подборка разборов',src:'GitHub' }
    ],
    infra: [
      { kind:'book',    title:'Site Reliability Engineering',  by:'Google',           src:'бесплатно онлайн' },
      { kind:'book',    title:'Kubernetes в действии',         by:'Марко Лукша',      src:'Литрес' },
      { kind:'news',    title:'SRE Weekly',                    by:'еженедельно',      src:'рассылка' },
      { kind:'news',    title:'Last Week in Kubernetes Development', by:'еженедельно', src:'рассылка' },
      { kind:'channel', title:'Kubernetes Podcast',            by:'от Google',        src:'подкаст' },
      { kind:'repo',    title:'Kubernetes Docs',               by:'официальная документация', src:'kubernetes.io' }
    ],
    ai: [
      { kind:'book',    title:'Hands-On Machine Learning',     by:'Орельен Жерон',    src:'Литрес' },
      { kind:'book',    title:'Deep Learning',                 by:'Гудфеллоу, Бенджио, Курвилль', src:'бесплатно онлайн' },
      { kind:'book',    title:'Speech and Language Processing',by:'Журафски, Мартин', src:'бесплатно онлайн' },
      { kind:'channel', title:'Сиолошная',                     by:'разборы статей',   src:'Telegram' },
      { kind:'channel', title:'эйай ньюз',                     by:'что вышло за неделю', src:'Telegram' },
      { kind:'news',    title:'The Batch',                     by:'DeepLearning.AI',  src:'рассылка' },
      { kind:'news',    title:'Import AI',                     by:'Джек Кларк',       src:'рассылка' },
      { kind:'course',  title:'Practical Deep Learning',       by:'fast.ai',          src:'бесплатно' },
      { kind:'repo',    title:'huggingface/transformers',      by:'модели и примеры', src:'GitHub' }
    ],
    data: [
      { kind:'book',    title:'Trustworthy Online Controlled Experiments', by:'Кохави, Тан, Сюй', src:'Литрес' },
      { kind:'book',    title:'Storytelling with Data',        by:'Коул Нафлик',      src:'Литрес' },
      { kind:'book',    title:'Statistics Done Wrong',         by:'Алекс Райнхарт',   src:'Литрес' },
      { kind:'channel', title:'StatQuest',                     by:'статистика на пальцах', src:'YouTube' },
      { kind:'news',    title:'Data Elixir',                   by:'еженедельно',      src:'рассылка' },
      { kind:'course',  title:'Statistical Learning',          by:'Stanford Online',  src:'бесплатно' }
    ],
    sec: [
      { kind:'book',    title:'Прикладная криптография',       by:'Брюс Шнайер',      src:'Литрес' },
      { kind:'book',    title:'Serious Cryptography',          by:'Жан-Филипп Омассон', src:'Литрес' },
      { kind:'book',    title:'The Web Application Hacker’s Handbook', by:'Штуттард, Пинто', src:'Литрес' },
      { kind:'channel', title:'LiveOverflow',                  by:'разборы уязвимостей', src:'YouTube' },
      { kind:'news',    title:'tl;dr sec',                     by:'Клинт Гиблер',     src:'рассылка' },
      { kind:'news',    title:'Krebs on Security',             by:'Брайан Кребс',     src:'блог' },
      { kind:'course',  title:'Cryptography I',                by:'Дэн Бонэ, Stanford', src:'Coursera' },
      { kind:'repo',    title:'OWASP Cheat Sheet Series',      by:'практические памятки', src:'GitHub' }
    ],
    mobile: [
      { kind:'book',    title:'Advanced Swift',                by:'objc.io',          src:'objc.io' },
      { kind:'book',    title:'Kotlin in Action',              by:'Жемеров, Исакова', src:'Литрес' },
      { kind:'news',    title:'iOS Dev Weekly',                by:'Дэйв Веррил',      src:'рассылка' },
      { kind:'news',    title:'Android Weekly',                by:'еженедельно',      src:'рассылка' },
      { kind:'channel', title:'Point-Free',                    by:'функциональный Swift', src:'видео' },
      { kind:'repo',    title:'Swift Evolution',               by:'куда движется язык', src:'GitHub' }
    ],
    frontend: [
      { kind:'book',    title:'You Don’t Know JS',        by:'Кайл Симпсон',     src:'бесплатно на GitHub' },
      { kind:'book',    title:'Refactoring UI',                by:'Вазерс, Шоджер',   src:'refactoringui.com' },
      { kind:'channel', title:'Fireship',                      by:'коротко о новом',  src:'YouTube' },
      { kind:'news',    title:'JavaScript Weekly',             by:'еженедельно',      src:'рассылка' },
      { kind:'news',    title:'Frontend Focus',                by:'еженедельно',      src:'рассылка' },
      { kind:'repo',    title:'MDN Web Docs',                  by:'справочник',       src:'developer.mozilla.org' }
    ],
    design: [
      { kind:'book',    title:'Дизайн привычных вещей',        by:'Дональд Норман',   src:'Литрес' },
      { kind:'book',    title:'Об интерфейсе',                 by:'Алан Купер',       src:'Литрес' },
      { kind:'book',    title:'Универсальные принципы дизайна',by:'Лидвелл, Холден',  src:'Литрес' },
      { kind:'channel', title:'Nielsen Norman Group',          by:'исследования UX',  src:'YouTube' },
      { kind:'news',    title:'Sidebar',                       by:'5 ссылок в день',  src:'рассылка' },
      { kind:'repo',    title:'Material Design Guidelines',    by:'Google',           src:'m3.material.io' }
    ],
    product: [
      { kind:'book',    title:'Вдохновлённые',                 by:'Марти Кейган',     src:'Литрес' },
      { kind:'book',    title:'Спроси маму',                   by:'Роб Фицпатрик',    src:'Литрес' },
      { kind:'book',    title:'Lean Analytics',                by:'Кроль, Ёсковиц',   src:'Литрес' },
      { kind:'channel', title:'Lenny’s Podcast',          by:'интервью с продактами', src:'подкаст' },
      { kind:'news',    title:'Lenny’s Newsletter',       by:'еженедельно',      src:'рассылка' },
      { kind:'course',  title:'Reforge: Product Strategy',     by:'платно',           src:'Reforge' }
    ],
    media: [
      { kind:'book',    title:'История на миллион долларов',   by:'Роберт Макки',     src:'Литрес' },
      { kind:'book',    title:'Спасите котика!',               by:'Блейк Снайдер',    src:'Литрес' },
      { kind:'channel', title:'Every Frame a Painting',        by:'разборы монтажа',  src:'YouTube' },
      { kind:'news',    title:'No Film School',                by:'производство',     src:'блог' },
      { kind:'repo',    title:'Fountain',                      by:'формат сценария',  src:'fountain.io' }
    ]
  };

  /* ---------- Хобби ---------- */

  X.HOBBIES = [
    'Теннис', 'Виноделие', 'Батут', 'Бег', 'Горные лыжи', 'Сноуборд', 'Настолки',
    'Гитара', 'Фотография', 'Кулинария', 'Скалолазание', 'Шахматы', 'Дайвинг',
    'Мотоциклы', 'Караоке', 'Йога', 'Керамика', 'Триатлон', 'Падел', 'Бокс',
    'Кофе и обжарка', 'Аквариумистика', 'Пеший туризм', 'Виолончель', 'Сёрфинг'
  ];

  /* ---------- Статусы (философия Adium: по иконке видно, что с человеком) ----------
     reachable — можно ли трогать. Фильтр «только доступные» опирается на него.
     anim — тип анимации узла на графе. */

  X.STATUSES = [
    { id: 'free',     name: 'Свободен, пишите',   color: '#3ddc97', anim: 'breathe', reachable: true,  w: 14 },
    { id: 'coffee',   name: 'Открыт к кофе',      color: '#59d6e6', anim: 'breathe', reachable: true,  w: 10 },
    { id: 'work',     name: 'В работе',           color: '#5b8cff', anim: 'none',    reachable: true,  w: 26 },
    { id: 'research', name: 'Ресёрчу',            color: '#b57bff', anim: 'none',    reachable: true,  w: 10 },
    { id: 'focus',    name: 'В потоке, не трогать', color: '#ffd166', anim: 'none',  reachable: false, w: 13 },
    { id: 'fire',     name: 'Горит дедлайн',      color: '#ff6b5b', anim: 'pulse',   reachable: false, w: 11 },
    { id: 'trip',     name: 'В командировке',     color: '#ff9ecb', anim: 'none',    reachable: false, w: 6 },
    { id: 'vacation', name: 'В отпуске',          color: '#5c6784', anim: 'dim',     reachable: false, w: 10 }
  ];
  X.STATUS_BY_ID = {};
  X.STATUSES.forEach(function (s) { X.STATUS_BY_ID[s.id] = s; });

  /* ---------- Имена ---------- */

  X.NAMES_M = ['Артём','Дмитрий','Илья','Никита','Сергей','Павел','Кирилл','Роман','Максим','Егор',
               'Данила','Тимур','Марат','Антон','Глеб','Фёдор','Лев','Юрий','Алексей','Вадим',
               'Арсений','Пётр','Михаил','Руслан','Олег','Виктор','Игорь','Станислав'];
  X.NAMES_F = ['Анна','Мария','Ольга','Екатерина','Дарья','Полина','Ксения','Алиса','Вера','Софья',
               'Юлия','Наталья','Ирина','Лилия','Марина','Евгения','Алина','Татьяна','Елена','Кристина',
               'Милана','Аида','Виктория','Нина','Зоя','Валерия'];
  X.SURNAMES = ['Северов','Кравцов','Мельник','Тарасов','Одинцов','Белкин','Ершов','Гордеев','Русаков',
                'Лапин','Сомов','Веденеев','Жарков','Кузьмин','Панов','Ильин','Шумилов','Данилов',
                'Орехов','Быков','Морозов','Соловьёв','Гущин','Кабанов','Ларин','Дёмин','Смирнов',
                'Зайцев','Носов','Худяков','Юдин','Чернов','Сазонов','Титов','Фомин','Рогов'];

  X.CITIES = ['Казань','Новосибирск','Екатеринбург','Пермь','Владивосток','Нижний Новгород','Ростов-на-Дону',
              'Самара','Калининград','Иркутск','Краснодар','Томск','Уфа','Тула','Ярославль','Сочи'];

  X.MOTTOS = [
    'Если не знаю — знаю, где искать',
    'Работает — не трогай. Не работает — не трогай при мне',
    'Сначала измерь, потом чини',
    'Простое решение, которое работает, лучше красивого, которого нет',
    'Спрашивайте, я не кусаюсь',
    'Скучные технологии — это фича',
    'Всё сложное когда-то было чьим-то хаком',
    'Люблю задачи, которые никто не хочет брать',
    'Хороший вопрос экономит две недели',
    'Каждый баг — это чья-то гипотеза',
    'Делай мало, но до конца',
    'Не бывает чужих проблем в одном продукте',
    'Читаю доки до, а не после',
    'Данные врут реже, чем интуиция',
    'Дизайн — это не про красиво, а про понятно'
  ];

  X.ROLES = {
    platform: ['Backend-разработчик','SRE','Архитектор','Team Lead платформы','Инженер данных'],
    ai:       ['ML-инженер','Data Scientist','Research Engineer','MLOps-инженер','NLP-инженер'],
    sec:      ['Security Engineer','Пентестер','AppSec-инженер','Криптограф','Security Lead'],
    mobile:   ['iOS-разработчик','Android-разработчик','Мобильный тимлид','Cross-platform разработчик'],
    design:   ['Продуктовый дизайнер','Моушн-дизайнер','UX-исследователь','Иллюстратор','Design Lead'],
    product:  ['Продакт-менеджер','Продуктовый аналитик','Директор по продукту','Продуктовый маркетолог'],
    media:    ['Сценарист','Видеопродюсер','Монтажёр','Саунд-дизайнер','Креативный директор'],
    growth:   ['Growth-менеджер','Аналитик','Performance-маркетолог','CRM-менеджер']
  };

  X.CHIEF_ROLES = {
    platform: 'Head of Platform', ai: 'Head of AI', sec: 'CISO', mobile: 'Head of Mobile',
    design: 'Head of Design', product: 'CPO', media: 'Head of Media', growth: 'Head of Growth'
  };

})(window.ExPa);
