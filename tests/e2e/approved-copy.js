// Approved H1 + SEO per MVP route and locale, copied by hand from the Notion SSOT (not read from the app's
// locale JSON, so a drift in either place fails AC-IMP-03). "OpenGov.kz" is plain text, never a Notion auto-link.
// /about (#86) — H1 and SEO from «О проекте /about — мастер-текст RU, KK, EN и компоновка» (21.12.2026).
// / (#88) — H1 from «Главная / — RU Master», редакция 22.12.2026; SEO description approved by PO 22.12.2026
// (specs/ISSUE-88-home-hero/spec.md, Clarifications), title unchanged.
// Sources: /community — RU master 06.11.2026 + ED-03 SEO, KK/EN masters (Q-OGK-ED-05-05=A);
// /open-government — RU master text, KK and EN Approved 30.11.2026 incl. SEO (#52);
// /tools/* — ED-TOOLS-05 RU, ED-TOOLS KK/EN and ED-TOOLS SEO (Approved 05.11.2026);
// /implementation (#54) — H1 from the Notion page «В Казахстане — мастер-текст RU, KK, EN и компоновка» (01.12.2026);
// that page gives no SEO texts: title = H1 + « — OpenGov.kz», description = the first two sentences of the intro.
// /community (#56) — H1 from «Сообщество /community — мастер-текст RU, KK, EN и компоновка» (01.12.2026); the SEO
// title and description stay as before by the #56 Start Gate.
export const APPROVED = {
  '/': {
    ru: {
      h1: 'Открытое правительство в Казахстане',
      title: 'Открытое правительство в Казахстане — OpenGov.kz',
      description: 'Независимая гражданская инициатива OpenGov.kz: как принимаются государственные решения в Казахстане, как оценивать их результаты и участвовать в управлении страной.',
    },
    kz: {
      h1: 'Қазақстандағы ашық үкімет',
      title: 'Қазақстандағы ашық үкімет — OpenGov.kz',
      description: 'OpenGov.kz тәуелсіз азаматтық бастамасы: Қазақстанда мемлекеттік шешімдер қалай қабылданады, олардың нәтижелерін қалай бағалауға және елді басқаруға қалай қатысуға болады.',
    },
    en: {
      h1: 'Open Government in Kazakhstan',
      title: 'Open Government in Kazakhstan — OpenGov.kz',
      description: 'OpenGov.kz is an independent civic initiative: how government decisions are made in Kazakhstan, how to assess their outcomes and take part in governing the country.',
    },
  },
  '/open-government': {
    ru: {
      h1: 'Что такое открытое правительство?',
      title: 'Что такое открытое правительство в Казахстане — OpenGov.kz',
      description: 'Как узнать о проектах решений, предложить изменения и проверить результат. Принципы открытого правительства и инструменты Казахстана.',
    },
    kz: {
      h1: 'Ашық үкімет дегеніміз не?',
      title: 'Қазақстандағы ашық үкімет дегеніміз не? — OpenGov.kz',
      description: 'Шешім жобалары туралы қалай білуге, өзгеріс ұсынуға және нәтижені тексеруге болады? Ашық үкімет қағидаттары мен Қазақстандағы құралдар.',
    },
    en: {
      h1: 'What is open government?',
      title: 'What is open government in Kazakhstan? — OpenGov.kz',
      description: 'Learn how to find draft decisions, propose changes and check results. Explore the principles of open government and the tools available in Kazakhstan.',
    },
  },
  '/implementation': {
    ru: {
      h1: 'Как устроено открытое правительство в Казахстане',
      title: 'Как устроено открытое правительство в Казахстане — OpenGov.kz',
      description: 'Казахстанские госорганы публикуют открытые данные, бюджетные документы и проекты новых правил. По этим материалам можно узнать, на что выделили деньги и какие изменения готовят.',
    },
    kz: {
      h1: 'Қазақстанда ашық үкімет қалай жұмыс істейді?',
      title: 'Қазақстанда ашық үкімет қалай жұмыс істейді? — OpenGov.kz',
      description: 'Қазақстанның мемлекеттік органдары ашық деректерді, бюджет құжаттарын және жаңа ережелердің жобаларын жариялайды. Осы материалдардан қаржының неге бөлінгенін және қандай өзгерістер жоспарланғанын білуге болады.',
    },
    en: {
      h1: 'How open government works in Kazakhstan',
      title: 'How open government works in Kazakhstan — OpenGov.kz',
      description: 'Public authorities in Kazakhstan publish open data, budget documents and draft rules. You can use these materials to see what public money has been allocated for and what changes are being planned.',
    },
  },
  '/tools/open-data': {
    ru: {
      h1: 'Портал открытых данных',
      title: 'Портал открытых данных Казахстана — OpenGov.kz',
      description: 'Что такое data.egov.kz, как искать наборы данных, проверять источники и даты обновления и пользоваться разделом для разработчиков.',
    },
    kz: {
      h1: 'Ашық деректер порталы',
      title: 'Қазақстанның ашық деректер порталы — OpenGov.kz',
      description: 'data.egov.kz порталынан деректер жиынтықтарын іздеу, олардың дереккөздері мен жаңартылуын тексеру және әзірлеушілер бөлімі туралы.',
    },
    en: {
      h1: 'Open Data Portal',
      title: 'Kazakhstan Open Data Portal — OpenGov.kz',
      description: 'Learn how to find datasets on data.egov.kz, check their sources and update dates, and explore resources for developers.',
    },
  },
  '/tools/open-budgets': {
    ru: {
      h1: 'Портал открытых бюджетов',
      title: 'Портал открытых бюджетов Казахстана — OpenGov.kz',
      description: 'Бюджетные заявки, программы, доходы, расходы и отчёты: как знакомиться с информацией на budget.egov.kz.',
    },
    kz: {
      h1: 'Ашық бюджеттер порталы',
      title: 'Қазақстанның ашық бюджеттер порталы — OpenGov.kz',
      description: 'budget.egov.kz порталындағы бюджеттік өтінімдер, бағдарламалар, кірістер, шығыстар мен есептер туралы ақпарат.',
    },
    en: {
      h1: 'Open Budgets Portal',
      title: 'Kazakhstan Open Budgets Portal — OpenGov.kz',
      description: 'Explore budget requests, programmes, revenue, expenditure and budget execution reports on Kazakhstan’s Open Budgets portal.',
    },
  },
  '/tools/legal-acts': {
    ru: {
      h1: 'Портал открытых нормативных правовых актов',
      title: 'Портал открытых НПА Казахстана — OpenGov.kz',
      description: 'Как искать проекты нормативных правовых актов, проверять сроки обсуждения и знакомиться с текстами на legalacts.egov.kz.',
    },
    kz: {
      h1: 'Ашық нормативтік құқықтық актілер порталы',
      title: 'Қазақстанның ашық НҚА порталы — OpenGov.kz',
      description: 'legalacts.egov.kz порталынан НҚА жобаларын іздеу, талқылау мерзімдерін тексеру және құжаттармен танысу жолдары.',
    },
    en: {
      h1: 'Open Regulatory Legal Acts Portal',
      title: 'Kazakhstan Open Legal Acts Portal — OpenGov.kz',
      description: 'Find draft legal acts on legalacts.egov.kz, review consultation deadlines and documents, and learn about submitting comments.',
    },
  },
  '/community': {
    ru: {
      h1: 'Ваш опыт поможет сделать государство открытее',
      title: 'Сообщество и участие — OpenGov.kz',
      description: 'Предложите тему для анализа и узнайте о сотрудничестве по открытым данным, законодательству и открытому правительству в Казахстане. Сообщество формируется.',
    },
    kz: {
      h1: 'Тәжірибеңіз мемлекеттің ашық болуына көмектеседі',
      title: 'Қауымдастық және қатысу — OpenGov.kz',
      description: 'Қазақстандағы ашық деректер, заңнама және ашық үкімет бойынша тақырып ұсыныңыз, ынтымақтастық мүмкіндіктерімен танысыңыз. Қауымдастық қалыптасу кезеңінде.',
    },
    en: {
      h1: 'Your expertise can help make government more open',
      title: 'Community and Participation — OpenGov.kz',
      description: 'Suggest a topic and explore ways to collaborate on open data, legislation and open government in Kazakhstan. The community is being formed.',
    },
  },
  '/about': {
    ru: {
      h1: 'Вместе развиваем открытое правительство в Казахстане',
      title: 'О проекте OpenGov.kz — открытое правительство в Казахстане',
      description: 'OpenGov.kz — независимая гражданская инициатива в Казахстане. Наша миссия, цели и планы по развитию прозрачности, подотчётности и участия граждан.',
    },
    kz: {
      h1: 'Қазақстанда ашық үкіметті бірге дамытамыз',
      title: 'OpenGov.kz туралы — Қазақстандағы ашық үкімет',
      description: 'OpenGov.kz — Қазақстандағы тәуелсіз азаматтық бастама. Миссиямыз бен мақсатымыз — ашықтықты, есеп берушілікті және азаматтардың қатысуын дамыту.',
    },
    en: {
      h1: 'Developing open government in Kazakhstan together',
      title: 'About OpenGov.kz — Open Government in Kazakhstan',
      description: 'OpenGov.kz is an independent civic initiative in Kazakhstan. Explore our mission, goals and plans for transparency, accountability and citizen participation.',
    },
  },
};

// Approved independence disclaimer, shown in the footer of every page (no longer part of /open-government since #52).
export const DISCLAIMER = {
  ru: 'OpenGov.kz — независимая гражданская инициатива. Этот сайт не является официальным государственным ресурсом.',
  kz: 'OpenGov.kz — тәуелсіз азаматтық бастама. Бұл сайт ресми мемлекеттік ресурс емес.',
  en: 'OpenGov.kz is an independent civic initiative. This website is not an official government resource.',
};
