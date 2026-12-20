import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import os
import time
import requests

TOOLS_JSON_PATH = "data/tools.json"
MAX_WORKERS = 15
TIMEOUT_SECONDS = 8
DEAD_STATUS_CODES = {404, 410}
RETRY_STATUS_CODES = {500, 502, 503, 504, 520, 521, 522, 523, 524}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def check_url(tool: dict) -> tuple[dict, bool, str]:
    """
    Returns (tool, is_alive, reason).
    Treats 404/410 as dead, and 5xx/connection failures as dead only after retry.
    Preserves 401/403/429/999 (bot protection or auth walls on live sites).
    """
    url = (tool.get("url") or "").strip()
    if not url.startswith(("http://", "https://")):
        return tool, False, "invalid-url"

    last_reason = "unknown"
    for attempt in range(2):
        try:
            with requests.get(
                url,
                headers=HEADERS,
                timeout=TIMEOUT_SECONDS,
                allow_redirects=True,
                stream=True,
            ) as resp:
                code = resp.status_code
                if code in DEAD_STATUS_CODES:
                    last_reason = f"HTTP {code}"
                    # Retry once in case of transient edge glitch
                    if attempt == 0:
                        time.sleep(1.0)
                        continue
                    return tool, False, last_reason

                if code in RETRY_STATUS_CODES or code >= 500:
                    last_reason = f"HTTP {code}"
                    if attempt == 0:
                        time.sleep(1.5)
                        continue
                    return tool, False, last_reason

                # 2xx, 3xx, 401, 403, 405, 429, 999 -> site is alive
                return tool, True, f"HTTP {code}"

        except requests.RequestException as exc:
            last_reason = type(exc).__name__
            if attempt == 0:
                time.sleep(1.5)
                continue
            return tool, False, last_reason

    return tool, False, last_reason


def main():
    parser = argparse.ArgumentParser(description="Prune dead links from data/tools.json")
    parser.add_argument("--dry-run", action="store_true", help="Report dead links without modifying tools.json")
    parser.add_argument("--force", action="store_true", help="Write changes even if >50%% of links appear dead")
    parser.add_argument("--file", default=TOOLS_JSON_PATH, help="Path to tools.json")
    args = parser.parse_args()

    if not os.path.exists(args.file):
        print(f"File not found: {args.file}")
        return

    with open(args.file, "r", encoding="utf-8") as f:
        tools = json.load(f)

    print(f"Checking {len(tools)} URLs in {args.file}...")

    alive_tools = []
    dead_tools = []

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = {executor.submit(check_url, tool): idx for idx, tool in enumerate(tools)}
        results = [None] * len(tools)
        for future in as_completed(futures):
            idx = futures[future]
            results[idx] = future.result()

    for tool, is_alive, reason in results:
        if is_alive:
            alive_tools.append(tool)
        else:
            dead_tools.append((tool, reason))

    print(f"Alive: {len(alive_tools)} | Dead: {len(dead_tools)}")
    for tool, reason in dead_tools:
        print(f"  [DEAD] ({reason}) {tool.get('nombre')} -> {tool.get('url')}")

    if dead_tools and not args.dry_run:
        if len(alive_tools) == 0 or (len(dead_tools) > len(tools) * 0.5 and not args.force):
            print("Aborting write: too many links failed (possible network issue). Use --force to override.")
            return
        with open(args.file, "w", encoding="utf-8") as f:
            json.dump(alive_tools, f, indent=2, ensure_ascii=False)
        print(f"Updated {args.file}: removed {len(dead_tools)} dead entries.")
    elif args.dry_run:
        print("Dry run complete; no changes written.")
    else:
        print("No dead links found.")


if __name__ == "__main__":
    main()
