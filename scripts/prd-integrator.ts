/**
 * PRD Integrator Script
 * 
 * 将截图插入到 PRD 文档的指定章节
 * 
 * 用法:
 *   npx ts-node prd-integrator.ts --prd <prd-file.md> --section <section-title> --images <image1.png,image2.png>
 */

import * as fs from 'fs';
import * as path from 'path';

// ============ 类型定义 ============

export interface ImageInfo {
  path: string;
  name: string;
  description?: string;
  alt?: string;
}

export interface InsertOptions {
  prdPath: string;
  sectionTitle: string;
  images: ImageInfo[];
  position?: 'start' | 'end' | 'after-title';
  createSectionIfMissing?: boolean;
}

export interface InsertResult {
  success: boolean;
  message: string;
  insertedImages: string[];
  sectionFound: boolean;
  sectionCreated: boolean;
}

// ============ 主类 ============

export class PRDIntegrator {
  /**
   * 查找章节在文档中的位置
   * 返回章节标题行的索引和章节级别
   */
  findSection(lines: string[], sectionTitle: string): { index: number; level: number } | null {
    // 标准化搜索标题
    const normalizedSearch = sectionTitle.replace(/^#+\s*/, '').trim().toLowerCase();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // 匹配 Markdown 标题 (# ## ### 等)
      const match = line.match(/^(#{1,6})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const title = match[2].trim().toLowerCase();
        
        // 支持模糊匹配
        if (title === normalizedSearch || title.includes(normalizedSearch) || normalizedSearch.includes(title)) {
          return { index: i, level };
        }
      }
    }

    return null;
  }

  /**
   * 查找章节的结束位置（下一个同级或更高级标题之前）
   */
  findSectionEnd(lines: string[], startIndex: number, level: number): number {
    for (let i = startIndex + 1; i < lines.length; i++) {
      const match = lines[i].match(/^(#{1,6})\s+/);
      if (match && match[1].length <= level) {
        return i;
      }
    }
    return lines.length;
  }

  /**
   * 生成图片的 Markdown 引用
   */
  generateImageMarkdown(image: ImageInfo, prdPath: string): string {
    // 计算相对路径
    const prdDir = path.dirname(prdPath);
    const relativePath = path.relative(prdDir, image.path).replace(/\\/g, '/');
    
    const alt = image.alt || image.description || image.name;
    let markdown = `![${alt}](${relativePath})`;
    
    if (image.description) {
      markdown += `\n*${image.description}*`;
    }
    
    return markdown;
  }

  /**
   * 将图片插入到 PRD 文档的指定章节
   */
  insertImages(options: InsertOptions): InsertResult {
    const {
      prdPath,
      sectionTitle,
      images,
      position = 'after-title',
      createSectionIfMissing = false,
    } = options;

    // 检查 PRD 文件是否存在
    if (!fs.existsSync(prdPath)) {
      return {
        success: false,
        message: `PRD file not found: ${prdPath}`,
        insertedImages: [],
        sectionFound: false,
        sectionCreated: false,
      };
    }

    // 读取文件内容
    const content = fs.readFileSync(prdPath, 'utf-8');
    const lines = content.split('\n');

    // 查找目标章节
    let section = this.findSection(lines, sectionTitle);
    let sectionCreated = false;

    if (!section) {
      if (createSectionIfMissing) {
        // 在文件末尾创建新章节
        const newSectionLevel = 2; // 默认使用 ## 级别
        const newSectionTitle = `${'#'.repeat(newSectionLevel)} ${sectionTitle.replace(/^#+\s*/, '')}`;
        lines.push('', newSectionTitle, '');
        section = { index: lines.length - 2, level: newSectionLevel };
        sectionCreated = true;
        console.log(`📝 Created new section: ${newSectionTitle}`);
      } else {
        // 列出可用章节
        const availableSections = this.listSections(lines);
        return {
          success: false,
          message: `Section not found: "${sectionTitle}". Available sections: ${availableSections.join(', ')}`,
          insertedImages: [],
          sectionFound: false,
          sectionCreated: false,
        };
      }
    }

    // 生成图片 Markdown
    const imageMarkdowns = images.map(img => this.generateImageMarkdown(img, prdPath));
    const imageBlock = '\n' + imageMarkdowns.join('\n\n') + '\n';

    // 确定插入位置
    let insertIndex: number;
    switch (position) {
      case 'start':
        insertIndex = section.index + 1;
        break;
      case 'end':
        insertIndex = this.findSectionEnd(lines, section.index, section.level);
        break;
      case 'after-title':
      default:
        // 在标题后的第一个空行之后插入，或直接在标题后插入
        insertIndex = section.index + 1;
        // 跳过紧跟标题的空行
        while (insertIndex < lines.length && lines[insertIndex].trim() === '') {
          insertIndex++;
        }
        break;
    }

    // 插入图片
    lines.splice(insertIndex, 0, imageBlock);

    // 写回文件
    fs.writeFileSync(prdPath, lines.join('\n'), 'utf-8');

    console.log(`✅ Inserted ${images.length} image(s) into section "${sectionTitle}"`);

    return {
      success: true,
      message: `Successfully inserted ${images.length} image(s) into section "${sectionTitle}"`,
      insertedImages: images.map(img => img.path),
      sectionFound: !sectionCreated,
      sectionCreated,
    };
  }

  /**
   * 列出文档中的所有章节
   */
  listSections(lines: string[]): string[] {
    const sections: string[] = [];
    
    for (const line of lines) {
      const match = line.match(/^(#{1,6})\s+(.+)$/);
      if (match) {
        sections.push(match[2].trim());
      }
    }
    
    return sections;
  }

  /**
   * 获取文档结构（带层级）
   */
  getDocumentStructure(prdPath: string): { level: number; title: string; line: number }[] {
    if (!fs.existsSync(prdPath)) {
      return [];
    }

    const content = fs.readFileSync(prdPath, 'utf-8');
    const lines = content.split('\n');
    const structure: { level: number; title: string; line: number }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(/^(#{1,6})\s+(.+)$/);
      if (match) {
        structure.push({
          level: match[1].length,
          title: match[2].trim(),
          line: i + 1,
        });
      }
    }

    return structure;
  }

  /**
   * 打印文档结构
   */
  printDocumentStructure(prdPath: string): void {
    const structure = this.getDocumentStructure(prdPath);
    
    console.log(`\n📄 Document Structure: ${prdPath}\n`);
    
    for (const section of structure) {
      const indent = '  '.repeat(section.level - 1);
      console.log(`${indent}${section.title} (line ${section.line})`);
    }
  }
}

// ============ CLI 入口 ============

async function main() {
  const args = process.argv.slice(2);
  
  // 解析参数
  const getArg = (name: string): string | undefined => {
    const index = args.indexOf(`--${name}`);
    return index !== -1 ? args[index + 1] : undefined;
  };

  const prdPath = getArg('prd');
  const sectionTitle = getArg('section');
  const imagesArg = getArg('images');
  const listStructure = args.includes('--list');

  const integrator = new PRDIntegrator();

  // 列出文档结构
  if (listStructure && prdPath) {
    integrator.printDocumentStructure(prdPath);
    return;
  }

  // 插入图片
  if (!prdPath || !sectionTitle || !imagesArg) {
    console.error(`
Usage: 
  npx ts-node prd-integrator.ts --prd <prd-file.md> --section <section-title> --images <image1.png,image2.png>
  npx ts-node prd-integrator.ts --prd <prd-file.md> --list

Options:
  --prd       Path to the PRD markdown file
  --section   Target section title (e.g., "3.1 登录功能" or "登录功能")
  --images    Comma-separated list of image paths
  --list      List document structure
`);
    process.exit(1);
  }

  const images: ImageInfo[] = imagesArg.split(',').map(imgPath => ({
    path: imgPath.trim(),
    name: path.basename(imgPath, path.extname(imgPath)),
  }));

  const result = integrator.insertImages({
    prdPath,
    sectionTitle,
    images,
    createSectionIfMissing: true,
  });

  if (result.success) {
    console.log('\n✅ ' + result.message);
  } else {
    console.error('\n❌ ' + result.message);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}
