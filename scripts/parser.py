import re
import json
import os
import glob
import quopri
import zipfile

# Справочник макро- и подкатегорий (синхронизирован с js/app.js)
TAXONOMY = {
    "appliances": {
        "title": "🧺 Техника",
        "subs": {
            "washers": "Стиральные машины",
            "fridges": "Холодильники",
            "aircon": "Кондиционеры",
            "gadgets": "Телефоны и ТВ",
            "small_appliances": "Мелкая техника"
        }
    },
    "engineering": {
        "title": "🔧 Сантехника / Свет",
        "subs": {
            "plumbing": "Сантехника и вода",
            "heating": "Котлы и отопление",
            "electric": "Электрика и свет",
            "underfloor": "Тёплые полы"
        }
    },
    "finish": {
        "title": "🎨 Отделка / Ремонт",
        "subs": {
            "wallpaper": "Обои и покраска",
            "ceilings": "Натяжные потолки",
            "tiles": "Плитка и кафель",
            "flooring": "Ламинат и полы",
            "doors": "Окна и двери",
            "furniture": "Мебель и сборка"
        }
    },
    "construction": {
        "title": "🏗 Стройка / Сварка",
        "subs": {
            "building": "Стройка под ключ",
            "welding": "Сварка и навесы",
            "climbing": "Пром. альпинизм",
            "waste": "Вывоз мусора"
        }
    },
    "auto": {
        "title": "🚗 Авто / Доставка",
        "subs": {
            "autodiag": "Диагностика и автоэлектрик",
            "gearbox": "Ремонт АКПП",
            "bike": "Велосипеды",
            "delivery": "Доставка и грузы"
        }
    },
    "home_care": {
        "title": "🧹 Дом и быт",
        "subs": {
            "cleaning": "Уборка и клининг",
            "garden": "Покос и сад",
            "sewing": "Шторы и шитьё"
        }
    },
    "lifestyle": {
        "title": "🌿 Здоровье и красота",
        "subs": {
            "medical": "Врачи (все категории)",
            "massage": "Массаж и тело",
            "psychology": "Психология и душа",
            "beauty": "Красота и уход"
        }
    },
    "education": {
        "title": "🎓 Обучение и хобби",
        "subs": {
            "tutors": "Репетиторы и курсы",
            "hobby": "Хобби и саморазвитие"
        }
    },
    "events": {
        "title": "🎉 Праздники",
        "subs": {
            "photo_video": "Фото и видео",
            "decor": "Декор и оформление",
            "org": "Организация и ведущие"
        }
    },
    "places": {
        "title": "📍 Полезные места",
        "subs": {
            "business": "Торговля / Бизнес",
            "other": "Разное"
        }
    }
}

# Семантическая база синонимов для умного поиска
SYNONYMS = {
    "стирал": ["стиралка", "стиральная машина", "автомат", "подшипник", "слив", "насос"],
    "холодильн": ["холодос", "морозилка", "компрессор", "фреон"],
    "кондиционер": ["сплит", "климат", "кондей", "дозаправка", "чистка кондиционера"],
    "триколор": ["трикалор", "тарелка", "приставка", "телевизор", "тв"],
    "обои": ["поклейка обоев", "обоев", "шпаклевка", "шпатлевка", "маляр", "малярка", "венецианка", "покраска"],
    "двер": ["замки", "слесарь", "ручки", "мдф", "петли", "наличники", "откосы"],
    "окн": ["окон", "стеклопакет", "москитка", "жалюзи", "рольставни", "регулировка окон", "пластиковые окна"],
    "сантехн": ["кран", "сифон", "смеситель", "трубы", "засор", "унитаз", "бойлер", "котел", "отопление", "ванна"],
    "электрик": ["проводка", "люстра", "свет", "розетка", "автомат", "щиток", "теплый пол", "видеонаблюдение"],
    "свар": ["сварщик", "каркас", "навес", "козырек", "перила", "ворота", "калитка", "качели"],
    "альпинист": ["высотные работы", "фасад", "герметизация", "швы"],
    "потол": ["натяжные потолки", "потолочник", "паталог"],
    "плитк": ["кафель", "керамогранит", "санузел", "фартук", "брусчатка"],
    "паркет": ["ламинат", "кварцвинил", "полы", "стяжка", "плинтус"],
    "мебел": ["сборка мебели", "кухня", "шкаф", "перешив", "реставрация", "столяр"],
    "авто": ["акпп", "диагностика", "электрик", "коробка", "шиномонтаж"],
    "уборк": ["клининг", "мойка ковров", "химчистка"],
    "массаж": ["спина", "шея", "лечебный", "тайский", "спа", "остеопат"],
    "врач": ["стоматолог", "зубной", "лор", "доктор", "анализы", "гемотест"],
    "психолог": ["терапия", "консультация", "психотерапевт", "коуч"],
    "репетитор": ["автошкола", "курсы", "уроки", "обучение", "пианино", "фортепиано"],
    "фотограф": ["фотосессия", "видеосъемка", "видеограф", "ведущая", "декоратор", "праздник"]
}

STOP_PHONES = {"+79405555555", "+79400000000", "+79409999999"}
PHONE_PATTERN = r'(?:\+?7|8)?[\s\-]?(?:\(?\d{3}\)?[\s\-]?)?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}|\b[79]\d{2}[\s\-]?\d{2}[\s\-]?\d{2}\b'

CITY_SLUGS = {
    "gagra": "Гагра",
    "гагр": "Гагра",
    "gudauta": "Гудаута",
    "гудаут": "Гудаута",
    "pitsunda": "Пицунда",
    "пицунд": "Пицунда",
    "tsandripsh": "Цандрипш",
    "цандрипш": "Цандрипш",
    "new_athos": "Новый Афон",
    "new-athos": "Новый Афон",
    "afon": "Новый Афон",
    "афон": "Новый Афон",
    "sukhum": "Сухум",
    "сухум": "Сухум",
    "ochamchira": "Очамчыра",
    "очамч": "Очамчыра",
    "tkvarcheli": "Ткуарчал",
    "tqwarchal": "Ткуарчал",
    "ткуарчал": "Ткуарчал",
    "gal": "Гал",
    "гал": "Гал",
}


def detect_city_from_path(path: str, default: str = "Гагра") -> str:
    norm = path.replace("\\", "/").lower()
    parts = norm.split("/")
    # Сначала проверяем имя папки внутри data/chats/<city>/
    if "chats" in parts:
        idx = parts.index("chats")
        if idx + 1 < len(parts):
            folder = parts[idx + 1]
            for slug, city_name in CITY_SLUGS.items():
                if slug in folder:
                    return city_name
    # Затем проверяем имя файла
    fname = os.path.basename(norm)
    for slug, city_name in CITY_SLUGS.items():
        if slug in fname:
            return city_name
    return default



def clean_phone(p: str) -> str:
    digits = re.sub(r'\D', '', p)
    if digits.startswith('89') and len(digits) == 11:
        digits = '7' + digits[1:]
    elif len(digits) == 10 and digits.startswith('9'):
        digits = '7' + digits
    elif len(digits) == 7:
        return "+7940" + digits
    if len(digits) == 11:
        return "+" + digits
    return p


def classify_service(text: str):
    t = text.lower()

    # 0. Явно помеченные полезные места и лаборатории
    if any(k in t for k in ["📍 место", "📍место", "полезное место", "гемотест", "лаборатор"]):
        return "places", "business"

    # 1. Техника
    if any(k in t for k in ["стирал", "стирмаш"]):
        return "appliances", "washers"
    if any(k in t for k in ["холодильн", "морозил"]):
        return "appliances", "fridges"
    if any(k in t for k in ["кондиционер", "сплит", "кондей"]):
        return "appliances", "aircon"
    if any(k in t for k in ["ремонт телефон", "ремонт смартфон", "айфон", "iphone", "смартфон", "компьютер", "ноутбук", "оргтехн", "принтер", "телевизор", "триколор", "трикалор", "приставк", "видеонаблюден", "камер", "proxima", "fabmobile", "t-mobile"]):
        return "appliances", "gadgets"
    # Исключаем сварку (иначе "сварочн" цепляет "варочн"), ателье ("швейн" только для швейных машин) и газовые работы/баллоны
    if any(k in t for k in ["духовк", "варочная", "варочн. панел", "варочной", "электроплит", "газовая плит", "газовой плит", "газовых плит", "микроволнов", "пылесос", "кофемашин", "швейн. машин", "швейных машин", "швейной машин", "dayson", "dyson", "3d", "3д"]):
        return "appliances", "small_appliances"
    if "бытов" in t and not any(x in t for x in ["свар", "швейн", "ателье", "уборк", "клининг", "мусор"]):
        return "appliances", "small_appliances"

    # 2. Сантехника и свет
    if any(k in t for k in ["теплый пол", "теплые полы", "тёплый пол", "тёплые полы", "теплым полам", "тёплым полам"]):
        return "engineering", "underfloor"
    if any(k in t for k in ["котел", "котёл", "котлы", "отоплен", "бойлер", "насос", "газов"]):
        return "engineering", "heating"
    if any(k in t for k in ["электрик", "электромонтаж", "проводк", "светильник", "освещен", "люстр", "розетк", "щиток"]):
        return "engineering", "electric"
    if any(k in t for k in ["сантехн", "кран", "сифон", "водоснабжен", "канализаци", "ванн"]):
        return "engineering", "plumbing"

    # 3. Отделка и ремонт
    if any(k in t for k in ["плитк", "кафел", "керамогранит", "брусчатк"]):
        return "finish", "tiles"
    if any(k in t for k in ["паркет", "ламинат", "кварцвинил", "стяжк", "пол "]):
        return "finish", "flooring"
    if any(k in t for k in ["потолок", "потолки", "потолочн", "паталог", "skyline"]):
        return "finish", "ceilings"
    if any(k in t for k in ["обои", "обоев", "обоями", "поклейк", "маляр", "покраск", "шпаклев", "шпатлев", "штукатур", "венецианк", "барельеф", "откос", "дизайнер интер"]):
        return "finish", "wallpaper"
    if any(k in t for k in ["двер", "окн", "окон", "оконн", "москит", "стекл", "замок", "замк", "слесар", "жалюз", "рольставн"]):
        return "finish", "doors"
    if any(k in t for k in ["мебел", "сборк", "столяр", "дерев", "перешив"]):
        return "finish", "furniture"

    # 4. Стройка и сварка
    if any(k in t for k in ["альпинист", "высотн"]):
        return "construction", "climbing"
    if any(k in t for k in ["свар", "навес", "кованы", "козырек", "ворот", "качел"]):
        return "construction", "welding"
    if any(k in t for k in ["мусор"]):
        return "construction", "waste"
    if any(k in t for k in ["стройк", "постройк", "каркасн. дом", "каркасных дом", "каркасный дом", "фундамент", "кровл", "крыш", "гидроизоляц", "камин", "барбекю", "дагестанск", "дикого камня"]):
        return "construction", "building"

    # 5. Авто / Доставка
    if any(k in t for k in ["акпп", "коробк"]):
        return "auto", "gearbox"
    if any(k in t for k in ["автоэлектрик", "диагност", "автосервис", "шиномонтаж"]):
        return "auto", "autodiag"
    if any(k in t for k in ["велосипед", "вело", "самокат"]):
        return "auto", "bike"
    if any(k in t for k in ["доставк", "курьер", "посылок", "груз", "перевоз", "газел", "минивен", "спецтехник", "автокран", "экскаватор", "эвакуатор", "такси", "трансфер"]):
        return "auto", "delivery"

    # 6. Дом и быт
    if any(k in t for k in ["уборк", "клининг", "химчистк", "мойка ковр", "мытье окон", "мытьё окон"]):
        return "home_care", "cleaning"
    if any(k in t for k in ["покос", "трав", "сад", "участк", "огород", "спил дерев", "обрезк", "фазенд"]) and not any(x in t for x in ["декор", "фигур", "праздник"]):
        return "home_care", "garden"
    if any(k in t for k in ["штор", "пошив", "шить", "швея", "швейн", "портн", "ателье", "одежд", "мехов"]):
        return "home_care", "sewing"

    # 7. Здоровье и красота
    if any(k in t for k in ["психолог", "психотерап", "коуч", "целител", "ясновидящ", "ченнелер"]):
        return "lifestyle", "psychology"
    if any(k in t for k in ["массаж", "остеопат", "мануальн", "реабилитолог", "спа"]):
        return "lifestyle", "massage"
    if any(k in t for k in ["лор", "врач", "терапевт", "педиатр", "стоматолог", "зубн", "медсестр", "кормлени"]):
        return "lifestyle", "medical"
    if any(k in t for k in ["макияж", "перманент", "маникюр", "педикюр", "брови", "ресниц", "парикмахер", "барбершоп", "стрижк", "косметолог", "эпиляц", "шугаринг", "волос"]):
        return "lifestyle", "beauty"

    # 8. Обучение и хобби
    if any(k in t for k in ["репетитор", "английск", "математик", "логопед", "курс", "обучен", "школа", "автошкола", "урок", "кинолог"]):
        return "education", "tutors"
    if any(k in t for k in ["йог", "фитнес", "тренер", "танц", "рисован", "художник", "арт-", "арт ", "музык", "фортепиано", "пианино", "хобби", "студи", "рыбалк"]):
        return "education", "hobby"

    # 9. Праздники
    if any(k in t for k in ["фотограф", "видеограф", "фотосесси", "видеосъемк", "видеосъёмк"]):
        return "events", "photo_video"
    if any(k in t for k in ["декор", "световые фигур", "ёлочн", "елочн", "гирлянд", "шары", "флорист", "букет", "оформлен", "оформител", "торт", "кондитер", "выпечк", "фуршет"]):
        return "events", "decor"
    if any(k in t for k in ["фаер-шоу", "фаер шоу", "театр огня", "огненных постановок", "спецэффект", "ведущ", "церемониймейстер", "аниматор", "праздник", "диджей", "выездное кафе", "палаток"]):
        return "events", "org"

    # 10. Полезные места
    if any(k in t for k in ["магазин", "зоотовар", "грумер", "кафе", "ресторан", "шаурм", "пекарн", "база", "металлобаз", "склад", "аджик", "полуфабрикат", "икра", "форел", "рынок", "сервис", "фирма", "юридич", "открытие ип", "прокат", "ювелир", "колеровк", "ксерокоп", "market"]):
        return "places", "business"

    return "places", "other"


def generate_keywords(text: str, cat_title: str, sub_title: str) -> list:
    tokens = set()
    t = text.lower()
    words = re.findall(r'\b[а-яa-z0-9]{3,}\b', t)
    tokens.update(words)
    tokens.add(cat_title.lower())
    tokens.add(sub_title.lower())

    for root, syn_list in SYNONYMS.items():
        if root in t:
            tokens.update(syn_list)
    return list(tokens)


def add_master(masters: dict, counter: int, phone: str, name: str, service: str, recommended_by: str, starred: bool = False, is_leader: bool = False, overwrite: bool = False, city: str = "Гагра") -> int:
    phone = clean_phone(phone)
    if phone in STOP_PHONES or len(re.sub(r'\D', '', phone)) < 7:
        return counter

    city = (city or "Гагра").strip()

    if phone in masters and not overwrite:
        existing = masters[phone]
        if starred:
            existing["starred"] = True
        if is_leader:
            existing["is_leader"] = True
        cities = existing.get("cities") or ([existing["city"]] if existing.get("city") else ["Гагра"])
        if city and city not in cities:
            cities.append(city)
        existing["cities"] = cities
        existing["city"] = ", ".join(cities)
        # Если новое описание длиннее и информативнее — дополняем
        clean_srv = re.sub(r'[*_~`]', '', service or '').strip(" ,-–—:")
        if len(clean_srv) > len(existing.get("service", "")) + 15:
            existing["service"] = clean_srv[:160]
        return counter

    name = re.sub(r'[*_~`]', '', name).strip(" ,-–—:")
    service = re.sub(r'[*_~`]', '', service).strip(" ,-–—:")
    if not name or name.lower() in ["без имени", "(без имени)"]:
        name = "Специалист"
    if not service:
        service = f"Услуги специалистов ({city})"

    cat_key, sub_key = classify_service(f"{name} {service}")
    cat_title = TAXONOMY[cat_key]["title"]
    sub_title = TAXONOMY[cat_key]["subs"][sub_key]
    keywords = generate_keywords(f"{name} {service}", cat_title, sub_title)

    is_new = phone not in masters
    if is_new:
        cities = [city]
    else:
        cities = list(masters[phone].get("cities") or ([masters[phone]["city"]] if masters[phone].get("city") else []))
        if city not in cities:
            cities.append(city)

    masters[phone] = {
        "id": counter if is_new else masters[phone]["id"],
        "name": name[:35],
        "city": ", ".join(cities),
        "cities": cities,
        "category": cat_key,
        "category_title": cat_title,
        "subcategory": sub_key,
        "subcategory_title": sub_title,
        "service": service[:160],
        "phone": phone,
        "recommended_by": recommended_by,
        "verified": True,
        "starred": starred or (False if is_new else masters[phone]["starred"]),
        "is_leader": is_leader or (False if is_new else masters[phone].get("is_leader", False)),
        "keywords": keywords
    }
    return counter + 1 if is_new else counter


def decode_vcard_value(value: str, params: str) -> str:
    if "QUOTED-PRINTABLE" in params.upper():
        try:
            return quopri.decodestring(value).decode("utf-8", errors="ignore").strip()
        except Exception:
            pass
    return value.replace("\\,", ",").replace("\\;", ";").replace("\\n", " ").strip()


def parse_vcf_content(raw: str, filename: str, masters: dict, master_counter: int, city: str = "Гагра", vcf_context: dict = None) -> int:
    raw = re.sub(r'=\r?\n', '', raw)
    raw = re.sub(r'\r?\n[ \t]', '', raw)

    cards = re.findall(r'BEGIN:VCARD(.*?)END:VCARD', raw, re.S | re.I)
    base_name_key = os.path.basename(filename).lower()
    ctx = (vcf_context or {}).get(base_name_key, {})

    for card in cards:
        fn = n_field = org = title = note = ""
        phones = []

        for line in card.splitlines():
            line = line.strip()
            if ":" not in line:
                continue
            key_part, val = line.split(":", 1)
            key_base = key_part.split(";")[0].upper()
            # Поддерживаем префиксы WhatsApp/iOS вида item1.TEL, item2.ORG и т.п.
            key_upper = key_base.split(".")[-1]

            if key_upper == "FN":
                fn = decode_vcard_value(val, key_part)
            elif key_upper == "N":
                parts_n = [p.strip() for p in decode_vcard_value(val, key_part).split(";") if p.strip()]
                n_field = " ".join(reversed(parts_n[:2])) if parts_n else ""
            elif key_upper == "ORG":
                org = decode_vcard_value(val, key_part).replace(";", " ").strip()
            elif key_upper == "TITLE":
                title = decode_vcard_value(val, key_part)
            elif key_upper == "NOTE":
                note = decode_vcard_value(val, key_part)
            elif key_upper == "TEL":
                ph = clean_phone(val)
                if len(re.sub(r'\D', '', ph)) < 7:
                    waid_m = re.search(r'waid=(\d{7,15})', key_part, re.I)
                    if waid_m:
                        ph = clean_phone(waid_m.group(1))
                if ph not in STOP_PHONES and len(re.sub(r'\D', '', ph)) >= 7:
                    phones.append(ph)

        if not phones:
            continue

        fallback_name = os.path.splitext(os.path.basename(filename))[0]
        name = fn or n_field or org or fallback_name
        ctx_desc = ctx.get("desc", "")
        ctx_starred = bool(ctx.get("starred", False))
        extra_info = " ".join(x for x in [ctx_desc, title, org, note] if x and x != name).strip()
        master_counter = add_master(
            masters, master_counter, phones[0], name,
            extra_info if extra_info else name,
            "Контакт из чата (VCF)", starred=ctx_starred, overwrite=False, city=city
        )
    return master_counter


def parse_digest_lines(lines: list, masters: dict, master_counter: int, is_leader_msg: bool, city: str = "Гагра") -> int:
    i = 0
    while i < len(lines):
        line = lines[i]
        if any(line.startswith(p) for p in ["✅", "⭐", "•"]):
            is_starred = "⭐" in line
            ph_match = re.search(PHONE_PATTERN, line)
            info = line

            extra_addr = ""
            if not ph_match:
                j = i + 1
                while j < len(lines) and j <= i + 3:
                    nxt = lines[j]
                    if nxt.startswith("✅") or nxt.startswith("⭐") or nxt.startswith("•"):
                        break
                    if nxt.startswith("📍") and not re.search(PHONE_PATTERN, nxt):
                        extra_addr = nxt.replace("📍", "").strip()
                    else:
                        m = re.search(PHONE_PATTERN, nxt)
                        if m and not ph_match:
                            ph_match = m
                    j += 1

            if ph_match:
                phone = ph_match.group(0)
                for ch in ["✅", "⭐", "📍", "•", "📞"]:
                    info = info.replace(ch, "")
                info = info.replace(phone, "").strip(" ,-–—")

                sep_match = re.split(r'\s+[-–—]\s+', info, maxsplit=1)
                if len(sep_match) == 2:
                    name, service = sep_match[0], sep_match[1]
                elif "," in info:
                    parts = info.split(",", 1)
                    name, service = parts[0], parts[1]
                else:
                    name, service = info, info

                if extra_addr:
                    service = f"{service} ({extra_addr})"

                is_leader = "Владимир" in name or is_leader_msg
                master_counter = add_master(
                    masters, master_counter, phone, name, service,
                    f"Подборка чата ({city})", starred=is_starred, is_leader=is_leader, overwrite=True, city=city
                )
        i += 1
    return master_counter


def parse_chat_content(content: str, masters: dict, master_counter: int, city: str = "Гагра", vcf_context: dict = None) -> int:
    content = re.sub(r'[\u200e\u200f\u202a-\u202e\u202f\ufeff]', '', content)
    raw_messages = re.split(r'\n(?=\d{1,2}\.\d{1,2}\.\d{2,4})', content)

    digest_markers = [
        "полезные контакты", "новые мастера за неделю",
        "новых полезных контактов", "новые контакты за неделю"
    ]
    request_stop_words = [
        "#ищу", "# ищу", "нужен ", "нужна ", "нужны ", "ищу ", "подскажите",
        "кто знает", "есть мастер", "есть кто", "требуется помощница",
        "как пользоваться чатом", "пример:", "опрос:", "правила чата",
        "покинул(-а)", "присоединился", "добавил(-а) контакт",
        "сообщения и звонки защищены", "не распространять его номер"
    ]

    last_vcf_by_sender = {}
    for msg in raw_messages:
        lines = [line.strip() for line in msg.split('\n') if line.strip()]
        if not lines:
            continue

        header_match = re.match(r'^\d{1,2}\.\d{1,2}\.\d{2,4},?\s+\d{1,2}:\d{2}\s*-\s*([^:]+):\s*(.*)$', lines[0])
        sender_raw = header_match.group(1).strip() if header_match else ""
        body_first = header_match.group(2) if header_match else lines[0]
        body_lines = [body_first] + lines[1:]
        body_text = "\n".join(body_lines).strip()
        body_lower = body_text.lower()

        # Отслеживаем прикреплённые .vcf-карточки и следующий комментарий того же отправителя
        if vcf_context is not None:
            vcf_m = re.search(r'([^\s<>:"/\\|?*][^<>:"/\\|?*]*?\.vcf)', body_text, re.I)
            if vcf_m:
                vcf_fname = os.path.basename(vcf_m.group(1).strip()).lower()
                last_vcf_by_sender[sender_raw] = vcf_fname
                vcf_context.setdefault(vcf_fname, {"desc": "", "starred": False})
                continue
            elif sender_raw and sender_raw in last_vcf_by_sender:
                prev_vcf = last_vcf_by_sender.pop(sender_raw)
                if len(body_text) >= 8 and not re.search(PHONE_PATTERN, body_text) and not any(sw in body_lower for sw in request_stop_words):
                    if any(w in body_lower for w in ["хороший мастер", "отличный мастер", "рекомендую", "работает у меня"]):
                        vcf_context[prev_vcf]["starred"] = True
                    elif not vcf_context[prev_vcf]["desc"]:
                        vcf_context[prev_vcf]["desc"] = body_text[:150]

        if any(dm in body_lower for dm in digest_markers):
            master_counter = parse_digest_lines(
                body_lines, masters, master_counter,
                is_leader_msg=("самым полезным участником" in body_lower),
                city=city
            )
            continue

        if any(sw in body_lower for sw in request_stop_words):
            continue

        has_offer_tag = bool(re.search(r'#\s*(?:услуг|рекомендую|еда|место|полезноеместо|барбершоп|фотограф|дизайнер)', body_lower))
        has_offer_phrase = any(p in body_lower for p in [
            "📍 место", "📍полезное место", "полезный контакт дня", "рекомендую",
            "занимаюсь", "выполняю", "предоставляю услуги", "принимаю заказы",
            "мастер по", "установка и", "ремонт ", "доставка посылок", "домашние полуфабрикаты"
        ])

        if not (has_offer_tag or has_offer_phrase):
            continue

        # Ищем телефон сначала в тексте сообщения, а если нет — в шапке отправителя (например, при #услуга)
        ph_match = re.search(PHONE_PATTERN, body_text)
        phone_from_sender = False
        if not ph_match and sender_raw:
            sender_ph = re.search(PHONE_PATTERN, sender_raw)
            if sender_ph:
                ph_match = sender_ph
                phone_from_sender = True

        if not ph_match:
            continue

        phone = ph_match.group(0)
        clean_body = re.sub(r'https?://\S+', '', body_text)
        clean_body = re.sub(PHONE_PATTERN, '', clean_body)
        clean_body = re.sub(r'#\S+', '', clean_body)
        clean_body = re.sub(r'<Сообщение изменено>', '', clean_body)
        clean_body = re.sub(r'<Без медиафайлов>', '', clean_body)
        clean_body = " ".join(clean_body.split()).strip()

        if len(clean_body) < 8:
            continue

        name = "Специалист"
        name_match = re.search(r'(?:меня зовут|мастер|имя:?)\s+([А-ЯЁ][а-яё]{2,15})', body_text, re.I)
        if name_match:
            name = name_match.group(1)
        elif phone_from_sender and sender_raw:
            # Пробуем вытащить имя из шапки, если оно там есть (убирая телефон и тильду)
            cand = re.sub(PHONE_PATTERN, '', sender_raw).strip(" ~,-–—")
            if len(cand) >= 2 and cand.lower() not in ["камфета", "рината", "админ"]:
                name = cand

        master_counter = add_master(
            masters, master_counter, phone, name, clean_body,
            "Участник чата", starred=("⭐" in body_text or "рекомендую" in body_lower),
            overwrite=False,
            city=city
        )
    return master_counter


def parse_all():
    masters = {}
    master_counter = 1

    zip_files = sorted(
        glob.glob("*.zip") + glob.glob("data/*.zip") + glob.glob("data/chats/*/*.zip"),
        key=os.path.getmtime
    )
    txt_files = sorted(
        glob.glob("data/chats/*/*.txt"),
        key=os.path.getmtime
    )
    vcf_payloads = []
    vcf_context = {}

    # 1. Сначала читаем все тексты чата (из _chat.txt, data/chats/<city>/*.txt и .zip)
    if os.path.exists("_chat.txt"):
        with open("_chat.txt", "r", encoding="utf-8", errors="ignore") as f:
            master_counter = parse_chat_content(f.read(), masters, master_counter, city="Гагра")

    for tpath in txt_files:
        city = detect_city_from_path(tpath)
        print(f"Обрабатываю текст чата [{city}]: {tpath}")
        try:
            with open(tpath, "r", encoding="utf-8", errors="ignore") as f:
                master_counter = parse_chat_content(f.read(), masters, master_counter, city=city, vcf_context=vcf_context)
        except Exception as e:
            print(f"Ошибка чтения файла {tpath}: {e}")

    for zpath in zip_files:
        city = detect_city_from_path(zpath)
        print(f"Обрабатываю архив [{city}]: {zpath}")
        try:
            with zipfile.ZipFile(zpath, "r") as zf:
                for info in zf.infolist():
                    if info.is_dir():
                        continue
                    fname_lower = info.filename.lower()
                    if fname_lower.endswith(".txt"):
                        raw_txt = zf.read(info).decode("utf-8", errors="ignore")
                        master_counter = parse_chat_content(raw_txt, masters, master_counter, city=city, vcf_context=vcf_context)
                    elif fname_lower.endswith(".vcf"):
                        raw_vcf = zf.read(info).decode("utf-8", errors="ignore")
                        vcf_payloads.append((info.filename, raw_vcf, city))
        except Exception as e:
            print(f"Ошибка чтения архива {zpath}: {e}")

    # 2. Добираем недостающие контакты из .vcf (сначала из архивов, потом из папок)
    before_vcf = len(masters)
    for fname, raw_vcf, city in vcf_payloads:
        master_counter = parse_vcf_content(raw_vcf, fname, masters, master_counter, city=city, vcf_context=vcf_context)

    for vpath in glob.glob("data/vcf/*.vcf") + glob.glob("data/chats/*/*.vcf") + glob.glob("*.vcf"):
        try:
            city = detect_city_from_path(vpath)
            with open(vpath, "r", encoding="utf-8", errors="ignore") as f:
                master_counter = parse_vcf_content(f.read(), vpath, masters, master_counter, city=city, vcf_context=vcf_context)
        except Exception:
            continue

    print(f"Из .vcf добавлено новых контактов: {len(masters) - before_vcf}")

    masters_list = list(masters.values())
    masters_list.sort(key=lambda x: not x.get("starred", False))

    os.makedirs("data", exist_ok=True)
    with open("data/masters.json", "w", encoding="utf-8") as out:
        json.dump(masters_list, out, ensure_ascii=False, indent=2)

    print(f"Готово! Очищено от спама и структурировано {len(masters_list)} специалистов.")


if __name__ == "__main__":
    parse_all()
