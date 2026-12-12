import { JSDOM } from 'jsdom';
import { BUILT_IN_STYLE_TEMPLATES } from '../src/templates/styles/builtInStyles';
import { checkWeChatCompliance, sanitizeForWeChat } from '../src/utils/sanitizer';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
globalThis.DOMParser = dom.window.DOMParser;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window & typeof globalThis;

let errorCount = 0;

for (const tpl of BUILT_IN_STYLE_TEMPLATES) {
  const html = tpl.render({
    content: '合规性测试样例内容',
    primaryColor: '#07C160',
    borderRadius: 'md',
    surfaceTone: 'subtle',
  });
  const sanitized = sanitizeForWeChat(html);
  const issues = checkWeChatCompliance(sanitized).filter((i) => i.severity === 'error');
  if (issues.length > 0) {
    errorCount += issues.length;
    console.error(`[FAIL] Style template "${tpl.id}":`, issues);
  }
}

if (errorCount > 0) {
  console.error(`\nTemplate compliance check failed with ${errorCount} error(s).`);
  process.exit(1);
}

console.log(
  `[PASS] All ${BUILT_IN_STYLE_TEMPLATES.length} built-in style templates passed WeChat compliance checks.`,
);
