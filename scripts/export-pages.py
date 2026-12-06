"""Export visitor pages from the live Sites archive.

Run with Python 3 and lxml: python scripts/export-pages.py /path/to/output
Use a new or empty output directory and enter the short-lived Sites service token.
"""

import argparse
from collections import deque
from copy import deepcopy
from getpass import getpass
from pathlib import Path
import re
from urllib.parse import urlsplit, urlunsplit
from urllib.request import (
    HTTPRedirectHandler,
    Request,
    build_opener,
)

from lxml import html


SITES_URL = "https://ey-works-archive.livelycarat512.chatgpt.site"
PAGES_URL = "https://detox-y.github.io"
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


def fetch(path, token):
    request = Request(
        SITES_URL + path,
        headers={"OAI-Sites-Authorization": "Bearer " + token},
    )
    with build_opener(NoRedirect).open(request, timeout=30) as response:
        return response.read(), response.headers.get_content_type()


def pages_path(route):
    return route if route == "/" or route.endswith(".html") else route + "/"


def output_path(route):
    path = pages_path(route).lstrip("/")
    return path if route.endswith(".html") else path + "index.html"


def asset(path, token, destination, assets):
    if path in assets:
        return assets[path]
    if not re.fullmatch(r"/[a-zA-Z0-9._/-]+", path) or ".." in path.split("/") or "//" in path:
        raise ValueError(f"Invalid Sites asset path {path}")
    data, mime = fetch(path, token)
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
    output = destination / local_path.lstrip("/")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(data)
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


def export_page(route, token, destination, assets):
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
        image.set("src", asset(image.get("src"), token, destination, assets))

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
        local_link.set("href", asset(key[1], token, destination, assets))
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
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(html.tostring(root, encoding="utf-8", doctype="<!doctype html>") + b"\n")
    return routes


def export(token, destination):
    assets = {}
    visited = set()
    queue = deque(FRONT_PAGES)
    while queue:
        route = queue.popleft()
        if route in visited:
            continue
        discovered = export_page(route, token, destination, assets)
        visited.add(route)
        queue.extend(sorted(discovered - visited))

    article = destination / "posts/article1.html"
    if article.is_file():
        legacy = destination / "posts/Article1/index.html"
        legacy.parent.mkdir(parents=True, exist_ok=True)
        legacy.write_bytes(article.read_bytes())

    reader = destination / "assets/pages-reader.js"
    reader.parent.mkdir(parents=True, exist_ok=True)
    reader.write_bytes(Path(__file__).with_name("pages-reader.js").read_bytes())

    print(f"Exported {len(visited)} visitor pages and {len(assets)} assets.")
    for route in sorted(visited):
        print(route)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    if any(args.output.iterdir()):
        parser.error("Output directory must be empty.")
    export(getpass("Sites service token: ").strip(), args.output)
