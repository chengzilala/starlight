#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""新页主动推送：IndexNow（Bing / Yandex / Seznam 等共用）+ 百度普通收录。

用法：
  python3 tools/ping_search.py                 # 推送 sitemap 里的全部 URL
  python3 tools/ping_search.py --only 关键词    # 只推送路径里含该词的页面
  python3 tools/ping_search.py --dry-run       # 只列出要推的 URL，不发请求

配置（写在 .env.local，不进仓库、不写日志）：
  INDEXNOW_KEY=<32 位以内随机串>    # 同时会生成 site/<KEY>.txt 作为校验文件，需随站点部署
  BAIDU_TOKEN=<百度搜索资源平台 · 普通收录 API token>

没配任何 Key 时静默退出（返回 0）。
"""

import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
SITEMAP = os.path.join(ROOT, "site", "sitemap.xml")
HOST = "starlight.chesterlee.cn"
SITE = "https://" + HOST

ARGS = sys.argv[1:]
DRY = "--dry-run" in ARGS
ONLY = [s.strip() for s in ARGS[ARGS.index("--only") + 1].split(",")] if "--only" in ARGS else []


def load_env():
    """读 .env.local（KEY=VALUE 一行一条），再回落系统环境变量。"""
    env = {}
    path = os.path.join(ROOT, ".env.local")
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return lambda name: env.get(name) or os.environ.get(name, "")


def sitemap_urls():
    try:
        xml = open(SITEMAP, encoding="utf-8").read()
    except OSError:
        print("· 没有 site/sitemap.xml，先补 sitemap")
        return []
    urls = [u.strip() for u in re.findall(r"<loc>(.*?)</loc>", xml)]
    if ONLY:
        urls = [u for u in urls if any(s and s in u for s in ONLY)]
    return urls


def post(url, data, headers, label):
    """统一发请求：只打印状态码与引擎回执，不打印 Key。"""
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = resp.read(400).decode("utf-8", "replace")
            print("· %s：HTTP %s %s" % (label, resp.status, body.strip()[:200]))
            return True
    except urllib.error.HTTPError as e:         # 4xx 带回执正文，打出来才知道是配额还是格式问题
        detail = e.read(400).decode("utf-8", "replace").strip()
        print("· %s：失败 HTTP %s %s" % (label, e.code, detail[:200]))
        return False
    except Exception as e:                      # 网络异常只记失败，不中断
        print("· %s：失败 %s" % (label, e))
        return False


def ping_indexnow(key, urls):
    """IndexNow：一条请求最多 10000 个 URL，多家搜索引擎共享。"""
    keyfile = os.path.join(ROOT, "site", key + ".txt")
    if not os.path.exists(keyfile):
        with open(keyfile, "w", encoding="utf-8") as fp:
            fp.write(key)
    payload = {
        "host": HOST,
        "key": key,
        "keyLocation": "%s/%s.txt" % (SITE, key),
        "urlList": urls[:10000],
    }
    return post("https://api.indexnow.org/indexnow",
                json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                {"Content-Type": "application/json; charset=utf-8"}, "IndexNow")


def ping_baidu(token, urls, chunk=5):
    """百度普通收录：纯文本，一行一个 URL；新站每日配额很小，分批推、一遇配额不足就停。"""
    # site 参数不要做 URL 编码（编码后百度会回 {"error":400,"message":"site init fail"}）
    url = "http://data.zz.baidu.com/urls?site=%s&token=%s" % (SITE, urllib.parse.quote(token, safe=""))
    ok = True
    for i in range(0, len(urls), chunk):
        part = urls[i:i + chunk]
        ok = post(url, "\n".join(part).encode("utf-8"),
                  {"Content-Type": "text/plain"},
                  "百度普通收录 %d-%d/%d" % (i + 1, i + len(part), len(urls)))
        if not ok:                       # 配额用完或格式被拒，后面再推也没意义
            break
        time.sleep(1)
    return ok


def main():
    env = load_env()
    key, token = env("INDEXNOW_KEY"), env("BAIDU_TOKEN")
    if not key and not token:
        print("· 未配置 INDEXNOW_KEY / BAIDU_TOKEN，跳过收录推送（去 .env.local 填上即可）")
        return 0

    urls = sitemap_urls()
    if not urls:
        return 0
    print("· 待推送 %d 个 URL%s" % (len(urls), "（仅 %s）" % ",".join(ONLY) if ONLY else ""))
    if DRY:
        for u in urls[:20]:
            print("  " + u)
        return 0

    ok = 0
    if key:
        ok += ping_indexnow(key, urls)
    if token:
        ok += ping_baidu(token, urls)
    print("· 收录推送完成：%d 个通道成功" % ok)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
