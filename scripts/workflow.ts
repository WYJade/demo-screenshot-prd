/**
 * Demo Screenshot PRD Workflow
 * 
 * 完整工作流：截图 + 插入 PRD
 * 
 * 用法:
 *   npx ts-node workflow.ts --config workflow-config.json
 */

import * as fs from 'fs';
import * as path from 'path';
import { DemoScreenshotter } from './screenshot';
import { PRDIntegrator } from './prd-integrator';

// 从其他模块重新定义类型（避免循环依赖）
interface ScreenshotResult {
  name: string;
  path: string;
  description?: string;
  timestamp: string;
}

interface ImageInfo {
  path: string;
  name: string;
  description?: string;
  alt?: string;
}

// ============ 类型定义 ============

interface WorkflowStep {
  action: string;
  [key: string]: any;
}

interface WorkflowConfig {
  url: string;
  prdPath: string;
  screenshotDir?: string;
  viewport?: 'desktop' | 'mobile' | { width: number; height: number };
  tasks: WorkflowTask[];
}

interface WorkflowTask {
  name: string;
  description?: string;
  section: string;
  steps: WorkflowStep[];
}

interface WorkflowResult {
  success: boolean;
  tasks: {
    name: string;
    screenshots: ScreenshotResult[];
    prdInserted: boolean;
    error?: string;
  }[];
}

// ============ 主类 ============

export class DemoScreenshotPRDWorkflow {
  private screenshotter: DemoScreenshotter;
  private integrator: PRDIntegrator;
  private config: any;

  constructor(globalConfig: any = {}) {
    this.config = globalConfig;
    this.screenshotter = new DemoScreenshotter(globalConfig);
    this.integrator = new PRDIntegrator();
  }

  /**
   * 执行完整工作流
   */
  async execute(workflowConfig: WorkflowConfig): Promise<WorkflowResult> {
    const results: WorkflowResult = {
      success: true,
      tasks: [],
    };

    const screenshotDir = workflowConfig.screenshotDir || this.config.screenshotDir || './docs/screenshots';

    console.log('🚀 Starting Demo Screenshot PRD Workflow');
    console.log(`📍 URL: ${workflowConfig.url}`);
    console.log(`📄 PRD: ${workflowConfig.prdPath}`);
    console.log(`📁 Screenshots: ${screenshotDir}`);
    console.log('');

    try {
      // 初始化浏览器
      await this.screenshotter.init();

      // 设置视口
      if (workflowConfig.viewport) {
        await this.screenshotter.setViewport(workflowConfig.viewport);
      }

      // 导航到页面
      await this.screenshotter.navigate(workflowConfig.url);

      // 执行每个任务
      for (const task of workflowConfig.tasks) {
        console.log(`\n📋 Task: ${task.name}`);
        if (task.description) {
          console.log(`   ${task.description}`);
        }

        const taskResult = {
          name: task.name,
          screenshots: [] as ScreenshotResult[],
          prdInserted: false,
          error: undefined as string | undefined,
        };

        try {
          // 执行步骤并收集截图
          for (const step of task.steps) {
            await this.screenshotter.executeStep(step as any, screenshotDir);
          }

          // 获取此任务产生的截图
          const allResults = this.screenshotter.getResults();
          // 找出新增的截图（通过比较之前的结果数量）
          const previousCount = results.tasks.reduce((sum, t) => sum + t.screenshots.length, 0);
          taskResult.screenshots = allResults.slice(previousCount);

          // 如果有截图，插入到 PRD
          if (taskResult.screenshots.length > 0) {
            const images: ImageInfo[] = taskResult.screenshots.map(s => ({
              path: s.path,
              name: s.name,
              description: s.description || task.description,
            }));

            const insertResult = this.integrator.insertImages({
              prdPath: workflowConfig.prdPath,
              sectionTitle: task.section,
              images,
              createSectionIfMissing: true,
            });

            taskResult.prdInserted = insertResult.success;
            if (!insertResult.success) {
              taskResult.error = insertResult.message;
              results.success = false;
            }
          }
        } catch (error: any) {
          taskResult.error = error.message;
          results.success = false;
          console.error(`❌ Task failed: ${error.message}`);
        }

        results.tasks.push(taskResult);
      }
    } finally {
      await this.screenshotter.close();
    }

    // 打印总结
    this.printSummary(results);

    return results;
  }

  /**
   * 打印工作流总结
   */
  private printSummary(results: WorkflowResult): void {
    console.log('\n' + '='.repeat(50));
    console.log('📊 Workflow Summary');
    console.log('='.repeat(50));

    let totalScreenshots = 0;
    let successfulTasks = 0;

    for (const task of results.tasks) {
      const status = task.error ? '❌' : '✅';
      console.log(`\n${status} ${task.name}`);
      console.log(`   Screenshots: ${task.screenshots.length}`);
      console.log(`   PRD Updated: ${task.prdInserted ? 'Yes' : 'No'}`);
      
      if (task.error) {
        console.log(`   Error: ${task.error}`);
      } else {
        successfulTasks++;
      }

      totalScreenshots += task.screenshots.length;

      for (const screenshot of task.screenshots) {
        console.log(`   - ${screenshot.name}: ${screenshot.path}`);
      }
    }

    console.log('\n' + '-'.repeat(50));
    console.log(`Total Tasks: ${results.tasks.length}`);
    console.log(`Successful: ${successfulTasks}`);
    console.log(`Total Screenshots: ${totalScreenshots}`);
    console.log(`Overall Status: ${results.success ? '✅ Success' : '❌ Failed'}`);
  }
}

// ============ CLI 入口 ============

async function main() {
  const args = process.argv.slice(2);
  const configIndex = args.indexOf('--config');

  if (configIndex === -1 || !args[configIndex + 1]) {
    console.error(`
Usage: npx ts-node workflow.ts --config <workflow-config.json>

Example workflow-config.json:
{
  "url": "https://demo.example.com",
  "prdPath": "./docs/prd.md",
  "screenshotDir": "./docs/screenshots",
  "viewport": "desktop",
  "tasks": [
    {
      "name": "Login Form",
      "description": "登录表单截图",
      "section": "3.1 登录功能",
      "steps": [
        { "action": "click", "selector": "#login-btn" },
        { "action": "wait", "duration": 1000 },
        { "action": "screenshot", "name": "login-form", "selector": ".login-modal" }
      ]
    }
  ]
}
`);
    process.exit(1);
  }

  const configPath = args[configIndex + 1];

  if (!fs.existsSync(configPath)) {
    console.error(`Config file not found: ${configPath}`);
    process.exit(1);
  }

  const workflowConfig: WorkflowConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

  // 加载全局配置
  const globalConfigPath = path.join(__dirname, '..', 'config.json');
  let globalConfig = {};
  if (fs.existsSync(globalConfigPath)) {
    globalConfig = JSON.parse(fs.readFileSync(globalConfigPath, 'utf-8'));
  }

  const workflow = new DemoScreenshotPRDWorkflow(globalConfig);

  try {
    const results = await workflow.execute(workflowConfig);
    
    // 输出 JSON 结果供程序解析
    if (args.includes('--json')) {
      console.log('\n📋 JSON Results:');
      console.log(JSON.stringify(results, null, 2));
    }

    process.exit(results.success ? 0 : 1);
  } catch (error) {
    console.error('Workflow failed:', error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}
