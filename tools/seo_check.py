#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SEO 自检：站在爬虫的视角，核对站点「技术层面是否合格」。

用法：
  python3 tools/seo_check.py                        # 查线上 https://starlight.chesterlee.cn
  python3 tools/seo_check.py http://127.0.0.1:8941  # 查本地预览

检查项：robots / sitemap / 首页 h1·canonical·description·robots·JSON-LD / OG 图 /
404 页（真 404 + noindex）/ IndexNow key 文件 / 三个爬虫 UA 能否 200。
全 PASS 才说明「站这边没毛病」。
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_BASE = "https://starlight.chesterlee.cn"
NOINDEX_PAGES = ["404.html"]
BOTS = {
    "Googlebot": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Bingbot": "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Baiduspider": "Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)",
}
UA = "Mozilla/5.0 (compatible; XingheSEOcheck/0.1; +https://starlight.chesterlee.cn)"

fails = []
warns = []
SITE_BASE = DEFAULT_BASE


def ok(msg):
    print("  PASS  " + msg)


def bad(msg):
    fails.append(msg)
    print("  FAIL  " + msg)


def warn(msg):
    warns.append(msg)
    print("  WARN  " + msg)


def get(url, ua=UA, tries=2):
    """返回 (状态码, 文本正文)；网络错误返回 (0, 错误说明)；网络抖动自动重试一次。"""
    last = ""
    for i in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": ua})
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.status, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            try:
                return e.code, e.read().decode("utf-8", "replace")
            except Exception:
                return e.code, ""
        except Exception as e:                  # 超时 / DNS / TLS
            last = str(e)
    return 0, last


def env(key):
    try:
        for line in open(os.path.join(ROOT, ".env.local"), encoding="utf-8"):
            if line.strip().startswith(key + "="):
                return line.split("=", 1)[1].strip()
    except OSError:
        pass
    return ""


def check_robots(base):
    print("[robots.txt]")
    code, txt = get(base + "/robots.txt")
    if code != 200:
        return bad("robots.txt 打不开（HTTP %s）" % code)
    ok("HTTP 200")
    if re.search(r"(?im)^\s*Sitemap:\s*https?://", txt):
        ok("有 Sitemap 行")
    else:
        bad("缺 Sitemap 行，搜索引擎发现不了 sitemap")
    if re.search(r"(?im)^\s*Disallow:\s*/\s*$", txt):
        bad("出现 Disallow: /（全站禁止收录）；如果不是在降级模式，说明开关忘了关")
    else:
        ok("没有全站 Disallow")


def read_sitemap(base):
    print("[sitemap.xml]")
    code, txt = get(base + "/sitemap.xml")
    if code != 200:
        bad("sitemap.xml 打不开（HTTP %s）" % code)
        return []
    try:
        root = ET.fromstring(txt)
    except ET.ParseError as e:
        bad("sitemap.xml 不是合法 XML：%s" % e)
        return []
    locs = [e.text.strip() for e in root.iter() if e.tag.endswith("}loc") and e.text]
    if not locs:
        bad("sitemap.xml 里没有 URL")
    else:
        ok("合法 XML，%d 条 URL" % len(locs))
    if base == DEFAULT_BASE:
        outside = [u for u in locs if not u.startswith(base)]
        if outside:
            warn("%d 条 URL 不属于当前站点（换了域名？）：%s" % (len(outside), outside[0]))
    return locs


def check_page(url):
    code, html = get(url)
    if code != 200:
        bad("%s → HTTP %s" % (url, code))
        return
    h1 = len(re.findall(r"<h1\b", html))
    canon = re.findall(r'<link rel="canonical" href="([^"]+)"', html)
    robots = re.findall(r'<meta name="robots" content="([^"]+)"', html)
    desc = re.findall(r'<meta name="description" content="([^"]+)"', html)
    lds = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    problems = []
    if h1 != 1:
        problems.append("h1 数量 %d" % h1)
    if len(canon) != 1:
        problems.append("canonical 数量 %d" % len(canon))
    if not desc or not desc[0].strip():
        problems.append("缺 description")
    if any("noindex" in r for r in robots):
        problems.append("含 noindex（不该被索引的页混进 sitemap 了）")
    bad_ld = 0
    for s in lds:
        try:
            json.loads(s)
        except ValueError:
            bad_ld += 1
    if bad_ld:
        problems.append("%d 段 JSON-LD 不是合法 JSON" % bad_ld)
    if problems:
        bad("%s → %s" % (url, "；".join(problems)))
    else:
        ok("%s（h1 / canonical / description / %d 段结构化数据）" % (url.replace(SITE_BASE, "") or "/", len(lds)))


def check_og(base):
    print("[分享卡]")
    code, html = get(base + "/")
    if code != 200:
        return bad("首页打不开（HTTP %s）" % code)
    for key in ("og:title", "og:description", "og:image", "og:url"):
        if 'property="%s"' % key in html:
            ok("有 " + key)
        else:
            bad("缺 " + key)
    code, _ = get(base + "/og-cover.png")
    if code == 200:
        ok("og-cover.png 可访问（HTTP 200）")
    else:
        bad("og-cover.png 打不开（HTTP %s）" % code)


def check_noindex(base):
    print("[不该被收录的页面]")
    for p in NOINDEX_PAGES:
        code, html = get("%s/%s" % (base, p))
        if code != 200:
            warn("%s → HTTP %s（页面不存在可忽略）" % (p, code))
            continue
        robots = " ".join(re.findall(r'<meta name="robots" content="([^"]+)"', html))
        if "noindex" in robots:
            ok("%s 已 noindex" % p)
        else:
            bad("%s 缺 noindex" % p)


def check_404(base):
    print("[404 兜底]")
    code, body = get(base + "/this-page-should-not-exist-xyz")
    if code == 404:
        ok("不存在路径返回真 404")
        if "404" in body and ("回到" in body or "星河圣诞树" in body):
            ok("404 返回站内 404 页")
        else:
            warn("404 返回的是服务器默认页（没挂 site/404.html），建议 Caddy 加 try_files 或 handle_errors")
    else:
        bad("不存在路径返回 HTTP %s（应为 404，避免软 404 浪费抓取）" % code)


def check_indexnow(base):
    print("[IndexNow key]")
    key = env("INDEXNOW_KEY")
    if not key:
        return warn(".env.local 没配 INDEXNOW_KEY（没配也能跑，只是 Bing 不秒收）")
    code, txt = get("%s/%s.txt" % (base, key))
    if code != 200:
        bad("key 文件 %s.txt 打不开（HTTP %s）" % (key, code))
    elif txt.strip() != key:
        bad("key 文件内容与 key 不一致")
    else:
        ok("key 文件可访问且内容一致")


def check_bots(base):
    print("[爬虫 UA 直连]")
    for name, ua in BOTS.items():
        c1, _ = get(base + "/", ua)
        c2, _ = get(base + "/sitemap.xml", ua)
        if c1 == 200 and c2 == 200:
            ok("%s：首页 %s / sitemap %s" % (name, c1, c2))
        else:
            bad("%s：首页 %s / sitemap %s" % (name, c1, c2))


def main():
    global SITE_BASE
    base = next((a for a in sys.argv[1:] if a.startswith("http")), DEFAULT_BASE)
    SITE_BASE = base.rstrip("/")
    print("SEO 自检：%s\n" % SITE_BASE)

    check_robots(SITE_BASE)
    locs = read_sitemap(SITE_BASE)
    if locs:
        print("[sitemap 里的每个页面]")
        for u in locs:
            check_page(u.replace(DEFAULT_BASE, SITE_BASE))
    check_og(SITE_BASE)
    check_noindex(SITE_BASE)
    check_404(SITE_BASE)
    check_indexnow(SITE_BASE)
    check_bots(SITE_BASE)

    print("\n结果：失败 %d 项，提醒 %d 项" % (len(fails), len(warns)))
    for f in fails:
        print("  ✗ " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
