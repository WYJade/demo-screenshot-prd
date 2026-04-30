# Demo Screenshot PRD - Agent Guide

本指南说明 AI 代理如何使用此技能来帮助用户从 Demo 原型截图并集成到 PRD 文档。

## 触发条件

当用户提到以下关键词时，考虑使用此技能：
- "截图"、"screenshot"
- "Demo"、"原型"、"prototype"
- "PRD"、"需求文档"
- "Notebook"

## 工作流程

### 步骤 1：收集信息

从用户输入中提取以下信息：

```
必需信息：
- url: Demo 原型的 URL
- prdPath: PRD 文档路径（如 docs/prd.md）
- section: 目标章节标题

可选信息：
- steps: 交互步骤列表
- selector: 截图目标选择器
- viewport: 视口设置（desktop/mobile）
```

### 步骤 2：生成配置文件

根据用户需求生成工作流配置：

```json
{
  "url": "<用户提供的 URL>",
  "prdPath": "<PRD 文件路径>",
  "screenshotDir": "./docs/screenshots",
  "tasks": [
    {
      "name": "<任务名称>",
      "section": "<目标章节>",
      "steps": [
        // 根据用户需求生成步骤
      ]
    }
  ]
}
```

### 步骤 3：执行截图

```bash
# 确保依赖已安装
cd .kiro/skills/demo-screenshot-prd
npm install
npm run install-browser

# 执行工作流
npm run workflow -- --config <config-file.json>
```

### 步骤 4：验证结果

1. 检查截图是否生成到指定目录
2. 检查 PRD 文档是否已更新
3. 向用户报告结果

## 交互步骤映射

将用户的自然语言描述转换为步骤配置：

| 用户说 | 转换为 |
|--------|--------|
| "点击登录按钮" | `{ "action": "click", "selector": "#login-btn" }` |
| "等待 2 秒" | `{ "action": "wait", "duration": 2000 }` |
| "滚动到底部" | `{ "action": "scrollToBottom" }` |
| "输入邮箱 test@example.com" | `{ "action": "input", "selector": "input[type='email']", "value": "test@example.com" }` |
| "截图登录表单" | `{ "action": "screenshot", "name": "login-form", "selector": ".login-form" }` |
| "切换到手机视图" | `{ "action": "setViewport", "viewport": "mobile" }` |

## 选择器推断

当用户没有提供精确选择器时，尝试推断：

| 用户描述 | 可能的选择器 |
|----------|--------------|
| "登录按钮" | `#login-btn, .login-button, [data-action='login'], button:has-text('登录')` |
| "导航栏" | `nav, .navigation, .navbar, header` |
| "搜索框" | `#search, .search-input, input[type='search']` |
| "用户头像" | `.avatar, .user-avatar, .profile-image` |
| "弹窗/模态框" | `.modal, .dialog, [role='dialog']` |

## 错误处理

### 常见错误及解决方案

1. **URL 无法访问**
   - 检查 URL 是否正确
   - 确认网络连接
   - 可能需要 VPN 或认证

2. **选择器未找到**
   - 建议用户提供更精确的选择器
   - 尝试使用浏览器开发者工具查找
   - 使用 `waitForSelector` 等待元素出现

3. **章节未找到**
   - 列出 PRD 中的可用章节
   - 询问用户是否创建新章节

4. **Playwright 未安装**
   ```bash
   cd .kiro/skills/demo-screenshot-prd
   npm install
   npm run install-browser
   ```

## 示例对话

### 示例 1：简单截图

```
用户: 请帮我截取 https://demo.app.com 的首页，添加到 docs/prd.md 的 "首页设计" 章节

AI: 好的，我来帮你截取首页并添加到 PRD。

[生成配置并执行]

✅ 已完成：
- 截图保存到: docs/screenshots/homepage-2024-01-15T10-30-00.png
- 已插入到 PRD 的 "首页设计" 章节
```

### 示例 2：多步骤交互

```
用户: 请截取登录流程：
1. 打开 https://demo.app.com
2. 点击登录按钮
3. 截图登录弹窗
4. 填写测试账号
5. 截图填写后的表单
添加到 docs/prd.md 的 "登录功能" 章节

AI: 明白，我来执行这个登录流程的截图任务。

[生成配置]
{
  "url": "https://demo.app.com",
  "prdPath": "docs/prd.md",
  "tasks": [{
    "name": "登录流程",
    "section": "登录功能",
    "steps": [
      { "action": "click", "selector": "#login-btn, .login-button" },
      { "action": "waitForSelector", "selector": ".login-modal" },
      { "action": "screenshot", "name": "login-modal" },
      { "action": "input", "selector": "input[type='email']", "value": "test@example.com" },
      { "action": "input", "selector": "input[type='password']", "value": "test123" },
      { "action": "screenshot", "name": "login-filled" }
    ]
  }]
}

[执行并报告结果]
```

## 最佳实践

1. **确认理解**：在执行前，向用户确认理解的需求
2. **渐进式执行**：复杂任务分步执行，每步确认
3. **提供预览**：执行前展示将要执行的配置
4. **详细报告**：执行后提供详细的结果报告
5. **错误恢复**：遇到错误时提供解决建议
