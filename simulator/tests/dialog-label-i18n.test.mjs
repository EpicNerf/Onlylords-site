import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const i18n = fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8');

test('hand fixes replace unrelated log-dialog translations', () => {
  assert.match(i18n, /'zh-CN': \{ 'Cancel': '取消'/);
  assert.match(i18n, /fr: \{ 'Real:': 'Réel :'/);
  assert.match(i18n, /'Cancel': '취소', 'Save': '저장', 'Delete': '삭제'/);
  assert.match(i18n, /ru: \{ 'Save': 'Сохранить'/);
});
