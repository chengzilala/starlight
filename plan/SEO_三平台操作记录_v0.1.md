# SEO 三平台操作记录 v0.1（2026-12-17）

> 记录 Google / Bing / 百度 三家「自然收录」通道的**实际操作**：验证方式、验证文件、提交状态、密钥位置、已知问题与复做步骤。
> 三家全部走免费通道，**没花一分钱**、不投竞价广告、不买「快速收录」。
> 密钥 / token 只写位置，不写明文（唯一例外：IndexNow key 本身就是公开文件内容）。

---

## 一、总览

| 平台 | 入口 | 验证方式 | sitemap | 新页推送 | 当前状态 |
| --- | --- | --- | --- | --- | --- |
| Google Search Console | `search.google.com/search-console` | HTML 文件 `site/googlea44ee5290e2471a0.html`（已上线） | 待提交 | 手动「请求编入索引」 | 已加资源 · 待用户点验证 |
| Bing Webmaster Tools | `bing.com/webmasters` | 从 GSC 一键导入（免二次验证） | 待确认 | IndexNow（HTTP 202 已推送） | 待登录 |
| 百度搜索资源平台 | `ziyuan.baidu.com` | HTML 文件（文件放 `site/`，不可删） | 待提交 | 普通收录 API（等 token） | 待用户登录 |

---

## 二、Google Search Console

- **账号**：自动化 Chrome 里已登录 `chengzi000111@gmail.com`（Chester Lee），与 DanKoe 同一账号。
- **资源类型**：网址前缀 `https://starlight.chesterlee.cn/`。
- **验证**：HTML 文件验证，GSC 给出的文件名与 DanKoe 相同 `googlea44ee5290e2471a0.html`（内容 `google-site-verification: googlea44ee5290e2471a0.html`），已放 `site/googlea44ee5290e2471a0.html` 并 rsync 上线（实测 HTTP 200）。**不可删**。
- **待用户点**：GSC 弹窗里的「验证」按钮（2026-12-17，脚本停在提交前）。

## 三、Bing Webmaster Tools

- IndexNow key：已本地生成 32 位 hex，写入 `.env.local` 的 `INDEXNOW_KEY`，校验文件 `site/<KEY>.txt`（内容就是 key 本身，随站点已上线）。
- 推送：`python3 tools/ping_search.py` → **HTTP 202**（2026-12-17）。
- 后台导入 / sitemap 确认：待登录后补。

## 四、百度搜索资源平台

- 待填写：站点验证通过后，在后台「普通收录 → API 提交」取 token，写入 `.env.local` 的 `BAIDU_TOKEN`（不进仓库、不写文档明文），再跑 `python3 tools/ping_search.py`。

---

## 五、日常怎么用（命令）

```bash
python3 tools/seo_check.py                  # 技术自检（线上）
python3 tools/seo_check.py http://127.0.0.1:8941  # 本地预览自检
python3 tools/ping_search.py --dry-run      # 只看要推什么
python3 tools/ping_search.py                # 推 sitemap 里的全部 URL
```

---

## 六、不可删清单（线上必须一直存在）

| 文件 | 用途 |
| --- | --- |
| `site/<INDEXNOW_KEY>.txt` | IndexNow key（已上线） |
| `site/robots.txt`（含 `Sitemap:` 行） | 三家共同读取 |
| `site/sitemap.xml` | 三家共同读取 |
| `site/googlea44ee5290e2471a0.html`（已上线） | GSC 验证 |
| `site/baidu_verify_*.html`（B3 完成后补） | 百度验证 |
