import base64
from urllib.parse import quote
import aiohttp


def normalize_repo(repo_raw: str) -> str:
    repo = (repo_raw or "").strip()
    for prefix in ("https://github.com/", "http://github.com/", "github.com/"):
        if repo.startswith(prefix):
            repo = repo[len(prefix):]
    if repo.endswith(".git"):
        repo = repo[:-4]
    return repo.strip("/")


def _headers(token: str) -> dict:
    return {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "gsvoi-admin-bot",
    }


def _encode_path(path: str) -> str:
    clean = path.strip().lstrip("/")
    return "/".join(quote(part, safe="") for part in clean.split("/") if part)


async def get_file_from_github(
    session: aiohttp.ClientSession,
    repo: str,
    token: str,
    path: str,
    branch: str = "main",
):
    repo_clean = normalize_repo(repo)
    encoded_path = _encode_path(path)
    url = f"https://api.github.com/repos/{repo_clean}/contents/{encoded_path}?ref={branch}"

    async with session.get(url, headers=_headers(token)) as resp:
        data = await resp.json(content_type=None)
        if resp.status != 200:
            msg = data.get("message", f"HTTP {resp.status}") if isinstance(data, dict) else f"HTTP {resp.status}"
            return None, None, msg

        if isinstance(data, list):
            return None, None, "Это папка, а не файл. Используй /ls для просмотра."

        if data.get("encoding") == "base64" and data.get("content"):
            content_bytes = base64.b64decode(data["content"])
            return content_bytes, data.get("sha"), None

        download_url = data.get("download_url")
        if download_url:
            async with session.get(download_url, headers=_headers(token)) as raw_resp:
                if raw_resp.status == 200:
                    return await raw_resp.read(), data.get("sha"), None

        return None, None, "Не удалось декодировать содержимое файла."


async def list_repo_files(
    session: aiohttp.ClientSession,
    repo: str,
    token: str,
    path: str = "",
    branch: str = "main",
):
    repo_clean = normalize_repo(repo)
    encoded_path = _encode_path(path)
    suffix = f"/{encoded_path}" if encoded_path else ""
    url = f"https://api.github.com/repos/{repo_clean}/contents{suffix}?ref={branch}"

    async with session.get(url, headers=_headers(token)) as resp:
        data = await resp.json(content_type=None)
        if resp.status != 200:
            msg = data.get("message", f"HTTP {resp.status}") if isinstance(data, dict) else f"HTTP {resp.status}"
            return None, msg
        if not isinstance(data, list):
            return None, "Указан файл, а не папка."
        items = sorted(data, key=lambda x: (x.get("type") != "dir", x.get("name", "").lower()))
        return items, None


async def commit_file_to_github(
    session: aiohttp.ClientSession,
    repo: str,
    token: str,
    path: str,
    content_bytes: bytes,
    message: str,
    branch: str = "main",
):
    repo_clean = normalize_repo(repo)
    encoded_path = _encode_path(path)
    url = f"https://api.github.com/repos/{repo_clean}/contents/{encoded_path}"

    existing_sha = None
    async with session.get(f"{url}?ref={branch}", headers=_headers(token)) as get_resp:
        if get_resp.status == 200:
            existing_data = await get_resp.json(content_type=None)
            if isinstance(existing_data, dict):
                existing_sha = existing_data.get("sha")

    payload = {
        "message": message,
        "content": base64.b64encode(content_bytes).decode("ascii"),
        "branch": branch,
    }
    if existing_sha:
        payload["sha"] = existing_sha

    async with session.put(url, headers=_headers(token), json=payload) as put_resp:
        data = await put_resp.json(content_type=None)
        if put_resp.status not in (200, 201):
            msg = data.get("message", f"HTTP {put_resp.status}") if isinstance(data, dict) else f"HTTP {put_resp.status}"
            return None, None, msg

        commit_info = data.get("commit", {}) if isinstance(data, dict) else {}
        short_sha = (commit_info.get("sha") or "")[:7]
        html_url = commit_info.get("html_url") or f"https://github.com/{repo_clean}/blob/{branch}/{encoded_path}"
        return short_sha, html_url, None
