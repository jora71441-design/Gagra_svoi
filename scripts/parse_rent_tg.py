import urllib.request
import urllib.error
import re
import html
import json
import os
import time

URL = "https://t.me/s/arenda_abkhazia_svoi"
SUPABASE_URL = "https://yzbochrahmuhvryinajr.supabase.co"
SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6Ym9jaHJhaG11aHZyeWluYWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyNzYyODcsImV4cCI6MjEwODg1MjI4N30.dTjerKbrcLuTEr5xPKXkR43Df4ECaGA-ztCrGD_SO-A"

def fetch_page(url):
    req = urllib.request.Request(
        url,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode('utf-8')

def fetch_all_html(max_pages=10):
    """Листает историю канала назад через ?before=..., собирая все посты в хронологическом порядке."""
    pages = []
    current_url = URL
    visited_before = set()

    for _ in range(max_pages):
        page_html = fetch_page(current_url)
        pages.insert(0, page_html)

        before_match = re.search(r'href="/s/[^"?]+\?before=(\d+)"', page_html)
        if not before_match:
            break

        before_id = before_match.group(1)
        if before_id in visited_before or int(before_id) <= 1:
            break

        visited_before.add(before_id)
        current_url = f"{URL}?before={before_id}"
        time.sleep(0.5)

    return "\n".join(pages)

def download_photos(urls, post_link):
    os.makedirs("data/rent_img", exist_ok=True)
    post_id = post_link.rstrip("/").split("/")[-1]
    if not post_id.isdigit():
        post_id = str(abs(hash(post_link)) % 1000000)

    local_paths = []
    for idx, url in enumerate(urls):
        filepath = f"data/rent_img/{post_id}_{idx}.jpg"
        if os.path.exists(filepath) and os.path.getsize(filepath) > 0:
            local_paths.append(filepath)
            continue
        try:
            req = urllib.request.Request(
                url,
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                img_data = resp.read()
                if img_data:
                    with open(filepath, "wb") as f:
                        f.write(img_data)
                    local_paths.append(filepath)
        except Exception as e:
            print(f"Не удалось скачать {url}: {e}")
    return local_paths

def parse_posts(raw_html):
    message_blocks = re.findall(r'<div class="tgme_widget_message_wrap.*?(?=<div class="tgme_widget_message_wrap|\Z)', raw_html, re.S)
    items = []
    seen_links = set()

    for block in message_blocks:
        link_match = re.search(r'class="tgme_widget_message_date"\s+href="([^"]+)"', block)
        post_link = link_match.group(1) if link_match else "https://t.me/arenda_abkhazia_svoi"

        if post_link in seen_links:
            continue
        seen_links.add(post_link)

        text_match = re.search(r'<div class="tgme_widget_message_text[^>]*>(.*?)</div>', block, re.S)
        if not text_match:
            continue

        raw_text = text_match.group(1)
        clean_text = html.unescape(re.sub(r'<br\s*/?>', '\n', raw_text))
        clean_text = re.sub(r'<[^>]+>', '', clean_text).strip()
        if not clean_text or len(clean_text) < 25:
            continue

        text_lower = clean_text.lower()

        # Фильтр соискателей, статей, юмора и админских постов
        stop_words = [
            "пятничное настроение", "посмеяться", "юмор", "мем", "анекдот",
            "если вы ищете жильё", "если вы ищите жилье", "пишите мне в личку",
            "помогу с оформлением", "правила канала", "подписывайтесь",
            "ищут жильё", "ищут жилье", "ищу жильё", "ищу жилье",
            "#ищужилье", "#ищужильё", "бюджет:", "сниму ", "снимем ",
            "почему сдавать", "полезно знать", "советы арендодателям",
            "кодовую фразу", "подарки для своих", "🎁 для вас", "скидка на",
            "назовите кодовую", "город своих дарит"
        ]
        if any(sw in text_lower for sw in stop_words):
            continue

        listing_markers = [
            "сдаёт", "сдает", "сдаю", "аренд", "квартир", "студи",
            "комнат", "коттедж", "таунхаус", "номер", "этаж", "домик"
        ]
        if not any(m in text_lower for m in listing_markers):
            continue

        all_bgs = re.findall(r"background-image:url\('([^']+)'\)", block)
        # Отсекаем эмодзи Telegram и аватарки, оставляем только реальные фотографии
        photo_urls = [
            u for u in all_bgs
            if 'emoji' not in u.lower()
            and 'userpic' not in u.lower()
            and 'avatar' not in u.lower()
        ]
        unique_urls = list(dict.fromkeys(photo_urls))[:5]
        photos = download_photos(unique_urls, post_link)

        price_match = re.search(r'(\d[\d\s]{2,}\d|\d{2,})\s*(?:₽|руб|тыс|\.000)', clean_text, re.I)
        price = price_match.group(0).strip() if price_match else "Цена по запросу"
        if "₽" not in price and "руб" not in price and price != "Цена по запросу":
            price += " ₽ / мес"

        # Город
        city = "Гагра"
        city_variants = {
            "Цандрипш": ["цандрипш", "цандрыпш", "гантиади"],
            "Пицунда": ["пицунд", "литфонд", "рыбзавод", "лдзаа"],
            "Гудаута": ["гудаут", "бамбора"],
            "Новый Афон": ["новый афон", "афон"],
            "Сухум": ["сухум", "синоп", "турбаза", "маяк", "келасур"],
            "Очамчыра": ["очамчыр", "очамчир"],
            "Ткуарчал": ["ткуарчал", "ткварчел"],
            "Гал": ["гал ", "гал,", "гал.", "г. гал", " гал"]
        }
        for target_city, patterns in city_variants.items():
            if any(p in text_lower for p in patterns):
                city = target_city
                break

        # Район
        district = "Центр"
        for d in ["Кемпинг", "Новая Гагра", "Старая Гагра", "Павильон", "Абаата", "Рынок", "Ущелье", "Маяк"]:
            if d.lower() in text_lower:
                district = d
                break

        # Категория: Квартира vs Дом
        is_house = bool(re.search(r'\b(?:домик\w*|коттедж\w*|таунхаус\w*|частн\w+\s+дом\w*|отдельн\w+\s+дом\w*|этаж\s+(?:в\s+)?доме?|дача|дачн\w*|дом\s+под\s+ключ|сда[её]тся\s+(?:отдельный\s+)?дом\w*)\b', text_lower))
        is_flat = bool(re.search(r'\b(?:квартир\w*|студи\w*|\d+[- ]*к\b|\d+[- ]*комн\w*|апартамент\w*)', text_lower))

        category = "house" if (is_house and not is_flat) else "flat"

        # Срок аренды: гибкое распознавание сезонности (до/по май, июнь, зима)
        season_patterns = [
            r'(?:до|по)\s*(?:\d{1,2}\s*)?(?:мая|мае|июн|лета)',
            r'по\s*май',
            r'до\s*май',
            r'на\s*зим',
            r'зимовк',
            r'помесячн',
            r'на\s*\d+\s*мес',
            r'\(сезон\)'
        ]
        is_season = any(re.search(p, text_lower) for p in season_patterns)

        # Приоритет: если есть ограничение «до/по май/июнь», это сезонная аренда
        if is_season:
            period = "season"
            badge = "⏳ До лета"
        else:
            period = "year"
            badge = "🔒 На год+"

        lines = [l.strip() for l in clean_text.split('\n') if l.strip()]
        title = lines[0][:50] if lines else "Аренда жилья"

        items.append({
            "title": title,
            "price": price,
            "city": city,
            "district": district,
            "category": category,
            "period": period,
            "type": category,
            "badge": badge,
            "desc": clean_text[:250] + "..." if len(clean_text) > 250 else clean_text,
            "photos": photos,
            "status": "Свободно к заселению",
            "tg_link": post_link,
            "is_approved": False,
            "is_active": True
        })

    items.reverse()
    return items

SEEN_LINKS_FILE = "data/rent_seen_links.json"
SEEN_FINGERPRINTS_FILE = "data/rent_seen_fingerprints.json"


def normalize_tg_link(link):
    if not link:
        return ""
    return link.split("?")[0].rstrip("/").strip()


def make_fingerprint(item):
    """Создаёт текстовый отпечаток объявления (защита от повторной публикации той же квартиры новым постом)."""
    raw = f"{item.get('title', '')} {item.get('price', '')} {item.get('desc', '')[:120]}".lower()
    cleaned = re.sub(r'[^a-zа-яё0-9]+', '', raw)
    return cleaned[:100]


def load_seen_links():
    """Собирает все ранее обработанные ссылки и отпечатки из локальных файлов."""
    seen = set()
    fps = set()

    if os.path.exists(SEEN_LINKS_FILE):
        try:
            with open(SEEN_LINKS_FILE, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                if isinstance(loaded, list):
                    seen.update(normalize_tg_link(x) for x in loaded if x)
        except Exception as e:
            print(f"Не удалось прочитать {SEEN_LINKS_FILE}: {e}")

    if os.path.exists(SEEN_FINGERPRINTS_FILE):
        try:
            with open(SEEN_FINGERPRINTS_FILE, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                if isinstance(loaded, list):
                    fps.update(x for x in loaded if x)
        except Exception as e:
            print(f"Не удалось прочитать {SEEN_FINGERPRINTS_FILE}: {e}")

    if os.path.exists("data/rent.json"):
        try:
            with open("data/rent.json", "r", encoding="utf-8") as f:
                prev_items = json.load(f)
                if isinstance(prev_items, list):
                    for it in prev_items:
                        link = normalize_tg_link(it.get("tg_link"))
                        if link:
                            seen.add(link)
                        fp = make_fingerprint(it)
                        if fp:
                            fps.add(fp)
        except Exception as e:
            print(f"Не удалось прочитать предыдущий data/rent.json: {e}")

    return seen, fps


def save_seen_data(seen_set, fp_set):
    with open(SEEN_LINKS_FILE, "w", encoding="utf-8") as f:
        json.dump(sorted(seen_set), f, ensure_ascii=False, indent=2)
    with open(SEEN_FINGERPRINTS_FILE, "w", encoding="utf-8") as f:
        json.dump(sorted(fp_set), f, ensure_ascii=False, indent=2)


def fetch_existing_supabase_links():
    """Загружает все tg_link, которые уже есть в таблице rent (одобренные, на модерации, снятые)."""
    url = f"{SUPABASE_URL}/rest/v1/rent?select=tg_link&tg_link=not.is.null"
    req = urllib.request.Request(
        url,
        headers={
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': f'Bearer {SUPABASE_ANON_KEY}'
        }
    )
    existing = set()
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            rows = json.loads(resp.read().decode('utf-8'))
            for row in rows:
                link = normalize_tg_link(row.get("tg_link"))
                if link:
                    existing.add(link)
    except Exception as e:
        print(f"Не удалось получить существующие tg_link из Supabase: {e}")
    return existing


def sync_to_supabase(items):
    if not items:
        print("Новых объявлений для отправки в Supabase нет.")
        return

    url = f"{SUPABASE_URL}/rest/v1/rent?on_conflict=tg_link"
    data_bytes = json.dumps(items).encode('utf-8')

    req = urllib.request.Request(
        url,
        data=data_bytes,
        headers={
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': f'Bearer {SUPABASE_ANON_KEY}',
            'Content-Type': 'application/json',
            'Prefer': 'resolution=ignore-duplicates'
        },
        method='POST'
    )
    try:
        with urllib.request.urlopen(req) as resp:
            print(f"Успешно отправлено новых объявлений в Supabase: {len(items)}")
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode('utf-8')
        print(f"Ошибка Supabase HTTP {e.code}: {err_msg}")
        raise e
    except Exception as e:
        print(f"Сетевая ошибка: {e}")
        raise e


def main():
    os.makedirs("data", exist_ok=True)

    # 1. Загружаем все уже известные ссылки и отпечатки (из локальной истории и из Supabase)
    seen_links, seen_fps = load_seen_links()
    existing_db_links = fetch_existing_supabase_links()
    known_links = seen_links | existing_db_links
    print(f"Известно ссылок: локально={len(seen_links)}, в Supabase={len(existing_db_links)}, отпечатков={len(seen_fps)}")

    html_data = fetch_all_html(max_pages=10)
    data = parse_posts(html_data)

    # 2. Запись в локальный json (как резервная копия)
    for idx, item in enumerate(data, 1):
        item["id"] = idx
    with open("data/rent.json", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    # 3. Отбираем ТОЛЬКО новые объявления (проверка и по ссылке, и по отпечатку текста)
    db_items = []
    for it in data:
        norm_link = normalize_tg_link(it.get("tg_link"))
        fp = make_fingerprint(it)

        if not norm_link or norm_link in known_links or (fp and fp in seen_fps):
            continue

        db_items.append({
            "title": it["title"],
            "price": it["price"],
            "city": it["city"],
            "district": it["district"],
            "category": it["category"],
            "period": it["period"],
            "desc": it["desc"],
            "photos": it["photos"],
            "tg_link": norm_link,
            "is_approved": False,
            "is_active": True
        })
        known_links.add(norm_link)
        seen_links.add(norm_link)
        if fp:
            seen_fps.add(fp)

    sync_to_supabase(db_items)

    # 4. Сохраняем полный реестр обработанных ссылок и отпечатков (включая отклонённые и снятые)
    for it in data:
        norm_link = normalize_tg_link(it.get("tg_link"))
        fp = make_fingerprint(it)
        if norm_link:
            seen_links.add(norm_link)
        if fp:
            seen_fps.add(fp)
    save_seen_data(seen_links, seen_fps)

    print(f"Готово! Всего спарсено: {len(data)}, новых отправлено на модерацию: {len(db_items)}")

if __name__ == "__main__":
    main()
