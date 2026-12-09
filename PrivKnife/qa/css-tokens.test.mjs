import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rootDir = path.resolve(import.meta.dirname, '..');
const variablesPath = path.join(rootDir, 'src/styles/01_utilities/_css-variables.scss');
const appRoot = path.join(rootDir, 'src/app');

function collectSourceFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (
      /\.(scss|ts|html)$/.test(entry.name) &&
      !entry.name.endsWith('.spec.ts') &&
      entry.name !== 'test-fixtures.ts'
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

test('all CSS custom properties referenced in src/app are defined', () => {
  const varsSource = fs.readFileSync(variablesPath, 'utf8');
  const definedTokens = new Set(
    [...varsSource.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((match) => match[1])
  );

  const undefinedReferences = [];
  for (const filePath of collectSourceFiles(appRoot)) {
    const content = fs.readFileSync(filePath, 'utf8');
    const localDefinitions = new Set(
      [...content.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((match) => match[1])
    );

    for (const match of content.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*[,)]/g)) {
      const token = match[1];
      if (!definedTokens.has(token) && !localDefinitions.has(token)) {
        undefinedReferences.push(`${path.relative(rootDir, filePath)}: ${token}`);
      }
    }
  }

  assert.deepEqual(
    undefinedReferences,
    [],
    `Found undefined CSS custom property references:\n${undefinedReferences.join('\n')}`
  );
});
