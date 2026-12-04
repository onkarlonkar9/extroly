// Add .js extensions to relative imports for ES modules
import { readdir, readFile, writeFile } from 'fs/promises';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = join(__dirname, '../apps/api/dist');

// Step 1: Add __dirname/__filename polyfill to all files
const dirnamePolyfill = `
import { fileURLToPath as __fileURLToPath } from 'url';
import { dirname as __getDirname } from 'path';
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __getDirname(__filename);
`;

async function addDirnamePolyfill(filePath) {
  const content = await readFile(filePath, 'utf8');
  
  // Skip if already has polyfill
  if (content.includes('__fileURLToPath')) return;
  
  // Skip if doesn't use __dirname or __filename
  if (!content.includes('__dirname') && !content.includes('__filename')) return;
  
  // Add polyfill at the top after imports
  const lines = content.split('\n');
  let insertIndex = 0;
  
  // Find the last import statement
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('import ')) {
      insertIndex = i + 1;
    }
  }
  
  lines.splice(insertIndex, 0, dirnamePolyfill);
  await writeFile(filePath, lines.join('\n'));
}

// Step 2: Fix import paths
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
      await addDirnamePolyfill(path);
      await fixFile(path);
    }
  }
}

await walkDir(distPath);
console.log('ESM imports fixed and __dirname polyfills added!');
