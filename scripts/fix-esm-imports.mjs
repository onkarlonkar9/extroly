#!/usr/bin/env node
/**
 * Post-build script to fix ESM imports in TypeScript compiled output.
 * Adds .js extensions to relative imports and converts directory imports to index.js.
 * 
 * Handles:
 * - import ... from './module' -> './module.js'
 * - import ... from '../folder' -> '../folder/index.js'
 * - export ... from './module' -> './module.js'
 */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = join(__dirname, '..', 'apps', 'api', 'dist');

/**
 * Recursively processes all .js files in the dist directory.
 */
async function processDirectory(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    
    if (entry.isDirectory()) {
      await processDirectory(fullPath);
    } else if (entry.isFile() && extname(entry.name) === '.js') {
      await fixImportsInFile(fullPath);
    }
  }
}

/**
 * Fixes import/export statements in a single .js file.
 */
async function fixImportsInFile(filePath) {
  let content = await readFile(filePath, 'utf-8');
  let modified = false;

  // Pattern: import/export ... from './path' or '../path' (relative imports only)
  content = content.replace(
    /((import|export).*?from\s+['"])(\.[^'"]+)(['"])/g,
    (match, prefix, keyword, importPath, suffix) => {
      // Skip if already has .js, .mjs, or .cjs extension
      const ext = extname(importPath);
      if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
        return match;
      }

      modified = true;
      const targetPath = join(dirname(filePath), importPath);

      try {
        if (statSync(targetPath).isDirectory()) {
          return `${prefix}${importPath}/index.js${suffix}`;
        }
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
          throw error;
        }
      }

      return `${prefix}${importPath}.js${suffix}`;
    }
  );

  if (modified) {
    await writeFile(filePath, content, 'utf-8');
  }
}

try {
  console.log('Fixing ESM imports in', distPath);
  await processDirectory(distPath);
  console.log('✓ ESM import fixing complete');
} catch (error) {
  console.error('Error fixing ESM imports:', error);
  process.exit(1);
}
