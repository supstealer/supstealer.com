// Curated navigation data for supstealer.com (Moonshot-inspired dark portal)

window.SUP_DATA = {
  engines: [
    {
      id: "local",
      label: "站内直达",
      placeholder: "搜索书签、输入网址，或按 Enter 跳转首项...",
      url: null,
    },
    {
      id: "google",
      label: "Google",
      placeholder: "在 Google 中搜索，或实时筛选站内书签...",
      url: "https://www.google.com/search?q=",
    },
    {
      id: "kimi",
      label: "Kimi",
      placeholder: "问点难的，让我多想一步 — 直达 Kimi...",
      url: "https://www.kimi.com/?q=",
    },
    {
      id: "bing",
      label: "Bing",
      placeholder: "在 Bing 必应中搜索...",
      url: "https://www.bing.com/search?q=",
    },
    {
      id: "github",
      label: "GitHub",
      placeholder: "在 GitHub 中搜索仓库与代码...",
      url: "https://github.com/search?q=",
    },
    {
      id: "perplexity",
      label: "Perplexity",
      placeholder: "使用 Perplexity 深度检索问题...",
      url: "https://www.perplexity.ai/search?q=",
    },
  ],

  mySpaces: [
    {
      id: "space-start",
      tag: "PAGES · START",
      title: "Start 起始页",
      host: "start.supstealer.com",
      url: "https://start.supstealer.com",
      desc: "托管于 Cloudflare Pages 的专属个人起始空间",
      theme: "prism",
    },
    {
      id: "space-jp",
      tag: "WORKER · BUBEI",
      title: "JP 日语同步",
      host: "jp.supstealer.com",
      url: "https://jp.supstealer.com",
      desc: "不背单词日语学习与云端数据同步服务主入口",
      theme: "monolith",
    },
    {
      id: "space-jp-sync",
      tag: "WORKER · MIRROR",
      title: "JP Sync 节点",
      host: "jp-sync.supstealer.com",
      url: "https://jp-sync.supstealer.com",
      desc: "日语同步服务的独立子域名接入点，低延迟边缘响应",
      theme: "nebula",
    },
    {
      id: "space-lecture",
      tag: "PAGES · LECTURE",
      title: "Lecture 2.0",
      host: "lecture-2-0.pages.dev",
      url: "https://lecture-2-0.pages.dev",
      desc: "在线讲义与演示文档站点，随时跨设备查阅",
      theme: "eclipse",
    },
  ],

  showcaseSlides: [
    {
      id: "ai",
      category: "ai",
      title: "AI 前沿矩阵",
      desc: "汇聚顶尖大语言模型与推理引擎——长上下文阅读、深度研究、编程协作与多模态创作，一键直达。",
      badge: "FRONTIER MODELS",
      items: [
        { name: "Kimi", sub: "月之暗面长上下文与 Agent 旗舰", url: "https://www.kimi.com", tag: "推荐" },
        { name: "Claude", sub: "深度推理、长文写作与工程编程", url: "https://claude.ai", tag: "Coding" },
        { name: "ChatGPT", sub: "全能对话、语音交互与知识探索", url: "https://chatgpt.com", tag: "GPT" },
        { name: "Gemini", sub: "Google 多模态与百万上下文模型", url: "https://gemini.google.com", tag: "Google" },
        { name: "DeepSeek", sub: "高性价比深度思考与开源推理", url: "https://chat.deepseek.com", tag: "R1" },
        { name: "Perplexity", sub: "带溯源引用的实时 AI 搜索引擎", url: "https://www.perplexity.ai", tag: "Search" },
      ],
    },
    {
      id: "dev",
      category: "dev",
      title: "工程与云端",
      desc: "从代码托管、边缘部署到接口调试与架构草图，将高频开发工作流收拢在极简暗面控制台之中。",
      badge: "CLOUD & BUILD",
      items: [
        { name: "Cloudflare Dashboard", sub: "Workers、Pages、DNS 与全球边缘网络", url: "https://dash.cloudflare.com", tag: "Infra" },
        { name: "GitHub", sub: "开源代码托管、Actions 与协作评审", url: "https://github.com", tag: "Git" },
        { name: "Vercel", sub: "现代前端框架预览与边缘发布平台", url: "https://vercel.com", tag: "Deploy" },
        { name: "MDN Web Docs", sub: "权威 Web 标准、CSS 与 JS 接口文档", url: "https://developer.mozilla.org", tag: "Docs" },
        { name: "Excalidraw", sub: "手绘质感白板，快速绘制架构图", url: "https://excalidraw.com", tag: "Diagram" },
        { name: "OpenRouter", sub: "统一 API 路由接入全球主流大模型", url: "https://openrouter.ai", tag: "API" },
      ],
    },
    {
      id: "design",
      category: "design",
      title: "设计、动效与博客",
      desc: "严选设计工程师个人博客与前沿视觉灵感库——研究微交互、弹簧物理曲线与极致网页美学。",
      badge: "CRAFT & MOTION",
      items: [
        { name: "Recent Design", sub: "精选当下前沿界面与设计灵感流", url: "https://recent.design", tag: "Curated" },
        { name: "Rauno Freiberg", sub: "微交互与网页工艺的标杆设计博客", url: "https://rauno.me", tag: "Craft" },
        { name: "Emil Kowalski", sub: "流畅动效与弹簧曲线教科书级博客", url: "https://emilkowal.ski", tag: "Motion" },
        { name: "Godly", sub: "高动效、高质感网页设计灵感聚合", url: "https://godly.website", tag: "Web" },
        { name: "Josh W. Comeau", sub: "充满趣味互动组件的前端技术博客", url: "https://www.joshwcomeau.com", tag: "Blog" },
        { name: "Anthony Fu", sub: "极简细节与开源创造者的数字花园", url: "https://antfu.me", tag: "Garden" },
      ],
    },
  ],

  categories: [
    { id: "all", label: "全部" },
    { id: "fav", label: "已收藏" },
    { id: "mine", label: "我的服务" },
    { id: "ai", label: "AI 模型" },
    { id: "dev", label: "开发部署" },
    { id: "design", label: "设计动效" },
    { id: "tools", label: "效率工具" },
    { id: "read", label: "阅读社区" },
    { id: "custom", label: "自定义" },
  ],

  bookmarks: [
    // 我的服务
    { id: "b-start", name: "Start 起始页", desc: "个人 Cloudflare Pages 起始页", url: "https://start.supstealer.com", cat: "mine", icon: "compass", tags: ["pages", "start", "起始页", "我的"] },
    { id: "b-jp", name: "JP 日语同步", desc: "不背单词日语同步主站", url: "https://jp.supstealer.com", cat: "mine", icon: "globe", tags: ["jp", "日语", "bubei", "sync"] },
    { id: "b-jpsync", name: "JP Sync 节点", desc: "日语同步 Worker 镜像域名", url: "https://jp-sync.supstealer.com", cat: "mine", icon: "sync", tags: ["jp-sync", "日语", "worker"] },
    { id: "b-lecture", name: "Lecture 2.0", desc: "在线讲义与演示文稿", url: "https://lecture-2-0.pages.dev", cat: "mine", icon: "book", tags: ["lecture", "讲义", "pages"] },
    { id: "b-cf", name: "Cloudflare 控制台", desc: "域名 DNS、Workers 与 Pages 管理", url: "https://dash.cloudflare.com", cat: "mine", icon: "cloud", tags: ["cf", "cloudflare", "dns", "workers"] },

    // AI 模型
    { id: "b-kimi", name: "Kimi 智能助手", desc: "月之暗面旗舰 AI，长上下文与 Agent 协作", url: "https://www.kimi.com", cat: "ai", icon: "moon", tags: ["moonshot", "月之暗面", "ai", "kimi"] },
    { id: "b-moonshot-api", name: "Moonshot 开放平台", desc: "月之暗面 API 控制台与开发者文档", url: "https://platform.moonshot.cn", cat: "ai", icon: "sparkles", tags: ["moonshot", "api", "kimi", "开放平台"] },
    { id: "b-chatgpt", name: "ChatGPT", desc: "OpenAI 对话助手与深度推理工作台", url: "https://chatgpt.com", cat: "ai", icon: "chat", tags: ["openai", "gpt", "ai"] },
    { id: "b-claude", name: "Claude", desc: "Anthropic 模型，擅长编程、写作与架构分析", url: "https://claude.ai", cat: "ai", icon: "cpu", tags: ["anthropic", "claude", "coding", "ai"] },
    { id: "b-gemini", name: "Gemini", desc: "Google 多模态 AI 助手与长上下文推理", url: "https://gemini.google.com", cat: "ai", icon: "diamond", tags: ["google", "gemini", "ai"] },
    { id: "b-deepseek", name: "DeepSeek", desc: "深度求索对话与开源推理模型", url: "https://chat.deepseek.com", cat: "ai", icon: "wave", tags: ["deepseek", "r1", "ai", "国产"] },
    { id: "b-perplexity", name: "Perplexity", desc: "实时联网溯源的 AI 问答搜索引擎", url: "https://www.perplexity.ai", cat: "ai", icon: "search", tags: ["search", "research", "ai"] },
    { id: "b-hf", name: "Hugging Face", desc: "全球开源大模型、权重与数据集社区", url: "https://huggingface.co", cat: "ai", icon: "cube", tags: ["models", "opensource", "ml", "ai"] },
    { id: "b-openrouter", name: "OpenRouter", desc: "统一接口聚合调用多厂商前沿模型", url: "https://openrouter.ai", cat: "ai", icon: "route", tags: ["api", "llm", "gateway", "ai"] },

    // 开发部署
    { id: "b-github", name: "GitHub", desc: "全球代码仓库、开源生态与 CI/CD", url: "https://github.com", cat: "dev", icon: "code", tags: ["git", "repo", "开源", "代码"] },
    { id: "b-vercel", name: "Vercel", desc: "现代 Web 应用部署与边缘预览平台", url: "https://vercel.com", cat: "dev", icon: "triangle", tags: ["nextjs", "deploy", "frontend"] },
    { id: "b-mdn", name: "MDN Web Docs", desc: "HTML、CSS、JavaScript 与 Web API 权威参考", url: "https://developer.mozilla.org", cat: "dev", icon: "terminal", tags: ["docs", "web", "css", "js"] },
    { id: "b-npm", name: "npm Registry", desc: "JavaScript / TypeScript 生态包检索", url: "https://www.npmjs.com", cat: "dev", icon: "package", tags: ["node", "js", "packages"] },
    { id: "b-codepen", name: "CodePen", desc: "前端动效、CSS 与 Shader 实时实验场", url: "https://codepen.io", cat: "dev", icon: "layers", tags: ["css", "animation", "demo"] },
    { id: "b-caniuse", name: "Can I Use", desc: "查询浏览器对现代 CSS / JS 特性的兼容性", url: "https://caniuse.com", cat: "dev", icon: "check", tags: ["browser", "css", "compat"] },
    { id: "b-cfdocs", name: "Cloudflare Docs", desc: "Workers、D1、R2 与零信任完整开发文档", url: "https://developers.cloudflare.com", cat: "dev", icon: "cloud", tags: ["workers", "d1", "r2", "docs"] },
    { id: "b-stackoverflow", name: "Stack Overflow", desc: "经典工程问答与疑难排查知识库", url: "https://stackoverflow.com", cat: "dev", icon: "stack", tags: ["qa", "debug", "dev"] },

    // 设计动效
    { id: "b-recent", name: "Recent Design", desc: "前沿高质感设计作品与界面趋势精选", url: "https://recent.design", cat: "design", icon: "spark", tags: ["inspiration", "ui", "design", "灵感"] },
    { id: "b-godly", name: "Godly", desc: "聚焦顶级网页动效与交互排版的灵感库", url: "https://godly.website", cat: "design", icon: "orbit", tags: ["web", "animation", "inspiration", "动效"] },
    { id: "b-moonshot-cn", name: "Moonshot AI 官网", desc: "月之暗面官网 — 暗黑极简与折射光晕参考", url: "https://www.moonshot.cn", cat: "design", icon: "moon", tags: ["月之暗面", "参考", "动效"] },
    { id: "b-rauno", name: "Rauno Freiberg", desc: "顶级 Design Engineer 个人站与微交互作品集", url: "https://rauno.me", cat: "design", icon: "cursor", tags: ["blog", "motion", "craft", "博客"] },
    { id: "b-emil", name: "Emil Kowalski", desc: "Sonner 作者博客，专注克制丝滑的网页动效", url: "https://emilkowal.ski", cat: "design", icon: "motion", tags: ["blog", "animations", "easing", "博客"] },
    { id: "b-josh", name: "Josh W. Comeau", desc: "极客互动式技术博客，物理弹簧与 CSS 教程", url: "https://www.joshwcomeau.com", cat: "design", icon: "play", tags: ["blog", "css", "react", "博客"] },
    { id: "b-antfu", name: "Anthony Fu", desc: "Vue / Vite 核心成员的极简数字花园", url: "https://antfu.me", cat: "design", icon: "flower", tags: ["blog", "vue", "中文", "博客"] },
    { id: "b-innei", name: "Innei (Shiro)", desc: "中文独立博客动效标杆，丰富弹簧过渡体验", url: "https://innei.in", cat: "design", icon: "feather", tags: ["blog", "shiro", "中文", "博客"] },
    { id: "b-figma", name: "Figma", desc: "协作式界面设计、原型与设计系统工具", url: "https://www.figma.com", cat: "design", icon: "pen", tags: ["ui", "prototype", "design"] },

    // 效率工具
    { id: "b-notion", name: "Notion", desc: "文档、知识库与个人项目管理空间", url: "https://www.notion.so", cat: "tools", icon: "doc", tags: ["notes", "wiki", "笔记"] },
    { id: "b-linear", name: "Linear", desc: "极致速度与交互工艺的现代项目管理工具", url: "https://linear.app", cat: "tools", icon: "bolt", tags: ["issue", "pm", "ui"] },
    { id: "b-excalidraw", name: "Excalidraw", desc: "开箱即用的手绘风格矢量白板工具", url: "https://excalidraw.com", cat: "tools", icon: "grid", tags: ["whiteboard", "draw", "画图"] },
    { id: "b-squoosh", name: "Squoosh", desc: "Google 出品浏览器端无损/高压缩图片工具", url: "https://squoosh.app", cat: "tools", icon: "image", tags: ["compress", "webp", "图片"] },
    { id: "b-transform", name: "Transform Tools", desc: "JSON、TS、SVG、CSS 多格式即时互转", url: "https://transform.tools", cat: "tools", icon: "shuffle", tags: ["json", "svg", "typescript", "转换"] },
    { id: "b-regex101", name: "Regex101", desc: "实时高亮解释与调试正则表达式利器", url: "https://regex101.com", cat: "tools", icon: "brackets", tags: ["regex", "正则", "工具"] },
    { id: "b-raycast", name: "Raycast", desc: "高效键盘启动器与开发者扩展生态", url: "https://www.raycast.com", cat: "tools", icon: "command", tags: ["launcher", "mac", "效率"] },

    // 阅读社区
    { id: "b-hn", name: "Hacker News", desc: "全球硅谷与独立开发者前沿技术讨论社区", url: "https://news.ycombinator.com", cat: "read", icon: "news", tags: ["tech", "startup", "社区"] },
    { id: "b-v2ex", name: "V2EX", desc: "中文创意工作者与程序员技术交流社区", url: "https://www.v2ex.com", cat: "read", icon: "forum", tags: ["中文", "社区", "程序员"] },
    { id: "b-sspai", name: "少数派", desc: "数字生活、效率工具与优质软件评测", url: "https://sspai.com", cat: "read", icon: "bookmark", tags: ["中文", "效率", "阅读"] },
    { id: "b-ruanyf", name: "阮一峰科技周刊", desc: "每周五更新的中文互联网技术与独立项目精选", url: "https://www.ruanyifeng.com/blog/", cat: "read", icon: "book", tags: ["周刊", "中文", "blog"] },
    { id: "b-bilibili", name: "Bilibili", desc: "技术教程、创意影像与深度科普视频站", url: "https://www.bilibili.com", cat: "read", icon: "video", tags: ["视频", "b站", "学习"] },
    { id: "b-youtube", name: "YouTube", desc: "全球视频内容与开发者大会演讲录像", url: "https://www.youtube.com", cat: "read", icon: "play", tags: ["video", "talks", "视频"] },
    { id: "b-x", name: "X (Twitter)", desc: "第一时间追踪 AI 研究与设计工程动态", url: "https://x.com", cat: "read", icon: "signal", tags: ["twitter", "ai", "资讯"] },
    { id: "b-ph", name: "Product Hunt", desc: "每日发掘全球最新独立产品与 AI 工具", url: "https://www.producthunt.com", cat: "read", icon: "rocket", tags: ["products", "indie", "新产品"] },
  ],
};
