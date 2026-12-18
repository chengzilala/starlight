# SEO 计划 v0.1（2026-12-17）

> 口径：**只做免费自然收录，0 元投入**，不投广告、不买「快速收录」。
> 站点：https://starlight.chesterlee.cn/ （单页静态站，源码 `site/`，零构建，改源文件即改线上）。
> 技术自检：`python3 tools/seo_check.py`；主动推送：`python3 tools/ping_search.py`（密钥在 `.env.local`，不进仓库）。
> 三家平台实际操作与验证文件：`plan/SEO_三平台操作记录_v0.1.md`。
> 与技术实现冲突时以代码为准，并回灌本文件。

## 一、目标与成功标准

| 项 | 目标 |
|---|---|
| 收录 | 上线后 4 周内，首页进入 Google、Bing、百度索引 |
| 展示 | Google Search Console 开始出现品牌词（星河圣诞树 / 满目星河）展示 |
| 成本 | 0 元 |
| 合规 | 全站预留一键 noindex 降级：在 `site/index.html` head 把 `<meta name="robots">` 改成 `noindex,nofollow` 并重新 rsync 即可 |

## 二、现状巡检（2026-12-17 开工时）

- [x] 站点已上线：`https://starlight.chesterlee.cn/` HTTP 200，单页（`site/index.html`），静态 rsync 到腾讯云轻量 `/srv/chesterlee/starlight`。
- 缺口（开工时）：无 `description` / `canonical` / `robots` meta、无 Open Graph / Twitter 卡、无 `og-cover.png`、无 JSON-LD、页面无 `<h1>`、无 `robots.txt` / `sitemap.xml` / `404.html`、无 `tools/seo_check.py` / `tools/ping_search.py`、三平台未验证。

## 三、执行清单

### A 技术地基（本机 + 部署）

- [x] **A1 head 元信息**：`description`、`canonical`、`robots: index,follow`、Open Graph、Twitter 卡、`og:image`（1200×630 `site/og-cover.png`）；标题改为「星河圣诞树 · 满目星河｜3D 星空粒子圣诞树 & MBTI 星图」
- [x] **A2 语义与结构化数据**：页面唯一 `<h1>`（`.sr-only` 视觉隐藏、不破画面）；`WebSite` JSON-LD；`<noscript>` 兜底说明
- [x] **A3 robots / sitemap / 404**：`site/robots.txt`（含 `Sitemap:` 行）、`site/sitemap.xml`（首页 1 条）、`site/404.html`（`noindex`，站内样式）；Caddy 加 `handle_errors → /404.html`（`caddy validate` 通过后 reload，备份 `Caddyfile.bak-20261217-*`）
- [x] **A4 自检与推送脚本**：`tools/seo_check.py`（单页站版：robots / sitemap / h1·canonical·description·JSON-LD / OG 卡 / 404 / IndexNow key / 三爬虫 UA）、`tools/ping_search.py`（IndexNow + 百度普通收录，未配 Key 静默跳过）；`.gitignore` 加 `.env.local`
- [x] **A5 部署上线**：rsync 到 `/srv/chesterlee/starlight`；线上 `python3 tools/seo_check.py` **全 PASS（失败 0 / 提醒 0）**

### B 平台验证与提交（需登录；扫码 / 验证码 / 最终提交由用户本人完成）

- [x] **B1 Google Search Console**：网址前缀资源 `https://starlight.chesterlee.cn/`，HTML 文件 `site/googlea44ee5290e2471a0.html`（已上线、不可删）→ 验证通过 → 站点地图 `/sitemap.xml` **提交成功（已发现 1 个网址）** → 网址检查复核：**「网址已收录到 Google · 网页已编入索引」**（2026-12-17）
- [x] **B2 Bing Webmaster Tools**：用户点 **Import**（从 GSC 导入）成功，站点 `starlight.chesterlee.cn` 已加入；Sitemaps 页 `https://starlight.chesterlee.cn/sitemap.xml` 状态 **Success，已发现 1 个网址**（2026-12-18）；IndexNow key 已生成、校验文件 HTTP 200 且内容一致、推送 HTTP 202
- [x] **B3 百度搜索资源平台**：站点 `https://starlight.chesterlee.cn/` 添加并验证通过（`site/baidu_verify_codeva-1SPAyR4g4C.html`，已上线、不可删）；普通收录 API token 已写入 `.env.local` 的 `BAIDU_TOKEN`；**API 推送成功 `{"remain":9,"success":1}`**（2026-12-17）；站点领域选了「工具服务及在线查询 / 生活服务」；sitemap 提交待配额（新站常见 0）

### C 监测（每周一次，约 10 分钟）

- [ ] **C1** 先跑 `python3 tools/seo_check.py`，全 PASS 再看后台
- [ ] **C2** GSC 覆盖率 / 展示与查询词；Bing 索引数；百度抓取频次与异常
- [ ] **C3** `site:starlight.chesterlee.cn` 三家抽查收录
- [ ] **C4** 结果记到本文件第五节台账

## 四、风险与对策

| 风险 | 对策 |
|---|---|
| 单页互动作品内容薄，收录价值有限 | 标题 / description 带「星河圣诞树 / 3D 星空粒子圣诞树 / MBTI 星图」等真实描述词；不编造内容 |
| 百度对新子域收录慢（2–4 周起） | 备案主体已有（陇ICP备2026009894号，主域 chesterlee.cn）；提交 sitemap + 普通收录 API，不反复重提 |
| 验证文件被 `rsync --delete` 删掉 | 验证文件与 key 文件都放 `site/` 本地，随 rsync 常驻；记入不可删清单 |
| 404 走软 404 | 线上 Caddy 已加 `handle_errors`，不存在路径返回真 404 + 站内 404 页（实测通过） |

## 五、进度台账

| 编号 | 项 | 状态 | 日期 |
|---|---|---|---|
| A1 | head 元信息（description / canonical / robots / OG / Twitter） | ✅ 完成 | 2026-12-17 |
| A2 | h1 / JSON-LD / noscript | ✅ 完成 | 2026-12-17 |
| A3 | robots / sitemap / 404（含 Caddy） | ✅ 完成 | 2026-12-17 |
| A4 | seo_check / ping_search 脚本 + IndexNow key | ✅ 完成 | 2026-12-17 |
| A5 | 部署 + 线上全 PASS（0 失败 / 0 提醒） | ✅ 完成 | 2026-12-17 |
| 2 | IndexNow 主动推送（HTTP 202） | ✅ 完成 | 2026-12-17 |
| B1 | Google Search Console（验证 ✓ sitemap 成功 ✓ 请求编入索引） | ✅ 完成 | 2026-12-17 |
| B2 | Bing Webmaster（导入 ✓ sitemap Success ✓ IndexNow 202 ✓） | ✅ 完成 | 2026-12-18 |
| B3 | 百度搜索资源平台（验证 ✓ + API 推送 success 1） | ✅ 完成 | 2026-12-17 |
