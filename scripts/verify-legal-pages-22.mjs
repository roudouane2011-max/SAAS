#!/usr/bin/env node
/** Legal pages (privacy/terms/refunds): real Arabic pages linked from the
 * storefront footer — no placeholder #faq links, no invented contact. */
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); ok ? pass++ : fail++; };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pages = { 'public/privacy.html': 'سياسة الخصوصية', 'public/terms.html': 'شروط الاستعمال', 'public/refunds.html': 'سياسة الاسترجاع' };
for (const [file, title] of Object.entries(pages)) {
  const html = read(file);
  check(`${file} Arabic RTL with title`, html.includes('lang="ar" dir="rtl"') && html.includes(title));
  check(`${file} dated + back link`, html.includes('آخر تحديث') && html.includes('href="/"'));
  check(`${file} no invented phone/whatsapp`, !/wa\.me|whatsapp|\+213|0[567]\d{8}/i.test(html));
}
check('privacy honest: no card storage claim scoped to provider', read('public/privacy.html').includes('لا نخزن رقم بطاقتك الكامل'));
check('terms state 7-day trial + DZD yearly', read('public/terms.html').includes('7 أيام') && read('public/terms.html').includes('الدينار الجزائري'));
check('refunds no automatic-refund promise', read('public/refunds.html').includes('لا نعد باسترجاع تلقائي'));
const sf = read('src/components/storefront/StorefrontView.tsx');
check('footer links to real legal pages', ['/privacy.html', '/terms.html', '/refunds.html'].every((u) => sf.includes(`href="${u}"`)));
console.log(`\nlegal-pages: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
