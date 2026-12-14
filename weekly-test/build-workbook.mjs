import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { SpreadsheetFile, Workbook } from '@oai/artifact-tool';

const root = path.resolve('weekly-test');
const source = await fs.readFile(path.join(root, 'editions.js'), 'utf8');
const window = {};
vm.runInNewContext(source, { window });
const [editionId, previewDir] = process.argv.slice(2);
const edition = editionId
  ? window.weeklyTestEditions.find(item => item.id === editionId)
  : window.weeklyTestEditions[0];
if (edition?.format !== 'gsb' || !edition.workbook) {
  throw new Error('Choose a GSB edition with a workbook download path.');
}

const workbook = Workbook.create();
const results = workbook.worksheets.add('填写结果');
const questions = workbook.worksheets.add('题目与判定');
const screenshots = workbook.worksheets.add('截图证据');
const suggestions = workbook.worksheets.add('优化建议');
const font = 'Helvetica Neue';
const ink = '#233B50';
const text = '#253238';
const muted = '#536674';
const rule = '#C8D7E3';
const section = '#E8F0F6';
const header = '#F2F2F2';
const input = '#FFF4D6';

function set(sheet, address, value) {
  sheet.getRange(address).values = [[value]];
}

function base(sheet, title, columns, lastRow) {
  const last = Object.keys(columns).at(-1);
  sheet.showGridLines = false;
  sheet.getRange(`B2:${last}${lastRow}`).format = {
    font: { name: font, size: 10, color: text }, verticalAlignment: 'center',
  };
  sheet.getRange('A:A').format.columnWidth = 2.83203125;
  for (const [column, width] of Object.entries(columns)) {
    sheet.getRange(`${column}:${column}`).format.columnWidth = width;
  }
  set(sheet, 'B2', title);
  sheet.getRange('B2').format.font = { name: font, size: 14, bold: true, color: ink };
  sheet.getRange(`B2:${last}2`).format.rowHeight = 24;
  sheet.getRange(`B2:${last}2`).format.borders = { bottom: { style: 'thin', color: rule } };
  set(sheet, 'B3', sheet.name);
  sheet.getRange('B3').format.font.color = muted;
}

function band(sheet, range, fill = header) {
  sheet.getRange(range).format = {
    fill, font: { name: font, size: 10, bold: true, color: ink },
    horizontalAlignment: 'center', verticalAlignment: 'center', rowHeight: 14,
  };
}

function gutter(sheet, row) {
  set(sheet, `A${row}`, 'x');
  sheet.getRange(`A${row}`).format.font = { name: font, size: 10, color: '#8296A5' };
}

function rowHeight(value, columns) {
  const lines = value.split('\n').reduce((total, line) => {
    const width = [...line].reduce((units, char) => units + (/[\u0100-\uFFFF]/.test(char) ? 2 : 1), 0);
    return total + Math.max(1, Math.ceil(width / columns));
  }, 0);
  return lines === 1 ? 14 : 14 * lines + 4;
}

function dropdown(sheet, range, values) {
  sheet.getRange(range).dataValidation = { rule: { type: 'list', values } };
}

const first = 12;
const last = first + edition.tasks.length - 1;
base(results, edition.title, { B: 9, C: 9, D: 32, E: 21, F: 13, G: 16, H: 11, I: 38, J: 15 }, last + 2);
set(results, 'B5', `${edition.label.replace(' · ', ' ')}（${edition.period}）`);
results.getRange('B6:G6').values = [['Good', 'Same', 'Bad', '未对比', '必做待填', '未选做']];
band(results, 'B6:G6', section);
gutter(results, 6);
const countRange = column => `$${column}$${first}:$${column}$${last}`;
const verdicts = countRange('H');
const states = countRange('J');
results.getRange('B7:G7').formulas = [[
  ...['B', 'C', 'D'].map(column => `=COUNTIFS(${verdicts},${column}6,${states},"已对比")`),
  `=COUNTIFS(${states},E6)`,
  `=COUNTIFS(${countRange('C')},"必做",${states},"<>已对比",${states},"<>未对比")`,
  `=COUNTIFS(${states},G6)`,
]];
results.getRange('B7:G7').format.horizontalAlignment = 'right';
results.getRange('B7:G7').setNumberFormat('0');
set(results, 'B8', '先看「题目与判定」，在两款产品里各做一次，再回来填两边结果、GSB 和一句实际体验。');
set(results, 'B9', 'Good 表示 xopc 更好，Same 表示体验相当，Bad 表示 WorkBuddy 更好。');
set(results, 'B10', '产品能力缺失选「未通过」。账号、设备等条件不具备时选「无法测试」，写原因并留空 GSB。');
results.getRange('B11:J11').values = [[
  '题号', '类型', '任务', '试用顺序', 'xopc 结果', 'WorkBuddy 结果', 'GSB', '实际体验或原因', '填写状态',
]];
band(results, 'B11:J11');
gutter(results, 11);
results.getRange(`B${first}:J${last}`).format.wrapText = true;
results.getRange(`F${first}:I${last}`).format.fill = input;
results.getRange(`F${first}:H${last}`).format.horizontalAlignment = 'center';
results.getRange(`B${first}:C${last}`).format.horizontalAlignment = 'center';
for (const [index, task] of edition.tasks.entries()) {
  const row = first + index;
  const order = index % 2 ? 'WorkBuddy → xopc' : 'xopc → WorkBuddy';
  results.getRange(`B${row}:E${row}`).values = [[index + 1, task.optional ? '选做' : '必做', task.title, order]];
  results.getRange(`B${row}:J${row}`).format.rowHeight = Math.max(30, rowHeight(task.title, 32));
  const fields = `F${row}:H${row}`;
  const note = `TRIM(I${row})`;
  const emptyRow = `AND(COUNTA(${fields})=0,${note}="")`;
  const incomplete = `OR(F${row}="",G${row}="",${note}="")`;
  const blocked = `OR(F${row}="无法测试",G${row}="无法测试")`;
  results.getRange(`J${row}`).formulas = [[
    `=IF(${emptyRow},IF(C${row}="选做","未选做","待测"),IF(${incomplete},"待补记录",IF(${blocked},IF(H${row}="","未对比","请清空 GSB"),IF(H${row}="","待选 GSB","已对比"))))`,
  ]];
}
dropdown(results, `F${first}:G${last}`, ['通过', '未通过', '无法测试']);
dropdown(results, `H${first}:H${last}`, ['Good', 'Same', 'Bad']);
results.freezePanes.freezeRows(11);
set(results, `B${last + 2}`, '有截图或建议时，填到对应的工作表。完成后保存这份 Excel，发回邀请你测试的人。');

const questionEnd = 10 + edition.tasks.reduce((total, task) => total + (task.followUp ? 6 : 5) + (task.sampleFile ? 2 : 0), 0);
base(questions, edition.title, { B: 19, C: 103 }, questionEnd);
set(questions, 'B5', '怎么做');
set(questions, 'C5', edition.introduction ?? '在两款产品里各开一个新对话，用同样的话完成同一个任务。');
questions.getRange('C5').format.wrapText = true;
questions.getRange('B5:C5').format.rowHeight = rowHeight(questions.getRange('C5').values[0][0], 99);
set(questions, 'C6', '双击提示词单元格，选中其中的文字复制。每道题都从新对话开始。');

let questionRow = 8;
for (const [index, task] of edition.tasks.entries()) {
  const heading = `${index + 1} / ${task.optional ? '选做' : '必做'}`;
  questions.getRange(`B${questionRow}:C${questionRow}`).values = [[heading, task.title]];
  band(questions, `B${questionRow}:C${questionRow}`, section);
  questions.getRange(`C${questionRow}`).format.horizontalAlignment = 'left';
  gutter(questions, questionRow);
  questionRow += 1;
  const items = [['准备', task.setup], ['发给两款产品', task.prompt]];
  if (task.followUp) items.push(['等回复后再发', task.followUp]);
  items.push(['通过标准', task.checks.map((check, i) => `${i + 1}. ${check}`).join('\n')]);
  for (const [label, value] of items) {
    questions.getRange(`B${questionRow}:C${questionRow}`).values = [[label, value]];
    questions.getRange(`C${questionRow}`).format.wrapText = true;
    questions.getRange(`B${questionRow}:C${questionRow}`).format.rowHeight = rowHeight(value, 99);
    questionRow += 1;
  }
  if (task.sampleFile) {
    const sample = (await fs.readFile(path.resolve(root, task.sampleFile), 'utf8')).trimEnd();
    const sampleName = path.basename(task.sampleFile);
    const sampleText = `可在测评页直接下载 ${sampleName}。也可双击下方单元格，选中文字复制到纯文本编辑器并保存为 UTF-8 的同名文件。`;
    questions.getRange(`B${questionRow}:C${questionRow}`).values = [['本地样例', sampleText]];
    questions.getRange(`C${questionRow}`).format.wrapText = true;
    questions.getRange(`B${questionRow}:C${questionRow++}`).format.rowHeight = rowHeight(sampleText, 99);
    set(questions, `C${questionRow}`, sample);
    questions.getRange(`C${questionRow}`).format.wrapText = true;
    questions.getRange(`B${questionRow}:C${questionRow++}`).format.rowHeight = rowHeight(sample, 99);
  }
  questionRow += 1;
}

const evidenceEnd = 6 + edition.tasks.length;
base(screenshots, '把截图贴到对应题目和产品', { B: 31, C: 64, D: 64 }, evidenceEnd);
set(screenshots, 'B5', '截图可选。截下能说明结果或卡点的区域，直接粘贴到对应的空白格。多张图可缩放后并排放置。');
screenshots.getRange('B6:D6').values = [['题号和任务', 'xopc 截图', 'WorkBuddy 截图']];
band(screenshots, 'B6:D6');
gutter(screenshots, 6);
for (const [index, task] of edition.tasks.entries()) {
  const row = index + 7;
  set(screenshots, `B${row}`, `${index + 1}. ${task.title}`);
  screenshots.getRange(`B${row}`).format.wrapText = true;
  screenshots.getRange(`B${row}:D${row}`).format.rowHeight = 166;
  screenshots.getRange(`B${row}:D${row}`).format.borders = { bottom: { style: 'thin', color: rule } };
  screenshots.getRange(`C${row}:D${row}`).format.fill = input;
  screenshots.getRange(`D${row}`).format.fill = '#FFF9E9';
  screenshots.getRange(`C${row}`).format.borders = {
    right: { style: 'thin', color: rule }, bottom: { style: 'thin', color: rule },
  };
}
screenshots.freezePanes.freezeRows(6);

base(suggestions, '把上手时遇到的问题写成建议', { B: 11, C: 15, D: 29, E: 44, F: 44 }, 14);
set(suggestions, 'B5', '例如：在交付文件这一步，我没找到下载入口。希望在回复里直接看到下载按钮。');
suggestions.getRange('B6:F6').values = [['题号', '产品', '卡在哪一步', '实际发生了什么', '希望怎么改']];
band(suggestions, 'B6:F6');
gutter(suggestions, 6);
suggestions.getRange('B7:F14').format.fill = input;
suggestions.getRange('B7:F14').format.wrapText = true;
suggestions.getRange('B7:F14').format.rowHeight = 35;
suggestions.getRange('B7:F14').format.borders = { insideHorizontal: { style: 'thin', color: rule } };
dropdown(suggestions, 'B7:B14', ['通用', ...edition.tasks.map((_, i) => String(i + 1))]);
dropdown(suggestions, 'C7:C14', ['xopc', 'WorkBuddy', '两边']);

workbook.recalculate();
const summary = results.getRange('B7:G7');
const requiredCount = edition.tasks.filter(task => !task.optional).length;
const blankCounts = [0, 0, 0, 0, requiredCount, edition.tasks.length - requiredCount];
assert.deepEqual(summary.values[0], blankCounts);
const simulated = results.getRange(`F${first}:I${first + 3}`);
simulated.values = [
  ['通过', '未通过', 'Good', '实测示例'],
  ['未通过', '未通过', 'Same', '实测示例'],
  ['无法测试', '通过', null, '环境问题'],
  ['未通过', '通过', 'Bad', null],
];
workbook.recalculate();
assert.deepEqual(summary.values[0], [1, 1, 0, 1, requiredCount - 3, blankCounts[5]]);
assert.equal(results.getRange(`J${first + 3}`).values[0][0], '待补记录');
simulated.clear({ applyTo: 'contents' });
workbook.recalculate();
assert.deepEqual(summary.values[0], blankCounts);

const errors = await workbook.inspect({
  kind: 'match', searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',
  options: { useRegex: true, maxResults: 5 },
});
console.log(errors.ndjson);

if (previewDir) {
  await fs.mkdir(previewDir, { recursive: true });
  const ranges = ['A1:J19', 'A1:C19', 'A1:D8', 'A1:F11'];
  for (const [index, sheet] of [results, questions, screenshots, suggestions].entries()) {
    const preview = await workbook.render({ sheetName: sheet.name, range: ranges[index], format: 'png', scale: 1 });
    await fs.writeFile(path.join(previewDir, `${sheet.name}.png`), new Uint8Array(await preview.arrayBuffer()));
  }
}

const output = path.resolve(root, edition.workbook);
await fs.mkdir(path.dirname(output), { recursive: true });
await (await SpreadsheetFile.exportXlsx(workbook)).save(output);
await fs.rm(`${output}.inspect.ndjson`, { force: true });
console.log(path.relative(process.cwd(), output));
