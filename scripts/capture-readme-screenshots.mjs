/* global process, console, localStorage -- Node で動き、localStorage は page.evaluate 内（ブラウザ側）で使う */
// README 用のスクリーンショットを撮る。
// 使い方: npm run build してから node scripts/capture-readme-screenshots.mjs
// サンプルデータを .test-user-data に書き込み、アプリを NODE_ENV=test で起動して docs/images/ に保存する。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { _electron as electron } from '@playwright/test';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs', 'images');
const userData = path.join(root, '.test-user-data');

// 撮影時刻を固定し、何時に撮っても「今日」の画面が埋まるようにする
const NOW = new Date(2026, 11, 4, 16, 20);

const projects = [
  { id: 'p1', name: 'ECサイト リニューアル', description: 'クライアント案件', monthlyCapacity: 0.4 },
  { id: 'p2', name: '社内ツール開発', description: '勤怠連携ツール', monthlyCapacity: 0.3 },
  { id: 'p3', name: '採用サイト保守', description: '月次の更新対応', monthlyCapacity: 0.2 },
  { id: 'p4', name: '勉強会・調査', description: '', monthlyCapacity: 0 },
].map((p) => ({
  ...p,
  isArchived: false,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '2026-09-01T00:00:00.000Z',
}));

// 決まった並びの擬似乱数で、毎回同じデータを作る
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const blocks = [
  ['p1', 'p2', 'p1', 'p3'],
  ['p2', 'p1', 'p4', 'p1'],
  ['p1', 'p3', 'p2', 'p2'],
  ['p1', 'p2', 'p1', 'p4'],
];

const entries = [];
const addEntry = (projectId, start, minutes, description = '') => {
  const end = new Date(start.getTime() + minutes * 60000);
  entries.push({
    id: `e${entries.length + 1}`,
    projectId,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    description,
    createdAt: end.toISOString(),
    updatedAt: end.toISOString(),
  });
  return end;
};

for (let d = new Date(2026, 9, 1); d < new Date(2026, 11, 4); d.setDate(d.getDate() + 1)) {
  if (d.getDay() === 0 || d.getDay() === 6) continue;
  const pattern = blocks[Math.floor(rand() * blocks.length)];
  let t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, Math.floor(rand() * 30));
  pattern.forEach((projectId, i) => {
    t = addEntry(projectId, t, 70 + Math.floor(rand() * 60));
    t = new Date(t.getTime() + (i === 1 ? 60 : 10) * 60000);
  });
}

// 今日: 午前から順に作業し、今は「ECサイト リニューアル」を計測中
const today = (h, m) => new Date(2026, 11, 4, h, m);
addEntry('p2', today(9, 5), 95, '打ち合わせ準備');
addEntry('p1', today(10, 50), 70, '商品一覧の実装');
addEntry('p3', today(13, 0), 45, 'お知らせ更新');
addEntry('p4', today(13, 50), 40, 'Electron の調査');

fs.rmSync(userData, { recursive: true, force: true });
fs.mkdirSync(path.join(userData, 'data'), { recursive: true });
fs.writeFileSync(path.join(userData, 'data', 'projects.json'), JSON.stringify(projects, null, 2));
fs.writeFileSync(path.join(userData, 'data', 'timeEntries.json'), JSON.stringify(entries, null, 2));
fs.mkdirSync(outDir, { recursive: true });

const app = await electron.launch({ args: [root], env: { ...process.env, NODE_ENV: 'test' } });
const page = await app.firstWindow();
await page.clock.install({ time: NOW });
await page.setViewportSize({ width: 1280, height: 820 });
await page.evaluate(() => {
  localStorage.setItem('themeMode', 'light');
  localStorage.setItem('project_activity_log_language', 'ja');
});
await page.reload();
await page.waitForSelector('[data-testid="nav-timer"]');
await page.waitForTimeout(1500);

const shot = async (name) => {
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`saved ${name}.png`);
};

const timerStartedAt = today(14, 45);
await page.clock.setSystemTime(timerStartedAt);
await page.locator('[data-testid="nav-timer"]').click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: /ECサイト リニューアル/ }).first().click();
await page.clock.setSystemTime(NOW);

if (process.env.PAUSE) await page.pause();
await shot('today');

await page.locator('[data-testid="nav-projects"]').click();
await shot('projects');

// 今月は月初で記録が少ないので、埋まっている前の月を写す
await page.locator('[data-testid="nav-dashboard"]').click();
await page.getByRole('button', { name: '前の月へ' }).click();
await shot('reports');

await app.close();
