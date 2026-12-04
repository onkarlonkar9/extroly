// Add .js extensions to relative imports for ES modules
import { readdir, readFile, writeFile } from 'fs/promises';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = join(__dirname, '../apps/api/dist');

async function fixFile(filePath) {
  const content = await readFile(filePath, 'utf8');
  const fileDir = dirname(filePath);
  
  // Match: from './something' or from "../something" but not from '@nestjs/...'
  const fixed = content.replace(
    /from ['"](\.[^'"]+)['"]/g,
    (match, importPath) => {
      if (importPath.endsWith('.js')) return match;
      
      // Resolve the import path relative to current file
      const resolved = resolve(fileDir, importPath);
      
      // Check if it's a directory (barrel export with index.js)
      if (existsSync(resolved) && existsSync(join(resolved, 'index.js'))) {
        return `from '${importPath}/index.js'`;
      }
      
      // Otherwise, add .js extension
      return `from '${importPath}.js'`;
    }
  );
  
  if (fixed !== content) {
    await writeFile(filePath, fixed);
  }
}

async function walkDir(dir) {
  const files = await readdir(dir, { withFileTypes: true });
  for (const file of files) {
    const path = join(dir, file.name);
    if (file.isDirectory()) {
      await walkDir(path);
    } else if (file.name.endsWith('.js')) {
      await fixFile(path);
    }
  }
}

await walkDir(distPath);
console.log('ESM imports fixed!');
