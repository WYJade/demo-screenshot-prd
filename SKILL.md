# Demo Screenshot PRD Skill

自动从 Demo 原型页面截图并集成到 PRD 文档的指定章节。

## 功能概述

- 打开 Demo 原型 URL
- 支持多步骤交互（点击、滚动、输入、等待）
- 定位指定模块/页面位置截图
- 自动将截图插入到 PRD 文档的对应章节

## 使用方式

### 基本用法

```
请帮我从 Demo 截图并添加到 PRD：
- URL: https://demo.example.com/prototype
- 截图目标: 登录表单模块
- 插入章节: ## 3.1 登录功能
```

### 多步骤交互截图

```
请帮我截取以下流程的截图：
- URL: https://demo.example.com
- 步骤:
  1. 点击 "登录" 按钮
  2. 等待 2 秒
  3. 截图登录弹窗
- 插入到: docs/prd.md 的 "用户认证" 章节
```

## 关键词

- demo
- screenshot
- 截图
- PRD
- 原型
- prototype
- notebook

## 工作流程

### 1. 解析用户输入

从用户输入中提取：
- `url`: Demo 原型的 URL
- `steps`: 交互步骤列表（可选）
- `target`: 截图目标选择器或描述
- `section`: PRD 文档中的目标章节
- `prdPath`: PRD 文档路径

### 2. 执行截图流程

使用 Playwright 执行以下操作：

```typescript
// 伪代码示意
const browser = await playwright.chromium.launch();
const page = await browser.newPage();
await page.goto(url);

// 执行交互步骤
for (const step of steps) {
  switch (step.action) {
    case 'click':
      await page.click(step.selector);
      break;
    case 'scroll':
      await page.evaluate((selector) => {
        document.querySelector(selector)?.scrollIntoView();
      }, step.selector);
      break;
    case 'wait':
      await page.waitForTimeout(step.duration);
      break;
    case 'input':
      await page.fill(step.selector, step.value);
      break;
  }
}

// 截图
const screenshot = await page.screenshot({
  path: screenshotPath,
  fullPage: false,
  clip: targetArea // 可选：指定区域
});
```

### 3. 插入到 PRD 文档

找到目标章节并插入截图引用：

```markdown
## 3.1 登录功能

![登录表单截图](./screenshots/login-form-2024-01-15.png)

用户可以通过登录表单...
```

## 交互步骤格式

支持的步骤类型：

| 动作 | 参数 | 示例 |
|------|------|------|
| `click` | selector | `{ action: "click", selector: "#login-btn" }` |
| `scroll` | selector | `{ action: "scroll", selector: ".footer" }` |
| `wait` | duration (ms) | `{ action: "wait", duration: 2000 }` |
| `input` | selector, value | `{ action: "input", selector: "#email", value: "test@example.com" }` |
| `hover` | selector | `{ action: "hover", selector: ".dropdown" }` |
| `screenshot` | name, selector? | `{ action: "screenshot", name: "step1", selector: ".modal" }` |

## 配置选项

在 `.kiro/skills/demo-screenshot-prd/config.json` 中配置：

```json
{
  "screenshotDir": "./docs/screenshots",
  "defaultViewport": {
    "width": 1920,
    "height": 1080
  },
  "defaultTimeout": 30000,
  "imageFormat": "png",
  "quality": 90
}
```

## 依赖要求

需要安装 Playwright：

```bash
npm install playwright
npx playwright install chromium
```

## 示例场景

### 场景 1：简单页面截图

```
用户: 请截取 https://demo.app.com 的首页 hero 区域，添加到 docs/prd.md 的 "首页设计" 章节

AI 执行:
1. 打开 URL
2. 定位 hero 区域 (通常是 .hero, #hero, [data-section="hero"])
3. 截图保存到 docs/screenshots/hero-{timestamp}.png
4. 在 PRD 的 "首页设计" 章节插入图片引用
```

### 场景 2：多步骤交互截图

```
用户: 请截取用户注册流程：
- URL: https://demo.app.com
- 步骤:
  1. 点击 "注册" 按钮
  2. 填写邮箱 test@example.com
  3. 截图注册表单
  4. 点击提交
  5. 等待 2 秒
  6. 截图成功页面
- 添加到 docs/prd.md 的 "注册流程" 章节

AI 执行:
1. 打开 URL
2. 执行每个步骤
3. 在 screenshot 步骤时保存截图
4. 将所有截图按顺序插入到目标章节
```

### 场景 3：响应式截图

```
用户: 请分别截取移动端和桌面端的导航栏，添加到 "响应式设计" 章节

AI 执行:
1. 设置桌面视口 (1920x1080)，截图导航栏
2. 设置移动视口 (375x667)，截图导航栏
3. 将两张截图都插入到目标章节
```

## 错误处理

- **URL 无法访问**: 提示用户检查 URL 或网络连接
- **选择器未找到**: 尝试智能匹配或提示用户提供更精确的选择器
- **章节未找到**: 列出可用章节供用户选择
- **截图失败**: 重试或提供手动截图指导

## 最佳实践

1. **使用语义化选择器**: 优先使用 `data-testid`、`aria-label` 等稳定选择器
2. **添加适当等待**: 在动态内容加载后再截图
3. **命名规范**: 截图文件名应包含功能描述和时间戳
4. **图片优化**: 大图片考虑压缩或裁剪关键区域
