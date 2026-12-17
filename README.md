# 星河圣诞树

> 用星空 / 星河粒子组成的 3D 圣诞树 —— 深黑夜空 + 银河星海 + 粒子成树，寓意「每颗星是一份心愿」。

- 状态：已上线（2026-12-17）→ https://starlight.chesterlee.cn/
- 开始：2026-12-17
- 成品目录：`site/`（纯静态、零构建、可离线；上游 MIT 许可保留在 `site/LICENSE`）
- 线上部署：腾讯云轻量 `43.136.92.125` · `/srv/chesterlee/starlight`（Caddy 直读）；台账见 `04-资产中心/部署上线备案/README.md` §2.1
- 参考源：[Caleb-Freya/diamond-starlight-tree](https://github.com/Caleb-Freya/diamond-starlight-tree)（MIT，只读快照在 `参考源/`）
- 需求文档：[plan/RPD_需求文档.md](plan/RPD_需求文档.md)
- 实验笔记：[笔记.md](笔记.md)
- 项目规则：[.trae/rules/project_rules.md](.trae/rules/project_rules.md)

## 怎么跑

```bash
cd site
python3 -m http.server 8941
# 用 Chrome 打开 http://127.0.0.1:8941/
```

> 也可以直接部署整个 `site/` 目录到任意静态站点（原生 ES Module，需通过 http 访问，不能 file:// 双击）。

## 功能

- **星河成树**：11 秒开场点亮（银河涟漪星海 → 领航星螺旋上升 → 碎钻树身 + 北极星），可重播（`R` / 左下 ✦）。
- **四大主题 & 四形态**：星海银钻（默认）/ 香槟金钻 / 玫瑰粉钻 / 祖母绿夜；树 / 星环 / 银河漩涡 / 散落星云；`H` 收放侧栏。另含 MBTI 十六型星图主题（`?type=INTJ` 直达），侧栏「星图档案」带迷你亮星定位星图（按当前类型亮星真实 RA/DEC 离线 SVG）。
- **心愿 / 星语**：菜单「★ 点亮一颗心愿星」写下 ≤40 字的一句话，新星语会先以流星划过再点亮成树上发光星点 + 短句标签；只存本机浏览器（`localStorage`），可删除。
- **点亮一颗心（心雨）**：菜单「♡ 点亮一颗心」，夜空亮起由 1500 颗星点组成的心形星群并降下心形星雨；弹窗展示预置祝福语（关于心雨与点亮），访客也可自己写或替别人写一段祝福（≤60 字、可署名），存本机浏览器；祝福墙按署名分组、组头显示条数。
- **分享海报**：一键把当前星河树画面 + 心愿 + 日期 + 「i雅俗共赏」署名合成 PNG 下载（纯前端 canvas）；控制台可选 4:5（默认）/ 3:4 / 9:16 三种版式，选择记住在本机。
- **关于 · 说明与 GitHub**：页脚「关于 · GitHub」或侧栏「ⓘ 说明与 GitHub 链接」打开独立说明弹层（不占首页画面）；文案与外链集中在 `site/js/about.js`，改这一个文件即可。
- **互动特效**：钻石银河雨、五彩烟花、八音盒 / 本地音乐律动。
- **设备自适应**：按核心数 / 内存 / 触屏判定高·中·低三档，逐档减少粒子、降 DPR 上限，低档关掉 Bloom（控制台会打印当前档位）。
- 无摄像头、无照片上传、无联网请求。

## 目录

| 路径 | 作用 |
|---|---|
| `site/index.html` `site/style.css` | 页面与样式 |
| `site/js/scene.js` | 场景、粒子树、心愿星挂载与投影 |
| `site/js/interact.js` | 拖拽缩放、主题形态、心愿弹窗、海报、音乐 |
| `site/js/wishStore.js` | 心愿本机存储读写 |
| `site/js/mbti.js` | MBTI 十六型星图数据（题字 / 格言 / 亮星坐标 / 认知功能） |
| `site/js/starchart.js` | 迷你亮星定位星图（解析亮星坐标 → 离线 SVG） |
| `site/js/heart.js` | 心形星群 + 心形星雨 3D 特效 |
| `site/js/heartStore.js` | 点亮一颗心：预置祝福语 + 访客祝福本机存储 |
| `site/js/about.js` | 「关于」弹层：说明文案与 GitHub 链接（可直接改） |
| `site/js/poster.js` | 分享海报 canvas 合成与下载（4:5 / 3:4 / 9:16 三版式） |
| `site/js/a11y.js` | 无障碍增强：aria 状态同步、弹窗焦点还原与 Tab 守卫 |
| `site/js/config.js` `shaders.js` `effects.js` `veil.js` | 上游配色 / 着色器 / 特效 / 开场（沿用） |
| `site/vendor/three/` | 离线 Three.js |
| `site/LICENSE` | 上游 MIT 许可 |
| `logo/kit/` | 标识定稿套件（一星成树）：母版 SVG / 变体 / 网页图标 / 展示板 / [使用指南](logo/kit/使用指南.md) |

## 更新线上

```bash
rsync -az --delete --exclude '.DS_Store' -e "ssh -i ~/.ssh/chesterlee_web" site/ ubuntu@43.136.92.125:/srv/chesterlee/starlight/
```

改完跑一次体检：`bash /Users/Admin/Knowledge/Coding/04-资产中心/部署上线备案/scripts/health.sh starlight.chesterlee.cn`

## 下一步

1. 可选：分享链接页 / 公共许愿墙（需轻后端，本轮未做）。
