import asyncio
import json
import logging
import os
import re
import time
from aiohttp import web, ClientSession, FormData, ClientTimeout

from github_uploader import (
    normalize_repo,
    get_file_from_github,
    list_repo_files,
    commit_file_to_github,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("gsvoi-bot")

BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "").strip()
GITHUB_REPO = normalize_repo(os.environ.get("GITHUB_REPO", "jora71441-design/Gagra_svoi"))
GITHUB_BRANCH = os.environ.get("GITHUB_BRANCH", "main").strip() or "main"
RENDER_DEPLOY_HOOK = os.environ.get("RENDER_DEPLOY_HOOK", "").strip()
PORT = int(os.environ.get("PORT", "10000"))
STARTED_AT = time.time()

RENT_CHANNEL = os.environ.get("RENT_CHANNEL", "@arenda_abkhazia_svoi").strip()
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://yzbochrahmuhvryinajr.supabase.co").strip()
SUPABASE_ANON_KEY = os.environ.get(
    "SUPABASE_ANON_KEY",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6Ym9jaHJhaG11aHZyeWluYWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyNzYyODcsImV4cCI6MjEwODg1MjI4N30.dTjerKbrcLuTEr5xPKXkR43Df4ECaGA-ztCrGD_SO-A",
).strip()
ADMIN_PIN = os.environ.get("ADMIN_PIN", "").strip()

ADMIN_IDS = {
    int(x.strip())
    for x in os.environ.get("ADMIN_IDS", "303365656").split(",")
    if x.strip().isdigit()
}

KNOWN_SHORTCUTS = {
    "app.js": "js/app.js",
    "parser.py": "scripts/parser.py",
    "parse_jobs.py": "scripts/parse_jobs.py",
    "parse_rent_tg.py": "scripts/parse_rent_tg.py",
    "parse.yml": ".github/workflows/parse.yml",
    "update_rent.yml": ".github/workflows/update_rent.yml",
    "masters.json": "data/masters.json",
    "rent.json": "data/rent.json",
    "helps_chat.txt": "data/helps_chat.txt",
}

SERVER_FILES = {"bot.py", "github_uploader.py", "requirements.txt"}
PROTECTED_FILES = {"_chat.txt"}


def tg_url(method: str) -> str:
    return f"https://api.telegram.org/bot{BOT_TOKEN}/{method}"


def format_uptime() -> str:
    elapsed = int(time.time() - STARTED_AT)
    hours, rem = divmod(elapsed, 3600)
    minutes, seconds = divmod(rem, 60)
    if hours > 0:
        return f"{hours}ч {minutes}м {seconds}с"
    if minutes > 0:
        return f"{minutes}м {seconds}с"
    return f"{seconds}с"


def resolve_target_path(filename: str, caption: str):
    """Возвращает (target_path, commit_message, force_flag)."""
    raw_caption = (caption or "").strip()
    force_flag = False

    if raw_caption.lower().startswith("force:"):
        force_flag = True
        raw_caption = raw_caption[6:].strip()

    if not raw_caption:
        mapped = KNOWN_SHORTCUTS.get(filename, filename)
        return mapped, f"bot: update {mapped}", force_flag

    parts = raw_caption.split(maxsplit=1)
    first = parts[0].strip().lstrip("/")
    rest = parts[1].strip() if len(parts) > 1 else ""

    if "/" in first or "." in first:
        mapped = KNOWN_SHORTCUTS.get(first, first)
        msg = rest if rest else f"bot: update {mapped}"
        return mapped, msg, force_flag

    mapped = KNOWN_SHORTCUTS.get(filename, filename)
    return mapped, raw_caption, force_flag


async def trigger_render_deploy(session: ClientSession):
    if not RENDER_DEPLOY_HOOK:
        return False, "RENDER_DEPLOY_HOOK не задан в переменных окружения."
    try:
        async with session.post(RENDER_DEPLOY_HOOK) as resp:
            if resp.status in (200, 201, 202):
                return True, f"HTTP {resp.status}"
            body = await resp.text()
            return False, f"HTTP {resp.status}: {body[:120]}"
    except Exception as e:
        return False, str(e)


async def send_message(session: ClientSession, chat_id: int, text: str):
    payload = {
        "chat_id": chat_id,
        "text": text,
        "disable_web_page_preview": True,
    }
    async with session.post(tg_url("sendMessage"), json=payload) as resp:
        if resp.status != 200:
            logger.warning("sendMessage failed: %s %s", resp.status, await resp.text())


async def send_document(
    session: ClientSession,
    chat_id: int,
    file_bytes: bytes,
    filename: str,
    caption: str = "",
):
    form = FormData()
    form.add_field("chat_id", str(chat_id))
    form.add_field("document", file_bytes, filename=filename)
    if caption:
        form.add_field("caption", caption)
    async with session.post(tg_url("sendDocument"), data=form) as resp:
        if resp.status != 200:
            logger.warning("sendDocument failed: %s %s", resp.status, await resp.text())


async def download_tg_file(session: ClientSession, file_id: str):
    async with session.get(tg_url("getFile"), params={"file_id": file_id}) as resp:
        data = await resp.json(content_type=None)
        if not data.get("ok"):
            return None, "Не удалось получить путь к файлу в Telegram."
        file_path = data["result"]["file_path"]

    file_url = f"https://api.telegram.org/file/bot{BOT_TOKEN}/{file_path}"
    async with session.get(file_url) as fresp:
        if fresp.status != 200:
            return None, f"Ошибка скачивания файла из Telegram (HTTP {fresp.status})."
        return await fresp.read(), None


async def handle_message(session: ClientSession, message: dict):
    chat_id = message.get("chat", {}).get("id")
    user_id = message.get("from", {}).get("id")
    if not chat_id or not user_id:
        return

    if user_id not in ADMIN_IDS:
        await send_message(session, chat_id, "⛔ Доступ закрыт. Это служебный бот проекта «Город Своих».")
        return

    text = (message.get("text") or "").strip()
    document = message.get("document")

    # 1. Загрузка файла документом -> автокоммит в GitHub
    if document:
        if not GITHUB_TOKEN:
            await send_message(session, chat_id, "❌ Не задан GITHUB_TOKEN в переменных окружения Render.")
            return

        filename = document.get("file_name") or "file.txt"
        caption = message.get("caption") or ""
        target_path, commit_msg, force_flag = resolve_target_path(filename, caption)

        if target_path in PROTECTED_FILES and not force_flag:
            await send_message(
                session,
                chat_id,
                f"🛡 Файл {target_path} защищён от случайной перезаписи.\n"
                f"Если точно нужно обновить его, отправь с подписью: force: {target_path}",
            )
            return

        await send_message(session, chat_id, f"⏳ Принял {filename} → проверяю и коммичу в {target_path}...")
        content_bytes, err = await download_tg_file(session, document["file_id"])
        if err:
            await send_message(session, chat_id, f"❌ {err}")
            return

        # Проверка синтаксиса для Python-файлов
        if target_path.endswith(".py"):
            try:
                compile(content_bytes.decode("utf-8"), target_path, "exec")
            except SyntaxError as se:
                await send_message(
                    session,
                    chat_id,
                    f"❌ Синтаксическая ошибка в {target_path} (строка {se.lineno}):\n{se.msg}\nКоммит отменён.",
                )
                return
            except UnicodeDecodeError:
                await send_message(session, chat_id, "❌ Python-файл должен быть в кодировке UTF-8. Коммит отменён.")
                return

        short_sha, html_url, commit_err = await commit_file_to_github(
            session=session,
            repo=GITHUB_REPO,
            token=GITHUB_TOKEN,
            path=target_path,
            content_bytes=content_bytes,
            message=commit_msg,
            branch=GITHUB_BRANCH,
        )
        if commit_err:
            await send_message(session, chat_id, f"❌ Ошибка GitHub при коммите {target_path}:\n{commit_err}")
            return

        deploy_note = ""
        if target_path in SERVER_FILES and RENDER_DEPLOY_HOOK:
            ok, info = await trigger_render_deploy(session)
            deploy_note = f"\n🚀 Render Deploy Hook: {'запущен' if ok else 'ошибка'} ({info})"

        await send_message(
            session,
            chat_id,
            f"✅ Закоммичено в {GITHUB_REPO} ({GITHUB_BRANCH})\n"
            f"📄 Файл: {target_path}\n"
            f"🔖 SHA: {short_sha}\n"
            f"💬 {commit_msg}\n"
            f"🔗 {html_url}{deploy_note}",
        )
        return

    # 2. Текстовые команды
    if text in ("/start", "/help"):
        await send_message(
            session,
            chat_id,
            "👋 Город Своих | DevOps-бот готов.\n\n"
            "Команды:\n"
            "• /get <путь> — скачать свежий файл из GitHub (например: /get js/app.js или /get admin.html)\n"
            "• /ls [папка] — список файлов в репозитории (например: /ls или /ls scripts)\n"
            "• /status — проверить подключение к репозиторию\n"
            "• /health — проверить, что бот в сети и сколько работает\n"
            "• /deploy — принудительно запустить пересборку бота на Render\n\n"
            "Автокоммит:\n"
            "• Просто отправь файл документом.\n"
            "• Для app.js, parser.py, parse_jobs.py, parse_rent_tg.py, admin.html, index.html путь подставится сам.\n"
            "• Для остальных файлов укажи путь в подписи (например: js/app.js правка топа).",
        )
        return

    if text in ("/health", "/ping"):
        hook_state = "подключён" if RENDER_DEPLOY_HOOK else "не задан"
        await send_message(
            session,
            chat_id,
            f"💚 Бот в строю!\n"
            f"📦 Репозиторий: {GITHUB_REPO} ({GITHUB_BRANCH})\n"
            f"🚀 Deploy Hook: {hook_state}\n"
            f"⏱ Аптайм: {format_uptime()}",
        )
        return

    if text == "/deploy":
        ok, info = await trigger_render_deploy(session)
        if ok:
            await send_message(session, chat_id, f"🚀 Render Deploy Hook запущен ({info}). Бот перезапустится через ~30–60с.")
        else:
            await send_message(session, chat_id, f"❌ Не удалось запустить деплой: {info}")
        return

    if text == "/status":
        items, err = await list_repo_files(session, GITHUB_REPO, GITHUB_TOKEN, "", GITHUB_BRANCH)
        if err:
            await send_message(session, chat_id, f"⚠️ Репозиторий {GITHUB_REPO} ({GITHUB_BRANCH})\nОшибка доступа: {err}")
        else:
            await send_message(
                session,
                chat_id,
                f"✅ Подключение к {GITHUB_REPO} ({GITHUB_BRANCH}) работает.\n"
                f"Элементов в корне: {len(items)}",
            )
        return

    if text.startswith("/ls"):
        parts = text.split(maxsplit=1)
        folder = parts[1].strip().strip("/") if len(parts) > 1 else ""
        items, err = await list_repo_files(session, GITHUB_REPO, GITHUB_TOKEN, folder, GITHUB_BRANCH)
        if err:
            await send_message(session, chat_id, f"❌ Не удалось открыть «{folder or '/'}»: {err}")
            return
        lines = [f"📁 {folder or '/'}:"]
        for it in items:
            icon = "📂" if it.get("type") == "dir" else "📄"
            lines.append(f"{icon} {it.get('path')}")
        await send_message(session, chat_id, "\n".join(lines))
        return

    if text.startswith("/get"):
        parts = text.split(maxsplit=1)
        if len(parts) < 2 or not parts[1].strip():
            await send_message(session, chat_id, "Укажи файл, например:\n/get js/app.js\n/get admin.html\n/get scripts/parse_jobs.py")
            return
        raw_path = parts[1].strip().lstrip("/")
        target_path = KNOWN_SHORTCUTS.get(raw_path, raw_path)

        content_bytes, sha, err = await get_file_from_github(
            session, GITHUB_REPO, GITHUB_TOKEN, target_path, GITHUB_BRANCH
        )
        if err:
            await send_message(session, chat_id, f"❌ Не удалось получить {target_path}: {err}")
            return

        filename = target_path.split("/")[-1]
        await send_document(
            session,
            chat_id,
            content_bytes,
            filename=filename,
            caption=f"📄 {target_path} (SHA: {(sha or '')[:7]})",
        )
        return

    await send_message(session, chat_id, "Не понял команду. Напиши /help или пришли файл для автокоммита.")


async def polling_loop(app: web.Application):
    if not BOT_TOKEN:
        logger.error("TELEGRAM_BOT_TOKEN is empty! Polling stopped.")
        return

    timeout = ClientTimeout(total=65)
    async with ClientSession(timeout=timeout) as session:
        # Сбрасываем возможный старый webhook
        try:
            async with session.post(tg_url("deleteWebhook"), json={"drop_pending_updates": False}) as resp:
                logger.info("deleteWebhook status: %s", resp.status)
        except Exception as e:
            logger.warning("deleteWebhook error: %s", e)

        offset = 0
        logger.info("Polling started for repo %s (%s)", GITHUB_REPO, GITHUB_BRANCH)

        while True:
            try:
                params = {"timeout": 30, "offset": offset}
                async with session.get(tg_url("getUpdates"), params=params) as resp:
                    if resp.status == 409:
                        logger.warning("409 Conflict (другой экземпляр ещё завершается), ждём 5с...")
                        await asyncio.sleep(5)
                        continue
                    data = await resp.json(content_type=None)

                if not data.get("ok"):
                    logger.warning("getUpdates error: %s", data)
                    await asyncio.sleep(3)
                    continue

                for update in data.get("result", []):
                    offset = update["update_id"] + 1
                    msg = update.get("message")
                    if msg:
                        try:
                            await handle_message(session, msg)
                        except Exception as handler_err:
                            logger.exception("Error handling message: %s", handler_err)
            except asyncio.CancelledError:
                logger.info("Polling loop cancelled.")
                break
            except Exception as loop_err:
                logger.exception("Polling loop error: %s", loop_err)
                await asyncio.sleep(5)


CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
}


async def options_handler(request):
    return web.Response(status=204, headers=CORS_HEADERS)


async def publish_rent_to_channel(payload: dict):
    """Публикует одобренное объявление аренды в TG-канал и сохраняет tg_link в Supabase."""
    if not BOT_TOKEN:
        return False, "TELEGRAM_BOT_TOKEN не задан", None

    rent_id = payload.get("rent_id")
    title = (payload.get("title") or "Аренда жилья").strip()
    price = (payload.get("price") or "По договорённости").strip()
    city = (payload.get("city") or "Гагра").strip()
    district = (payload.get("district") or "").strip()
    desc = (payload.get("desc") or "").strip()
    phone = (payload.get("phone") or "").strip()
    raw_photos = payload.get("photos") or []
    photos = [p for p in raw_photos if isinstance(p, str) and p.startswith("http")][:5]

    city_tag = re.sub(r"[^a-zA-Zа-яА-ЯёЁ0-9]+", "", city)
    price_text = price if ("₽" in price or "руб" in price.lower()) else f"{price} ₽ / мес"
    loc_line = city
    if district and district.lower() != city.lower():
        loc_line = f"{city}, {district}"

    lines = [f"🏠 {title} #{city_tag}" if city_tag else f"🏠 {title}", ""]
    lines.append(f"📍 Локация: {loc_line}")
    lines.append(f"💰 Цена: {price_text}")
    if desc:
        lines.append(f"📝 {desc}")
    if phone:
        lines.append(f"📞 Связь: {phone}")
    lines.append("")
    lines.append("🌐 Все объекты: gorod-svoih.ru/#rent")

    post_text = "\n".join(lines)
    caption = post_text[:1020]

    timeout = ClientTimeout(total=30)
    async with ClientSession(timeout=timeout) as session:
        msg_id = None

        if len(photos) == 1:
            async with session.post(
                tg_url("sendPhoto"),
                json={"chat_id": RENT_CHANNEL, "photo": photos[0], "caption": caption},
            ) as resp:
                data = await resp.json(content_type=None)
                if data.get("ok"):
                    msg_id = data["result"]["message_id"]
                else:
                    logger.warning("sendPhoto failed, fallback to sendMessage: %s", data)

        elif len(photos) >= 2:
            media = []
            for idx, url in enumerate(photos):
                item = {"type": "photo", "media": url}
                if idx == 0:
                    item["caption"] = caption
                media.append(item)
            async with session.post(
                tg_url("sendMediaGroup"),
                json={"chat_id": RENT_CHANNEL, "media": media},
            ) as resp:
                data = await resp.json(content_type=None)
                if data.get("ok") and data.get("result"):
                    msg_id = data["result"][0]["message_id"]
                else:
                    logger.warning("sendMediaGroup failed, fallback to sendMessage: %s", data)

        if msg_id is None:
            async with session.post(
                tg_url("sendMessage"),
                json={
                    "chat_id": RENT_CHANNEL,
                    "text": post_text[:4000],
                    "disable_web_page_preview": True,
                },
            ) as resp:
                data = await resp.json(content_type=None)
                if not data.get("ok"):
                    return False, data.get("description", "Ошибка Telegram API"), None
                msg_id = data["result"]["message_id"]

        channel_clean = RENT_CHANNEL.lstrip("@")
        tg_link = f"https://t.me/{channel_clean}/{msg_id}"

        # Сохраняем tg_link обратно в Supabase, чтобы парсер не создал дубль
        if rent_id:
            try:
                async with session.patch(
                    f"{SUPABASE_URL}/rest/v1/rent?id=eq.{rent_id}",
                    headers={
                        "apikey": SUPABASE_ANON_KEY,
                        "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
                        "Content-Type": "application/json",
                        "Prefer": "return=minimal",
                    },
                    json={"tg_link": tg_link},
                ) as sb_resp:
                    if sb_resp.status not in (200, 204):
                        logger.warning("Failed to patch tg_link in Supabase: %s", await sb_resp.text())
            except Exception as sb_err:
                logger.warning("Supabase patch tg_link error: %s", sb_err)

        return True, "OK", tg_link


async def api_publish_rent_handler(request):
    try:
        payload = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "Invalid JSON"}, status=400, headers=CORS_HEADERS)

    pin = str(payload.get("pin") or "").strip()
    if ADMIN_PIN and pin != ADMIN_PIN:
        return web.json_response({"ok": False, "error": "Неверный PIN"}, status=403, headers=CORS_HEADERS)
    if not ADMIN_PIN and not pin:
        return web.json_response({"ok": False, "error": "PIN обязателен"}, status=403, headers=CORS_HEADERS)

    ok, info, tg_link = await publish_rent_to_channel(payload)
    if not ok:
        return web.json_response({"ok": False, "error": info}, status=500, headers=CORS_HEADERS)

    return web.json_response({"ok": True, "tg_link": tg_link}, headers=CORS_HEADERS)


async def health_handler(request):
    return web.Response(text=f"OK | gsvoi-admin-bot | {GITHUB_REPO} | uptime {format_uptime()}", headers=CORS_HEADERS)


async def on_startup(app: web.Application):
    app["polling_task"] = asyncio.create_task(polling_loop(app))


async def on_cleanup(app: web.Application):
    task = app.get("polling_task")
    if task:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


def main():
    app = web.Application()
    app.router.add_get("/", health_handler)
    app.router.add_get("/health", health_handler)
    app.router.add_route("OPTIONS", "/api/publish-rent", options_handler)
    app.router.add_post("/api/publish-rent", api_publish_rent_handler)
    app.on_startup.append(on_startup)
    app.on_cleanup.append(on_cleanup)
    web.run_app(app, host="0.0.0.0", port=PORT)


if __name__ == "__main__":
    main()
