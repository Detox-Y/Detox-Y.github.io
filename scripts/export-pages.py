"""Export visitor pages from the live Sites archive.

Run with Python 3 and lxml: python scripts/export-pages.py /path/to/output
Use a new or empty output directory and enter the Sites service token.
Set SITES_PAGES_READ_TOKEN and pass --sync to check for a new revision in CI.
"""

import argparse
from collections import deque
from copy import deepcopy
from getpass import getpass
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import (
    HTTPRedirectHandler,
    Request,
    build_opener,
)

from lxml import html


SITES_URL = "https://ey-works-archive.livelycarat512.chatgpt.site"
PAGES_URL = "https://detox-y.github.io"
PAGES_LIMIT = 1_000_000_000
REVISION_FILE = "pages-revision.json"
EXPORT_FORMAT = 1
FRONT_PAGES = ("/", "/writing", "/gallery")
PUBLIC_PAGE = re.compile(
    r"/(?:|writing|gallery(?:/(?:photo|painting|other|preview/[a-z0-9-]+|work/[a-f0-9-]+))?"
    r"|posts/[a-zA-Z0-9_-]+(?:\.html|/chapters/[a-zA-Z0-9_-]+)?)"
)
IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, status, message, headers, location):
        return None


class PagesBudget:
    def __init__(self, limit=PAGES_LIMIT):
        self.limit = limit
        self.used = 0

    def check(self, size):
        if self.used + size > self.limit:
            raise ValueError(f"GitHub Pages export exceeds {self.limit:,} bytes. The release was not uploaded.")

    def add(self, size):
        self.check(size)
        self.used += size


def open_site(path, token):
    request = Request(
        SITES_URL + path,
        headers={"OAI-Sites-Authorization": "Bearer " + token},
    )
    return build_opener(NoRedirect).open(request, timeout=30)


def fetch(path, token):
    with open_site(path, token) as response:
        return response.read(), response.headers.get_content_type()


def write_output(destination, data, budget):
    budget.add(len(data))
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)


def archive_revision(token):
    data, mime = fetch("/api/pages-sync/revision", token)
    if mime != "application/json":
        raise ValueError("Sites did not return an archive revision.")
    value = json.loads(data)
    if not re.fullmatch(r"[0-9a-f]{64}", value.get("revision", "")):
        raise ValueError("Sites returned an invalid archive revision.")
    return value


def published_revision(revision):
    request = Request(
        PAGES_URL + "/" + REVISION_FILE + "?source=" + revision,
        headers={"Cache-Control": "no-cache"},
    )
    try:
        with build_opener(NoRedirect).open(request, timeout=15) as response:
            return json.load(response)
    except (HTTPError, URLError, TimeoutError, ValueError):
        return None


def pages_path(route):
    return route if route == "/" or route.endswith(".html") else route + "/"


def output_path(route):
    path = pages_path(route).lstrip("/")
    return path if route.endswith(".html") else path + "index.html"


def asset(path, token, destination, assets, budget):
    if path in assets:
        return assets[path]
    if not re.fullmatch(r"/[a-zA-Z0-9._/-]+", path) or ".." in path.split("/") or "//" in path:
        raise ValueError(f"Invalid Sites asset path {path}")
    with open_site(path, token) as response:
        mime = response.headers.get_content_type()
        local_path = path
        if path.startswith("/api/gallery/"):
            if mime not in IMAGE_TYPES:
                raise ValueError(f"Unexpected image type {mime} at {path}")
            local_path = "/gallery-assets/" + path.rsplit("/", 1)[1] + IMAGE_TYPES[mime]
        elif path.startswith("/_next/static/css/"):
            if mime != "text/css":
                raise ValueError(f"Expected CSS at {path}, got {mime}")
            local_path = "/assets/" + path.rsplit("/", 1)[1]
        elif not mime.startswith("image/"):
            raise ValueError(f"Unexpected asset type {mime} at {path}")

        content_length = response.headers.get("Content-Length")
        if content_length and content_length.isdecimal():
            budget.check(int(content_length))
        output = destination / local_path.lstrip("/")
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("xb") as public_file:
            while chunk := response.read(256 * 1024):
                budget.add(len(chunk))
                public_file.write(chunk)
    assets[path] = local_path
    return local_path


def visitor_links(body):
    routes = set()
    for link in body.xpath(".//a[@href]"):
        href = urlsplit(link.get("href"))
        if href.scheme in ("https", "http", "mailto"):
            continue
        if not href.path and not href.scheme and not href.netloc:
            continue
        if href.scheme or href.netloc or not href.path.startswith("/"):
            raise ValueError(f"Unexpected archive link {link.get('href')}")
        route = href.path.rstrip("/") or "/"
        if route == "/manage" or route.startswith("/manage/") or route in {"/writing/new", "/gallery/new"}:
            link.drop_tree()
            continue
        if not PUBLIC_PAGE.fullmatch(route):
            raise ValueError(f"Unsupported visitor route {route}")
        routes.add(route)
        link.set("href", urlunsplit(("", "", pages_path(route), href.query, href.fragment)))
    return routes


def export_page(route, token, destination, assets, budget):
    data, mime = fetch(route, token)
    if mime != "text/html":
        raise ValueError(f"Expected HTML at {route}, got {mime}")
    document = html.fromstring(data, parser=html.HTMLParser(encoding="utf-8", remove_comments=True))
    [site] = document.xpath('//*[@id="page-top"]')
    if site.xpath(".//form | .//script | .//iframe"):
        raise ValueError(f"Unexpected interactive form or embedded content at {route}")
    if site.xpath('.//*[@role="alert" and contains(@class, "feedback")]'):
        raise ValueError(f"The live archive reported a content error at {route}")
    routes = visitor_links(site)

    for image in site.xpath(".//img[@src]"):
        image.set("src", asset(image.get("src"), token, destination, assets, budget))

    root = html.Element("html", lang=document.get("lang", "zh-CN"))
    head = html.Element("head")
    head.append(html.Element("meta", charset="utf-8"))
    for element in document.xpath('//meta[@name="viewport" or @name="description"] | //title'):
        head.append(deepcopy(element))
    head.append(html.Element("link", rel="canonical", href=PAGES_URL + pages_path(route)))
    seen_links = set()
    for link in document.xpath('//link[@rel="stylesheet" or @rel="icon" or (@rel="preload" and @as="image")]'):
        key = (link.get("rel"), link.get("href"))
        if key in seen_links:
            continue
        seen_links.add(key)
        local_link = deepcopy(link)
        local_link.set("href", asset(key[1], token, destination, assets, budget))
        head.append(local_link)

    for toggle in site.xpath('.//button[contains(concat(" ", @class, " "), " reader-toggle ")]'):
        [icon] = toggle.xpath("./svg")
        label = html.Element("span", {"data-reader-label": ""})
        label.text, icon.tail = icon.tail, None
        toggle.append(label)
        head.append(html.Element("script", src="/assets/pages-reader.js", defer=""))

    body = html.Element("body")
    body.append(site)
    root.extend((head, body))
    target = destination / output_path(route)
    write_output(target, html.tostring(root, encoding="utf-8", doctype="<!doctype html>") + b"\n", budget)
    return routes


def export(token, destination, budget):
    assets = {}
    visited = set()
    queue = deque(FRONT_PAGES)
    while queue:
        route = queue.popleft()
        if route in visited:
            continue
        discovered = export_page(route, token, destination, assets, budget)
        visited.add(route)
        queue.extend(sorted(discovered - visited))

    article = destination / "posts/article1.html"
    if article.is_file():
        legacy = destination / "posts/Article1/index.html"
        write_output(legacy, article.read_bytes(), budget)

    reader = destination / "assets/pages-reader.js"
    write_output(reader, Path(__file__).with_name("pages-reader.js").read_bytes(), budget)

    print(f"Exported {len(visited)} visitor pages and {len(assets)} assets.")


def stage_release(token, destination, sync=False):
    destination = destination.resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError("Output directory must be empty.")

    source = archive_revision(token) if sync else None
    marker = {"source": source["revision"], "format": EXPORT_FORMAT} if source else None
    if marker and published_revision(marker["source"]) == marker:
        print("The current Sites revision already appears on GitHub Pages.")
        return False

    budget = PagesBudget()
    if source:
        budget.check(source.get("imageBytes", 0))
    with TemporaryDirectory(dir=destination.parent, prefix=".pages-stage-") as temporary:
        stage = Path(temporary) / "site"
        stage.mkdir()
        export(token, stage, budget)
        if marker:
            if archive_revision(token)["revision"] != marker["source"]:
                raise ValueError("Sites changed during export. A fresh publication must be built.")
            write_output(stage / REVISION_FILE, json.dumps(marker).encode() + b"\n", budget)
        if sum(path.stat().st_size for path in stage.rglob("*") if path.is_file()) != budget.used:
            raise ValueError("Staged size does not match the GitHub Pages size check.")
        stage.replace(destination)
        print(f"Verified GitHub Pages site size: {budget.used:,} of {budget.limit:,} bytes.")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--sync", action="store_true")
    args = parser.parse_args()
    token = os.environ.get("SITES_PAGES_READ_TOKEN")
    if not token and args.sync:
        parser.error("Configure the SITES_PAGES_READ_TOKEN repository secret.")
    if not token:
        token = getpass("Sites service token: ").strip()
    changed = stage_release(token, args.output, args.sync)
    if sync_output := os.environ.get("GITHUB_OUTPUT"):
        with Path(sync_output).open("a", encoding="utf-8") as output:
            output.write(f"changed={str(changed).lower()}\n")
