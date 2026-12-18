# SEO 三平台操作记录 v0.1（2026-12-17）

> 记录 Google / Bing / 百度 三家「自然收录」通道的**实际操作**：验证方式、验证文件、提交状态、密钥位置、已知问题与复做步骤。
> 三家全部走免费通道，**没花一分钱**、不投竞价广告、不买「快速收录」。
> 密钥 / token 只写位置，不写明文（唯一例外：IndexNow key 本身就是公开文件内容）。

---

## 一、总览

| 平台 | 入口 | 验证方式 | sitemap | 新页推送 | 当前状态 |
| --- | --- | --- | --- | --- | --- |
| Google Search Console | `search.google.com/search-console` | HTML 文件 `site/googlea44ee5290e2471a0.html`（已上线） | 已提交 · 成功（1 URL） | 已请求编入索引 | ✅ 完成 |
| Bing Webmaster Tools | `bing.com/webmasters` | 从 GSC 一键导入（免二次验证） | 成功 · Success（1 URL） | IndexNow（HTTP 202 已推送） | ✅ 完成 |
| 百度搜索资源平台 | `ziyuan.baidu.com` | HTML 文件 `site/baidu_verify_codeva-1SPAyR4g4C.html`（已上线） | 待配额 | 普通收录 API success 1 | ✅ 完成 |

---

## 二、Google Search Console

- **账号**：自动化 Chrome 里已登录 `chengzi000111@gmail.com`（Chester Lee），与 DanKoe 同一账号。
- **资源类型**：网址前缀 `https://starlight.chesterlee.cn/`。
- **验证**：HTML 文件验证，GSC 给出的文件名与 DanKoe 相同 `googlea44ee5290e2471a0.html`（内容 `google-site-verification: googlea44ee5290e2471a0.html`），已放 `site/googlea44ee5290e2471a0.html` 并 rsync 上线（实测 HTTP 200）。**不可删**。
- **验证结果**：用户点「验证」→ 通过（2026-12-17）。
- **站点地图**：`sitemap.xml` 提交成功，状态「成功」，已发现 1 个网址（2026-12-17）。
- **收录**：网址检查显示「网址已收录到 Google · 网页已编入索引 · 网页采用 HTTPS 协议」（2026-12-17 复核）。

## 三、Bing Webmaster Tools

- **账号**：自动化 Chrome 已登录「诚张」（已有站点 `dankoe.chesterlee.cn`）。
- **IndexNow key**：已本地生成 32 位 hex，写入 `.env.local` 的 `INDEXNOW_KEY`，校验文件 `site/<KEY>.txt`（内容就是 key 本身，已上线）。
- **推送**：`python3 tools/ping_search.py` → **HTTP 202**（2026-12-17）。
- **加站点**：用户点「Import your sites from GSC」并完成 Google 授权 → 站点列表出现 `starlight.chesterlee.cn`（2026-12-18）。
- **Sitemaps**：`https://starlight.chesterlee.cn/sitemap.xml`（Imported 2026-12-18）状态 **Success，已发现 1 个网址**。
- **IndexNow 校验文件**：`https://starlight.chesterlee.cn/<INDEXNOW_KEY>.txt` HTTP 200、内容与 key 一致。

## 四、百度搜索资源平台

- **账号**：自动化 Chrome 已登录「天空中的宁星」。
- **站点**：`https://starlight.chesterlee.cn/` 已添加；站点领域选「工具服务及在线查询 / 生活服务」。
- **验证**：文件验证 `site/baidu_verify_codeva-1SPAyR4g4C.html`（内容为平台给的 32 位串，已上线、**不可删**）→ 用户点「完成验证」→ 通过（2026-12-17）。
- **普通收录 API**：token 已写入 `.env.local` 的 `BAIDU_TOKEN`（不写文档明文）；推送结果 `{"remain":9,"success":1}`（2026-12-17）。
- **待办**：sitemap 提交配额新站常见为 0，先记待办，不必反复重提。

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
| `site/baidu_verify_codeva-1SPAyR4g4C.html`（已上线） | 百度验证 |
