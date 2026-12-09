// ==================== КОНФИГУРАЦИЯ SUPABASE ====================

const SUPABASE_URL = 'https://yzbochrahmuhvryinajr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6Ym9jaHJhaG11aHZyeWluYWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyNzYyODcsImV4cCI6MjEwODg1MjI4N30.dTjerKbrcLuTEr5xPKXkR43Df4ECaGA-ztCrGD_SO-A';

const sbHeaders = {
  'apikey': SUPABASE_ANON_KEY,
  'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json'
};

async function insertToSupabase(table, data) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...sbHeaders, 'Prefer': 'return=minimal' },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`Ошибка записи в ${table}:`, errText);
      return { ok: false, error: errText };
    }
    return { ok: true };
  } catch (err) {
    console.error(`Сетевой сбой при отправке в ${table}:`, err);
    return { ok: false, error: err.message || 'Сетевой сбой' };
  }
}

// ==================== ТАКСОНОМИЯ И СОСТОЯНИЕ ====================

const TAXONOMY = {
  appliances: {
    all: "Вся техника",
    washers: "Стиральные машины",
    fridges: "Холодильники",
    aircon: "Кондиционеры",
    gadgets: "Телефоны и ТВ",
    small_appliances: "Мелкая техника"
  },
  engineering: {
    all: "Вся сантехника/свет",
    plumbing: "Сантехника и вода",
    heating: "Котлы и отопление",
    electric: "Электрика и свет",
    underfloor: "Тёплые полы"
  },
  finish: {
    all: "Вся отделка",
    wallpaper: "Обои и покраска",
    ceilings: "Натяжные потолки",
    tiles: "Плитка и кафель",
    flooring: "Ламинат и полы",
    doors: "Окна и двери",
    furniture: "Мебель и сборка"
  },
  construction: {
    all: "Вся стройка",
    building: "Стройка под ключ",
    welding: "Сварка и навесы",
    climbing: "Пром. альпинизм",
    waste: "Вывоз мусора"
  },
  auto: {
    all: "Всё авто и доставка",
    autodiag: "Диагностика и автоэлектрик",
    gearbox: "Ремонт АКПП",
    bike: "Велосипеды",
    delivery: "Доставка и грузы"
  },
  home_care: {
    all: "Весь дом и быт",
    cleaning: "Уборка и клининг",
    garden: "Покос и сад",
    sewing: "Шторы и шитьё"
  },
  lifestyle: {
    all: "Всё здоровье и красота",
    medical: "Врачи (все категории)",
    massage: "Массаж и тело",
    psychology: "Психология и душа",
    beauty: "Красота и уход"
  },
  education: {
    all: "Всё обучение и хобби",
    tutors: "Репетиторы и курсы",
    hobby: "Хобби и саморазвитие",
    kids: "Для детей"
  },
  events: {
    all: "Все праздники",
    photo_video: "Фото и видео",
    decor: "Декор и оформление",
    org: "Организация и ведущие"
  },
  places: {
    all: "Все полезные места",
    business: "Торговля / Бизнес",
    other: "Разное"
  }
};

// Словарь синонимов и народных запросов для поиска
const SEARCH_SYNONYMS = {
  'стиралка': ['стиральн', 'машин', 'постирать', 'стирплк', 'стирмашин'],
  'стиральная': ['стиралк', 'машин'],
  'кондер': ['кондиционер', 'сплит', 'климат', 'фреон', 'кондей'],
  'кондей': ['кондиционер', 'сплит', 'климат', 'кондер'],
  'кондиционер': ['кондер', 'сплит', 'климат', 'кондей'],
  'сантехник': ['сантехник', 'труб', 'кран', 'смесител', 'унитаз', 'засор', 'канализац', 'протечк', 'бойлер', 'котел'],
  'электрик': ['электрик', 'проводк', 'свет', 'розетк', 'щиток', 'автомат'],
  'плитка': ['плиточн', 'кафел', 'керамогранит', 'ванн'],
  'кафель': ['плитк', 'плиточн', 'керамогранит', 'ванн'],
  'починить': ['ремонт', 'мастер', 'исправ', 'настройк'],
  'ремонт': ['починить', 'мастер', 'исправ', 'отделк'],
  'авто': ['машин', 'автоэлектрик', 'коробк', 'акпп', 'диагностик', 'мотор'],
  'шторы': ['пошив', 'ткан', 'шить', 'штор'],
  'психолог': ['терапи', 'консультац', 'психотерапевт'],
  'собака': ['животн', 'грумер', 'ветеринар', 'щенок', 'пес']
};

let masters = [];
let helpsData = [];
let currentRoute = 'hub';
let activeCategory = 'all';
let activeSubcategory = 'all';
let activeMasterCity = 'all';
let mastersVisibleLimit = 40;

const MASTERS_CHAT_LINKS = {
  'Гагра': { url: 'https://chat.whatsapp.com/GnHSLd8VWaxGboukz9s3FI', label: 'Чат мастеров (Гагра) ↗' },
  'Гудаута': { url: 'https://chat.whatsapp.com/Da0ngGx4i085krjJnTsDnT?s=cl&p=a&iam=2', label: 'Чат мастеров (Гудаута) ↗' }
};
const DEFAULT_MASTERS_CHAT = { url: 'https://chat.whatsapp.com/GnHSLd8VWaxGboukz9s3FI', label: 'Чат мастеров ↗' };

function updateMastersChatLinks() {
  const cfg = MASTERS_CHAT_LINKS[activeMasterCity] || DEFAULT_MASTERS_CHAT;
  const topLink = document.getElementById('mastersChatLink');
  if (topLink) {
    topLink.href = cfg.url;
    topLink.textContent = cfg.label;
  }
  const emptyLink = document.getElementById('mastersEmptyChatLink');
  if (emptyLink) {
    emptyLink.href = cfg.url;
    emptyLink.textContent = activeMasterCity === 'Гудаута'
      ? 'Спросить в чате Гудауты ↗'
      : 'Спросить в WhatsApp-чате ↗';
  }
}

function setMasterCity(city) {
  activeMasterCity = city;
  mastersVisibleLimit = 40;
  document.querySelectorAll('.master-city-chip').forEach(btn => {
    const isActive = btn.dataset.city === city;
    btn.className = isActive
      ? 'master-city-chip active bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap shadow-xs transition'
      : 'master-city-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition';
  });
  updateMastersChatLinks();
  renderMasters();
}

function showMoreMasters() {
  mastersVisibleLimit += 40;
  renderMasters();
}

// ==================== РОУТИНГ И НАВИГАЦИЯ ====================

// Функция нативного шеринга ссылкой на портал
async function sharePortal() {
  const shareData = {
    title: 'Город Своих — Гагра & Абхазия',
    text: 'Единый сервис для жителей и гостей Гагры: проверенные мастера, долгосрочная аренда и вакансии без посредников.',
    url: window.location.origin + window.location.pathname
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch (err) {
      if (err.name !== 'AbortError') console.warn('Ошибка шеринга:', err);
    }
  } else if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(shareData.url);
      alert('Ссылка на портал скопирована в буфер обмена!');
    } catch (e) {
      prompt('Скопируйте ссылку на портал:', shareData.url);
    }
  } else {
    prompt('Скопируйте ссылку на портал:', shareData.url);
  }
}

function navigateTo(route) {
  currentRoute = route;
  window.location.hash = (route === 'hub') ? '' : route;
  applyRoute();
}

function applyRoute() {
  const hash = window.location.hash.replace('#', '');
  currentRoute = ['masters', 'jobs', 'rent', 'helps', 'gifts'].includes(hash) ? hash : 'hub';

  const isHub = (currentRoute === 'hub');

  const vHub = document.getElementById('view-hub');
  const vHeader = document.getElementById('innerHeader');
  const vMasters = document.getElementById('view-masters');
  const vJobs = document.getElementById('view-jobs');
  const vRent = document.getElementById('view-rent');
  const vHelps = document.getElementById('view-helps');
  const vGifts = document.getElementById('view-gifts');

  if (vHub) vHub.classList.toggle('hidden', !isHub);
  if (vHeader) vHeader.classList.toggle('hidden', isHub);
  if (vMasters) vMasters.classList.toggle('hidden', currentRoute !== 'masters');
  if (vJobs) vJobs.classList.toggle('hidden', currentRoute !== 'jobs');
  if (vRent) vRent.classList.toggle('hidden', currentRoute !== 'rent');
  if (vHelps) vHelps.classList.toggle('hidden', currentRoute !== 'helps');
  if (vGifts) vGifts.classList.toggle('hidden', currentRoute !== 'gifts');

  const titleEl = document.getElementById('innerHeaderTitle');
  const actionBtn = document.getElementById('innerHeaderActionBtn');

  if (actionBtn && titleEl) {
    if (currentRoute === 'masters') {
      titleEl.textContent = 'Мастера и услуги';
      actionBtn.className = "text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 hover:bg-emerald-100 transition";
      actionBtn.textContent = '+ Разместить';
    } else if (currentRoute === 'jobs') {
      titleEl.textContent = 'Работа и вакансии';
      actionBtn.className = "text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-xl border border-blue-200 hover:bg-blue-100 transition";
      actionBtn.textContent = '+ Вакансия';
        } else if (currentRoute === 'rent') {
      titleEl.textContent = 'Аренда / сдача жилья';
      actionBtn.className = "text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1.5 rounded-xl border border-sky-200 hover:bg-sky-100 transition";
      actionBtn.textContent = '+ Сдать жилье';
        } else if (currentRoute === 'helps') {
      titleEl.textContent = 'Город Своих помогает';
      actionBtn.className = "text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-1.5 rounded-xl border border-teal-200 hover:bg-teal-100 transition";
      actionBtn.textContent = '+ Инициатива';
    } else if (currentRoute === 'gifts') {
      titleEl.textContent = 'Твои подарки';
      actionBtn.className = "text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-300 hover:bg-amber-100 transition";
      actionBtn.textContent = '+ Подарок';
    }
  }

  // Запуск отрисовки разделов при переходе
  if (currentRoute === 'rent') {
    renderRent();
  } else if (currentRoute === 'helps') {
    renderHelps();
  } else if (currentRoute === 'gifts') {
    renderGifts();
  }

  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', applyRoute);

// ==================== ЗАГРУЗКА ДАННЫХ (ГИБРИДНЫЙ РЕЖИМ) ====================

async function loadData() {
  let dbMasters = [];
  let localMasters = [];

  // 1. Тянем мастеров из Supabase (включая архивных, чтобы они не всплывали из masters.json)
  try {
    const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/masters?select=*&or=(is_approved.eq.true,is_archived.eq.true)&order=created_at.desc`, {
      headers: sbHeaders
    });
    if (sbRes.ok) dbMasters = await sbRes.json();
  } catch (e) {
    console.warn('Supabase недоступен, работаем с локальными данными');
  }

  // 2. Тянем основной каталог из masters.json
  try {
    const localRes = await fetch('data/masters.json?v=' + Date.now());
    if (localRes.ok) localMasters = await localRes.json();
  } catch (e) {
    console.warn('masters.json не найден');
  }

  // 3. Объединяем: архивные/скрытые в Supabase блокируют показ дублей из JSON по телефону
  const dbPhones = new Set(dbMasters.map(m => (m.phone || '').replace(/[^0-9]/g, '')).filter(Boolean));
  const activeDbMasters = dbMasters.filter(m => m.is_approved && !m.is_archived);
  const filteredLocal = localMasters.filter(m => !dbPhones.has((m.phone || '').replace(/[^0-9]/g, '')));
  masters = [...activeDbMasters, ...filteredLocal];
  
    // Лидер недели
  const leader = masters.find(m => m.is_leader) || masters.find(m => m.name && m.name.includes("Владимир"));
  const leaderCard = document.getElementById('hubLeaderCard');
  if (leaderCard) {
    if (leader) {
      leaderCard.classList.remove('hidden');
      const lName = document.getElementById('hubLeaderName');
      const lCat = document.getElementById('hubLeaderCategory');
      const lCity = document.getElementById('hubLeaderCity');
      const lDesc = document.getElementById('hubLeaderDesc');
      const lPhone = document.getElementById('hubLeaderPhone');
      const lWa = document.getElementById('hubLeaderWaLink');
      const lTel = document.getElementById('hubLeaderTelLink');
      const lSocWrap = document.getElementById('hubLeaderSocialWrap');
      const lSoc = document.getElementById('hubLeaderSocial');

      if (lName) lName.textContent = leader.name || '';
      if (lCat) lCat.textContent = leader.category_title || leader.subcategory_title || 'Услуги';
      if (lCity) lCity.textContent = leader.city || 'Гагра';
      if (lDesc) lDesc.textContent = leader.service || '';
      if (lPhone) lPhone.textContent = leader.phone || '';

      const cleanPhone = (leader.phone || '').replace(/[^0-9]/g, '');
      if (lWa) {
        const waText = encodeURIComponent(`Здравствуйте, ${leader.name}! Увидел ваш золотой закреп на главной "Город Своих".`);
        lWa.href = `https://wa.me/${cleanPhone}?text=${waText}`;
      }
      if (lTel) {
        lTel.href = `tel:${cleanPhone || leader.phone || ''}`;
      }

      if (lSocWrap && lSoc) {
        if (leader.social && leader.social.trim()) {
          lSocWrap.classList.remove('hidden');
          lSoc.href = leader.social.trim();
          const sLower = leader.social.toLowerCase();
          let label = 'Портфолио / Соцсети';
          if (sLower.includes('instagram.com')) label = 'Instagram мастера';
          else if (sLower.includes('t.me')) label = 'Telegram мастера';
          else if (sLower.includes('vk.com')) label = 'ВКонтакте мастера';
          const labelSpan = lSoc.querySelector('span');
          if (labelSpan) labelSpan.textContent = label;
        } else {
          lSocWrap.classList.add('hidden');
        }
      }
    } else {
      leaderCard.classList.add('hidden');
    }
  }
  renderMasters();

  // 4. Загрузка инициатив взаимовыручки
  try {
    const sbHelpsRes = await fetch(`${SUPABASE_URL}/rest/v1/helps?select=*&is_approved=eq.true&order=created_at.desc`, {
      headers: sbHeaders
    });
    if (sbHelpsRes.ok) {
      const dbHelps = await sbHelpsRes.json();
      if (dbHelps.length > 0) {
        helpsData = dbHelps;
      } else {
        await loadHelpsFromChatFile();
      }
    } else {
      await loadHelpsFromChatFile();
    }
  } catch (e) {
    await loadHelpsFromChatFile();
  }
  renderHelps('all');

  // 5. Загрузка подарков и скидок от партнёров
  loadGiftsData();
}

async function loadHelpsFromChatFile() {
  try {
    const chatRes = await fetch('data/helps_chat.txt?v=' + Date.now());
    if (chatRes.ok) {
      const chatText = await chatRes.text();
      helpsData = parseHelpsFromChat(chatText);
    }
  } catch (err) {
    console.warn('helps_chat.txt пока не содержит данных');
  }
}

function parseHelpsFromChat(text) {
  const messages = text.split(/\n(?=\[?\d{2}\.\d{2}\.\d{2,4})/);
  const results = [];

  messages.forEach(msg => {
    const tags = ['#помощь_животным', '#эко_субботник', '#взаимовыручка', '#соц_мероприятие'];
    const foundTag = tags.find(t => msg.includes(t));
    if (!foundTag) return;

    let type = 'all', badge = '🤝 Инициатива';
    if (foundTag === '#помощь_животным') { type = 'animals'; badge = '🐾 Помощь животным'; }
    else if (foundTag === '#эко_субботник') { type = 'eco'; badge = '🌿 Эко-десант'; }
    else if (foundTag === '#взаимовыручка') { type = 'care'; badge = '🤝 Взаимовыручка'; }
    else if (foundTag === '#соц_мероприятие') { type = 'events'; badge = '🎈 Мероприятие'; }

    const extract = (keyword) => {
      const regex = new RegExp(`${keyword}\\s*(.*?)(?=\\n[А-Яа-яЁё]+:|\\n—|$)`, 's');
      const match = msg.match(regex);
      return match ? match[1].trim() : '';
    };

    const title = extract('Заголовок:') || extract('Инициатива:');
    const desc = extract('Описание:');
    const city = extract('Город:');
    const contactRaw = extract('Связь:') || extract('Координатор:');

    const phoneMatch = contactRaw.match(/\+?\d[\d\s\-()]{9,}/);
    const phone = phoneMatch ? phoneMatch[0] : '';
    const contactName = contactRaw.replace(phone, '').replace(/,\s*$/, '').trim();

    if (title && desc) {
      results.push({
        type: type,
        badge: badge,
        title: title,
        desc: desc,
        city: city || 'Гагра',
        contact: contactName || 'Куратор',
        phone: phone,
        status: 'Актуально',
        btn_text: 'Откликнуться'
      });
    }
  });

  return results.reverse();
}

    // ==================== АРЕНДА И СДАЧА ЖИЛЬЯ ====================
let rentList = [
  {
    id: 1,
    title: "2-комнатная квартира с ремонтом",
    price: "35 000 ₽ / мес",
    city: "Гагра",
    district: "Кемпинг",
    category: "flat",
    period: "year",
    type: "flat",
    badge: "🔒 На год+",
    desc: "Вся необходимая мебель, кондиционер, стиральная машина, автономное отопление. Фиксация цены без сезонных изменений.",
    photos: [],
    status: "Свободна к заселению",
    tg_link: "https://t.me/arenda_abkhazia_svoi"
  }
];

let rentFilterState = {
  city: 'all',
  category: 'all', // 'flat' | 'house'
  period: 'all',   // 'year' | 'season'
  price: 'all'     // 'all' | 'under20' | '20to30' | '30to50' | 'over50'
};

function parseRentPriceValue(priceStr) {
  if (!priceStr) return null;
  const s = String(priceStr).toLowerCase().replace(/\u00a0/g, ' ').trim();
  // Форматы вида "25 тыс", "25т", "25к", "25.5 тыс"
  const shortMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:тыс|т\.р|т\b|к\b|k\b)/i);
  if (shortMatch) {
    const val = parseFloat(shortMatch[1].replace(',', '.'));
    return Number.isFinite(val) ? Math.round(val * 1000) : null;
  }
  // Обычные числа с пробелами/точками: "35 000 ₽", "18000"
  const numMatch = s.match(/\d[\d\s]{2,}/);
  if (numMatch) {
    const digits = parseInt(numMatch[0].replace(/\s+/g, ''), 10);
    return Number.isFinite(digits) ? digits : null;
  }
  return null;
}
let rentDataLoaded = false;

// 1. Сквозная загрузка: тянем напрямую из Supabase (все одобренные и активные)
async function loadRentData() {
  try {
    const sUrl = (typeof SUPABASE_URL !== 'undefined') ? SUPABASE_URL : 'https://yzbochrahmuhvryinajr.supabase.co';
    const sKey = (typeof SUPABASE_ANON_KEY !== 'undefined') ? SUPABASE_ANON_KEY : (typeof SUPABASE_KEY !== 'undefined' ? SUPABASE_KEY : '');

    const res = await fetch(`${sUrl}/rest/v1/rent?select=*&is_approved=eq.true&or=(is_active.is.null,is_active.eq.true)&order=id.desc`, {
      headers: {
        'apikey': sKey,
        'Authorization': `Bearer ${sKey}`
      }
    });

    if (res.ok) {
      const dbItems = await res.json();
      if (Array.isArray(dbItems) && dbItems.length > 0) {
        rentList = dbItems;
        rentDataLoaded = true;
        renderRent();
        return;
      }
    }
  } catch (e) {
    console.warn('Ошибка загрузки из Supabase, пробуем data/rent.json:', e);
  }

  // Резервный фолбэк на локальный data/rent.json
  try {
    const res = await fetch('data/rent.json?v=' + Date.now());
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        rentList = data;
      }
    }
  } catch (e) {
    console.error('Ошибка загрузки резервного rent.json:', e);
  }
  rentDataLoaded = true;
  renderRent();
}

function renderRent() {
  if (!rentDataLoaded) {
    loadRentData();
    return;
  }

  const container = document.getElementById('rentContainer');
  if (!container) return;
  container.innerHTML = '';

    const filtered = rentList.filter(item => {
    // 1. Фильтр по городу: проверяем точное совпадение с городом или районом
    if (rentFilterState.city !== 'all') {
      const filterCity = rentFilterState.city.toLowerCase();
      const itemCity = (item.city || '').toLowerCase();
      const itemDistrict = (item.district || '').toLowerCase();

      const inCity = itemCity.includes(filterCity);
      const inDistrict = itemDistrict.includes(filterCity);

      if (!inCity && !inDistrict) return false;
    }

    // 2. Фильтр по категории: Квартира vs Дом
    if (rentFilterState.category !== 'all') {
      const textForCat = ((item.category || item.type || '') + ' ' + (item.title || '')).toLowerCase();
      const isHouse = textForCat.includes('дом') || textForCat.includes('коттедж') || textForCat.includes('house');
      const actualCat = isHouse ? 'house' : 'flat';
      if (actualCat !== rentFilterState.category) return false;
    }

        // 3. Фильтр по сроку: На год+ vs До лета
    const textForSeasonCheck = ((item.period || '') + ' ' + (item.desc || '')).toLowerCase();
    const isSeasonItem = item.period === 'season' || 
      /(?:до|по)\s*(?:\d{1,2}\s*)?(?:мая|мае|июн|лета)|по\s*май|до\s*май|помесячн|на\s*зим|\(сезон\)/i.test(textForSeasonCheck);

    if (rentFilterState.period !== 'all') {
      const actualPeriod = isSeasonItem ? 'season' : 'year';
      if (actualPeriod !== rentFilterState.period) return false;
    }

    // 4. Фильтр по стоимости в месяц
    if (rentFilterState.price !== 'all') {
      const priceVal = parseRentPriceValue(item.price);
      if (priceVal === null) return false;
      if (rentFilterState.price === 'under20' && priceVal >= 20000) return false;
      if (rentFilterState.price === '20to30' && (priceVal < 20000 || priceVal > 30000)) return false;
      if (rentFilterState.price === '30to50' && (priceVal <= 30000 || priceVal > 50000)) return false;
      if (rentFilterState.price === 'over50' && priceVal <= 50000) return false;
    }

    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-3xl p-6 text-center border border-slate-200 shadow-xs">
        <span class="text-3xl">🏠</span>
        <p class="text-sm font-bold text-slate-800 mt-2">Нет вариантов по заданным параметрам</p>
        <p class="text-xs text-slate-500 mt-1">Попробуйте сбросить фильтры или выбрать другой город.</p>
      </div>
    `;
    return;
  }

    filtered.forEach(item => {
    const textForSeason = ((item.period || '') + ' ' + (item.desc || '')).toLowerCase();
    const isSeason = item.period === 'season' || 
      /(?:до|по)\s*(?:\d{1,2}\s*)?(?:мая|мае|июн|лета)|по\s*май|до\s*май|помесячн|на\s*зим|\(сезон\)/i.test(textForSeason);

    const periodBadge = isSeason ? '⏳ До лета' : '🔒 На год+';
    const periodClass = isSeason 
      ? 'bg-sky-100 text-sky-900 border border-sky-300' 
      : 'bg-amber-100 text-amber-900 border border-amber-300';
    
    const textForCat = ((item.category || item.type || '') + ' ' + (item.title || '')).toLowerCase();
    const isHouse = textForCat.includes('дом') || textForCat.includes('коттедж') || textForCat.includes('house');
    const catBadge = isHouse ? '🏡 Дом' : '🏢 Квартира';

    const photos = (Array.isArray(item.photos) ? item.photos : []).filter(p => !p.includes('emoji'));
    const hasPhotos = photos.length > 0;

    // Нормализация города и района, чтобы не дублировалось «Гагра • Пицунда»
    const abkhazCities = ['Гагра', 'Пицунда', 'Сухум', 'Цандрипш', 'Гудаута', 'Новый Афон', 'Ткуарчал', 'Очамчыра', 'Гал'];
    const itemCity = item.city || 'Гагра';
    let itemDistrict = '';
    if (item.district && item.district !== itemCity && !abkhazCities.includes(item.district)) {
      itemDistrict = ` • ${item.district}`;
    }

        let mediaHtml = '';
    if (hasPhotos) {
      const photosImg = photos.map(rawUrl => {
        const imgUrl = rawUrl.includes('telesco.pe')
          ? `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&w=800&output=webp`
          : rawUrl;
        return `
          <img src="${imgUrl}" referrerpolicy="no-referrer" loading="lazy"
               onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${rawUrl}';}else{this.style.display='none';}"
               class="snap-center w-full h-52 object-cover shrink-0 select-none pointer-events-none" alt="${item.title}">
        `;
      }).join('');

      mediaHtml = `
        <div class="relative h-52 bg-slate-900 overflow-hidden">
          <div class="flex overflow-x-auto snap-x snap-mandatory no-scrollbar h-full w-full">
            ${photosImg}
          </div>
          <div class="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/60 to-transparent pointer-events-none"></div>
          <span class="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs">
            ${itemCity}${itemDistrict}
          </span>
          <div class="absolute top-3 right-3 flex items-center gap-1.5">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/95 text-slate-800 shadow-xs">
              ${catBadge}
            </span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${periodClass}">
              ${periodBadge}
            </span>
          </div>
          ${photos.length > 1 ? `
            <span class="absolute bottom-2.5 right-3 bg-slate-900/70 text-white text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-xs">
              📷 1/${photos.length} свайп →
            </span>
          ` : ''}
        </div>
      `;
    } else {
      const icon = isHouse ? '🏡' : '🏢';
      mediaHtml = `
        <div class="h-36 bg-slate-100 flex items-center justify-center text-slate-400 relative">
          <span class="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs">
            ${itemCity}${itemDistrict}
          </span>
          <div class="absolute top-3 right-3 flex items-center gap-1.5">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-slate-800 border border-slate-200">
              ${catBadge}
            </span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${periodClass}">
              ${periodBadge}
            </span>
          </div>
          <span class="text-4xl">${icon}</span>
        </div>
      `;
    }

    const priceText = (item.price || '').includes('₽') ? item.price : `${item.price} ₽`;
    const tgButton = item.tg_link 
      ? `<a href="${item.tg_link}" target="_blank" class="bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition active:scale-95">Пост в TG ↗</a>`
      : (item.phone ? `<a href="https://wa.me/${item.phone.replace(/[^0-9]/g, '')}" target="_blank" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition active:scale-95">WhatsApp ↗</a>` : '');

    const card = document.createElement('div');
    card.className = "bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-xs hover:border-slate-300 transition";
    card.innerHTML = `
      ${mediaHtml}
      <div class="p-4">
        <div class="flex justify-between items-start mb-1.5 gap-2">
          <h3 class="text-base font-bold text-slate-900 leading-snug">${item.title}</h3>
          <span class="text-xs font-black text-emerald-700 whitespace-nowrap">${priceText}</span>
        </div>
        <p class="text-xs text-slate-600 mb-3 leading-relaxed">${item.desc}</p>
        <div class="flex items-center justify-between pt-2.5 border-t border-slate-100">
          <span class="text-[11px] text-slate-500 font-medium">Свободно</span>
          ${tgButton}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function setRentCity(city) {
  rentFilterState.city = city;
  document.querySelectorAll('.rent-city-chip').forEach(btn => {
    btn.className = "rent-city-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap hover:bg-sky-50 transition";
  });
  const el = window.event && (window.event.currentTarget || window.event.target);
  if (el) {
    el.className = "rent-city-chip active bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap shadow-xs transition";
  }
  renderRent();
}

function setRentCategory(cat) {
  rentFilterState.category = cat;
  document.querySelectorAll('.rent-cat-chip').forEach(btn => {
    btn.className = "rent-cat-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1 rounded-full whitespace-nowrap hover:bg-sky-50 transition";
  });
  const el = window.event && (window.event.currentTarget || window.event.target);
  if (el) {
    el.className = "rent-cat-chip active bg-slate-900 text-white text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap shadow-xs transition";
  }
  renderRent();
}

function setRentPeriod(period) {
  rentFilterState.period = period;
  document.querySelectorAll('.rent-period-chip').forEach(btn => {
    btn.className = "rent-period-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1 rounded-full whitespace-nowrap hover:bg-sky-50 transition";
  });
  const el = window.event && (window.event.currentTarget || window.event.target);
  if (el) {
    el.className = "rent-period-chip active bg-sky-600 text-white text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap shadow-xs transition";
  }
  renderRent();
}

function setRentPrice(priceRange) {
  rentFilterState.price = priceRange;
  document.querySelectorAll('.rent-price-chip').forEach(btn => {
    const isActive = btn.dataset.price === priceRange;
    btn.className = isActive
      ? "rent-price-chip active bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap shadow-xs transition"
      : "rent-price-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1 rounded-full whitespace-nowrap hover:bg-emerald-50 transition";
  });
  renderRent();
}

// ==================== РЕНДЕРИНГ ====================

let currentHelpsType = 'all';
let currentAnimalSub = 'all';

function renderHelps() {
  const container = document.getElementById('helpsContainer');
  if (!container) return;
  container.innerHTML = '';

  const filtered = helpsData.filter(item => {
    // 1. Фильтр макро-направления
    if (currentHelpsType !== 'all' && item.type !== currentHelpsType) {
      return false;
    }

    // 2. Умная фильтрация подзакладок внутри раздела «Животные»
    if (currentHelpsType === 'animals' && currentAnimalSub !== 'all') {
      const fullTxt = `${item.title || ''} ${item.desc || ''}`.toLowerCase();
      if (currentAnimalSub === 'adopt') {
        // Ищут дом / пристрой
        return /дом|пристрой|руки|щенок|щенят|котен|котят|малыш|отдам|семь/i.test(fullTxt);
      } else if (currentAnimalSub === 'lost') {
        // Потерянные и найденные
        return /потер|пропал|нашл|найден|убежал|поиск|ошейник/i.test(fullTxt);
      } else if (currentAnimalSub === 'shelter') {
        // Лечение, корм, клиника, приют
        return /приют|лечен|операц|клиник|вет|корм|сбор|стационар|стерил|вакцин/i.test(fullTxt);
      }
    }

    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-3xl p-6 text-center border border-slate-200 shadow-xs">
        <span class="text-3xl">🐾</span>
        <p class="text-sm font-bold text-slate-800 mt-2">Пока нет активных записей в этой категории</p>
        <p class="text-xs text-slate-500 mt-1">Вы можете предложить свою инициативу с помощью кнопки вверху.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');
    const linkHref = cleanPhone 
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=` + encodeURIComponent(`Здравствуйте! Пишу по поводу инициативы "${item.title}" на портале Город Своих.`)
            : (item.chat_link || 'https://chat.whatsapp.com/CdowehMFvoy7E5uVBkGLRS?s=cl&p=a&iam=2');

    const card = document.createElement('div');
    card.className = "help-card bg-white rounded-3xl p-4 border border-slate-200 shadow-xs";
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-1.5">
        <span class="text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-md">${item.badge}</span>
        <span class="text-[11px] font-semibold text-emerald-700">${item.status || 'Актуально'}</span>
      </div>
      <h3 class="text-sm font-bold text-slate-900">${item.title}</h3>
      <p class="text-xs text-slate-600 my-2 leading-relaxed">${item.desc}</p>
      <div class="flex items-center justify-between pt-2.5 border-t border-slate-100 text-xs">
        <span class="text-slate-500 font-medium">${item.city || 'Гагра'} • ${item.contact || 'Куратор'}</span>
        <a href="${linkHref}" target="_blank" 
           class="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1.5 rounded-xl transition active:scale-95">
          ${item.btn_text || 'Откликнуться'}
        </a>
      </div>
    `;
    container.appendChild(card);
  });
}

function filterHelps(type) {
  currentHelpsType = type;
  currentAnimalSub = 'all';

  // Переключение стилей кнопок первого уровня
  document.querySelectorAll('.help-chip').forEach(btn => {
    btn.className = "help-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap shadow-xs";
  });
  if (window.event && window.event.target) {
    window.event.target.className = "help-chip active bg-slate-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap shadow-xs";
  }

  // Показываем подзакладки только для животных
  const subContainer = document.getElementById('animalSubBarContainer');
  if (subContainer) {
    subContainer.classList.toggle('hidden', type !== 'animals');
  }

  // Сбрасываем кнопки подзакладок на «Все животные»
  document.querySelectorAll('.animal-sub-btn').forEach(btn => {
    btn.className = "animal-sub-btn bg-white text-slate-700 text-[11px] font-semibold px-3 py-1 rounded-xl whitespace-nowrap hover:bg-emerald-50 transition";
  });
  const firstSub = document.querySelector('.animal-sub-btn');
  if (firstSub) {
    firstSub.className = "animal-sub-btn active bg-emerald-700 text-white text-[11px] font-bold px-3 py-1 rounded-xl whitespace-nowrap shadow-xs transition";
  }

  renderHelps();
}

function filterAnimalSub(subType) {
  currentAnimalSub = subType;
  document.querySelectorAll('.animal-sub-btn').forEach(btn => {
    btn.className = "animal-sub-btn bg-white text-slate-700 text-[11px] font-semibold px-3 py-1 rounded-xl whitespace-nowrap hover:bg-emerald-50 transition";
  });
  if (window.event && window.event.target) {
    window.event.target.className = "animal-sub-btn active bg-emerald-700 text-white text-[11px] font-bold px-3 py-1 rounded-xl whitespace-nowrap shadow-xs transition";
  }
  renderHelps();
}

function renderSubBar() {
  const container = document.getElementById('subBarContainer');
  const bar = document.getElementById('subBar');
  if (!container || !bar) return;

  if (activeCategory === 'all' || !TAXONOMY[activeCategory]) {
    container.classList.add('hidden');
    bar.innerHTML = '';
    activeSubcategory = 'all';
    return;
  }

  container.classList.remove('hidden');
  bar.innerHTML = '';

  const subs = TAXONOMY[activeCategory];
  Object.keys(subs).forEach(subKey => {
    const btn = document.createElement('button');
    const isActive = (activeSubcategory === subKey);
    btn.className = isActive 
      ? "sub-btn active bg-emerald-600 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap shadow-xs transition"
      : "sub-btn bg-white text-slate-700 text-[11px] font-medium px-2.5 py-1 rounded-lg whitespace-nowrap hover:bg-slate-50 transition";
    btn.textContent = subs[subKey];
    btn.onclick = () => {
      activeSubcategory = subKey;
      mastersVisibleLimit = 40;
      renderSubBar();
      renderMasters();
    };
    bar.appendChild(btn);
  });
}

function matchesQuery(master, searchWords) {
  if (searchWords.length === 0) return true;
  const fullContext = [
    master.name,
    master.service,
    master.category_title,
    master.subcategory_title || '',
    master.phone,
    ...(master.keywords || [])
  ].join(' ').toLowerCase();

  return searchWords.every(rawWord => {
    const word = rawWord.toLowerCase();
    const stem = word.length > 4 ? word.substring(0, word.length - 2) : word;

    // 1. Прямое совпадение по слову или усеченному корню
    if (fullContext.includes(word) || fullContext.includes(stem)) return true;

    // 2. Проверка по словарю синонимов и народных формулировок
    const syns = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];
    return syns.some(syn => fullContext.includes(syn));
  });
}

  // Карта соответствия категорий (связывает системные слоги с русскими названиями)
const CATEGORY_ALIASES = {
  appliances: ['appliances', 'техника', 'ремонт техники'],
  engineering: ['engineering', 'сантехника', 'электрика', 'сантехника / свет', 'сантехника и электрика'],
  finish: ['finish', 'отделка', 'ремонт и стройка', 'отделка и ремонт'],
  construction: ['construction', 'строительство', 'сварка', 'стройка / сварка'],
  auto: ['auto', 'авто', 'доставка', 'авто / доставка', 'автосервис', 'транспорт и логистика', 'транспорт'],
  home_care: ['home_care', 'дом и быт', 'уборка', 'клининг', 'сад', 'шторы'],
  lifestyle: ['lifestyle', 'здоровье и красота', 'быт и здоровье', 'быт / здоровье', 'быт', 'здоровье', 'красота и уход', 'уход', 'макияж', 'массаж'],
  education: ['education', 'обучение и хобби', 'обучение', 'хобби', 'репетитор', 'для детей', 'дети', 'детск', 'кружк', 'секц'],
  events: ['events', 'праздники', 'фото и видео', 'декор', 'ведущ'],
  places: ['places', 'полезные места', 'полезное место', 'торговля', 'бизнес', 'кафе', 'ресторан']
};

function renderMasters() {
  const sInput = document.getElementById('searchInput');
  if (!sInput) return;
  const rawQuery = sInput.value.trim().toLowerCase();
  const searchWords = rawQuery ? rawQuery.split(/\s+/) : [];
  
  const listEl = document.getElementById('mastersList');
  const emptyEl = document.getElementById('emptyState');
  const countEl = document.getElementById('countDisplay');
  if (!listEl) return;

  const filtered = masters.filter(m => {
    // 1. Проверка категории: если задан системный ключ из TAXONOMY — сверяем строго по нему
    let matchesCat = (activeCategory === 'all');
    if (!matchesCat) {
      const masterCat = (m.category || '').trim().toLowerCase();
      if (masterCat && TAXONOMY[masterCat]) {
        matchesCat = (masterCat === activeCategory);
      } else {
        const allowedAliases = CATEGORY_ALIASES[activeCategory] || [activeCategory];
        const masterCatTitle = (m.category_title || '').toLowerCase();
        matchesCat = allowedAliases.some(alias => 
          masterCat.includes(alias) || masterCatTitle.includes(alias)
        );
      }
    }

    // 2. Проверка подкатегории (с автоопределением для старых записей без поля subcategory)
    let resolvedSub = m.subcategory || '';
    if (!resolvedSub && activeSubcategory !== 'all') {
      const txt = `${m.name || ''} ${m.service || ''} ${m.subcategory_title || ''}`.toLowerCase();
      if (activeCategory === 'appliances') {
        if (/стирал|стирмаш/.test(txt)) resolvedSub = 'washers';
        else if (/холодильн|морозил/.test(txt)) resolvedSub = 'fridges';
        else if (/кондиционер|сплит|кондей/.test(txt)) resolvedSub = 'aircon';
        else if (/телефон|смартфон|компьютер|ноутбук|принтер|телевизор|триколор|трикалор|приставк|видеонаблюд|камер/.test(txt)) resolvedSub = 'gadgets';
        else if (/духовк|варочн|электроплит|газов|микроволнов|пылесос|кофемашин|швейн|бытов/.test(txt)) resolvedSub = 'small_appliances';
      } else if (activeCategory === 'engineering') {
        if (/тепл.*пол|тёпл.*пол/.test(txt)) resolvedSub = 'underfloor';
        else if (/котел|котёл|котл|отоплен|бойлер|насос/.test(txt)) resolvedSub = 'heating';
        else if (/электрик|электромонтаж|проводк|свет|люстр|розетк/.test(txt)) resolvedSub = 'electric';
        else if (/сантехн|кран|сифон|водоснабж|канализац|ванн/.test(txt)) resolvedSub = 'plumbing';
      } else if (activeCategory === 'finish') {
        if (/плитк|кафел|керамогранит|брусчатк/.test(txt)) resolvedSub = 'tiles';
        else if (/обои|обоев|поклейк|маляр|покраск|шпаклев|шпатлев|штукатур|венецианк/.test(txt)) resolvedSub = 'wallpaper';
        else if (/потолок|потолки|потолочн/.test(txt)) resolvedSub = 'ceilings';
        else if (/паркет|ламинат|кварцвинил|стяжк/.test(txt)) resolvedSub = 'flooring';
        else if (/двер|окн|окон|москит|стекл|замок|замк|жалюз|рольставн/.test(txt)) resolvedSub = 'doors';
        else if (/мебел|сборк|столяр|перешив/.test(txt)) resolvedSub = 'furniture';
      } else if (activeCategory === 'construction') {
        if (/альпинист|высотн/.test(txt)) resolvedSub = 'climbing';
        else if (/свар|навес|козырек|ворот|качел/.test(txt)) resolvedSub = 'welding';
        else if (/мусор/.test(txt)) resolvedSub = 'waste';
        else if (/стройк|постройк|каркас|фундамент|кровл|крыш|гидроизол/.test(txt)) resolvedSub = 'building';
      } else if (activeCategory === 'auto') {
        if (/акпп|коробк/.test(txt)) resolvedSub = 'gearbox';
        else if (/автоэлектрик|диагност|автосервис|шиномонтаж/.test(txt)) resolvedSub = 'autodiag';
        else if (/велосипед|вело|самокат/.test(txt)) resolvedSub = 'bike';
        else if (/доставк|курьер|груз|перевоз|газел|минивен|эвакуатор|такси|трансфер|логистик/.test(txt)) resolvedSub = 'delivery';
      } else if (activeCategory === 'home_care') {
        if (/уборк|клининг|химчистк|мойка ковр/.test(txt)) resolvedSub = 'cleaning';
        else if (/покос|трав|сад|участк|огород|спил/.test(txt)) resolvedSub = 'garden';
        else if (/штор|пошив|шить|швея|портн|ателье/.test(txt)) resolvedSub = 'sewing';
      } else if (activeCategory === 'lifestyle') {
        if (/психолог|психотерап|коуч/.test(txt)) resolvedSub = 'psychology';
        else if (/массаж|остеопат|мануальн|спа/.test(txt)) resolvedSub = 'massage';
        else if (/лор|врач|терапевт|педиатр|стоматолог|зубн|медсестр/.test(txt)) resolvedSub = 'medical';
        else if (/макияж|перманент|маникюр|педикюр|брови|ресниц|парикмахер|стрижк|косметолог|эпиляц|волос/.test(txt)) resolvedSub = 'beauty';
      } else if (activeCategory === 'education') {
        if (/дет|круж|секц|развиваш|логопед|подготовк.*школ|малыш|подрост/.test(txt)) resolvedSub = 'kids';
        else if (/репетитор|курс|язык|английск|математик|учител|педагог/.test(txt)) resolvedSub = 'tutors';
        else if (/хобби|танц|рисован|музык|йог|творчеств|спорт/.test(txt)) resolvedSub = 'hobby';
      } else if (activeCategory === 'places') {
        if (/магазин|рынок|торгов|бизнес|аренда|прокат|кафе|ресторан|кофейн|пекарн|аптек/.test(txt)) resolvedSub = 'business';
        else resolvedSub = 'other';
      }
    }
    const matchesSub = (activeSubcategory === 'all') || (resolvedSub === activeSubcategory);

    // 3. Фильтр по городу (учитывает массив cities, строку city и «По всей Абхазии»)
    let matchesCity = (activeMasterCity === 'all');
    if (!matchesCity) {
      const targetCity = activeMasterCity.toLowerCase();
      const citiesArr = Array.isArray(m.cities) && m.cities.length > 0
        ? m.cities
        : (m.city ? String(m.city).split(',').map(s => s.trim()).filter(Boolean) : ['Гагра']);
      const joined = citiesArr.join(' ').toLowerCase();
      matchesCity = joined.includes('всей абхаз') || joined.includes('вся абхаз') ||
                    citiesArr.some(c => c.toLowerCase().includes(targetCity));
    }

    // 4. Поиск по словам
    const matchesSearch = matchesQuery(m, searchWords);

    return matchesCat && matchesSub && matchesCity && matchesSearch;
  });

  // Эффективное число рекомендаций (учитывает и базу Supabase, и starred из masters.json)
  const getRecScore = (m) => {
    if (!m || !m.starred) return 0;
    const cnt = Number(m.recommendations_count);
    return (Number.isFinite(cnt) && cnt > 0) ? cnt : 1;
  };

  // КОНТЕКСТНАЯ СОРТИРОВКА:
  // 1. Во вкладке «Все» первым идет Топ каталога (is_top_all).
  //    Внутри выбранной категории первым ВСЕГДА идет Закреп раздела (is_pinned).
  // 2. Далее по убыванию числа рекомендаций (рекомендуемые выше обычных «Проверен»).
  filtered.sort((a, b) => {
    if (activeCategory === 'all') {
      const aTop = !!a.is_top_all;
      const bTop = !!b.is_top_all;
      if (aTop !== bTop) return bTop ? 1 : -1;
    } else {
      const aPin = !!a.is_pinned;
      const bPin = !!b.is_pinned;
      if (aPin !== bPin) return bPin ? 1 : -1;
    }
    const diff = getRecScore(b) - getRecScore(a);
    if (diff !== 0) return diff;
    return 0;
  });

  if (countEl) countEl.textContent = filtered.length;
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    if (emptyEl) emptyEl.classList.remove('hidden');
    return;
  }
  if (emptyEl) emptyEl.classList.add('hidden');

  let topCatalogShown = false;
  let topSectionShown = false;

  const visibleMasters = filtered.slice(0, mastersVisibleLimit);
  visibleMasters.forEach(m => {
    const cleanPhone = (m.phone || '').replace(/[^0-9]/g, '');
    const waText = encodeURIComponent(`Здравствуйте, ${m.name}! Нашел ваш контакт в каталоге мастеров "Город Своих" (Гагра).`);
    const waLink = `https://wa.me/${cleanPhone}?text=${waText}`;
    const telLink = `tel:${m.phone}`;

    // Шаблон сообщения для жалобы куратору
    const complaintText = encodeURIComponent(`Здравствуйте, Рината! Претензия/жалоба по мастеру из каталога «Город Своих»:
Специалист: ${m.name}
Телефон: ${m.phone}
Сфера: ${m.subcategory_title || m.category_title || 'Услуги'}
Суть проблемы: `);
    const complaintLink = `https://wa.me/79263949118?text=${complaintText}`;

    const isContextTop = (activeCategory === 'all' && !!m.is_top_all && !topCatalogShown);
    if (isContextTop) topCatalogShown = true;
    const isCategoryPin = (activeCategory !== 'all' && !!m.is_pinned && !topSectionShown);
    if (isCategoryPin) topSectionShown = true;

    let borderClass = 'border-slate-200/90 bg-white';
    let promoBadge = '';

    if (isContextTop) {
      borderClass = 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/15';
      promoBadge = `
        <span class="text-[10px] font-black bg-gradient-to-r from-amber-500 to-yellow-500 text-white px-2 py-0.5 rounded-md shadow-2xs">
          🔥 Топ каталога
        </span>
      `;
    } else if (isCategoryPin) {
      borderClass = 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/15';
      promoBadge = `
        <span class="text-[10px] font-bold bg-yellow-100 text-yellow-900 border border-yellow-300 px-2 py-0.5 rounded-md">
          ⭐ В топе раздела
        </span>
      `;
    }

    // Расчет количества рекомендаций
    const recCount = getRecScore(m);

    const card = document.createElement('div');
    card.className = `${borderClass} rounded-3xl p-4 border shadow-xs hover:border-slate-300 transition`;
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2 mb-1.5">
        <div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
              ${m.subcategory_title || m.category_title}
            </span>
            <span class="text-[10px] font-semibold bg-slate-50 text-slate-500 border border-slate-200/80 px-2 py-0.5 rounded-md">
              📍 ${Array.isArray(m.cities) && m.cities.length ? m.cities.join(', ') : (m.city || 'Гагра')}
            </span>
            ${promoBadge}
          </div>
          <h3 class="text-base font-bold text-slate-900 leading-snug mt-1">${m.name}</h3>
        </div>
        ${m.starred ? `
          <span class="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full whitespace-nowrap">
            ⭐ Рекомендуют (${recCount})
          </span>
        ` : `
          <span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap">
            ✓ Проверен
          </span>
        `}
      </div>
      
      <p class="text-xs text-slate-600 mb-2 leading-relaxed">${m.service}</p>
      ${m.social ? `<p class="text-[11px] text-blue-700 font-medium mb-2">🔗 <a href="${m.social}" target="_blank" class="hover:underline">${m.social}</a></p>` : ''}
      
      <!-- Телефон и кнопка жалобы -->
      <div class="flex items-center justify-between mb-3 text-[11px]">
        <span class="font-mono font-medium text-slate-500">${m.phone}</span>
        <a href="${complaintLink}" target="_blank" 
           class="text-slate-400 hover:text-rose-600 transition flex items-center gap-1 font-medium">
          <span>🚩</span> Пожаловаться
        </a>
      </div>

      <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
        <a href="${waLink}" target="_blank" 
           class="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-3 rounded-2xl transition shadow-xs">
          WhatsApp
        </a>
        <a href="${telLink}" 
           class="flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2.5 px-3 rounded-2xl transition">
          Позвонить
        </a>
      </div>
    `;
    listEl.appendChild(card);
  });

  if (filtered.length > mastersVisibleLimit) {
    const remaining = filtered.length - mastersVisibleLimit;
    const moreWrap = document.createElement('div');
    moreWrap.className = 'pt-2 text-center';
    moreWrap.innerHTML = `
      <button onclick="showMoreMasters()" 
              class="w-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-bold text-xs py-3 px-4 rounded-2xl shadow-xs transition active:scale-98">
        Показать ещё (осталось ${remaining})
      </button>
    `;
    listEl.appendChild(moreWrap);
  }
}

let allJobsData = [];
let currentJobFilter = 'all';

function escapeJobHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadJobs() {
  const container = document.getElementById('jobsContainer');
  if (!container) return;

  let sbJobs = [];

  // Загружаем одобренные вакансии только из Supabase
  try {
    const sbKey = typeof SUPABASE_KEY !== 'undefined'
      ? SUPABASE_KEY
      : (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '');

    if (typeof SUPABASE_URL !== 'undefined' && sbKey) {
      const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/jobs?select=*&is_approved=eq.true&order=id.desc`, {
        headers: {
          'apikey': sbKey,
          'Authorization': `Bearer ${sbKey}`
        }
      });
      if (sbRes.ok) {
        const rows = await sbRes.json();
        sbJobs = rows.map(r => {
          const rawType = (r.type || '').toLowerCase();
          let normType = 'vacancy';
          if (rawType.includes('ищуработу') || rawType === 'resume') normType = 'resume';
          else if (rawType.includes('подработка') || rawType === 'part_time') normType = 'part_time';

          const defaultBadge = normType === 'resume'
            ? '#ищуработу'
            : (normType === 'part_time' ? '#подработка' : '#вакансия');

          return {
            type: normType,
            badge: r.badge || defaultBadge,
            title: r.title || 'Предложение работы',
            salary: r.salary || 'По договорённости',
            district: r.district || r.city || 'Гагра',
            desc: r.description || r.desc || '',
            contact: r.contact_name || r.contact || r.district || r.city || 'Гагра',
            phone: r.phone || '',
            date: r.created_at ? new Date(r.created_at).toLocaleDateString('ru-RU') : ''
          };
        });
      }
    }
  } catch (e) {
    console.warn('Ошибка загрузки вакансий из Supabase:', e);
  }

  allJobsData = sbJobs;
  renderJobs();
}

let jobsMainTab = 'vacancy';
let jobsSubFilter = 'all';
let jobsCityFilter = 'all';

function switchJobsMainTab(tab) {
  jobsMainTab = tab;

  const btnVac = document.getElementById('jobsTabVacancy');
  const btnRes = document.getElementById('jobsTabResume');
  const cntVac = document.getElementById('jobsCountVacancy');
  const cntRes = document.getElementById('jobsCountResume');
  const subRow = document.getElementById('jobsSubFilterRow');

  if (tab === 'vacancy') {
    if (btnVac) btnVac.className = 'py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white shadow-xs transition flex items-center justify-center gap-1.5';
    if (btnRes) btnRes.className = 'py-2.5 px-3 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center justify-center gap-1.5';
    if (cntVac) cntVac.className = 'text-[10px] bg-white/20 px-1.5 py-0.5 rounded-md';
    if (cntRes) cntRes.className = 'text-[10px] bg-slate-300/70 text-slate-700 px-1.5 py-0.5 rounded-md';
    if (subRow) subRow.classList.remove('hidden');
  } else {
    if (btnRes) btnRes.className = 'py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white shadow-xs transition flex items-center justify-center gap-1.5';
    if (btnVac) btnVac.className = 'py-2.5 px-3 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center justify-center gap-1.5';
    if (cntRes) cntRes.className = 'text-[10px] bg-white/20 px-1.5 py-0.5 rounded-md';
    if (cntVac) cntVac.className = 'text-[10px] bg-slate-300/70 text-slate-700 px-1.5 py-0.5 rounded-md';
    if (subRow) subRow.classList.add('hidden');
  }

  renderJobs();
}

function setJobSubFilter(sub) {
  jobsSubFilter = sub;
  document.querySelectorAll('.job-sub-chip').forEach(btn => {
    const isActive = btn.dataset.sub === sub;
    btn.className = isActive
      ? 'job-sub-chip active bg-blue-600 text-white text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap shadow-xs'
      : 'job-sub-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap';
  });
  renderJobs();
}

function setJobCityFilter(city) {
  jobsCityFilter = city;
  document.querySelectorAll('.job-city-chip').forEach(btn => {
    const isActive = btn.dataset.city === city;
    btn.className = isActive
      ? 'job-city-chip active bg-slate-900 text-white text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap shadow-xs'
      : 'job-city-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap';
  });
  renderJobs();
}

function renderJobs() {
  const container = document.getElementById('jobsContainer');
  if (!container) return;

  // Обновляем счётчики на главных вкладках
  const vacancyCount = allJobsData.filter(j => j.type !== 'resume').length;
  const resumeCount = allJobsData.filter(j => j.type === 'resume').length;
  const cntVacEl = document.getElementById('jobsCountVacancy');
  const cntResEl = document.getElementById('jobsCountResume');
  if (cntVacEl) cntVacEl.textContent = vacancyCount;
  if (cntResEl) cntResEl.textContent = resumeCount;

  const searchInput = document.getElementById('jobSearchInput');
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

  const filtered = allJobsData.filter(job => {
    // 1. Главная вкладка и подфильтр
    if (jobsMainTab === 'resume') {
      if (job.type !== 'resume') return false;
    } else {
      if (job.type === 'resume') return false;
      if (jobsSubFilter !== 'all' && job.type !== jobsSubFilter) return false;
    }

    // 2. Город
    if (jobsCityFilter !== 'all') {
      const loc = `${job.district || ''} ${job.city || ''} ${job.title || ''}`.toLowerCase();
      if (!loc.includes(jobsCityFilter.toLowerCase())) return false;
    }

    // 3. Поиск
    if (query) {
      const hay = `${job.title || ''} ${job.desc || ''} ${job.contact || ''} ${job.salary || ''} ${job.district || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });

  if (filtered.length === 0) {
    const emptyTitle = jobsMainTab === 'resume' ? 'Соискателей пока не найдено' : 'Вакансий по фильтру пока нет';
    container.innerHTML = `
      <div class="text-center py-8 bg-white rounded-3xl border border-slate-200 p-5">
        <p class="text-2xl mb-1.5">${jobsMainTab === 'resume' ? '🙋‍♂️' : '💼'}</p>
        <h3 class="text-sm font-bold text-slate-800">${emptyTitle}</h3>
        <p class="text-xs text-slate-500 mt-1">Попробуйте сбросить город или очистить поиск.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(job => {
    const badgeStyle = job.type === 'resume'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : job.type === 'part_time'
        ? 'bg-amber-50 text-amber-700 border-amber-100'
        : 'bg-blue-50 text-blue-700 border-blue-100';

    const cleanPhone = (job.phone || '').replace(/[^0-9]/g, '');
    const waText = encodeURIComponent(`Здравствуйте! По поводу объявления «${job.title}» с портала Город Своих`);
    const btnLabel = job.type === 'resume' ? 'Написать в WhatsApp' : 'Откликнуться в WhatsApp';

    const actionHtml = cleanPhone.length >= 7
      ? `<a href="https://wa.me/${cleanPhone}?text=${waText}" target="_blank"
            class="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1.5 rounded-xl transition whitespace-nowrap">
           ${btnLabel}
         </a>`
      : `<span class="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-xl">
           Личное обращение
         </span>`;

    return `
      <div class="job-card bg-white rounded-3xl p-4 border border-slate-200 shadow-xs" data-type="${escapeJobHtml(job.type)}">
        <div class="flex items-start justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-bold border px-2 py-0.5 rounded-md ${badgeStyle}">${escapeJobHtml(job.badge || '#вакансия')}</span>
            ${job.date ? `<span class="text-[10px] text-slate-400 font-medium">${escapeJobHtml(job.date)}</span>` : ''}
          </div>
          <span class="text-xs font-extrabold text-slate-900 text-right">${escapeJobHtml(job.salary || 'По договорённости')}</span>
        </div>
        <h3 class="text-sm font-bold text-slate-900 leading-snug">${escapeJobHtml(job.title)}</h3>
        ${job.desc ? `<p class="text-xs text-slate-600 my-2 leading-relaxed">${escapeJobHtml(job.desc)}</p>` : ''}
        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-xs">
          <span class="text-slate-500 font-medium truncate">${escapeJobHtml(job.contact || job.district || 'Гагра')}</span>
          ${actionHtml}
        </div>
      </div>
    `;
  }).join('');
}

function filterJobs(type) {
  currentJobFilter = type;
  document.querySelectorAll('.job-chip').forEach(btn => {
    btn.className = "job-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap";
  });
  if (window.event && window.event.target) {
    window.event.target.className = "job-chip active bg-slate-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap shadow-xs";
  }

  if (allJobsData.length > 0) {
    renderJobs();
  } else {
    document.querySelectorAll('.job-card').forEach(card => {
      card.classList.toggle('hidden', !(type === 'all' || card.dataset.type === type));
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadJobs);
} else {
  loadJobs();
}

// ==================== МОДАЛЬНЫЕ ОКНА И ФОРМЫ С ЗАПИСЬЮ В SUPABASE ====================

function showModalView(view) {
  const views = ['hub', 'masters', 'jobs', 'rent', 'helps'];
  views.forEach(v => {
    const el = document.getElementById('modalView-' + v);
    if (el) el.classList.toggle('hidden', v !== view);
  });

  const title = document.getElementById('modalTitle');
  const subTitle = document.getElementById('modalSubTitle');
  const backBtn = document.getElementById('modalBackBtn');

  if (!title || !subTitle || !backBtn) return;

  if (view === 'hub') {
    title.textContent = 'Разместить объявление';
    subTitle.textContent = 'Сообщество «Город Своих»';
    backBtn.classList.add('hidden');
  } else if (view === 'masters') {
    title.textContent = 'Анкета мастера';
    subTitle.textContent = 'Каталог услуг Гагры';
    backBtn.classList.toggle('hidden', currentRoute === 'masters');
  } else if (view === 'jobs') {
    title.textContent = 'Подать вакансию';
    subTitle.textContent = 'Биржа труда Гагры';
    backBtn.classList.toggle('hidden', currentRoute === 'jobs');
  } else if (view === 'rent') {
    title.textContent = 'Сдать жилье на долгий срок';
    subTitle.textContent = 'Аренда в Абхазии (от 1 мес.)';
    backBtn.classList.toggle('hidden', currentRoute === 'rent');
  } else if (view === 'helps') {
    title.textContent = 'Предложить доброе дело';
    subTitle.textContent = 'Город Своих помогает';
    backBtn.classList.toggle('hidden', currentRoute === 'helps');
  }
}

function openModal(target) {
  const modal = document.getElementById('publishModal');
  if (modal) modal.classList.remove('hidden');
  if (target && target !== 'portal') {
    showModalView(target);
  } else if (currentRoute !== 'hub') {
    showModalView(currentRoute);
  } else {
    showModalView('hub');
  }
}

function openContextModal() {
  if (currentRoute === 'gifts') {
    const text = encodeURIComponent('Здравствуйте, Рината! Хочу разместить подарок/скидку для жителей в разделе «Твои подарки» на портале «Город Своих».');
    window.open(`https://t.me/rinata_tibay?text=${text}`, '_blank');
    return;
  }
  openModal(currentRoute);
}

function closeModal() {
  const modal = document.getElementById('publishModal');
  if (modal) modal.classList.add('hidden');
}

// Карта соответствия категорий формы и фильтров каталога
const CATEGORY_MAP = {
  '🧺 Ремонт техники': 'appliances',
  '🔧 Сантехника и электрика': 'engineering',
  '🎨 Отделка и ремонт': 'finish',
  '🏗 Строительство и сварка': 'construction',
  '🚗 Авто и транспорт': 'auto',
  '🧹 Дом и быт': 'home_care',
  '🌿 Здоровье и красота': 'lifestyle',
  '🌿 Быт и здоровье': 'lifestyle',
  '🎓 Обучение и хобби': 'education',
  '🎉 Праздники': 'events',
  '📍 Полезные места': 'places'
};

// Для каких категорий в анкете показываем выбор подраздела
const FORM_SUBCAT_ENABLED = ['places', 'education'];

function toggleCustomCategory(select) {
  const customInput = document.getElementById('mFormCustomCat');
  const subcatWrap = document.getElementById('mFormSubcatWrap');
  const subcatSelect = document.getElementById('mFormSubcategory');

  if (customInput) {
    if (select.value === 'CUSTOM') {
      customInput.classList.remove('hidden');
      customInput.required = true;
      customInput.focus();
    } else {
      customInput.classList.add('hidden');
      customInput.required = false;
    }
  }

  if (subcatWrap && subcatSelect) {
    const sysCat = CATEGORY_MAP[select.value];
    if (sysCat && FORM_SUBCAT_ENABLED.includes(sysCat) && TAXONOMY[sysCat]) {
      const entries = Object.entries(TAXONOMY[sysCat]).filter(([k]) => k !== 'all');
      subcatSelect.innerHTML = entries
        .map(([k, label]) => `<option value="${k}">${label}</option>`)
        .join('');
      subcatWrap.classList.remove('hidden');
      subcatSelect.required = true;
    } else {
      subcatWrap.classList.add('hidden');
      subcatSelect.required = false;
      subcatSelect.innerHTML = '';
    }
  }
}

// 1. Форма мастеров: пишем в таблицу masters и открываем WhatsApp
async function submitMastersForm(e) {
  e.preventDefault();
  const catSelect = document.getElementById('mFormCategory').value;
  const customCat = document.getElementById('mFormCustomCat').value.trim();
  const finalCategory = (catSelect === 'CUSTOM') ? `Другое (${customCat})` : catSelect;
  const systemCategory = CATEGORY_MAP[catSelect] || 'custom';

  const subcatWrap = document.getElementById('mFormSubcatWrap');
  const subcatSelect = document.getElementById('mFormSubcategory');
  let subcatKey = null;
  let subcatTitle = null;
  if (subcatWrap && !subcatWrap.classList.contains('hidden') && subcatSelect && subcatSelect.value) {
    subcatKey = subcatSelect.value;
    subcatTitle = TAXONOMY[systemCategory]?.[subcatKey] || null;
  }

  const name = document.getElementById('mFormName').value.trim();
  const phone = document.getElementById('mFormPhone').value.trim();
  const service = document.getElementById('mFormService').value.trim();
  const district = document.getElementById('mFormDistrict').value;
  const socialInput = document.getElementById('mFormSocial');
  const social = socialInput ? socialInput.value.trim() : '';

  // Отправка в Supabase (на модерацию)
  await insertToSupabase('masters', {
    name: name,
    phone: phone,
    category: systemCategory,
    category_title: finalCategory,
    subcategory: subcatKey,
    subcategory_title: subcatTitle,
    service: service,
    city: district,
    social: social || null,
    is_approved: false
  });

  const subcatBlock = subcatTitle ? `\nПодраздел: ${subcatTitle}` : '';
  const socialBlock = social ? `\nСоцсети/Портфолио: ${social}` : '';

  const text = 
`#услуга
Специалист: ${name}
Телефон: ${phone}
Сфера: ${finalCategory}${subcatBlock}
Услуги: ${service}
Город: ${district}${socialBlock}
—
(Анкета с сайта «Город Своих»)`;

  const rinataPhone = "79263949118";
  closeModal();
  window.location.href = `https://api.whatsapp.com/send?phone=${rinataPhone}&text=` + encodeURIComponent(text);
}

// 2. Форма вакансий: пишем в таблицу jobs и открываем WhatsApp
async function submitJobsForm(e) {
  e.preventDefault();
  const type = document.getElementById('jFormType').value;
  const title = document.getElementById('jFormTitle').value.trim();
  const salary = document.getElementById('jFormSalary').value.trim();
  const desc = document.getElementById('jFormDesc').value.trim();
  const contact = document.getElementById('jFormContact').value.trim();
  const district = document.getElementById('jFormDistrict').value.trim();
  const phone = document.getElementById('jFormPhone').value.trim();

  // Отправка в Supabase (на модерацию)
  await insertToSupabase('jobs', {
    type: type,
    title: title,
    salary: salary,
    desc: desc,
    contact: contact,
    city: district,
    phone: phone,
    is_approved: false
  });

  const text = 
`${type}
Должность: ${title}
Оплата: ${salary}
Требования/Условия: ${desc}
Город: ${district}
Контакт: ${contact}, ${phone}
—
(Подано через портал «Город Своих»)`;

  const rinataPhone = "79263949118";
  closeModal();
  window.location.href = `https://api.whatsapp.com/send?phone=${rinataPhone}&text=` + encodeURIComponent(text);
}

// ==================== ФОТО И ФОРМА АРЕНДЫ ====================
let selectedRentPhotos = [];

// Обработка выбора файлов (до 5 шт.)
function handleRentPhotosSelected(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;

  const remainingSlots = 5 - selectedRentPhotos.length;
  if (remainingSlots <= 0) {
    alert("Можно прикрепить максимум 5 фотографий");
    input.value = '';
    return;
  }

  const toAdd = files.slice(0, remainingSlots);
  selectedRentPhotos.push(...toAdd);
  input.value = '';
  renderRentPhotoPreviews();
}

// Рендер миниатюр превью с кнопкой удаления
function renderRentPhotoPreviews() {
  const grid = document.getElementById('rPhotoPreviewGrid');
  const countEl = document.getElementById('rPhotoCount');
  if (!grid || !countEl) return;

  countEl.textContent = `${selectedRentPhotos.length} из 5`;

  if (selectedRentPhotos.length === 0) {
    grid.innerHTML = '';
    grid.classList.add('hidden');
    return;
  }

  grid.classList.remove('hidden');
  grid.innerHTML = selectedRentPhotos.map((file, idx) => {
    const previewUrl = URL.createObjectURL(file);
    return `
      <div class="relative w-full aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100 group">
        <img src="${previewUrl}" class="w-full h-full object-cover">
        <button type="button" onclick="removeRentPhoto(${idx})" 
                class="absolute top-1 right-1 bg-black/70 hover:bg-black text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] leading-none transition">
          ✕
        </button>
      </div>
    `;
  }).join('');
}

// Удаление фото из списка перед отправкой
function removeRentPhoto(idx) {
  selectedRentPhotos.splice(idx, 1);
  renderRentPhotoPreviews();
}

// Сжатие изображения в браузере через Canvas (до 1200px по ширине, JPEG 80%)
function compressRentPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        const maxDim = 1200;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Ошибка сжатия изображения"));
        }, 'image/jpeg', 0.8);
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
}

// Загрузка одного сжатого фото в бакет Supabase Storage (rent-photos)
async function uploadRentPhotoToStorage(blob, fileName) {
  if (typeof supabase !== 'undefined' && supabase.storage) {
    const { data, error } = await supabase.storage.from('rent-photos').upload(fileName, blob, {
      contentType: 'image/jpeg',
      upsert: false
    });
    if (error) throw error;
    const { data: pubData } = supabase.storage.from('rent-photos').getPublicUrl(fileName);
    return pubData.publicUrl;
  }

  const sUrl = (typeof SUPABASE_URL !== 'undefined') ? SUPABASE_URL : '';
  const sKey = (typeof SUPABASE_ANON_KEY !== 'undefined') ? SUPABASE_ANON_KEY : (typeof SUPABASE_KEY !== 'undefined' ? SUPABASE_KEY : '');

  const res = await fetch(`${sUrl}/storage/v1/object/rent-photos/${fileName}`, {
    method: 'POST',
    headers: {
      'apikey': sKey,
      'Authorization': `Bearer ${sKey}`,
      'Content-Type': 'image/jpeg'
    },
    body: blob
  });

  if (!res.ok) {
    throw new Error('Ошибка загрузки фото в хранилище');
  }
  return `${sUrl}/storage/v1/object/public/rent-photos/${fileName}`;
}

// 3. Форма аренды: сжатие фото, загрузка в rent-photos, запись в таблицу rent и открытие TG
async function submitRentForm(e) {
  e.preventDefault();
  const btn = document.getElementById('rFormSubmitBtn');
  const originalBtnText = btn ? btn.innerHTML : 'Отправить на добавление ↗';

  try {
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="animate-spin">⏳</span><span>Загрузка фото...</span>`;
    }

    const type = document.getElementById('rFormType').value;
    const price = document.getElementById('rFormPrice').value.trim();
    const district = document.getElementById('rFormDistrict').value.trim();
    const desc = document.getElementById('rFormDesc').value.trim();
    const phone = document.getElementById('rFormPhone').value.trim();

    // Загрузка фото в Supabase Storage
    const uploadedPhotoUrls = [];
    for (let i = 0; i < selectedRentPhotos.length; i++) {
      if (btn) {
        btn.innerHTML = `<span class="animate-spin">⏳</span><span>Загрузка фото ${i + 1}/${selectedRentPhotos.length}...</span>`;
      }
      const compressedBlob = await compressRentPhoto(selectedRentPhotos[i]);
      const uniqueName = `rent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
      const publicUrl = await uploadRentPhotoToStorage(compressedBlob, uniqueName);
      uploadedPhotoUrls.push(publicUrl);
    }

    if (btn) {
      btn.innerHTML = `<span>Сохранение заявки...</span>`;
    }

    const chosenCity = document.getElementById('rFormDistrict').value.trim();
    const isHouse = /дом|коттедж/i.test(type);
    const isSeason = /(?:до|по)\s*(?:\d{1,2}\s*)?(?:мая|мае|июн|лета)|помесячн|на\s*зим|сезон/i.test(desc);

    // Отправка в таблицу rent в Supabase (на модерацию в кабинет)
    const sbResult = await insertToSupabase('rent', {
      title: type,
      price: price,
      city: chosenCity,
      district: 'Центр',
      category: isHouse ? 'house' : 'flat',
      period: isSeason ? 'season' : 'year',
      desc: desc,
      phone: phone,
      photos: uploadedPhotoUrls,
      is_approved: false,
      is_active: true
    });

    if (!sbResult.ok) {
      throw new Error('Не удалось сохранить заявку в базу: ' + (sbResult.error || 'проверьте подключение'));
    }

    selectedRentPhotos = [];
    renderRentPhotoPreviews();
    e.target.reset();
    closeModal();
    alert('✅ Заявка отправлена на модерацию! После проверки объявление появится на сайте и в Telegram-канале.');

  } catch (err) {
    console.error('Ошибка отправки формы аренды:', err);
    alert('Не удалось отправить форму с фото: ' + (err.message || 'попробуйте ещё раз'));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalBtnText;
    }
  }
}

// 4. Форма инициатив взаимовыручки: пишем в таблицу helps и открываем WhatsApp
async function submitHelpsForm(e) {
  e.preventDefault();
  const type = document.getElementById('hFormType').value;
  const title = document.getElementById('hFormTitle').value.trim();
  const desc = document.getElementById('hFormDesc').value.trim();
  const contact = document.getElementById('hFormContact').value.trim();
  const district = document.getElementById('hFormDistrict').value;
  const phone = document.getElementById('hFormPhone').value.trim();

  let hashtag = '#городпомогает';
  let badge = '🤝 Инициатива';
  let cleanType = 'care';

  if (type.includes('животным')) {
    hashtag = '#помощь_животным';
    badge = '🐾 Помощь животным';
    cleanType = 'animals';
  } else if (type.includes('Экология')) {
    hashtag = '#эко_субботник';
    badge = '🌿 Эко-десант';
    cleanType = 'eco';
  } else if (type.includes('Взаимовыручка')) {
    hashtag = '#взаимовыручка';
    badge = '🤝 Взаимовыручка';
    cleanType = 'care';
  } else if (type.includes('Социальное')) {
    hashtag = '#соц_мероприятие';
    badge = '🎈 Мероприятие';
    cleanType = 'events';
  }

  // Отправка в Supabase (на модерацию)
  await insertToSupabase('helps', {
    type: cleanType,
    badge: badge,
    title: title,
    desc: desc,
    city: district,
    contact: contact,
    phone: phone,
    status: 'Актуально',
    is_approved: false
  });

  const text = 
`${hashtag}
Заголовок: ${title}
Описание: ${desc}
Город: ${district}
Связь: ${contact}, ${phone}
—
(Заявка с сайта «Город Своих»)`;

  const rinataPhone = "79263949118";
  closeModal();
  window.location.href = `https://api.whatsapp.com/send?phone=${rinataPhone}&text=` + encodeURIComponent(text);
}

// ==================== ТВОИ ПОДАРКИ И СКИДКИ (SUPABASE: gifts) ====================

const GIFT_CATEGORIES = {
  food: '☕ Еда и кофе',
  masters: '🛠 Мастера',
  beauty: '🌿 Красота и здоровье',
  shop: '🛍 Магазины и отдых'
};

let giftsData = [];
let giftsLoaded = false;
let giftCityFilter = 'all';
let giftCatFilter = 'all';

function escapeGiftHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateHubGiftsBadge() {
  const label = document.getElementById('hubGiftsBtnLabel');
  if (!label) return;
  const count = giftsData.length;
  label.textContent = count > 0 ? `Подарки • ${count}` : 'Подарки';
}

async function loadGiftsData() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/gifts?select=*&is_active=eq.true&order=is_top.desc,id.desc`, {
      headers: sbHeaders
    });
    if (res.ok) {
      const rows = await res.json();
      giftsData = Array.isArray(rows) ? rows : [];
    }
  } catch (e) {
    console.warn('Ошибка загрузки подарков из Supabase:', e);
  }
  giftsLoaded = true;
  updateHubGiftsBadge();
  if (currentRoute === 'gifts') {
    renderGifts();
  }
}

function setGiftCity(city) {
  giftCityFilter = city;
  document.querySelectorAll('.gift-city-chip').forEach(btn => {
    const isActive = btn.dataset.city === city;
    btn.className = isActive
      ? 'gift-city-chip active bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap shadow-xs transition'
      : 'gift-city-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition';
  });
  renderGifts();
}

function setGiftCategory(cat) {
  giftCatFilter = cat;
  document.querySelectorAll('.gift-cat-chip').forEach(btn => {
    const isActive = btn.dataset.cat === cat;
    btn.className = isActive
      ? 'gift-cat-chip active bg-amber-600 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full whitespace-nowrap shadow-xs transition'
      : 'gift-cat-chip bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap transition';
  });
  renderGifts();
}

function trackGiftClick(id) {
  if (!id) return;
  fetch(`${SUPABASE_URL}/rest/v1/rpc/increment_gift_clicks`, {
    method: 'POST',
    headers: sbHeaders,
    body: JSON.stringify({ gift_id: Number(id) })
  }).catch(() => {});
}

function openGiftCoupon(id) {
  const item = giftsData.find(g => String(g.id) === String(id));
  if (!item) return;

  trackGiftClick(item.id);

  const modal = document.getElementById('giftCouponModal');
  if (!modal) return;

  document.getElementById('couponPartnerName').textContent = `${item.partner_name || 'Партнёр'} • ${item.city || 'Гагра'}`;
  document.getElementById('couponBenefitText').textContent = item.benefit || 'Подарок';
  document.getElementById('couponDescText').textContent = item.description || '';
  document.getElementById('couponCodeText').textContent = (item.promo_code || 'СВОИ').toUpperCase();
  document.getElementById('couponValidText').textContent = item.valid_until || 'Постоянно';

  const condWrap = document.getElementById('couponConditionsWrap');
  const condText = document.getElementById('couponConditionsText');
  if (item.conditions && item.conditions.trim()) {
    condWrap.classList.remove('hidden');
    condText.textContent = item.conditions.trim();
  } else {
    condWrap.classList.add('hidden');
  }

  const addrWrap = document.getElementById('couponAddressWrap');
  const addrText = document.getElementById('couponAddressText');
  if (item.address && item.address.trim()) {
    addrWrap.classList.remove('hidden');
    addrText.textContent = item.address.trim();
  } else {
    addrWrap.classList.add('hidden');
  }

  const waBtn = document.getElementById('couponWaBtn');
  const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');
  if (cleanPhone.length >= 7) {
    const waMsg = encodeURIComponent(`Здравствуйте! Я с портала «Город Своих», хочу воспользоваться подарком: «${item.benefit}» (${item.partner_name}).`);
    waBtn.href = `https://wa.me/${cleanPhone}?text=${waMsg}`;
    waBtn.classList.remove('hidden');
  } else {
    waBtn.classList.add('hidden');
  }

  modal.classList.remove('hidden');
}

function closeGiftCoupon() {
  const modal = document.getElementById('giftCouponModal');
  if (modal) modal.classList.add('hidden');
}

function renderGifts() {
  if (!giftsLoaded) {
    loadGiftsData();
    return;
  }

  const container = document.getElementById('giftsContainer');
  const countEl = document.getElementById('giftsCountDisplay');
  if (!container) return;

  const filtered = giftsData.filter(item => {
    if (giftCityFilter !== 'all') {
      const itemCity = (item.city || 'Гагра').toLowerCase();
      const target = giftCityFilter.toLowerCase();
      const isAllAbkhazia = itemCity.includes('всей абхаз') || itemCity.includes('вся абхаз');
      if (!isAllAbkhazia && !itemCity.includes(target)) return false;
    }
    if (giftCatFilter !== 'all' && item.category !== giftCatFilter) {
      return false;
    }
    return true;
  });

  if (countEl) countEl.textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-3xl p-7 text-center border border-slate-200 shadow-xs">
        <span class="text-3xl">🎁</span>
        <p class="text-sm font-bold text-slate-800 mt-2">В этой категории подарков пока нет</p>
        <p class="text-xs text-slate-500 mt-1">Попробуйте выбрать «Все города» или другую вкладку — мы регулярно добавляем новые бонусы.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(item => {
    const catLabel = GIFT_CATEGORIES[item.category] || '🎁 Подарок';
    const isTop = !!item.is_top;
    const borderCls = isTop
      ? 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/15'
      : 'border-slate-200 bg-white';

    const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');
    const waMsg = encodeURIComponent(`Здравствуйте! Я с портала «Город Своих», хочу воспользоваться подарком: «${item.benefit}» (${item.partner_name}).`);
    const waLink = cleanPhone.length >= 7 ? `https://wa.me/${cleanPhone}?text=${waMsg}` : '';

    const claimType = item.claim_type || (waLink ? 'whatsapp' : 'coupon');
    let actionHtml = '';

    if (claimType === 'both' && waLink) {
      actionHtml = `
        <div class="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100">
          <button onclick="openGiftCoupon(${item.id})"
                  class="bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold py-2.5 px-3 rounded-2xl transition shadow-xs active:scale-95">
            🎟 Купон
          </button>
          <a href="${waLink}" target="_blank" onclick="trackGiftClick(${item.id})"
             class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-3 rounded-2xl transition shadow-xs text-center active:scale-95">
            WhatsApp ↗
          </a>
        </div>
      `;
    } else if (claimType === 'coupon' || !waLink) {
      actionHtml = `
        <div class="pt-2.5 border-t border-slate-100">
          <button onclick="openGiftCoupon(${item.id})"
                  class="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold py-2.5 px-4 rounded-2xl transition shadow-xs active:scale-95">
            🎟 Показать купон
          </button>
        </div>
      `;
    } else {
      actionHtml = `
        <div class="pt-2.5 border-t border-slate-100">
          <a href="${waLink}" target="_blank" onclick="trackGiftClick(${item.id})"
             class="w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold py-2.5 px-4 rounded-2xl transition shadow-xs active:scale-95">
            <span>Забрать в WhatsApp</span>
            <span>↗</span>
          </a>
        </div>
      `;
    }

    return `
      <div class="${borderCls} rounded-3xl p-4 border shadow-xs transition space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">${escapeGiftHtml(catLabel)}</span>
              <span class="text-[10px] font-semibold bg-slate-50 text-slate-500 border border-slate-200/80 px-2 py-0.5 rounded-md">📍 ${escapeGiftHtml(item.city || 'Гагра')}</span>
              ${isTop ? '<span class="text-[10px] font-black bg-gradient-to-r from-amber-500 to-rose-500 text-white px-2 py-0.5 rounded-md shadow-2xs">🔥 Подарок недели</span>' : ''}
            </div>
            <h3 class="text-base font-bold text-slate-900 leading-snug">${escapeGiftHtml(item.partner_name)}</h3>
          </div>
          <span class="shrink-0 text-xs font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white px-2.5 py-1 rounded-xl shadow-xs whitespace-nowrap">
            ${escapeGiftHtml(item.benefit)}
          </span>
        </div>

        ${item.description ? `<p class="text-xs text-slate-700 leading-relaxed">${escapeGiftHtml(item.description)}</p>` : ''}

        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          ${item.conditions ? `<span>📌 ${escapeGiftHtml(item.conditions)}</span>` : ''}
          ${item.address ? `<span>🗺 ${escapeGiftHtml(item.address)}</span>` : ''}
          <span>⏳ ${escapeGiftHtml(item.valid_until || 'Постоянно')}</span>
        </div>

        ${actionHtml}
      </div>
    `;
  }).join('');
}

// ==================== ИНИЦИАЛИЗАЦИЯ И СЛУШАТЕЛИ ====================

document.addEventListener('DOMContentLoaded', () => {
  const sIn = document.getElementById('searchInput');
  if (sIn) {
    sIn.addEventListener('input', (e) => {
      const cBtn = document.getElementById('clearSearch');
      if (cBtn) cBtn.classList.toggle('hidden', !e.target.value);
      mastersVisibleLimit = 40;
      renderMasters();
    });
  }

  const cSearch = document.getElementById('clearSearch');
  if (cSearch) {
    cSearch.addEventListener('click', () => {
      const input = document.getElementById('searchInput');
      if (input) input.value = '';
      cSearch.classList.add('hidden');
      renderMasters();
    });
  }

  document.querySelectorAll('.macro-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.macro-btn').forEach(b => {
        b.className = 'macro-btn bg-white text-slate-700 border border-slate-200 text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap';
      });
      btn.className = 'macro-btn active bg-slate-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap shadow-xs';
      activeCategory = btn.dataset.cat;
      activeSubcategory = 'all';
      mastersVisibleLimit = 40;
      renderSubBar();
      renderMasters();
    });
  });

  applyRoute();
  loadData();
});
