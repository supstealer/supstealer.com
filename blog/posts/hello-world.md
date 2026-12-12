---
slug: hello-world
title: 这是我的第一篇博客
date: 2026-12-13
summary: 欢迎来到 supstealer.com 的个人博客空间。本文简要介绍我与这座部署在 Cloudflare 边缘网络上的数字空间矩阵，并展示本博客对 Markdown 与拓展语法的完整支持。
tags:
  - 随笔
  - supstealer
  - Markdown
pinned: true
---

欢迎来到 **supstealer** 的个人博客。

> [!NOTE] 关于这里
> 这是我在 `supstealer.com` 下建立的第一篇正式文章。这里既是记录工程折腾、学习笔记与生活碎片的地方，也是整个个人数字空间的文字中枢——新发布的文章会自动同步到主站「我的空间」二合一长卡片中作为近期预览。

## 关于我与这座数字空间

我平时喜欢把自己的高频工具、学习项目与兴趣收藏做成轻量化、无冗余的独立 Web 应用，全部统一挂载在 **`supstealer.com`** 主域名下的 Cloudflare Workers / Pages 全球边缘网络中[^1]。

目前「我的空间」已上线 **6** 个核心入口（并预留了第 7、8 号扩展槽位）：

| 空间模块 | 线上地址 | 核心定位与功能 |
| :--- | :--- | :--- |
| **个人博客** | `blog.supstealer.com` | Markdown 与拓展语法写作、云端发布与长文阅读空间（当前站点） |
| **coin** | `coin.supstealer.com` | 币圈合约交易数据统计、多周期图表分析与每日 AI 复盘建议 |
| **我的歌单** | `music.supstealer.com` | 3D 实体唱片收藏馆——17 张华语经典专辑、5 种零穿模排列视图与开盒试听 |
| **不背日语** | `jp.supstealer.com` | 标日四遍渐进记忆、艾宾浩斯复习曲线与多设备云端同步服务 |
| **start** | `start.supstealer.com` | 3D 赛博 HUD 动效个人起始页与快捷命令搜索入口 |
| **主站导航** | `supstealer.com` | 极简暗面磨砂导航主页、多引擎直达（Google / Gemini / DeepSeek 等）与悬浮快速检索 |

### 站点整体架构

```mermaid
flowchart LR
  Home["supstealer.com\n暗面磨砂主站"] --> Blog["blog.supstealer.com\nMarkdown 博客"]
  Home --> Coin["coin.supstealer.com\n交易数据与复盘"]
  Home --> Music["music.supstealer.com\n3D 实体唱片墙"]
  Home --> JP["jp.supstealer.com\n不背日语云同步"]
  Home --> Start["start.supstealer.com\n3D HUD 起始页"]
  Blog -.->|"/api/posts 实时预览"| Home
```

## 为什么选择 Markdown + 拓展语法

写文章最重要的是==沉浸与表达效率==。本博客内置了完整的 **GFM 标准语法 + 现代拓展语法** 渲染引擎，并配备在线双栏实时预览写作台：

- **排版增强**：支持 `==文本高亮==`、~~删除线~~、上标 E = mc^2^ 与下标 H~2~O、按键提示 <kbd>Ctrl</kbd> + <kbd>K</kbd> 与自动目录大纲（TOC）
- **结构化表达**：支持 GFM 对齐表格、任务清单、脚注引用与可折叠详情块
- **可视化与公式**：支持 GitHub / Obsidian 风格 **Callout 提示框**、**LaTeX 数学公式**、**Mermaid 流程图**与**多语言代码高亮**

> [!TIP] 快捷创作与云端同步
> 点击页面右上角的 **「写文章」** 即可进入双栏 Markdown 编辑器。首次发布时只需设置你自己的发布密码，即可直接在浏览器内发布、编辑或管理文章，也支持随时导入/导出标准 `.md` 文件备份。

### 拓展语法示例

#### 1. 数学公式（KaTeX）

在「不背日语」的间隔重复算法中，记忆保持率 $R(t)$ 可用艾宾浩斯指数衰减模型近似表示：

$$
R(t) = e^{-\frac{t}{S}}, \quad S_{n+1} = S_n \cdot \left(1 + \alpha \cdot \text{ease}\right)
$$

#### 2. 代码块高亮与一键复制

```js
// 从博客边缘接口拉取近期文章，用于主站「我的空间」卡片预览
export async function fetchRecentPosts(limit = 3) {
  const res = await fetch(`https://blog.supstealer.com/api/posts?limit=${limit}`);
  const { posts } = await res.json();
  return posts.map(({ slug, title, date }) => ({ slug, title, date }));
}
```

#### 3. 折叠块

::: details 展开查看本博客支持的完整拓展语法清单
1. **Callout 提示框**：`> [!NOTE]`、`> [!TIP]`、`> [!IMPORTANT]`、`> [!WARNING]`、`> [!CAUTION]`
2. **数学公式**：行内 `$...$` 与块级 `$$...$$`（由 KaTeX 渲染）
3. **图表渲染**：```` ```mermaid ```` 代码块（支持流程图、时序图、类图、状态图等）
4. **折叠内容**：`::: details 标题 ... :::`
5. **文本标注**：`==高亮==`、`~~删除线~~`、`^上标^`、`~下标~`、`<kbd>按键</kbd>`、脚注 `[^1]`
:::

## 接下来打算写什么

- [x] 搭建极简暗面主站 `supstealer.com` 与「我的空间」8 格矩阵
- [x] 上线支持 Markdown 拓展语法与在线发布的 `blog.supstealer.com`
- [ ] 记录 `music.supstealer.com` 3D 唱片墙零穿模与 WebGL 彩虹光盘着色器的实现笔记
- [ ] 整理 `coin` 量化复盘框架与「不背日语」艾宾浩斯同步机制拆解
- [ ] 填满「我的空间」第 7、8 号新实验项目槽位

感谢来访，愿我们在安静的暗面空间里持续记录、思考与创造。

[^1]: 全站静态资源托管于 GitHub 并经由 Cloudflare Workers 全球边缘节点缓存分发，博客动态数据持久化在 Cloudflare KV 中。
