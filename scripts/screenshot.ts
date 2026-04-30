/**
 * Demo Screenshot Script
 * 
 * 使用 Playwright 打开 Demo 页面，执行交互步骤，并截图
 * 
 * 用法:
 *   npx ts-node screenshot.ts --config screenshot-config.json
 */

import { chromium, Browser, Page, BrowserContext } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

// ============ 类型定义 ============

interface ViewportConfig {
  width: number;
  height: number;
}

interface ScreenshotConfig {
  screenshotDir: string;
  defaultViewport: ViewportConfig;
  mobileViewport: ViewportConfig;
  defaultTimeout: number;
  imageFormat: 'png' | 'jpeg';
  quality: number;
  waitAfterNavigation: number;
  waitAfterInteraction: number;
}

type InteractionStep =
  | { action: 'click'; selector: string; description?: string }
  | { action: 'scroll'; selector: string; description?: string }
  | { action: 'scrollToBottom'; description?: string }
  | { action: 'wait'; duration: number; description?: string }
  | { action: 'waitForSelector'; selector: string; timeout?: number; description?: string }
  | { action: 'input'; selector: string; value: string; description?: string }
  | { action: 'hover'; selector: string; description?: string }
  | { action: 'screenshot'; name: string; selector?: string; fullPage?: boolean; description?: string }
  | { action: 'setViewport'; viewport: 'desktop' | 'mobile' | ViewportConfig; description?: string };

interface ScreenshotTask {
  url: string;
  steps: InteractionStep[];
  outputDir?: string;
  viewport?: 'desktop' | 'mobile' | ViewportConfig;
}

export interface ScreenshotResult {
  name: string;
  path: string;
  description?: string;
  timestamp: string;
}

// ============ 主类 ============

export class DemoScreenshotter {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: ScreenshotConfig;
  private results: ScreenshotResult[] = [];

  constructor(config: Partial<ScreenshotConfig> = {}) {
    this.config = {
      screenshotDir: './docs/screenshots',
      defaultViewport: { width: 1920, height: 1080 },
      mobileViewport: { width: 375, height: 667 },
      defaultTimeout: 30000,
      imageFormat: 'png',
      quality: 90,
      waitAfterNavigation: 1000,
      waitAfterInteraction: 500,
      ...config,
    };
  }

  /**
   * 初始化浏览器
   */
  async init(): Promise<void> {
    this.browser = await chromium.launch({
      headless: true,
    });
    this.context = await this.browser.newContext({
      viewport: this.config.defaultViewport,
    });
    this.page = await this.context.newPage();
    this.page.setDefaultTimeout(this.config.defaultTimeout);
  }

  /**
   * 关闭浏览器
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.context = null;
      this.page = null;
    }
  }

  /**
   * 设置视口大小
   */
  async setViewport(viewport: 'desktop' | 'mobile' | ViewportConfig): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    let size: ViewportConfig;
    if (viewport === 'desktop') {
      size = this.config.defaultViewport;
    } else if (viewport === 'mobile') {
      size = this.config.mobileViewport;
    } else {
      size = viewport;
    }

    await this.page.setViewportSize(size);
  }

  /**
   * 导航到 URL
   */
  async navigate(url: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    console.log(`📍 Navigating to: ${url}`);
    await this.page.goto(url, { waitUntil: 'networkidle' });
    await this.page.waitForTimeout(this.config.waitAfterNavigation);
  }

  /**
   * 执行单个交互步骤
   */
  async executeStep(step: InteractionStep, outputDir: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');

    const description = step.description || '';
    
    switch (step.action) {
      case 'click':
        console.log(`🖱️  Clicking: ${step.selector} ${description}`);
        await this.page.click(step.selector);
        await this.page.waitForTimeout(this.config.waitAfterInteraction);
        break;

      case 'scroll':
        console.log(`📜 Scrolling to: ${step.selector} ${description}`);
        await this.page.evaluate((selector) => {
          const element = document.querySelector(selector);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, step.selector);
        await this.page.waitForTimeout(this.config.waitAfterInteraction);
        break;

      case 'scrollToBottom':
        console.log(`📜 Scrolling to bottom ${description}`);
        await this.page.evaluate(() => {
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        });
        await this.page.waitForTimeout(this.config.waitAfterInteraction);
        break;

      case 'wait':
        console.log(`⏳ Waiting ${step.duration}ms ${description}`);
        await this.page.waitForTimeout(step.duration);
        break;

      case 'waitForSelector':
        console.log(`⏳ Waiting for selector: ${step.selector} ${description}`);
        await this.page.waitForSelector(step.selector, {
          timeout: step.timeout || this.config.defaultTimeout,
        });
        break;

      case 'input':
        console.log(`⌨️  Typing into: ${step.selector} ${description}`);
        await this.page.fill(step.selector, step.value);
        await this.page.waitForTimeout(this.config.waitAfterInteraction);
        break;

      case 'hover':
        console.log(`👆 Hovering: ${step.selector} ${description}`);
        await this.page.hover(step.selector);
        await this.page.waitForTimeout(this.config.waitAfterInteraction);
        break;

      case 'screenshot':
        await this.takeScreenshot(step.name, outputDir, step.selector, step.fullPage, description);
        break;

      case 'setViewport':
        console.log(`📐 Setting viewport: ${JSON.stringify(step.viewport)} ${description}`);
        await this.setViewport(step.viewport);
        break;
    }
  }

  /**
   * 截图
   */
  async takeScreenshot(
    name: string,
    outputDir: string,
    selector?: string,
    fullPage?: boolean,
    description?: string
  ): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');

    // 确保输出目录存在
    const dir = outputDir || this.config.screenshotDir;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 生成文件名
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `${name}-${timestamp}.${this.config.imageFormat}`;
    const filepath = path.join(dir, filename);

    console.log(`📸 Taking screenshot: ${name} ${description || ''}`);

    // 截图选项
    const options: any = {
      path: filepath,
      type: this.config.imageFormat,
    };

    if (this.config.imageFormat === 'jpeg') {
      options.quality = this.config.quality;
    }

    if (selector) {
      // 截取特定元素
      const element = await this.page.$(selector);
      if (element) {
        await element.screenshot(options);
      } else {
        console.warn(`⚠️  Selector not found: ${selector}, taking full page screenshot`);
        options.fullPage = true;
        await this.page.screenshot(options);
      }
    } else if (fullPage) {
      options.fullPage = true;
      await this.page.screenshot(options);
    } else {
      // 截取当前视口
      await this.page.screenshot(options);
    }

    console.log(`✅ Screenshot saved: ${filepath}`);

    // 记录结果
    this.results.push({
      name,
      path: filepath,
      description,
      timestamp,
    });

    return filepath;
  }

  /**
   * 执行完整的截图任务
   */
  async execute(task: ScreenshotTask): Promise<ScreenshotResult[]> {
    this.results = [];
    const outputDir = task.outputDir || this.config.screenshotDir;

    try {
      await this.init();

      // 设置初始视口
      if (task.viewport) {
        await this.setViewport(task.viewport);
      }

      // 导航到页面
      await this.navigate(task.url);

      // 执行所有步骤
      for (const step of task.steps) {
        await this.executeStep(step, outputDir);
      }

      return this.results;
    } finally {
      await this.close();
    }
  }

  /**
   * 获取截图结果
   */
  getResults(): ScreenshotResult[] {
    return this.results;
  }
}

// ============ CLI 入口 ============

async function main() {
  const args = process.argv.slice(2);
  const configIndex = args.indexOf('--config');
  
  if (configIndex === -1 || !args[configIndex + 1]) {
    console.error('Usage: npx ts-node screenshot.ts --config <config-file.json>');
    process.exit(1);
  }

  const configPath = args[configIndex + 1];
  
  if (!fs.existsSync(configPath)) {
    console.error(`Config file not found: ${configPath}`);
    process.exit(1);
  }

  const taskConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  
  // 加载全局配置
  const globalConfigPath = path.join(__dirname, '..', 'config.json');
  let globalConfig = {};
  if (fs.existsSync(globalConfigPath)) {
    globalConfig = JSON.parse(fs.readFileSync(globalConfigPath, 'utf-8'));
  }

  const screenshotter = new DemoScreenshotter(globalConfig);
  
  try {
    const results = await screenshotter.execute(taskConfig);
    console.log('\n📋 Screenshot Results:');
    console.log(JSON.stringify(results, null, 2));
  } catch (error) {
    console.error('Screenshot failed:', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}
