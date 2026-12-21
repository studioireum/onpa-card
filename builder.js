/* ════════════════════════════════════════════════════════════════════
   명함 생성기 (won-card-builder)
   - 3 themes: 1 온파 / 4 공간 / 5 일반 (CSS taken from won-card/templates final)
   - localStorage: woncard_ids (index) + woncard_item_<id> (one per card)
   - No network: all images/fonts local (relative) + inline copies for export
   ════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';

/* ───────────────────────── basic helpers ───────────────────────── */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cloneJSON = (o) => JSON.parse(JSON.stringify(o));
const clampStr = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const pad2 = (n) => String(n).padStart(2, '0');
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ───────────────────────── themes ───────────────────────── */
const THEMES = {
  1: { id: 1, short: '온파', label: '1번 · 온파', desc: '기자·미디어용', file: '온파', cover: 'images/cover-onpa.png' },
  4: { id: 4, short: '공간', label: '4번 · 공간', desc: '공간브랜딩·포트폴리오용', file: '공간', cover: 'images/cover-space.png' },
  5: { id: 5, short: '일반', label: '5번 · 일반', desc: '일반 비즈니스용', file: '일반', cover: 'images/cover-highend.png' }
};
const themeOf = (card) => THEMES[String((card && card.theme) || 1)] || THEMES[1];

const SERVICE_PRESETS = [
  { t: '설계 · 견적 · 사업 타당성 분석, 관리 PM', d: '공간 기획과 실내건축 설계·감리, 사업 타당성 검토. 공공건축·공공디자인 자문, 대기업 컨세션 PM과 특급 건축기술인 역량 기반의 현장 중심 관리' },
  { t: '사업관리 · 기획', d: '브랜드·공간 프로젝트의 기획부터 실행까지, 사업 타당성 분석과 일정·협업 조율' },
  { t: '스페이스 브랜딩', d: 'BI·스페이스 브랜딩, F&B·식품 패키지 디자인 및 브랜드 가이드북 구축' },
  { t: 'AI 자문 · 컨설팅 · 교육', d: '생성형 AI 실무 강의·업무 자동화 컨설팅, 공공·기업 맞춤형 교육' },
  { t: '공간디자인 · 실내건축 설계·감리', d: '공간 기획부터 설계·시공·감리까지 현장 중심의 공간 디자인' },
  { t: '브랜드 전략 · BI', d: '브랜드 아이덴티티와 공간·패키지·콘텐츠를 하나로 잇는 브랜드 전략' },
  { t: '콘텐츠 · 미디어 · 발행', d: '인터넷신문·뉴스레터·SNS 운영과 콘텐츠 제작·발행' },
  { t: '강의 · 교육 · 워크숍', d: '기업·공공기관 맞춤형 실무 강의와 워크숍' },
  { t: 'F&B · 패키지 디자인', d: '식음 공간과 식품 패키지·브랜드 디자인' },
  { t: '공공디자인 · 자문', d: '공공건축·공공디자인 자문과 사업 타당성 검토' }
];

/* ───────────────────────── storage ───────────────────────── */
const LS_IDS = 'woncard_ids';
const LS_PREFIX = 'woncard_item_';
let cards = new Map();
let cardOrder = [];

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

function loadCards() {
  cards = new Map(); cardOrder = [];
  const rawIds = lsGet(LS_IDS);
  if (rawIds === null) { return; } /* 공개 배포용: 빈 보관함으로 시작 (개인 명함 자동 시드 안 함) */
  try { const ids = JSON.parse(rawIds); if (Array.isArray(ids)) cardOrder = ids.filter((x) => typeof x === 'string'); } catch (e) { cardOrder = []; }
  cardOrder.forEach((id) => {
    const raw = lsGet(LS_PREFIX + id);
    if (!raw) return;
    try { const c = normalizeCard(JSON.parse(raw)); c.id = id; cards.set(id, c); } catch (e) {}
  });
  cardOrder = cardOrder.filter((id) => cards.has(id));
}
function persistCard(card) {
  const ok = lsSet(LS_PREFIX + card.id, JSON.stringify(card));
  if (!ok) { toast('저장 공간이 부족해 명함을 저장하지 못했습니다.'); return false; }
  if (!cards.has(card.id)) cardOrder.unshift(card.id);
  cards.set(card.id, cloneJSON(card));
  lsSet(LS_IDS, JSON.stringify(cardOrder));
  return true;
}
function removeCard(id) {
  lsRemove(LS_PREFIX + id);
  cards.delete(id);
  cardOrder = cardOrder.filter((x) => x !== id);
  lsSet(LS_IDS, JSON.stringify(cardOrder));
}
function newId() { return 'card-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }

function normalizeCard(c) {
  c = c && typeof c === 'object' ? c : {};
  c.theme = [1, 4, 5].includes(Number(c.theme)) ? Number(c.theme) : 1;
  c.name = String(c.name || ''); c.nameEn = String(c.nameEn || '');
  c.brandSub = String(c.brandSub || ''); c.eyebrow = String(c.eyebrow || 'SPACE · BRAND · AI');
  c.titleLines = Array.isArray(c.titleLines) ? [String(c.titleLines[0] || ''), String(c.titleLines[1] || '')] : ['', ''];
  c.org = String(c.org || ''); c.intro = String(c.intro || '');
  c.phone = String(c.phone || ''); c.email = String(c.email || ''); c.kakao = String(c.kakao || '');
  c.website = String(c.website || ''); c.websiteUrl = String(c.websiteUrl || '');
  c.photo = String(c.photo || '');
  c.metrics = Array.isArray(c.metrics) ? c.metrics.map((m) => ({ v: String((m && m.v) || ''), l: String((m && m.l) || '') })) : [];
  while (c.metrics.length < 3) c.metrics.push({ v: '', l: '' });
  c.services = Array.isArray(c.services) ? c.services.filter((s) => s && String(s.t || '').trim()).map((s) => ({ t: String(s.t || '').trim(), d: String(s.d || '').trim() })) : [];
  c.works = Array.isArray(c.works) ? c.works.filter((w) => w && (w.title || w.img)).map((w) => ({
    img: String(w.img || ''), title: String(w.title || ''), sub: String(w.sub || ''), desc: String(w.desc || ''),
    cls: String(w.cls || ''), w: w.w, h: w.h, alt: String(w.alt || '')
  })) : [];
  c.bio = String(c.bio || '');
  c.edu = Array.isArray(c.edu) ? c.edu.filter((x) => x && String(x.t || '').trim()).map((x) => ({ t: String(x.t || '').trim(), s: String(x.s || '').trim() })) : [];
  c.career = Array.isArray(c.career) ? c.career.filter((x) => x && String(x.t || '').trim()).map((x) => ({ t: String(x.t || '').trim(), s: String(x.s || '').trim() })) : [];
  c.contactTitle = String(c.contactTitle || '필요한 협업을 함께 이야기해 주세요.');
  c.contactSub = String(c.contactSub || '');
  c.note = String(c.note || '');
  c.vcardOrg = String(c.vcardOrg || '');
  c.vcardNote = String(c.vcardNote || '');
  c.promoFooter = c.promoFooter !== false;
  return c;
}

/* ───────────────────────── card rendering ───────────────────────── */
const SVG_DEFS = '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>' +
  '<symbol id="phone" viewBox="0 0 24 24"><path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a15 15 0 0 1-7-7l2-2-2-5Z"/></symbol>' +
  '<symbol id="mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></symbol>' +
  '<symbol id="chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-12 6.9L4 20l1.2-4.4A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14h4"/></symbol>' +
  '<symbol id="share" viewBox="0 0 24 24"><path d="M12 15V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2"/></symbol>' +
  '<symbol id="download" viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></symbol>' +
  '<symbol id="external" viewBox="0 0 24 24"><path d="M14 3h7v7m0-7L10 14M10 3H3v18h18v-7"/></symbol>' +
  '<symbol id="expand" viewBox="0 0 24 24"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/></symbol>' +
  '</defs></svg>';
const ic = (id) => '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>';

function themeCss(theme, mode) {
  const T = (window.WONCARD_TEMPLATES && window.WONCARD_TEMPLATES.css) || {};
  let css = T[String(theme)] || T['1'] || '';
  if (mode === 'data' || mode === 'standalone') {
    const F = window.WONCARD_INLINE_FONTS || {};
    css = css
      .replace(/url\('fonts\/Pretendard-Medium\.woff'\) format\('woff'\)/g, "url('" + (F['500'] || '') + "') format('woff2')")
      .replace(/url\('fonts\/Pretendard-Bold\.woff'\) format\('woff'\)/g, "url('" + (F['700'] || '') + "') format('woff2')")
      .replace(/url\('fonts\/Pretendard-Black\.woff'\) format\('woff'\)/g, "url('" + (F['900'] || '') + "') format('woff2')");
    const I = window.WONCARD_INLINE_IMAGES || {};
    css = css.replace(/url\('images\/([^']+)'\)/g, (m, f) => (I[f] ? "url('" + I[f] + "')" : m));
  }
  if (mode === 'iframe') {
    /* The builder's own gift bar replaces the template's fixed sticky bar inside the preview. */
    css += '\n@media(max-width:650px){.sticky{display:none!important}.contact{padding-bottom:30px!important}.toast{bottom:18px}}\n';
  }
  return css;
}

function assetUrl(ref, mode) {
  if (!ref) return '';
  ref = String(ref);
  if (ref.indexOf('asset:') === 0) {
    const f = ref.slice(6);
    if (mode === 'data' || mode === 'standalone') {
      const I = window.WONCARD_INLINE_IMAGES || {};
      if (I[f]) return I[f];
    }
    return 'images/' + f;
  }
  return ref;
}

function telHref(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  const d = raw.replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) return 'tel:' + d;
  if (d.startsWith('82')) return 'tel:+' + d;
  if (d.startsWith('0')) return 'tel:+82' + d.slice(1);
  return 'tel:' + d;
}
function intlPhone(phone) {
  const raw = String(phone || '').trim();
  const d = raw.replace(/\D/g, '');
  if (!d) return raw;
  let n = d;
  if (n.startsWith('82')) n = '0' + n.slice(2);
  if (n.startsWith('0')) {
    if (n.length === 11) return '+82-' + n.slice(1, 3) + '-' + n.slice(3, 7) + '-' + n.slice(7);
    if (n.length === 10) return '+82-' + n.slice(1, 3) + '-' + n.slice(3, 6) + '-' + n.slice(6);
    return '+82-' + n.slice(1);
  }
  return raw;
}
function siteInfo(card) {
  const w = String(card.website || '').trim();
  if (!w) return null;
  let display = w.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  let href = String(card.websiteUrl || '').trim();
  if (!href) href = /^https?:\/\//i.test(w) ? w : 'https://' + w.replace(/^\/+/, '');
  return { display, href };
}

function vcardText(card) {
  const name = String(card.name || '').trim() || String(card.nameEn || '').trim() || '명함';
  let family = name, given = '';
  if (/^[가-힣]{2,4}$/.test(name)) { family = name[0]; given = name.slice(1); }
  const title = (card.titleLines || []).filter(Boolean).join(' / ');
  const org = String(card.vcardOrg || card.brandSub || '').trim();
  const note = String(card.vcardNote || card.intro || '').replace(/\s*\n\s*/g, ' ').trim();
  const site = siteInfo(card);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + family + ';' + given + ';;;', 'FN:' + name];
  if (org) lines.push('ORG:' + org);
  if (title) lines.push('TITLE:' + title);
  if (card.phone) lines.push('TEL;TYPE=CELL:' + intlPhone(card.phone));
  if (card.email) lines.push('EMAIL;TYPE=WORK:' + card.email);
  if (site) lines.push('URL:' + site.href);
  if (note) lines.push('NOTE:' + note);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

function itemsLiHtml(items) {
  return items.map((it) => {
    const sub = String(it.s || '').trim();
    return '<li>' + esc(it.t) + (sub ? '<span>' + esc(sub).replace(/\n/g, '<br>') + '</span>' : '') + '</li>';
  }).join('');
}

function cardBodyHtml(card, mode) {
  const t = String(card.theme || 1);
  const name = String(card.name || '').trim() || String(card.nameEn || '').trim() || '이름';
  const nameEn = String(card.nameEn || '').trim();
  const brandMain = nameEn || name;
  const sp = brandMain.lastIndexOf(' ');
  const brandTop = sp > 0
    ? esc(brandMain.slice(0, sp)) + ' <span>' + esc(brandMain.slice(sp + 1)) + '</span>'
    : '<span>' + esc(brandMain) + '</span>';
  const brandSub = String(card.brandSub || card.org || '').trim();
  const titleLines = (card.titleLines || []).map((s) => String(s || '').trim()).filter(Boolean);
  const org = String(card.org || '').trim();
  const intro = String(card.intro || '').trim();
  const phone = String(card.phone || '').trim();
  const email = String(card.email || '').trim();
  const kakao = String(card.kakao || '').trim();
  const site = siteInfo(card);
  const tel = telHref(phone);
  const eyebrow = String(card.eyebrow || 'SPACE · BRAND · AI').trim();
  const metrics = (card.metrics || []).filter((m) => m && (String(m.v || '').trim() || String(m.l || '').trim())).slice(0, 3);
  const services = (card.services || []).filter((s) => s && String(s.t || '').trim());
  const works = (card.works || []).filter((w) => w && (String(w.title || '').trim() || w.img)).slice(0, 6);
  const edu = (card.edu || []).filter((x) => x && String(x.t || '').trim());
  const career = (card.career || []).filter((x) => x && String(x.t || '').trim());
  const bio = String(card.bio || '').trim();
  const contactTitle = String(card.contactTitle || '필요한 협업을 함께 이야기해 주세요.');
  const contactSub = String(card.contactSub || '').trim();
  const vcardHref = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcardText(card)).replace(/'/g, '%27');
  const vcfName = (name + '_명함.vcf').replace(/[\\/:*?"<>|]/g, '');

  let actions = '';
  if (phone) actions += '<a class="btn primary" href="' + esc(tel) + '">' + ic('phone') + '전화</a>';
  if (email) actions += '<a class="btn" href="#email" data-email="' + esc(email) + '">' + ic('mail') + '이메일</a>';
  if (kakao) {
    actions += /^https?:\/\//i.test(kakao)
      ? '<a class="btn kakao" href="' + esc(kakao) + '" target="_blank" rel="noopener noreferrer">' + ic('chat') + '카톡</a>'
      : '<a class="btn kakao" href="kakaotalk://" data-kakao>' + ic('chat') + '카톡</a>';
  }

  const secondary =
    '<a class="text-link" id="save-contact" download="' + esc(vcfName) + '" href="' + vcardHref + '">' + ic('download') + '연락처 저장</a>' +
    (site ? '<a class="text-link" href="' + esc(site.href) + '" target="_blank" rel="noopener noreferrer">' + esc(site.display) + ic('external') + '</a>' : '');

  const direct =
    (phone ? '<a href="' + esc(tel) + '">' + ic('phone') + esc(phone) + '</a>' : '') +
    (email ? '<a href="#email" data-email="' + esc(email) + '">' + ic('mail') + esc(email) + '</a>' : '');

  const heroControls =
    '<div class="hero-controls" data-nosnippet>' +
      (actions ? '<div class="actions">' + actions + '</div>' : '') +
      '<div class="secondary-actions">' + secondary + '</div>' +
      (direct ? '<div class="contact-direct">' + direct + '</div>' : '') +
    '</div>';

  const photo = assetUrl(card.photo, mode);
  const initial = esc(name.trim().charAt(0) || '·');
  const portrait = photo
    ? '<img src="' + esc(photo) + '" alt="' + esc(name) + ' 프로필 사진" width="552" height="736" fetchpriority="high">'
    : '<div class="portrait-ph" role="img" aria-label="' + esc(name) + ' 프로필 사진 자리">' + initial + '</div>';

  const cover = t === '5'
    ? '<figure class="cover"><img src="' + esc(assetUrl('asset:cover-highend.png', mode)) + '" alt="딥 포레스트 그린 배경 위 세이지·샴페인·아이스 화이트 반투명 레이어드 웨이브 커버 이미지" width="1493" height="640" fetchpriority="high"></figure>'
    : '';

  const credentials = metrics.length
    ? '<div class="credentials container" aria-label="주요 경력 요약">' +
      metrics.map((m) => '<div class="credential"><strong>' + esc(m.v) + '</strong><span>' + esc(m.l) + '</span></div>').join('') +
      '</div>'
    : '';

  const expertise = services.length
    ? '<section class="section container" aria-labelledby="expertise-title"><p class="section-label">EXPERTISE</p><h2 id="expertise-title">협업 | 서비스 분야</h2><div class="service-list">' +
      services.map((s, i) => '<article class="service"><span class="number">' + pad2(i + 1) + '</span><h3>' + esc(s.t) + '</h3>' +
        (String(s.d || '').trim() ? '<p>' + esc(s.d) + '</p>' : '') + '</article>').join('') +
      '</div></section>'
    : '';

  const worksHtml = works.length
    ? '<section class="section container" aria-labelledby="work-title"><div class="work-head"><div><p class="section-label">SELECTED WORK</p><h2 id="work-title">대표작</h2></div><p>이미지를 누르면 작업 자료가 열립니다.</p></div><div class="works">' +
      works.map((w, i) => {
        const title = String(w.title || '').trim() || '대표작';
        const img = w.img
          ? '<div class="work-visual"><img' + (w.cls ? ' class="' + esc(w.cls) + '"' : '') + ' src="' + esc(assetUrl(w.img, mode)) + '" alt="' + esc(w.alt || title) + '" loading="lazy"' +
            (w.w && w.h ? ' width="' + Number(w.w) + '" height="' + Number(w.h) + '"' : '') + '><span class="enlarge">' + ic('expand') + '</span></div>'
          : '<div class="work-visual work-ph">' + esc(title) + '</div>';
        return '<figure class="work"><button type="button" data-work="' + i + '" aria-label="' + esc(title) + ' 포트폴리오 크게 보기">' + img + '</button>' +
          '<figcaption><strong>' + esc(title) + '</strong>' + (String(w.sub || '').trim() ? '<small>' + esc(w.sub) + '</small>' : '') + '</figcaption></figure>';
      }).join('') +
      '</div>' + (String(card.note || '').trim() ? '<p class="note">' + esc(card.note) + '</p>' : '') + '</section>'
    : '';

  const background = (bio || edu.length || career.length)
    ? '<section class="section container" aria-labelledby="background-title"><p class="section-label">BACKGROUND</p><h2 id="background-title">핵심 경력</h2>' +
      (bio ? '<p class="bio">' + esc(bio).replace(/\n/g, '<br>') + '</p>' : '') +
      '<div class="profile-grid' + ((edu.length && career.length) || (!edu.length && !career.length) ? '' : ' single') + '">' +
      (edu.length ? '<div><h3>학력·자격</h3><ul>' + itemsLiHtml(edu) + '</ul></div>' : '') +
      (career.length ? '<div><h3>주요 경력·위촉</h3><ul>' + itemsLiHtml(career) + '</ul></div>' : '') +
      '</div></section>'
    : '';

  const promoFooter = card.promoFooter !== false;

  const contactList =
    (phone ? '<a href="' + esc(tel) + '">' + ic('phone') + esc(phone) + '</a>' : '') +
    (email ? '<a href="#email" data-email="' + esc(email) + '">' + ic('mail') + esc(email) + '</a>' : '');

  const stickyCount = (phone ? 1 : 0) + 2;
  const stickyCls = 'sticky' + (stickyCount === 2 ? ' c2' : '');

  return SVG_DEFS +
    '<main class="page">' +
      cover +
      '<header class="masthead container"><a class="brand" href="#profile" aria-label="' + esc(name) + ' 명함 처음으로">' + brandTop +
        (brandSub ? '<small>' + esc(brandSub) + '</small>' : '') + '</a>' +
        '<button class="share-top" type="button" data-share>' + ic('share') + '링크로 공유</button></header>' +
      '<section class="hero container" id="profile" aria-labelledby="name">' +
        '<div class="hero-text"><p class="eyebrow">' + esc(eyebrow) + '</p>' +
          '<div class="identity"><h1 class="name" id="name">' + esc(name) + '</h1>' +
          (nameEn ? '<p class="name-en">' + esc(nameEn) + '</p>' : '') +
          ((titleLines.length || org) ? '<p class="position">' + titleLines.map(esc).join('<br>') + (org ? '<small>' + esc(org) + '</small>' : '') + '</p>' : '') +
          '</div>' +
          (intro ? '<p class="intro">' + esc(intro).replace(/\n/g, '<br>') + '</p>' : '') +
          heroControls +
        '</div>' +
        '<figure class="portrait-card">' + portrait + '</figure>' +
      '</section>' +
      credentials +
      expertise +
      worksHtml +
      background +
      '<footer class="contact container" id="contact"><h2>' + esc(contactTitle) + '</h2>' +
        (contactSub ? '<p>' + esc(contactSub) + '</p>' : '') +
        (email ? '<a class="btn accent contact-cta" href="mailto:' + esc(email) + '?subject=' + encodeURIComponent('협업 문의') + '">' + ic('mail') + '협업 문의</a>' : '') +
        (contactList ? '<div class="contact-list" data-nosnippet>' + contactList + '</div>' : '') +
        '<div class="contact-bottom"><small>' + (brandSub ? esc(brandSub) + '<br>' : '') + esc(name) + '</small>' +
          '<button type="button" class="text-link" data-share>' + ic('share') + '링크로 공유</button></div>' +
        (promoFooter ? '<p class="promo-foot" style="margin:16px 0 0;text-align:center;font-size:11px;line-height:1.5;letter-spacing:.01em;opacity:.62"><a href="https://card.onpamedia.com/" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;text-underline-offset:3px">나도 1분 디지털 명함 만들기</a></p>' : '') +
        '<p class="card-credit" style="margin:' + (promoFooter ? '7px' : '16px') + ' 0 0;text-align:center;font-size:10.5px;line-height:1.55;letter-spacing:.04em;opacity:.62">© 2026 ONPA Media · Developed by Won Hye Ryoung</p>' +
      '</footer>' +
    '</main>' +
    '<nav class="' + stickyCls + '" aria-label="빠른 연락">' +
      (phone ? '<a class="btn primary" href="' + esc(tel) + '">' + ic('phone') + '전화</a>' : '') +
      '<a class="btn" id="save-contact-sticky" download="' + esc(vcfName) + '" href="' + vcardHref + '">' + ic('download') + '연락처 저장</a>' +
      '<button class="btn" type="button" data-share>' + ic('share') + '링크로 공유</button>' +
    '</nav>' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
    '<dialog id="work-dialog" aria-labelledby="work-dialog-title"><div class="dialog-head"><h2 id="work-dialog-title">포트폴리오</h2><button type="button" class="close" aria-label="포트폴리오 닫기" data-close="work-dialog">×</button></div><img id="work-dialog-image" alt=""><p class="dialog-desc" id="work-dialog-desc"></p></dialog>' +
    '<dialog id="share-dialog" aria-labelledby="share-title"><div class="dialog-head"><h2 id="share-title">명함 링크 공유</h2><button type="button" class="close" aria-label="공유 창 닫기" data-close="share-dialog">×</button></div><div class="share-body"><p id="share-text">아래 링크를 복사해 카카오톡이나 문자로 보내세요.</p><input id="share-url" aria-label="전자명함 링크" readonly value=""><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:15px"><button type="button" class="btn primary" id="copy-url" style="margin-top:0;flex:1 1 120px">링크 복사</button><button type="button" class="btn" id="select-url" style="margin-top:0;flex:1 1 120px">주소 전체 선택</button></div></div></dialog>' +
    '<dialog id="email-dialog" aria-labelledby="email-title"><div class="dialog-head"><h2 id="email-title">이메일 주소</h2><button type="button" class="close" aria-label="이메일 창 닫기" data-close="email-dialog">×</button></div><div class="share-body"><p>아래 주소를 길게 눌러 복사한 뒤 메일 앱에서 보내 주세요.</p><input id="email-address" aria-label="이메일 주소" readonly value="' + esc(email) + '"><a class="btn primary" id="email-open" href="#email" data-email="' + esc(email) + '" hidden>메일 앱에서 열기</a></div></dialog>';
}

function buildCardDoc(card, mode) {
  const css = themeCss(card.theme, mode);
  const body = cardBodyHtml(card, mode);
  const name = String(card.name || '').trim() || String(card.nameEn || '').trim() || '명함';
  const title = name + (card.nameEn ? ' · ' + card.nameEn : '') + ' — 디지털 명함';
  const cardJson = JSON.stringify(card).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return '<!doctype html>\n<html lang="ko">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n  <meta name="color-scheme" content="light">\n  <meta name="robots" content="noindex,nofollow,nosnippet">\n  <title>' + esc(title) + '</title>\n  <style>\n' + css + '\n  </style>\n</head>\n<body>\n' + body + '\n<script>\n' +
    'const WONCARD_MODE = ' + JSON.stringify(mode) + ';\n' +
    'const WONCARD_CARD = ' + cardJson + ';\n' +
    'if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", function () { (' + wonCardInit.toString() + ')(WONCARD_CARD, WONCARD_MODE); }); } else { (' + wonCardInit.toString() + ')(WONCARD_CARD, WONCARD_MODE); }\n' +
    '<\/script>\n</body>\n</html>';
}

/* ───────────────────────── card runtime (runs inside iframe & exported HTML) ───────────────────────── */
/* NOTE: this function is serialized with .toString() — keep it self-contained (no outer references). */
function wonCardInit(CARD, MODE) {
  'use strict';
  var byId = function (id) { return document.getElementById(id); };
  var toastEl = byId('toast'); var toastTimer = null;
  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }
  function openDialog(d) {
    if (d && !d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } document.body.style.overflow = 'hidden'; }
  }
  document.querySelectorAll('dialog').forEach(function (dlg) {
    dlg.addEventListener('close', function () { document.body.style.overflow = ''; });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) { var r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); }
    });
  });
  document.querySelectorAll('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () { var d = byId(b.getAttribute('data-close')); if (d) d.close(); });
  });

  var works = Array.isArray(CARD.works) ? CARD.works : [];
  document.querySelectorAll('[data-work]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var w = works[Number(btn.getAttribute('data-work'))]; if (!w) return;
      var img = byId('work-dialog-image');
      var src = btn.querySelector('img');
      if (src && w.img) { img.src = src.currentSrc || src.src; img.alt = src.alt || w.title || ''; img.hidden = false; }
      else { img.hidden = true; img.removeAttribute('src'); img.alt = ''; }
      var tt = byId('work-dialog-title'), dd = byId('work-dialog-desc');
      if (tt) tt.textContent = w.title || '대표작';
      if (dd) dd.textContent = w.desc || w.sub || '';
      openDialog(byId('work-dialog'));
    });
  });

  function legacyCopy(text) {
    try {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
      t.style.position = 'fixed'; t.style.top = '-1000px'; document.body.appendChild(t); t.select();
      var ok = document.execCommand('copy'); document.body.removeChild(t); return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function showShareDialog(url, msg) {
    var d = byId('share-dialog'), u = byId('share-url'), st = byId('share-text');
    if (u) u.value = url || '';
    if (st) st.textContent = msg;
    openDialog(d);
  }
  function selectUrlInput() {
    var u = byId('share-url'); if (!u || !u.value) return;
    try { u.focus(); u.select(); u.setSelectionRange(0, u.value.length); } catch (e) {}
    toast('주소가 선택되었습니다. 길게 눌러 [복사]를 눌러 주세요.');
  }
  function doShare() {
    if (MODE === 'iframe') { try { window.parent.postMessage({ type: 'woncard-share' }, '*'); } catch (e) {} return; }
    var url = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '';
    if (!url) {
      showShareDialog('', '지금은 파일로 열려 있어 외부로 보낼 주소가 없습니다. 이 명함 파일(HTML)을 그대로 카카오톡·문자로 보내면 받는 사람이 바로 열 수 있습니다.');
      return;
    }
    var kakao = /kakaotalk/i.test(navigator.userAgent || '');
    if (navigator.share && !kakao) {
      try {
        navigator.share({ title: (CARD.name || '') + ' 명함', text: (CARD.titleLines || []).filter(Boolean).join(' · '), url: url }).then(function () {
          toast('공유 창을 열었습니다.');
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyText(url).then(function (ok) {
            if (ok) toast('명함 링크를 복사했습니다.');
            else showShareDialog(url, '복사가 되지 않았어요. 아래 [주소 전체 선택]을 누른 뒤 길게 눌러 복사해 주세요.');
          });
        });
      } catch (e) { showShareDialog(url, '공유 창을 열 수 없습니다. 아래 주소를 복사해 보내 주세요.'); }
      return;
    }
    copyText(url).then(function (ok) {
      if (ok) toast('명함 링크를 복사했습니다.');
      showShareDialog(url, ok ? '링크를 복사했습니다. 카카오톡·문자에 붙여넣어 보내세요.' : '복사가 되지 않았어요. 아래 [주소 전체 선택]을 누른 뒤 길게 눌러 복사해 주세요.');
    });
  }
  document.querySelectorAll('[data-share]').forEach(function (b) { b.addEventListener('click', doShare); });
  var selectUrlBtn = byId('select-url');
  if (selectUrlBtn) selectUrlBtn.addEventListener('click', selectUrlInput);
  var copyUrlBtn = byId('copy-url');
  if (copyUrlBtn) copyUrlBtn.addEventListener('click', function () {
    var v = byId('share-url').value;
    if (v) copyText(v).then(function (ok) { toast(ok ? '명함 링크를 복사했습니다.' : '복사가 되지 않으면 [주소 전체 선택]을 누른 뒤 길게 눌러 복사해 주세요.'); });
  });

  var webNav = /^https?:$/.test(location.protocol) && !/pickle/i.test(navigator.userAgent) && MODE !== 'iframe';
  if (webNav) {
    document.querySelectorAll('[data-email]').forEach(function (a) { a.href = 'mailto:' + a.getAttribute('data-email'); });
    var eo = byId('email-open'); if (eo) { eo.hidden = false; eo.href = 'mailto:' + (CARD.email || ''); }
  }
  document.querySelectorAll('[data-email]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (webNav) return;
      e.preventDefault();
      var input = byId('email-address');
      if (input) { input.value = CARD.email || ''; openDialog(byId('email-dialog')); input.focus(); input.select(); }
    });
  });

  document.querySelectorAll('[data-kakao]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var k = String(CARD.kakao || '').trim(); var p = String(CARD.phone || '').trim();
      var val = k || p; if (!val) return;
      var digits = val.replace(/[^\d+]/g, '');
      var isPhone = /^\+?\d[\d\s-]{7,}$/.test(val) || (digits.length >= 9 && digits.length <= 13 && !/[a-z]/i.test(val));
      var label = isPhone ? '전화번호' : '카톡 ID';
      copyText(val).then(function (ok) {
        toast(ok ? label + '가 복사되었습니다. 카카오톡에서 검색해 주세요.' : '카카오톡에서 ' + val + '를 검색해 주세요.');
      });
    });
  });

  // refresh vCard download hrefs as blob URLs (data URLs are already set; this also covers older webviews)
  try {
    var lines = ['BEGIN:VCARD', 'VERSION:3.0'];
    var nm = String(CARD.name || '').trim() || String(CARD.nameEn || '').trim() || '명함';
    var fam = nm, giv = '';
    if (/^[가-힣]{2,4}$/.test(nm)) { fam = nm[0]; giv = nm.slice(1); }
    lines.push('N:' + fam + ';' + giv + ';;;', 'FN:' + nm);
    var org = String(CARD.vcardOrg || CARD.brandSub || '').trim(); if (org) lines.push('ORG:' + org);
    var title = (CARD.titleLines || []).filter(Boolean).join(' / '); if (title) lines.push('TITLE:' + title);
    if (CARD.phone) {
      var d = String(CARD.phone).replace(/\D/g, ''); var n = d;
      if (n.indexOf('82') === 0) n = '0' + n.slice(2);
      var intl = CARD.phone;
      if (n.charAt(0) === '0') {
        if (n.length === 11) intl = '+82-' + n.slice(1, 3) + '-' + n.slice(3, 7) + '-' + n.slice(7);
        else if (n.length === 10) intl = '+82-' + n.slice(1, 3) + '-' + n.slice(3, 6) + '-' + n.slice(6);
        else intl = '+82-' + n.slice(1);
      }
      lines.push('TEL;TYPE=CELL:' + intl);
    }
    if (CARD.email) lines.push('EMAIL;TYPE=WORK:' + CARD.email);
    if (CARD.website) {
      var href = String(CARD.websiteUrl || '').trim() || (/^https?:\/\//i.test(CARD.website) ? CARD.website : 'https://' + String(CARD.website).replace(/^\/+/, ''));
      lines.push('URL:' + href);
    }
    var note = String(CARD.vcardNote || CARD.intro || '').replace(/\s*\n\s*/g, ' ').trim(); if (note) lines.push('NOTE:' + note);
    lines.push('END:VCARD');
    var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/vcard;charset=utf-8' });
    var burl = URL.createObjectURL(blob);
    var sc = byId('save-contact'), scs = byId('save-contact-sticky');
    if (sc) sc.href = burl; if (scs) scs.href = burl;
  } catch (e) {}
}

/* ───────────────────────── builder UI state ───────────────────────── */
let currentView = 'vault';
let previewCard = null;
let previewShared = false;
let previewTemp = false;
let editingId = null;
let draft = null;
let pendingDeleteId = null;
let pendingWorkImgIdx = -1;
let shareCard = null;
let shareInfo = null;
let landingTheme = 1;
let toastTimer = null;

function isKakaoInApp() { return /kakaotalk/i.test(navigator.userAgent || ''); }

function toast(text) {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function openDlg(d) { if (d && !d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } } }
function closeDlg(d) { if (d && d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } } }

/* ───────────────────────── tabs / views ───────────────────────── */
function updateTabCount() {
  const n = cardOrder.length;
  const el = $('#tab-count'); if (el) { el.textContent = String(n); el.hidden = n === 0; }
  const lbl = $('#tab-vault-label'); if (lbl) lbl.textContent = n === 0 ? '시작하기' : '명함 보관함';
}

function syncThemeGroup(root, theme) {
  if (!root) return;
  $$('.theme-card', root).forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.theme) === Number(theme || 1))));
}

function switchView(name) {
  currentView = name;
  document.body.dataset.view = name;
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  $('#view-vault').hidden = name !== 'vault';
  $('#view-form').hidden = name !== 'form';
  $('#view-preview').hidden = name !== 'preview';
  if (name === 'vault') { renderVault(); const v = $('#view-vault'); if (v) v.scrollTop = 0; }
  if (name === 'preview') {
    if (!previewCard && cardOrder.length && cards.has(cardOrder[0])) {
      previewCard = cloneJSON(cards.get(cardOrder[0])); previewShared = false;
    }
    if (!previewCard) { toast('먼저 [+ 새 명함 만들기]로 명함을 만들어 주세요.'); startNew(1); return; }
    renderPreview();
  }
}

/* ───────────────────────── vault ───────────────────────── */
function vaultItemHtml(card) {
  const t = String(card.theme || 1); const th = THEMES[t] || THEMES[1];
  const name = String(card.name || '').trim() || String(card.nameEn || '').trim() || '이름 없음';
  const titleLine = (card.titleLines || []).map((s) => String(s || '').trim()).filter(Boolean).join(' · ');
  const org = String(card.org || '').trim();
  const photo = card.photo ? assetUrl(card.photo, 'path') : '';
  const initial = esc(name.trim().charAt(0) || '?');
  const worksN = (card.works || []).filter((w) => w && (w.title || w.img)).length;
  const careerN = (card.career || []).length;
  const eduN = (card.edu || []).length;
  return '<article class="vcard" data-id="' + esc(card.id) + '">' +
    '<button type="button" class="vcard-main" data-act="open" aria-label="' + esc(name) + ' 명함 열기">' +
      '<span class="vcard-cover" style="background-image:url(\'' + th.cover + '\')"><span class="theme-badge t' + t + '">' + esc(th.label) + '</span></span>' +
      '<span class="vcard-body">' +
        '<span class="vcard-avatar">' + (photo ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : initial) + '</span>' +
        '<span class="vcard-text"><strong>' + esc(name) + '</strong>' +
          '<em>' + esc(titleLine || org || th.desc) + '</em>' +
          (titleLine && org ? '<small>' + esc(org) + '</small>' : '') +
        '</span>' +
      '</span>' +
    '</button>' +
    '<div class="vcard-meta"><span>대표작 ' + worksN + ' · 경력 ' + careerN + ' · 학력 ' + eduN + '</span></div>' +
    '<div class="vcard-actions">' +
      '<button type="button" data-act="edit">수정</button>' +
      '<button type="button" data-act="dup">복제</button>' +
      '<button type="button" data-act="del" class="danger">삭제</button>' +
      '<button type="button" data-act="share" class="share">링크 공유</button>' +
      '<button type="button" data-act="html">HTML 파일로 저장</button>' +
    '</div>' +
  '</article>';
}

function renderVault() {
  const list = $('#vault-list'); if (!list) return;
  const items = cardOrder.map((id) => cards.get(id)).filter(Boolean);
  const empty = items.length === 0;
  const home = $('#vault-home'), onboard = $('#vault-onboard');
  if (home) home.hidden = empty;
  if (onboard) onboard.hidden = !empty;
  list.innerHTML = items.map((c) => vaultItemHtml(c)).join('');
  if (empty && onboard) syncThemeGroup($('#onboard-themes'), landingTheme);
  updateTabCount();
}

function duplicateCard(id) {
  const src = cards.get(id); if (!src) return;
  const copy = cloneJSON(src); copy.id = newId();
  if (persistCard(copy)) { renderVault(); toast('명함을 복제했습니다. 보관함 맨 앞에 추가되었습니다.'); }
}

function askDelete(id) {
  const card = cards.get(id); if (!card) return;
  pendingDeleteId = id;
  const name = String(card.name || '').trim() || '이 명함';
  $('#confirm-text').innerHTML = '<b>' + esc(name) + '</b> 명함을 삭제할까요?<br>삭제하면 되돌릴 수 없습니다.';
  openDlg($('#dlg-confirm'));
}
function confirmDelete() {
  const id = pendingDeleteId; pendingDeleteId = null; closeDlg($('#dlg-confirm'));
  if (!id || !cards.has(id)) return;
  const name = cards.get(id).name || '';
  removeCard(id);
  if (previewCard && previewCard.id === id && !previewShared) { previewCard = null; }
  renderVault();
  toast((name ? name + ' 명함을' : '명함을') + ' 삭제했습니다.');
}

/* ───────────────────────── preview ───────────────────────── */
function renderPreview() {
  if (!previewCard) return;
  const t = String(previewCard.theme || 1); const th = THEMES[t] || THEMES[1];
  $('#pv-name').textContent = previewCard.name || previewCard.nameEn || '명함';
  const badge = $('#pv-badge'); badge.className = 'theme-badge t' + t; badge.textContent = th.label;
  $('#pv-shared-tag').hidden = !previewShared;
  const tempTag = $('#pv-temp-tag'); if (tempTag) tempTag.hidden = !previewTemp;
  const tsw = $('.theme-switch'); if (tsw) tsw.hidden = previewShared; /* a received card cannot be re-themed by the visitor */
  $('#view-preview').dataset.theme = t;
  $$('.theme-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pvTheme === t)));

  /* bottom action bar depends on how the preview was opened */
  const gp = $('#gift-primary'), ge = $('#gift-edit'), gs = $('#gift-save'), gb = $('.giftbar');
  if (previewShared) {
    gp.textContent = '나도 1분 만에 명함 만들기';
    if (ge) ge.hidden = true;
    gs.hidden = false;
  } else if (previewTemp) {
    gp.textContent = '저장하고 보관함에 넣기';
    if (ge) ge.hidden = false;
    gs.hidden = true;
  } else {
    gp.textContent = '수정하기';
    if (ge) ge.hidden = true;
    gs.hidden = true;
  }
  if (gb) {
    const visible = $$('.gift-row > *', gb).filter((b) => !b.hidden).length;
    gb.classList.toggle('many', visible >= 4);
  }
  document.title = previewShared
    ? ((previewCard.name || previewCard.nameEn || '명함') + ' — 디지털 명함')
    : '명함 생성기 · 1분 디지털 명함';
  const frame = $('#card-frame');
  frame.srcdoc = buildCardDoc(previewCard, 'iframe');
  const vcardBtn = $('#gift-vcard'); if (vcardBtn) vcardBtn.disabled = false;
}

function openCardInPreview(card) {
  previewCard = cloneJSON(card); previewShared = false; previewTemp = false;
  switchView('preview');
}

function commitPreviewToVault() {
  if (!previewCard) return;
  const c = cloneJSON(previewCard);
  const isEdit = !previewShared && !!(c.id && cards.has(c.id));
  if (!isEdit) c.id = newId();
  normalizeCard(c);
  delete c.__websiteShown;
  if (!persistCard(cloneJSON(c))) return;
  previewCard = cloneJSON(cards.get(c.id)); previewShared = false; previewTemp = false;
  editingId = null; draft = null;
  updateTabCount(); renderVault(); renderPreview();
  toast(isEdit ? '명함을 수정했습니다.' : '보관함에 저장했습니다.');
  if (location.hash && location.hash.indexOf('card=') >= 0) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
}

/* ───────────────────────── share / export ───────────────────────── */
/* Share link payload (v2):
   "WCB2" + flag(1B: 0 raw / 1 deflate-raw) + jsonLen(uint32 LE) + json bytes + binary blobs
   - Photo & work images travel as raw bytes (one base64 pass, no double-encoded data: URLs).
   - JSON text is deflate-compressed when CompressionStream is available (modern Chrome/Safari/Kakao webview).
   - Legacy v1 links (base64url of JSON with data: URLs) still decode. */
const LINK_BUDGET = 6000;   /* target ceiling in characters; Kakao's internal share limit is ~10,000 */
const LINK_HARD_MAX = 9000; /* above this we drop the photo / warn the user */

function b64urlFromBytes(bytes) {
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function bytesFromB64url(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function utf8Bytes(str) { return new TextEncoder().encode(str); }
async function deflateRaw(bytes) {
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), flag: 1 };
    } catch (e) {}
  }
  return { bytes, flag: 0 };
}
async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('decompress unsupported');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function dataURLToBytes(dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(String(dataUrl || ''));
  if (!m) return null;
  const type = m[1] || 'image/jpeg';
  let bytes;
  if (m[2]) {
    const bin = atob(m[3].replace(/\s/g, ''));
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = utf8Bytes(decodeURIComponent(m[3]));
  }
  return { type, bytes };
}
function bytesToBase64(bytes) {
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin);
}
function bytesToDataURL(type, bytes) { return 'data:' + (type || 'image/jpeg') + ';base64,' + bytesToBase64(bytes); }

function slimCardForLink(card) {
  const c = cloneJSON(card);
  delete c.__websiteShown;
  delete c.id;
  const defs = { eyebrow: 'SPACE · BRAND · AI', contactTitle: '필요한 협업을 함께 이야기해 주세요.' };
  Object.keys(c).forEach((k) => {
    const v = c[k];
    if (v === '' || v === null || v === undefined) { delete c[k]; return; }
    if (Array.isArray(v) && !v.length) { delete c[k]; return; }
    if (defs[k] !== undefined && v === defs[k]) delete c[k];
  });
  if (Array.isArray(c.titleLines)) {
    while (c.titleLines.length && !String(c.titleLines[c.titleLines.length - 1] || '').trim()) c.titleLines.pop();
    if (!c.titleLines.length) delete c.titleLines;
  }
  if (Array.isArray(c.metrics)) {
    const ms = c.metrics.filter((m) => m && (String(m.v || '').trim() || String(m.l || '').trim()));
    if (ms.length) c.metrics = ms; else delete c.metrics;
  }
  if (c.promoFooter === true) delete c.promoFooter; /* default is on */
  return c;
}

async function encodeCardPayload(card, attachments) {
  /* attachments: [{type:'image/webp', bytes:Uint8Array}] */
  const atts = attachments || [];
  const jsonBytes = utf8Bytes(JSON.stringify({ v: 2, c: card, b: atts.map((a) => ({ t: a.type, l: a.bytes.length })) }));
  const z = await deflateRaw(jsonBytes);
  const total = 4 + 1 + 4 + z.bytes.length + atts.reduce((n, a) => n + a.bytes.length, 0);
  const out = new Uint8Array(total);
  out.set([0x57, 0x43, 0x42, 0x32], 0); /* WCB2 */
  out[4] = z.flag;
  new DataView(out.buffer).setUint32(5, z.bytes.length, true);
  out.set(z.bytes, 9);
  let off = 9 + z.bytes.length;
  for (const a of atts) { out.set(a.bytes, off); off += a.bytes.length; }
  return b64urlFromBytes(out);
}

async function decodePayload(str) {
  try {
    const bytes = bytesFromB64url(str);
    if (bytes.length > 9 && bytes[0] === 0x57 && bytes[1] === 0x43 && bytes[2] === 0x42 && bytes[3] === 0x32) {
      const flag = bytes[4];
      const len = new DataView(bytes.buffer, bytes.byteOffset + 5, 4).getUint32(0, true);
      let jsonBytes = bytes.subarray(9, 9 + len);
      if (flag === 1) jsonBytes = await inflateRaw(jsonBytes);
      const obj = JSON.parse(new TextDecoder().decode(jsonBytes));
      if (!obj || !obj.c || typeof obj.c !== 'object') return null;
      const meta = Array.isArray(obj.b) ? obj.b : [];
      let off = 9 + len;
      const urls = meta.map((m) => {
        const l = Number(m && m.l) || 0;
        const b = bytes.subarray(off, off + l); off += l;
        return bytesToDataURL(m && m.t, b);
      });
      const restore = (v) => {
        const mm = /^@b(\d+)$/.exec(String(v || ''));
        return mm && urls[Number(mm[1])] ? urls[Number(mm[1])] : v;
      };
      if (obj.c.photo) obj.c.photo = restore(obj.c.photo);
      if (Array.isArray(obj.c.works)) obj.c.works.forEach((w) => { if (w && w.img) w.img = restore(w.img); });
      return obj.c;
    }
    /* legacy v1: base64url of plain JSON {v:1, c:{...}} */
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || !obj.c || typeof obj.c !== 'object') return null;
    return obj.c;
  } catch (e) { return null; }
}

async function readSharedFromLocation() {
  let raw = '';
  try {
    if (location.hash) {
      const h = location.hash.slice(1);
      if (h.indexOf('card=') === 0) raw = h.slice(5);
      else { const p = new URLSearchParams(h); if (p.get('card')) raw = p.get('card'); }
    }
    if (!raw && location.search) {
      const p = new URLSearchParams(location.search);
      if (p.get('card')) raw = p.get('card');
    }
  } catch (e) { raw = ''; }
  if (!raw) return null;
  try { raw = decodeURIComponent(raw); } catch (e) {}
  return await decodePayload(raw);
}

function resizeDataURL(dataUrl, maxW, q) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.naturalWidth);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL('image/webp', q);
        if (!/^data:image\/webp/i.test(out)) out = c.toDataURL('image/jpeg', q);
        resolve(out);
      } catch (e) { resolve(dataUrl); }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
async function attachmentFromDataURL(dataUrl, maxW, q) {
  const resized = await resizeDataURL(dataUrl, maxW, q);
  const parsed = dataURLToBytes(resized);
  if (!parsed) return null;
  return { type: parsed.type, bytes: parsed.bytes };
}
const PHOTO_TIERS = [
  { w: 200, q: 0.62 }, { w: 160, q: 0.56 }, { w: 128, q: 0.5 },
  { w: 104, q: 0.45 }, { w: 88, q: 0.42 }, { w: 72, q: 0.4 }
];

/* Share links must always live on the public card site so recipients can open them.
   - When the app itself is served from the public host (or localhost during tests), use its current URL.
   - Inside another host (e.g. the Pickle app webview, a file:// copy), still point to https://card.onpamedia.com/. */
const SHARE_HOST = 'card.onpamedia.com';
function shareBase() {
  try {
    if (/^https?:$/.test(location.protocol)) {
      const h = location.hostname;
      if (h === SHARE_HOST || h === 'studioireum.github.io' || h === 'localhost' || h === '127.0.0.1') {
        return location.href.split('#')[0].split('?')[0];
      }
    }
  } catch (e) {}
  return 'https://' + SHARE_HOST + '/';
}

async function buildShareLink(card) {
  const base = shareBase();
  if (!base) return null;
  const slim = slimCardForLink(card);
  delete slim.id;
  const info = { base, url: '', length: 0, droppedPhoto: false, droppedWorks: 0, photoWidth: 0 };

  /* pull data: images out of the JSON so they can travel as raw bytes */
  let photoSrc = '';
  if (slim.photo && /^data:/i.test(slim.photo)) { photoSrc = slim.photo; delete slim.photo; }
  const workSrcs = {};
  (slim.works || []).forEach((w, i) => {
    if (w && w.img && /^data:/i.test(w.img)) { workSrcs[i] = w.img; delete w.img; }
  });

  const headPayload = await encodeCardPayload(slim, []);
  const headLen = (base + '#card=' + headPayload).length;

  const buildWith = async (photoAtt, workAttMap) => {
    const c = cloneJSON(slim);
    const atts = [];
    if (photoAtt) { c.photo = '@b' + atts.length; atts.push(photoAtt); }
    (c.works || []).forEach((w, i) => {
      if (workAttMap && workAttMap[i]) { w.img = '@b' + atts.length; atts.push(workAttMap[i]); }
    });
    const payload = await encodeCardPayload(c, atts);
    return base + '#card=' + payload;
  };

  /* 1) profile photo: largest tier that keeps the link within the budget */
  let chosenPhoto = null;
  if (photoSrc) {
    let lastTried = null;
    for (const tier of PHOTO_TIERS) {
      const att = await attachmentFromDataURL(photoSrc, tier.w, tier.q);
      if (!att) continue;
      lastTried = { att, w: tier.w };
      const est = headLen + Math.ceil(att.bytes.length / 3) * 4 + 16;
      if (est <= LINK_BUDGET) { chosenPhoto = lastTried; break; }
    }
    if (!chosenPhoto) chosenPhoto = lastTried; /* smallest tier; hard-max check below */
    if (chosenPhoto) {
      const testUrl = await buildWith(chosenPhoto.att, null);
      if (testUrl.length > LINK_HARD_MAX) { chosenPhoto = null; info.droppedPhoto = true; }
      else info.photoWidth = chosenPhoto.w;
    }
  }

  /* 2) work images: include all (small thumbs) only if the link stays within the budget */
  let workAttMap = {};
  const workKeys = Object.keys(workSrcs);
  if (workKeys.length) {
    const trial = {};
    for (const idx of workKeys) {
      const att = await attachmentFromDataURL(workSrcs[idx], 112, 0.5);
      if (att) trial[idx] = att;
    }
    if (Object.keys(trial).length) {
      const trialUrl = await buildWith(chosenPhoto ? chosenPhoto.att : null, trial);
      if (trialUrl.length <= LINK_BUDGET) workAttMap = trial;
      else info.droppedWorks = Object.keys(trial).length;
    }
  }

  /* 3) final URL */
  let url = await buildWith(chosenPhoto ? chosenPhoto.att : null, workAttMap);
  if (url.length > LINK_HARD_MAX && chosenPhoto) {
    chosenPhoto = null; info.droppedPhoto = true;
    url = await buildWith(null, workAttMap);
  }
  info.length = url.length;
  info.url = url;
  return info;
}

let shareDialogSeq = 0;
async function openShareDialog(card) {
  if (!card) return;
  shareCard = card;
  const seq = ++shareDialogSeq;
  const dlg = $('#dlg-share');
  const desc = $('#share-desc'), wrap = $('#share-link-wrap'), hw = $('#share-html-wrap'), input = $('#share-url');
  const meta = $('#share-meta'), kakaoTip = $('#share-kakao-tip'), htmlNote = $('#share-html-note');
  const kakao = isKakaoInApp();
  openDlg(dlg);
  desc.textContent = '링크를 만드는 중입니다…';
  input.value = '';
  if (meta) meta.textContent = '';
  wrap.hidden = true; hw.hidden = true;
  const info = await buildShareLink(card);
  if (seq !== shareDialogSeq) return;
  shareInfo = info;
  if (info && info.url) {
    input.value = info.url;
    const len = info.url.length;
    desc.innerHTML = '아래 링크를 복사해 카카오톡이나 문자로 보내면 <b>받는 사람이 바로 명함을 열 수 있습니다.</b> 명함 내용이 링크 안에 함께 들어 있습니다.';
    const parts = [];
    parts.push('링크 길이 <b>' + len.toLocaleString() + '자</b>' + (info.photoWidth ? ' · 사진 ' + info.photoWidth + 'px로 압축' : ''));
    if (info.droppedPhoto) parts.push('사진은 링크가 길어져 빠졌습니다.');
    if (info.droppedWorks) parts.push('대표작 사진 ' + info.droppedWorks + '장은 링크에 넣지 않았습니다.');
    if (len > 5000) parts.push('링크가 긴 편이라 카톡에서 잘리면 <b>HTML 파일로 저장</b>을 이용해 주세요.');
    meta.innerHTML = parts.join(' · ');
    wrap.hidden = false; hw.hidden = true;
    if (htmlNote) htmlNote.hidden = !kakao;
  } else {
    desc.innerHTML = '지금은 앱 안에서 열려 있어 외부로 보낼 주소가 없습니다. <b>[HTML 파일로 저장]</b>으로 명함 파일을 만들어 카카오톡·문자로 보내거나, 피클 앱의 ⋯ 공유에서 <b>보기 전용 링크</b>를 켜 주세요.';
    wrap.hidden = true; hw.hidden = false;
  }
  if (kakaoTip) kakaoTip.hidden = !kakao;
}

async function quickCopyLink(card) {
  if (!card) return;
  const info = await buildShareLink(card);
  if (!info || !info.url) { openShareDialog(card); return; }
  if (isKakaoInApp()) { openShareDialog(card); return; }
  const ok = await copyTextOuter(info.url);
  if (ok) toast('명함 링크를 복사했습니다. 카톡·문자에 붙여넣어 보내세요.');
  else openShareDialog(card);
}

function selectShareUrl() {
  const input = $('#share-url'); if (!input || !input.value) return;
  try { input.focus(); input.select(); input.setSelectionRange(0, input.value.length); } catch (e) {}
  toast('주소가 선택되었습니다. 길게 눌러 [복사]를 눌러 주세요.');
}

function copyTextOuter(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => legacyCopyOuter(text));
  }
  return Promise.resolve(legacyCopyOuter(text));
}
function legacyCopyOuter(text) {
  try {
    const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', '');
    t.style.position = 'fixed'; t.style.top = '-1000px'; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); document.body.removeChild(t); return ok;
  } catch (e) { return false; }
}

function downloadBlob(filename, blob) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
}

function exportStandalone(card) {
  if (!card) return;
  try {
    const html = buildCardDoc(card, 'standalone');
    const th = themeOf(card);
    const safe = ((String(card.name || '').trim() || '명함') + '_명함_' + th.short).replace(/[\\/:*?"<>|\s]+/g, '_');
    downloadBlob(safe + '.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
    toast('명함 HTML 파일을 저장했습니다. 카카오톡·문자로 보내면 누구나 열 수 있습니다.');
  } catch (e) {
    toast('HTML 파일을 만들지 못했습니다.');
  }
}

function saveVCard(card) {
  if (!card) return;
  try {
    const vcf = vcardText(card);
    const safe = ((String(card.name || '').trim() || '명함') + '_연락처').replace(/[\\/:*?"<>|\s]+/g, '_');
    downloadBlob(safe + '.vcf', new Blob([vcf], { type: 'text/vcard;charset=utf-8' }));
    toast('연락처 파일(vCard)을 저장했습니다.');
  } catch (e) { toast('연락처 파일을 만들지 못했습니다.'); }
}

/* ───────────────────────── form: draft <-> inputs ───────────────────────── */
function blankCard(theme) {
  return {
    id: null, theme: [1, 4, 5].includes(Number(theme)) ? Number(theme) : 1,
    name: '', nameEn: '', brandSub: '', eyebrow: 'SPACE · BRAND · AI',
    titleLines: ['', ''], org: '', intro: '',
    phone: '', email: '', kakao: '', website: '', websiteUrl: '',
    photo: '',
    metrics: [{ v: '', l: '' }, { v: '', l: '' }, { v: '', l: '' }],
    services: [], works: [], bio: '', edu: [], career: [],
    contactTitle: '필요한 협업을 함께 이야기해 주세요.', contactSub: '', note: '',
    promoFooter: true
  };
}

function itemsToText(items) {
  return (items || []).map((it) => {
    const s = String(it.s || '').trim().replace(/\n/g, ' / ');
    return s ? (it.t + ' :: ' + s) : String(it.t || '');
  }).join('\n');
}
function parseLines(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const parts = l.split(/\s*::\s*/);
    const t = parts[0].trim();
    const s = parts.slice(1).join(' :: ').trim();
    return s ? { t, s } : { t };
  }).filter((x) => x.t);
}

function fillForm() {
  if (!draft) return;
  $('#f-name').value = draft.name || '';
  $('#f-name-en').value = draft.nameEn || '';
  $('#f-title1').value = (draft.titleLines && draft.titleLines[0]) || '';
  $('#f-title2').value = (draft.titleLines && draft.titleLines[1]) || '';
  $('#f-org').value = draft.org || '';
  $('#f-brandsub').value = draft.brandSub || '';
  $('#f-intro').value = draft.intro || '';
  $('#f-phone').value = draft.phone || '';
  $('#f-email').value = draft.email || '';
  $('#f-kakao').value = draft.kakao || '';
  $('#f-website').value = draft.website || '';
  const promo = $('#f-promo'); if (promo) promo.checked = draft.promoFooter !== false;
  const ms = (draft.metrics || []).slice(0, 3);
  for (let i = 0; i < 3; i++) {
    $('#m' + (i + 1) + 'v').value = (ms[i] && ms[i].v) || '';
    $('#m' + (i + 1) + 'l').value = (ms[i] && ms[i].l) || '';
  }
  syncThemeGroup($('#theme-picker'), draft.theme || 1);
  renderPhotoPreview(); renderChips(); renderServiceList(); renderWorksList();
  $('#f-bio').value = draft.bio || '';
  $('#f-edu').value = itemsToText(draft.edu);
  $('#f-career').value = itemsToText(draft.career);
  draft.__websiteShown = draft.website || '';
  renderLivePreview();
}

function readStaticIntoDraft() {
  if (!draft) return;
  draft.name = $('#f-name').value.trim();
  draft.nameEn = $('#f-name-en').value.trim();
  draft.titleLines = [$('#f-title1').value.trim(), $('#f-title2').value.trim()];
  draft.org = $('#f-org').value.trim();
  draft.brandSub = $('#f-brandsub').value.trim();
  draft.intro = $('#f-intro').value.trim();
  draft.phone = $('#f-phone').value.trim();
  draft.email = $('#f-email').value.trim();
  const wv = $('#f-website').value.trim();
  if (wv !== (draft.__websiteShown || '') && draft.websiteUrl) draft.websiteUrl = '';
  draft.website = wv;
  draft.kakao = $('#f-kakao').value.trim();
  draft.metrics = [1, 2, 3].map((i) => ({ v: $('#m' + i + 'v').value.trim(), l: $('#m' + i + 'l').value.trim() }));
  const promo = $('#f-promo'); if (promo) draft.promoFooter = promo.checked;
}

/* gather everything typed in the form into `draft` */
function collectDraftFromForm() {
  if (!draft) return;
  readStaticIntoDraft();
  draft.metrics = (draft.metrics || []).map((m) => ({ v: String(m.v || '').trim(), l: String(m.l || '').trim() }));
  draft.services = (draft.services || []).map((s) => ({ t: String(s.t || '').trim(), d: String(s.d || '').trim() })).filter((s) => s.t);
  draft.works = (draft.works || []).map((w) => ({
    img: w.img || '', title: String(w.title || '').trim(), sub: String(w.sub || '').trim(),
    desc: String(w.desc || w.sub || '').trim(), cls: w.cls || '', w: w.w, h: w.h, alt: w.alt || ''
  })).filter((w) => w.title || w.img);
  draft.edu = parseLines($('#f-edu').value);
  draft.career = parseLines($('#f-career').value);
  draft.bio = $('#f-bio').value.trim();
  draft.theme = Number(draft.theme) || 1;
  draft.eyebrow = draft.eyebrow || 'SPACE · BRAND · AI';
  if (!draft.contactSub) {
    const svc = draft.services.slice(0, 2).map((s) => s.t).join(', ');
    draft.contactSub = svc ? svc + ' 문의' : '궁금한 점은 편하게 연락해 주세요.';
  }
}

function renderPhotoPreview() {
  const box = $('#photo-preview'); if (!box || !draft) return;
  const typedName = $('#f-name') ? $('#f-name').value : '';
  const initial = String((draft.name || typedName || '?').trim().charAt(0) || '?');
  if (draft.photo) box.innerHTML = '<img src="' + esc(assetUrl(draft.photo, 'path')) + '" alt="프로필 사진 미리보기">';
  else box.textContent = initial;
}

function currentDraftValues() {
  const v = (id) => { const el = $('#' + id); return el ? el.value.trim() : ''; };
  return {
    name: v('f-name'), nameEn: v('f-name-en'), org: v('f-org'),
    title1: v('f-title1'), title2: v('f-title2'), brandSub: v('f-brandsub'),
    phone: v('f-phone'), email: v('f-email')
  };
}

/* lightweight live preview inside the form: theme + the 5 core fields */
function renderLivePreview() {
  const box = $('#live-preview'); if (!box || !draft) return;
  const t = String(draft.theme || 1);
  box.className = 'live-card t' + t;
  const v = currentDraftValues();
  const name = v.name || v.nameEn;
  const initial = (name || '?').trim().charAt(0) || '?';
  const photo = draft.photo ? assetUrl(draft.photo, 'path') : '';
  const photoHtml = photo
    ? '<div class="lc-photo"><img src="' + esc(photo) + '" alt=""></div>'
    : '<div class="lc-photo">' + esc(initial) + '</div>';
  const sub = v.brandSub || 'SPACE · BRAND · AI';
  const titleLine = [v.title1, v.title2].filter(Boolean).join(' · ');
  const pos = (titleLine || v.org)
    ? '<p class="lc-pos">' + (titleLine ? esc(titleLine) : '<span class="lc-empty">직함</span>') + (v.org ? '<em>' + esc(v.org) + '</em>' : '') + '</p>'
    : '<p class="lc-pos"><span class="lc-empty">직함 · 소속을 입력하면 여기에 표시됩니다</span></p>';
  const actions = '<div class="lc-actions">' +
    (v.phone ? '<span class="lc-btn primary">전화 ' + esc(v.phone) + '</span>' : '<span class="lc-btn primary lc-empty">전화</span>') +
    (v.email ? '<span class="lc-btn">' + esc(v.email) + '</span>' : '<span class="lc-btn lc-empty">이메일</span>') +
    '</div>';
  box.innerHTML =
    '<div class="lc-cover" aria-hidden="true"></div>' +
    '<div class="lc-body">' + photoHtml +
      '<div class="lc-txt">' +
        '<p class="lc-sub">' + esc(sub) + '</p>' +
        '<strong class="lc-name' + (name ? '' : ' lc-empty') + '">' + esc(name || '성함') + '</strong>' +
        (v.nameEn && v.name ? '<span class="lc-en">' + esc(v.nameEn) + '</span>' : '') +
        pos + actions +
      '</div>' +
    '</div>';
}

function renderChips() {
  const wrap = $('#service-chips'); if (!wrap || !draft) return;
  const list = draft.services || [];
  wrap.innerHTML = SERVICE_PRESETS.map((p) => {
    const on = list.some((s) => s.t === p.t);
    return '<button type="button" class="chip" role="checkbox" aria-checked="' + on + '" data-chip="' + esc(p.t) + '">' + (on ? '✓ ' : '') + esc(p.t) + '</button>';
  }).join('');
}

function renderServiceList() {
  const listEl = $('#service-list'); if (!listEl || !draft) return;
  const list = draft.services || [];
  if (!list.length) {
    listEl.innerHTML = '<p class="hint" style="margin:6px 0 0">아직 추가된 분야가 없습니다. 위 빠른 선택을 누르거나 직접 입력해 추가하세요.</p>';
    return;
  }
  listEl.innerHTML = list.map((s, i) =>
    '<div class="svc-item" data-i="' + i + '">' +
      '<span class="svc-no">' + pad2(i + 1) + '</span>' +
      '<div class="svc-fields">' +
        '<input class="svc-t" type="text" data-k="t" value="' + esc(s.t || '') + '" aria-label="분야 ' + (i + 1) + ' 이름" placeholder="분야 이름">' +
        '<input class="svc-d" type="text" data-k="d" value="' + esc(s.d || '') + '" aria-label="분야 ' + (i + 1) + ' 설명" placeholder="한 줄 설명 (선택)">' +
      '</div>' +
      '<button type="button" class="icon-btn" data-act="svc-del" aria-label="분야 ' + (i + 1) + ' 삭제">×</button>' +
    '</div>'
  ).join('');
}

function renderWorksList() {
  const wrap = $('#works-list'); if (!wrap || !draft) return;
  const works = draft.works || [];
  wrap.innerHTML = works.map((w, i) =>
    '<div class="work-item" data-i="' + i + '">' +
      '<button type="button" class="work-thumb" data-act="work-img" aria-label="대표작 ' + (i + 1) + ' 이미지 선택">' +
        (w.img ? '<img src="' + esc(assetUrl(w.img, 'path')) + '" alt="">' : '이미지 추가') +
      '</button>' +
      '<div class="work-fields">' +
        '<input type="text" data-k="title" value="' + esc(w.title || '') + '" placeholder="대표작 제목" aria-label="대표작 ' + (i + 1) + ' 제목">' +
        '<input type="text" data-k="sub" value="' + esc(w.sub || '') + '" placeholder="부제·설명 (선택)" aria-label="대표작 ' + (i + 1) + ' 부제">' +
      '</div>' +
      '<button type="button" class="icon-btn" data-act="work-del" aria-label="대표작 ' + (i + 1) + ' 삭제">×</button>' +
    '</div>'
  ).join('');
  const count = $('#work-count'); if (count) count.textContent = works.length + ' / 6';
  const addBtn = $('#work-add'); if (addBtn) addBtn.disabled = works.length >= 6;
}

function setAutofillOpen(open) {
  const btn = $('#autofill-toggle'), body = $('#autofill-body');
  if (btn) btn.setAttribute('aria-expanded', String(!!open));
  if (body) body.hidden = !open;
}
function resetFormChrome() {
  const auto = $('#auto-text'); if (auto) auto.value = '';
  const more = $('#sec-more'); if (more) more.open = false;
  setAutofillOpen(false);
  setOcrStatus('');
}

function startNew(theme) {
  editingId = null; previewTemp = false;
  draft = blankCard(theme || landingTheme || 1);
  resetFormChrome();
  fillForm();
  $('#form-title').textContent = '새 명함 만들기';
  $('#form-sub').textContent = '테마를 고르고 다섯 칸만 채우면 끝납니다. 성함만 있어도 저장됩니다.';
  currentView = ''; switchView('form');
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function startEdit(id) {
  const card = cards.get(id); if (!card) return;
  editingId = id; previewTemp = false;
  draft = cloneJSON(card); normalizeCard(draft); draft.id = id;
  resetFormChrome();
  fillForm();
  $('#form-title').textContent = '명함 수정';
  $('#form-sub').textContent = (card.name || '이 명함') + ' 명함을 고치는 중입니다. 저장하면 바로 반영됩니다.';
  currentView = ''; switchView('form');
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function startNewFromCard(card) {
  editingId = null; previewTemp = false;
  draft = cloneJSON(card); normalizeCard(draft); draft.id = null;
  delete draft.__websiteShown;
  resetFormChrome();
  fillForm();
  $('#form-title').textContent = '새 명함 만들기';
  $('#form-sub').textContent = '공유받은 명함의 내용을 바탕으로 내 명함을 만듭니다. 이름과 연락처를 바꿔 저장하세요.';
  currentView = ''; switchView('form');
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function cancelForm() {
  previewTemp = false;
  if (editingId && cards.has(editingId)) {
    previewCard = cloneJSON(cards.get(editingId)); previewShared = false;
    switchView('preview');
  } else {
    editingId = null; draft = null;
    switchView('vault');
  }
}

/* [미리보기] from the form: opens the real card without saving yet */
function openPreviewFromForm() {
  if (!draft) return;
  collectDraftFromForm();
  if (!draft.name) {
    toast('성함을 입력해 주세요. (필수)');
    $('#f-name').focus();
    const sec = $('#sec-basic'); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  previewCard = cloneJSON(draft);
  if (!previewCard.id) previewCard.id = null;
  previewShared = false; previewTemp = true;
  switchView('preview');
}

function saveForm() {
  if (!draft) return;
  collectDraftFromForm();
  if (!draft.name) {
    toast('성함을 입력해 주세요. (필수)');
    $('#f-name').focus();
    const sec = $('#sec-basic'); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const isEdit = !!(editingId && cards.has(editingId));
  if (!isEdit && draft.id && cards.has(draft.id)) draft.id = null; /* safety: duplicate of an existing card */
  draft.id = isEdit ? editingId : newId();
  delete draft.__websiteShown;
  if (!persistCard(cloneJSON(draft))) return;
  toast(isEdit ? '명함을 수정했습니다.' : '명함을 저장했습니다.');
  previewCard = cloneJSON(cards.get(draft.id)); previewShared = false; previewTemp = false;
  editingId = null; draft = null;
  updateTabCount(); renderVault();
  switchView('preview');
}

/* ───────────────────────── image processing (canvas) ───────────────────────── */
function loadImg(src) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
}
async function processImageFile(file, opt) {
  if (!file) return '';
  if (!/^image\//.test(file.type || '')) throw new Error('이미지 파일이 아닙니다.');
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    if (opt.w && opt.h) {
      c.width = opt.w; c.height = opt.h;
      const scale = Math.max(opt.w / img.naturalWidth, opt.h / img.naturalHeight);
      const sw = opt.w / scale, sh = opt.h / scale;
      const sx = (img.naturalWidth - sw) / 2;
      const sy = Math.max(0, (img.naturalHeight - sh) * (typeof opt.biasY === 'number' ? opt.biasY : 0.18));
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, opt.w, opt.h);
    } else {
      const maxW = opt.maxW || 640, maxH = opt.maxH || 700;
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      ctx.drawImage(img, 0, 0, c.width, c.height);
    }
    let out = c.toDataURL('image/webp', opt.q || 0.8);
    if (!/^data:image\/webp/i.test(out)) out = c.toDataURL('image/jpeg', opt.q || 0.8);
    return out;
  } finally {
    try { URL.revokeObjectURL(url); } catch (e) {}
  }
}

/* ───────────────────────── smart autofill parser ───────────────────────── */
/* ───────────────────────── smart autofill parser ───────────────────────── */
const TITLE_WORDS = ['대표이사', '대표', '부대표', 'CEO', 'CTO', 'CFO', 'COO', 'Founder', 'Co-Founder', '사장', '부사장', '회장', '부회장', '이사', '상무', '전무', '부장', '차장', '과장', '팀장', '파트장', '센터장', '원장', '소장', '실장', '국장', '본부장', '지사장', '지점장', '사무총장', '사무국장', '위원장', '위원', '교수', '강사', '교사', '변호사', '회계사', '세무사', '노무사', '변리사', '기자', '에디터', '리포터', '앵커', 'PD', '작가', '연구원', '연구소장', '디자이너', '디렉터', '아트디렉터', '크리에이티브 디렉터', '건축가', '감독', '컨설턴트', '엔지니어', '개발자', '프로그래머', '매니저', '담당자', '담당', '주임', '비서', '코디네이터', '큐레이터', '발행인', '편집장', '대표작가', '총괄', 'Director', 'Manager', 'Designer', 'Engineer', 'Developer', 'President', 'Vice President', 'Head of', 'Lead', 'Editor', 'Professor', 'Lawyer', 'Consultant', 'Architect', 'Photographer', 'Producer', 'Marketer', 'Partner'];
const ORG_WORDS = ['주식회사', '(주)', '㈜', '스튜디오', '컴퍼니', '미디어', '뉴스', '신문', '협회', '재단', '협동조합', '연구원', '연구소', '대학교', '대학원', '병원', '의원', '법무법인', '회계법인', '세무법인', '그룹', '센터', '아카데미', 'Inc', 'Inc.', 'Co.', 'Ltd', 'Ltd.', 'Corp', 'Corp.', 'Studio', 'Media', 'Agency', 'Group', 'Lab', 'University', 'Hospital', 'Network'];
const COMMON_WORDS = new Set(['이름', '성명', '직함', '직급', '직책', '소속', '회사', '주소', '전화', '전화번호', '휴대폰', '이메일', '메일', '홈페이지', '웹사이트', '카카오톡', '카톡', '인스타그램', '인스타', '유튜브', '블로그', '포트폴리오', '소개', '소개글', '프로필', '경력', '학력', '자격', '면허', '비즈니스', '마케팅', '디자인', '공간', '건축', '인테리어', '브랜드', '전략', '콘텐츠', '뉴스', '신문', '방송', '출판', '기획', '개발', '연구', '교육', '강의', '컨설팅', '사업', '운영', '관리', '총괄', '책임', '수석', '선임', '본부', '아카데미', '스튜디오', '컴퍼니', '그룹', '협회', '재단', '대학교', '대학원', '학과', '전공', '대한민국', '서울', '부산', '인천', '대구', '광주', '대전', '울산', '세종', '경기도', '강원도', '제주', '감사합니다', '반갑습니다', '안녕하세요', '연락주세요', '문의', '환영', '함께', '성장', '혁신', '창의', '열정', '신뢰', '소통', '협업', '파트너', '고객', '가치', '비전', '미션', '솔루션', '서비스', '제품', '플랫폼', '시스템', '프로젝트', '어워드', '수상', '대표작', '온파뉴스', '온파미디어', '발행인', '기자', '회의', '자료', '요약', '내용', '메시지', '대화', '채널', '계정', '링크', '공유', '저장', '확인', '신청', '예약', '계획', '일정', '목표', '결과', '완료', '진행', '준비', '시작', '마감', '오전', '오후', '오늘', '내일', '이번', '다음', '부서', '회사명', '소속사', '직위', '성함']);
const EN_STOP = new Set(['SPACE', 'BRAND', 'AI', 'DESIGN', 'MEDIA', 'STUDIO', 'NEWS', 'CONSULTING', 'MARKETING', 'CREATIVE', 'DIGITAL', 'GLOBAL', 'AGENCY', 'GROUP', 'LAB', 'COMPANY', 'UNIVERSITY', 'CEO', 'CTO', 'CFO', 'COO', 'DIRECTOR', 'MANAGER', 'DESIGNER', 'ENGINEER', 'DEVELOPER', 'FOUNDER', 'PRESIDENT', 'INC', 'CO', 'LTD', 'CORP', 'THE', 'AND', 'OF', 'FOR', 'WITH', 'PROJECT', 'PORTFOLIO', 'ART', 'STRATEGY', 'CONTENT', 'EDUCATION', 'LECTURE', 'ARCHITECTURE', 'INTERIOR', 'WEBSITE', 'MOBILE', 'OFFICE']);

const DEPT_SUFFIX_RE = /(?:팀|부|실|과|본부|센터|그룹|파트|연구소|사업부|지점|지사|랩|Lab|Team|Dept\.?)$/;
const DEPT_STOP = new Set(['정부', '내부', '외부', '전부', '일부', '대부분', '피부', '무부', '어부', '광부', '농부', '연부', '본부', '센터', '실', '부', '과', '팀', '그룹']);
const SURNAMES = new Set('김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용봉경계피두감'.split(''));
const ADDRESS_WORDS = /(?:서울|부산|인천|대구|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|로|길|동|구|군|시|번지|호|층|빌딩|타워|센터빌딩)/;

function cleanPunct(s) { return String(s || '').replace(/^[,.;:!?'"“”‘’\[\](){}<>·•|/-]+|[,.;:!?'"“”‘’\[\](){}<>·•|/-]+$/g, '').trim(); }
function stripNameFrom(s, name) {
  let out = String(s || '');
  if (!name) return out.trim();
  out = out.split(name).join(' ');
  const chars = Array.from(String(name));
  if (chars.length >= 2) {
    const re = new RegExp('(^|\\s)' + chars.map(escapeRe).join('\\s+') + '(?=\\s|$)', 'g');
    out = out.replace(re, ' ');
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}
function isBlackName(tok) {
  if (!tok) return true;
  if (COMMON_WORDS.has(tok)) return true;
  if (TITLE_WORDS.includes(tok)) return true;
  if (ORG_WORDS.some((w) => tok.includes(w))) return true;
  return false;
}
function isTitleWord(w, s) {
  if (/^[a-z .-]+$/i.test(w)) return new RegExp('(^|[^a-z])' + escapeRe(w.toLowerCase()) + '([^a-z]|$)').test(String(s).toLowerCase());
  return String(s).includes(w);
}
function isTitlePart(s) {
  s = String(s || '');
  return TITLE_WORDS.some((w) => isTitleWord(w, s));
}
function isOrgPart(s) {
  s = String(s || '');
  return ORG_WORDS.some((w) => isTitleWord(w, s));
}
function isDeptPart(s) {
  const t = String(s || '').trim();
  if (!t || DEPT_STOP.has(t)) return false;
  if (isTitlePart(t)) return false;
  if (t.length < 2 || t.length > 14) return false;
  return DEPT_SUFFIX_RE.test(t);
}
function firstTitleIndex(s) {
  s = String(s || '');
  let best = -1;
  for (const w of TITLE_WORDS) {
    if (/^[a-z .-]+$/i.test(w)) {
      const m = new RegExp('(^|[^a-z])' + escapeRe(w.toLowerCase()) + '([^a-z]|$)', 'i').exec(s);
      if (m) { const idx = m.index + (m[1] ? m[1].length : 0); if (best < 0 || idx < best) best = idx; }
    } else {
      const idx = s.indexOf(w);
      if (idx >= 0 && (best < 0 || idx < best)) best = idx;
    }
  }
  return best;
}
function isAddressLine(l) {
  const t = String(l || '').trim();
  if (!t) return false;
  if (/^(?:주소|Address|Addr)\s*[:：]/i.test(t)) return true;
  if (/[가-힣]+(?:시|도)\s*[가-힣]+(?:구|군|시)/.test(t)) return true;
  if (/(?:로|길|번길|번지)\s*\d+/.test(t) && /\d/.test(t)) return true;
  if (/(?:아파트|빌딩|타워|오피스텔|층|호)\s*\d*\s*$/.test(t) && t.length > 8) return true;
  return false;
}

function normalizePhone(raw) {
  let d = String(raw || '').trim().replace(/[^\d+]/g, '');
  if (d.indexOf('+82') === 0) d = '0' + d.slice(3);
  else if (d.charAt(0) === '+') return String(raw).trim();
  else if (d.indexOf('82') === 0 && d.length >= 11) d = '0' + d.slice(2);
  d = d.replace(/\D/g, '');
  if (d.indexOf('02') === 0) {
    if (d.length === 10) return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    if (d.length === 9) return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
  }
  if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  if (d.length === 8) return d.slice(0, 4) + '-' + d.slice(4);
  return String(raw).trim();
}

function parseBusinessText(raw) {
  const out = {};
  let text = String(raw || '').replace(/\r/g, '\n').replace(/\u00A0/g, ' ').replace(/[\uFF0E\u2024]/g, '.');
  /* full-width digits / symbols -> ascii */
  text = text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[＋]/g, '+');

  /* 1) email */
  const emailM = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/);
  if (emailM) out.email = emailM[0].trim();
  if (out.email) text = text.split(out.email).join(' ');

  /* 2) phones — labelled first (M./H.P/T.), then any remaining 0xx number */
  const NUM = '(?:\\+?82[-.\\s]?)?(?:\\(?0\\d{1,2}\\)?[-.\\s]?)\\d{3,4}[-.\\s]?\\d{4}';
  const phones = [];
  const addPhone = (rawNum, kind, labeled) => {
    const norm = normalizePhone(rawNum);
    if (!norm) return;
    const digits = norm.replace(/\D/g, '');
    if (digits.length < 8) return;
    if (phones.some((p) => p.norm === norm)) { if (kind === 'mobile') { const ex = phones.find((p) => p.norm === norm); ex.kind = 'mobile'; ex.labeled = ex.labeled || labeled; } return; }
    const mobile = kind === 'mobile' || /^01[016789]/.test(digits.replace(/^82/, '0'));
    phones.push({ raw: rawNum, norm, kind: mobile ? 'mobile' : 'landline', labeled: !!labeled });
  };
  const labelRes = [
    { kind: 'mobile', re: new RegExp('(?:^|[^A-Za-z])(?:H\\.?\\s?P\\.?|HP|Mobile|Cell|M\\.|휴대폰|핸드폰|휴대전화)\\s*[:：.]?\\s*(' + NUM + ')', 'gi') },
    { kind: 'landline', re: new RegExp('(?:^|[^A-Za-z])(?:Tel\\.?|TEL\\.?|T\\.|전화|대표전화)\\s*[:：.]?\\s*(' + NUM + ')', 'gi') }
  ];
  labelRes.forEach(({ kind, re }) => {
    let m; re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) addPhone(m[1], kind, true);
  });
  const anyRe = new RegExp(NUM, 'g');
  let pm;
  while ((pm = anyRe.exec(text)) !== null) {
    const around = text.slice(Math.max(0, pm.index - 6), pm.index) + '|' + text.slice(pm.index + pm[0].length, pm.index + pm[0].length + 2);
    /* skip fax numbers and years / dates */
    if (/(?:F\.?|Fax|팩스)\s*[:：.]?\s*$/i.test(text.slice(Math.max(0, pm.index - 5), pm.index))) continue;
    if (/\d{4}\s*[-.]\s*$/.test(text.slice(Math.max(0, pm.index - 6), pm.index)) && /\d{2}\s*[-.]\s*$/.test(around)) continue;
    const digits = pm[0].replace(/\D/g, '');
    if (digits.length < 9) continue;
    if (!/^0/.test(digits.replace(/^82/, ''))) continue;
    addPhone(pm[0], /^01[016789]/.test(digits.replace(/^82/, '')) ? 'mobile' : 'landline', false);
  }
  const pickPhone = phones.find((p) => p.kind === 'mobile' && p.labeled) || phones.find((p) => p.kind === 'mobile') || phones.find((p) => p.labeled) || phones[0];
  if (pickPhone) out.phone = pickPhone.norm;

  /* 3) kakao */
  const kakaoRe = /(?:카카오톡?|카톡|KakaoTalk|Kakao|오픈채팅|OpenChat)\s*(?:(?:ID|아이디)\s*)?[:：]?\s*((?:https?:\/\/)?open\.kakao\.com\/\S+|@?[A-Za-z0-9._-]{3,})/i;
  const kakaoM = text.match(kakaoRe);
  if (kakaoM) {
    let k = kakaoM[1].trim();
    if (/^(https?:\/\/)?open\.kakao\.com/i.test(k)) { if (!/^https?:\/\//i.test(k)) k = 'https://' + k; out.kakao = k; }
    else out.kakao = k.replace(/^@/, '');
    text = text.replace(kakaoM[0], ' ');
  }

  /* 4) websites (email already removed) */
  const siteCands = [];
  const siteRe = /((?:https?:\/\/[^\s<>"'|]+|www\.[^\s<>"'|]+|(?:[a-z0-9][a-z0-9-]*\.)+(?:com|co\.kr|or\.kr|ac\.kr|go\.kr|ne\.kr|re\.kr|net|org|kr|io|ai|dev|app|me|studio|design|shop|info|biz)(?:\/[^\s<>"'|]*)?))/gi;
  let sm;
  while ((sm = siteRe.exec(text)) !== null) {
    let u = sm[1].replace(/[.,;:)\]}]+$/g, '');
    if (u.indexOf('@') >= 0) continue;
    const prev = sm.index > 0 ? text.charAt(sm.index - 1) : ' ';
    if (/[@\w.\/-]/.test(prev)) continue;
    const bare = u.replace(/^https?:\/\//i, '').toLowerCase();
    if (/^open\.kakao\.com/i.test(bare)) { if (!out.kakao) out.kakao = 'https://' + u.replace(/^https?:\/\//i, ''); continue; }
    if (/\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(u)) continue;
    siteCands.push(u);
  }
  if (siteCands.length) {
    const picked = siteCands.find((u) => /^(https?:\/\/|www\.)/i.test(u)) || siteCands[0];
    out.website = picked.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/g, '');
  }

  /* 5) line cleaning */
  const rawLines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const phoneRawList = phones.map((p) => p.raw).sort((a, b) => b.length - a.length);
  const cleanLine = (l) => {
    let s = l
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, ' ');
    phoneRawList.forEach((ph) => { s = s.split(ph).join(' '); });
    s = s.replace(new RegExp(NUM, 'g'), ' ');
    s = s.replace(/(?:^|[\s|,])(?:H\.?\s?P\.?|HP|Mobile|Cell|휴대폰|핸드폰|휴대전화|Tel\.?|TEL\.?|T\.?|전화|대표전화|Fax|팩스|F\.?|E-?mail|E\.|이메일|메일)\s*[:：.]?(?=\s|$|[,\/|])/gim, ' ');
    s = s.replace(/(?:^|\n)\s*(?:이름|성명|성함|직함|직급|직책|직위|소속|회사|회사명|소속사|부서|영문명|영문|Name|Title|Position|Company|Organization|Org|Department|Dept|Tel|Phone|Mobile|Email|E-mail|주소|Address)\s*[:：]\s*/gim, '');
    s = s.replace(/(?:^|\n)\s*(?:카카오톡?|카톡)\s*(?:(?:ID|아이디)\s*)?[:：]?\s*@?[A-Za-z0-9._-]{3,}\s*/gim, '');
    s = s.replace(/\s{2,}/g, ' ').replace(/^[\s|·,•\/\-]+|[\s|·,•\/\-]+$/g, '').trim();
    return s;
  };
  const lines = rawLines.map(cleanLine).filter((l) => l && !/^[\d\s\-+().,]+$/.test(l) && !isAddressLine(l));

  const grabLabel = (re) => { for (const l of rawLines) { const m = l.match(re); if (m && m[1] && m[1].trim()) return m[1].trim(); } return ''; };
  const lblName = grabLabel(/(?:이름|성명|성함|Name)\s*[:：]\s*(.+)$/i);
  const lblTitle = grabLabel(/(?:직함|직급|직책|직위|Title|Position)\s*[:：]\s*(.+)$/i);
  const lblOrg = grabLabel(/(?:소속|회사|직장|회사명|소속사|Company|Organization)\s*[:：]\s*(.+)$/i);
  const lblDept = grabLabel(/(?:부서|Department|Dept)\s*[:：]\s*(.+)$/i);
  const lblEn = grabLabel(/(?:영문명|영문|English Name|English)\s*[:：]\s*(.+)$/i);
  const lblIntro = grabLabel(/(?:소개|한\s?줄\s?소개|Intro|About)\s*[:：]\s*(.+)$/i);

  const SPLIT_PARTS = /\s*[\/|｜·•,]\s*/;

  /* parenthetical title next to a name: "홍길동(대표)" */
  let parenName = '', parenTitle = '';
  for (const l of lines) {
    const m = l.match(/([가-힣]{2,4})\s*\(\s*([^)]{1,12})\s*\)/);
    if (m && isTitlePart(m[2]) && !isBlackName(m[1])) { parenName = m[1]; parenTitle = m[2].trim(); break; }
  }

  /* 6) Korean name candidates */
  const nameCands = [];
  lines.forEach((line, li) => {
    if (isOrgPart(line) && !isTitlePart(line) && line.split(/\s+/).length === 1) { /* single org token line - still could include name? skip parts below */ }
    const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
    parts.forEach((part) => {
      const pt = part.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ').trim();
      if (!pt) return;
      if (isOrgPart(pt) && !isTitlePart(pt)) return; /* pure company line */
      const toks = pt.split(/\s+/).map(cleanPunct).filter(Boolean);
      toks.forEach((tok, ti) => {
        if (!/^[가-힣]{2,4}$/.test(tok)) return;
        if (isBlackName(tok) || isDeptPart(tok)) return;
        if (isTitlePart(part) && TITLE_WORDS.includes(tok)) return;
        let score = 0;
        if (isTitlePart(part)) score += 3;
        if (toks.length === 1) score += 2; else if (toks.length <= 3) score += 1;
        if (li === 0) score += 1.4; else if (li === 1) score += 0.8; else if (li === 2) score += 0.3;
        if (/^[가-힣]{3}$/.test(tok)) score += 0.5;
        if (toks.some((o, oi) => oi !== ti && TITLE_WORDS.includes(o))) score += 2;
        if (SURNAMES.has(tok.charAt(0))) score += 0.8;
        if (tok === parenName) score += 6;
        nameCands.push({ tok, score, li });
      });
      /* "홍 길동" / "원 혜 령" spaced Korean name */
      const sp3 = /(?:^|\s)([가-힣])\s+([가-힣])\s+([가-힣])(?=\s|$|[\/|·,])/.exec(pt);
      const sp2 = /(?:^|\s)([가-힣])\s+([가-힣]{1,2})(?=\s|$|[\/|·,])/.exec(pt);
      const combos = [];
      if (sp3) combos.push(sp3[1] + sp3[2] + sp3[3]);
      if (sp2) combos.push(sp2[1] + sp2[2]);
      combos.forEach((comb, ci) => {
        if (comb.length < 2 || comb.length > 3) return;
        if (isBlackName(comb) || isDeptPart(comb) || !SURNAMES.has(comb.charAt(0))) return;
        const score = 5.2 - ci * 0.4 + (isTitlePart(part) ? 2 : 0) + (li === 0 ? 1 : 0);
        nameCands.push({ tok: comb, score, li });
      });
    });
  });
  nameCands.sort((a, b) => b.score - a.score || a.li - b.li);
  let chosenName = lblName || (nameCands.length ? nameCands[0].tok : '');
  chosenName = String(chosenName || '').replace(/^[,.;:]+|[,.;:]+$/g, '').trim();
  if (chosenName && isTitlePart(chosenName) && chosenName.length <= 4) {
    /* label grabbed a title-like word; fall back to scored candidates */
    const alt = nameCands.find((c) => c.tok !== chosenName);
    if (alt) chosenName = alt.tok;
  }
  if (lblName) {
    const nm = lblName.replace(/\([^)]*\)/g, ' ').split(/\s+/).map(cleanPunct).find((t) => /^[가-힣]{2,4}$/.test(t) || /^[A-Za-z][A-Za-z .'-]+$/.test(t));
    if (nm) chosenName = nm;
  }

  /* 7) English name */
  const enCands = [];
  lines.forEach((line, li) => {
    const parts = line.split(SPLIT_PARTS);
    parts.forEach((part) => {
      const p0 = part.replace(/[(){}\[\]]/g, ' ').replace(/[가-힣]+/g, ' ').trim();
      if (!p0 || /@|\d/.test(p0)) return;
      if (isOrgPart(p0) || isTitlePart(p0)) return;
      const toks = p0.split(/\s+/).filter(Boolean).map((t) => cleanPunct(t)).filter(Boolean);
      if (toks.length < 2 || toks.length > 4) return;
      if (!toks.every((t) => /^[A-Za-z][A-Za-z'.-]*\.?$/.test(t))) return;
      if (toks.some((t) => EN_STOP.has(t.toUpperCase().replace(/\.$/, '')))) return;
      const caps = toks.filter((t) => /^[A-Z]/.test(t)).length;
      if (caps < Math.ceil(toks.length / 2)) return;
      let score = 0;
      if (toks.every((t) => t === t.toUpperCase())) score += 2;
      if (li <= 2) score += 1;
      enCands.push({ p: toks.join(' '), score, li });
    });
  });
  enCands.sort((a, b) => b.score - a.score || a.li - b.li);
  let nameEn = lblEn || (enCands.length ? enCands[0].p : '');
  if (chosenName && nameEn && nameEn === chosenName) nameEn = '';

  /* 8) title & department */
  const deptCands = [];
  if (lblDept) deptCands.push(lblDept);
  let titleLines = [];
  if (lblTitle) {
    titleLines = lblTitle.split(/\s*[\/|｜·•,]\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 2);
  } else {
    const tc = [];
    if (parenTitle) tc.push(parenTitle);
    lines.forEach((line) => {
      if (line === chosenName || line === nameEn) return;
      if (isAddressLine(line)) return;
      const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
      parts.forEach((part) => {
        /* parenthetical dept/title: "최민수 과장(영업1팀)" */
        const paren = /\(([^)]+)\)/.exec(part);
        if (paren) {
          const inner = paren[1].trim();
          if (isDeptPart(inner)) { if (!deptCands.includes(inner)) deptCands.push(inner); }
          else if (isTitlePart(inner)) { if (!tc.includes(inner)) tc.push(inner); }
        }
        const p = part.replace(/\([^)]*\)/g, ' ').trim();
        if (!p) return;
        if (isDeptPart(p)) { if (!deptCands.includes(p)) deptCands.push(p); return; }
        if (!isTitlePart(p)) return;
        /* pure dept with title: "디자인팀 팀장" isTitlePart & dept-like -> keep whole */
        let t = stripNameFrom(p, chosenName);
        if (isOrgPart(t) && !isTitlePart(t)) return;
        if (isOrgPart(t)) {
          const idx = firstTitleIndex(t);
          if (idx > 0) t = t.slice(idx).trim();
        }
        t = t.replace(/^[,.;:|/-]+|[,.;:|/-]+$/g, '').trim();
        if (t && t !== chosenName && t !== nameEn) tc.push(t);
      });
    });
    const seen = new Set();
    titleLines = tc.filter((t) => { if (seen.has(t)) return false; seen.add(t); return true; }).slice(0, 2);
  }
  /* merge a separately listed department with the first title line: "디자인팀" + "팀장" -> "디자인팀 팀장" */
  const deptClean = deptCands.map((d) => String(d).trim()).filter((d) => d && !isTitlePart(d) || isDeptPart(d));
  if (deptClean.length) {
    const dept = deptClean[0];
    if (titleLines.length && !titleLines.some((t) => t.includes(dept))) {
      titleLines[0] = dept + ' ' + titleLines[0];
    } else if (!titleLines.length) {
      titleLines = [dept];
    }
  }

  /* 9) organization */
  let org = lblOrg;
  if (!org) {
    const oc = [];
    lines.forEach((line) => {
      if (line === chosenName || line === nameEn) return;
      if (isAddressLine(line)) return;
      const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
      parts.forEach((part) => {
        const p = part.replace(/\(\s*주\s*\)/g, '㈜').replace(/\([^)]*\)/g, ' ').trim();
        if (!p || isDeptPart(p)) return;
        if (!isOrgPart(p)) return;
        let o = p;
        o = stripNameFrom(o, chosenName);
        if (isTitlePart(o)) {
          const idx = firstTitleIndex(o);
          if (idx > 0) o = o.slice(0, idx).trim();
          else return; /* only the title word itself */
        }
        o = o.replace(/^[,.;:|/-]+|[,.;:|/-]+$/g, '').trim();
        if (o) oc.push(o);
      });
    });
    org = oc.length ? oc[0] : '';
  }
  /* pull a trailing department token out of the org string */
  if (org) {
    const sp = org.match(/^(.*\S)\s+([가-힣A-Za-z0-9&]+(?:팀|부|실|과|본부|센터|그룹|파트|연구소|사업부|지점|지사))$/);
    if (sp && sp[1].trim().length >= 2 && !isBlackName(sp[2]) && isDeptPart(sp[2])) {
      org = sp[1].trim();
      const dept = sp[2].trim();
      if (titleLines.length && !titleLines.some((t) => t.includes(dept))) titleLines[0] = dept + ' ' + titleLines[0];
      else if (!titleLines.length) titleLines = [dept];
    }
  }
  /* single-token org without keyword: if org came from a label keep, else ignore */
  org = String(org || '').replace(/^[,.;:|/-]+|[,.;:|/-]+$/g, '').trim();
  if (org && (org === chosenName || org === nameEn)) org = '';

  if (chosenName) {
    out.name = chosenName;
    if (nameEn && nameEn !== chosenName) out.nameEn = nameEn;
  } else if (nameEn) {
    out.name = nameEn;
  }
  if (titleLines.length) out.titleLines = titleLines.slice(0, 2);
  if (org) out.org = org;

  /* 10) one-line intro */
  if (!out.intro) {
    const introCand = lblIntro || lines.find((l) => l.length >= 16 && l.length <= 110 && !isTitlePart(l) && !isOrgPart(l) && l !== chosenName && l !== nameEn && !titleLines.includes(l) && l !== org && /[.!?다요]$/.test(l));
    if (introCand) out.intro = introCand;
  }
  return out;
}

/* ───────────────────────── form events ───────────────────────── */
function applyAutofill() {
  const ta = $('#auto-text');
  const text = ta.value;
  if (!text.trim()) { toast('먼저 명함·프로필 글자를 붙여넣어 주세요.'); ta.focus(); return; }
  const p = parseBusinessText(text);
  /* Replace previously auto-filled identity/contact fields so an older paste never lingers. */
  ['#f-name', '#f-name-en', '#f-title1', '#f-title2', '#f-org', '#f-phone', '#f-email', '#f-website', '#f-kakao'].forEach((sel) => { $(sel).value = ''; });
  let n = 0, extra = 0;
  if (p.name) { $('#f-name').value = p.name; n++; }
  if (p.nameEn) { $('#f-name-en').value = p.nameEn; n++; extra++; }
  if (p.titleLines && p.titleLines.length) { $('#f-title1').value = p.titleLines[0] || ''; $('#f-title2').value = p.titleLines[1] || ''; n++; if (p.titleLines[1]) extra++; }
  if (p.org) { $('#f-org').value = p.org; n++; }
  if (p.phone) { $('#f-phone').value = p.phone; n++; }
  if (p.email) { $('#f-email').value = p.email; n++; }
  if (p.website) { $('#f-website').value = p.website; n++; extra++; }
  if (p.kakao) { $('#f-kakao').value = p.kakao; n++; extra++; }
  if (p.intro) { $('#f-intro').value = p.intro; n++; extra++; }
  if (n) {
    if (draft) draft.name = $('#f-name').value.trim();
    readStaticIntoDraft(); renderPhotoPreview(); renderLivePreview();
    if (extra > 0) { const more = $('#sec-more'); if (more) more.open = true; }
    toast(n + '개 항목을 입력칸에 채웠습니다. 내용을 확인하고 다듬어 주세요.');
    const sec = $('#sec-basic'); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    toast('이름·연락처처럼 보이는 정보를 찾지 못했습니다. 아래 5칸에 직접 입력해 주세요.');
  }
}

/* ───────────────────────── 종이 명함 사진 OCR (Gemini vision via Cloudflare Worker) ───────────────────────── */
const OCR_ENDPOINT = 'https://onpa-card-ocr.whr0216.workers.dev/ocr';
const OCR_MAX_SIDE = 1200;
const OCR_JPEG_QUALITY = 0.82;
const OCR_TIMEOUT_MS = 28000;

function setOcrStatus(msg, cls) {
  const el = $('#ocr-status'); if (!el) return;
  el.textContent = msg || '';
  el.className = 'ocr-status' + (cls ? ' ' + cls : '');
}

function setOcrBusy(busy) {
  const btn = $('#ocr-btn'), input = $('#ocr-input');
  if (btn) {
    if (busy) {
      if (!btn.dataset.idleHtml) btn.dataset.idleHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('busy');
      btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = '<span class="ocr-spin" aria-hidden="true"></span>명함을 읽는 중…';
    } else {
      btn.disabled = false;
      btn.classList.remove('busy');
      btn.removeAttribute('aria-busy');
      if (btn.dataset.idleHtml) btn.innerHTML = btn.dataset.idleHtml;
    }
  }
  if (input) input.disabled = !!busy;
}

function ocrErrorMessage(code) {
  const c = String(code || '');
  if (c === 'rate_limited') return '지금은 사진 인식 요청이 잠시 몰렸어요. 10초쯤 뒤에 다시 시도해 주세요.';
  if (c === 'image_too_large') return '사진이 너무 큽니다. 조금 더 작은 사진으로 다시 올려 주세요.';
  if (c === 'image_required') return '명함 사진 파일(JPG·PNG·WebP)을 선택해 주세요.';
  if (c === 'image_unreadable') return '사진을 열지 못했습니다. 다른 사진으로 다시 시도해 주세요.';
  if (c === 'network' || c === 'timeout' || c === 'origin_not_allowed' || c === 'upstream_unreachable') return '지금 환경에서는 사진 인식 서버에 연결할 수 없습니다. 아래 칸에 명함 글자를 붙여넣어 자동 채우기를 이용해 주세요.';
  if (c === 'server_not_configured' || c === 'upstream_error' || c === 'upstream_failed') return '사진 인식 서버가 잠시 응답하지 않습니다. 잠시 후 다시 시도하거나 아래 칸에 직접 입력해 주세요.';
  if (c === 'unreadable_result' || c === 'upstream_failed') return '명함 글자를 또렷하게 읽지 못했어요. 밝은 곳에서 정면으로 다시 찍어 보거나 아래에 글자를 붙여넣어 주세요.';
  return '명함 사진에서 정보를 읽지 못했습니다. 다시 시도하거나 아래 5칸에 직접 입력해 주세요.';
}

/* Read the photo, shrink its long side to OCR_MAX_SIDE and return JPEG base64. */
async function prepareOcrImage(file) {
  if (!file || !/^image\//.test(file.type || '')) { const e = new Error('image_required'); e.code = 'image_required'; throw e; }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) { const e = new Error('image_unreadable'); e.code = 'image_unreadable'; throw e; }
    const scale = Math.min(1, OCR_MAX_SIDE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cw, ch);
    const dataUrl = c.toDataURL('image/jpeg', OCR_JPEG_QUALITY);
    return { base64: String(dataUrl.split(',')[1] || ''), mimeType: 'image/jpeg' };
  } catch (err) {
    if (err && err.code) throw err;
    const e = new Error('image_unreadable'); e.code = 'image_unreadable'; throw e;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function applyOcrFields(p) {
  if (!p || typeof p !== 'object') return 0;
  ['#f-name', '#f-name-en', '#f-title1', '#f-title2', '#f-org', '#f-phone', '#f-email', '#f-website', '#f-kakao'].forEach((sel) => { const el = $(sel); if (el) el.value = ''; });
  const core = [['#f-name', p.name], ['#f-org', p.org], ['#f-title1', p.title], ['#f-phone', p.phone], ['#f-email', p.email]];
  const extra = [['#f-name-en', p.nameEn], ['#f-title2', p.title2], ['#f-intro', p.oneLiner], ['#f-website', p.website], ['#f-kakao', p.kakao]];
  let n = 0, ex = 0;
  core.forEach(([sel, v]) => { v = String(v || '').trim(); const el = $(sel); if (v && el) { el.value = v; n++; } });
  extra.forEach(([sel, v]) => { v = String(v || '').trim(); const el = $(sel); if (v && el) { el.value = v; n++; ex++; } });
  if (!n) return 0;
  if (draft) draft.name = $('#f-name').value.trim();
  readStaticIntoDraft();
  renderPhotoPreview(); renderLivePreview();
  if (ex > 0) { const more = $('#sec-more'); if (more) more.open = true; }
  return n;
}

async function runOcrOnFile(file) {
  if (!draft) return;
  setOcrBusy(true);
  setOcrStatus('사진에서 명함 글자를 읽는 중… 잠시만 기다려 주세요.', 'loading');
  const t0 = Date.now();
  try {
    const img = await prepareOcrImage(file);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), OCR_TIMEOUT_MS) : null;
    let res;
    try {
      res = await fetch(OCR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: img.base64, mimeType: img.mimeType }),
        signal: ctrl ? ctrl.signal : undefined,
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok || !data || data.ok === false) {
      const e = new Error((data && data.error) || ('http_' + res.status));
      e.code = (data && data.error) || ('http_' + res.status);
      throw e;
    }
    const n = applyOcrFields(data);
    if (!n) {
      setOcrStatus('명함에서 글자를 찾지 못했어요. 더 밝고 선명하게 다시 찍어 보거나 아래에 글자를 붙여넣어 주세요.', 'err');
      toast('명함에서 글자를 찾지 못했습니다.');
      return;
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    setOcrStatus(n + '개 항목을 채웠습니다 (' + secs + '초). 채워진 칸을 확인하고 틀린 내용은 고쳐 주세요.', 'ok');
    toast(n + '개 항목을 입력칸에 채웠습니다. 내용을 확인하고 다듬어 주세요.');
    const sec = $('#sec-basic'); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    let code = 'unknown';
    if (err) {
      if (err.name === 'AbortError') code = 'timeout';
      else if (err.code) code = err.code;
      else if (typeof TypeError !== 'undefined' && err instanceof TypeError) code = 'network';
      else code = String(err.message || 'unknown');
    }
    setOcrStatus(ocrErrorMessage(code), 'err');
    toast(ocrErrorMessage(code));
  } finally {
    setOcrBusy(false);
  }
}

function bindEvents() {
  /* tabs */
  $$('.tab').forEach((tab) => tab.addEventListener('click', () => {
    const t = tab.dataset.tab;
    if (t === 'form') { startNew(previewCard ? previewCard.theme : landingTheme); return; }
    if (t === 'preview') { switchView('preview'); return; }
    switchView('vault');
  }));
  $('#vault-new').addEventListener('click', () => startNew(previewCard ? previewCard.theme : landingTheme));

  /* first-visit onboarding: theme choice + start */
  const onboardThemes = $('#onboard-themes');
  if (onboardThemes) onboardThemes.addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-card'); if (!btn) return;
    landingTheme = Number(btn.dataset.theme) || 1;
    syncThemeGroup(onboardThemes, landingTheme);
  });
  const onboardStart = $('#onboard-start');
  if (onboardStart) onboardStart.addEventListener('click', () => startNew(landingTheme || 1));

  /* vault actions */
  $('#vault-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const art = btn.closest('.vcard'); if (!art) return;
    const id = art.dataset.id; const card = cards.get(id); if (!card) return;
    const act = btn.dataset.act;
    if (act === 'open') openCardInPreview(card);
    else if (act === 'edit') startEdit(id);
    else if (act === 'dup') duplicateCard(id);
    else if (act === 'del') askDelete(id);
    else if (act === 'share') openShareDialog(card);
    else if (act === 'html') exportStandalone(card);
  });

  /* dialogs close buttons + backdrop */
  $$('dialog').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDlg(dlg); }
    });
  });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeDlg(b.closest('dialog'))));

  /* confirm */
  $('#confirm-cancel').addEventListener('click', () => { pendingDeleteId = null; closeDlg($('#dlg-confirm')); });
  $('#confirm-ok').addEventListener('click', confirmDelete);

  /* share dialog */
  $('#share-copy').addEventListener('click', async () => {
    const v = $('#share-url').value; if (!v) return;
    const ok = await copyTextOuter(v);
    if (ok) toast('명함 링크를 복사했습니다.');
    else { selectShareUrl(); toast('복사가 되지 않았어요. 선택된 주소를 길게 눌러 [복사]해 주세요.'); }
  });
  const selBtn = $('#share-select');
  if (selBtn) selBtn.addEventListener('click', selectShareUrl);
  const doHtmlFromDialog = () => {
    closeDlg($('#dlg-share'));
    exportStandalone(shareCard);
    if (isKakaoInApp()) toast('카톡에서는 저장이 막힐 수 있어요. 안 되면 ⋯ → 다른 브라우저로 열기 후 다시 눌러 주세요.');
  };
  $('#share-html').addEventListener('click', doHtmlFromDialog);
  $('#share-html-2').addEventListener('click', doHtmlFromDialog);

  /* preview bottom actions */
  $('#gift-primary').addEventListener('click', () => {
    if (!previewCard) return;
    if (previewShared) { startNew(previewCard.theme || landingTheme || 1); return; }
    if (previewTemp) { commitPreviewToVault(); return; }
    startEdit(previewCard.id);
  });
  const giftEdit = $('#gift-edit');
  if (giftEdit) giftEdit.addEventListener('click', () => {
    if (!previewCard) return;
    if (previewTemp && draft) {
      previewTemp = false;
      switchView('form');
      syncThemeGroup($('#theme-picker'), draft.theme || 1);
      renderLivePreview();
      return;
    }
    if (!previewShared) startEdit(previewCard.id);
  });
  $('#gift-share').addEventListener('click', () => { if (previewCard) quickCopyLink(previewCard); });
  $('#gift-html').addEventListener('click', () => { if (previewCard) exportStandalone(previewCard); });
  $('#gift-vcard').addEventListener('click', () => { if (previewCard) saveVCard(previewCard); });
  const giftSave = $('#gift-save');
  if (giftSave) giftSave.addEventListener('click', commitPreviewToVault);

  window.addEventListener('message', (e) => {
    const d = e.data; if (!d || typeof d !== 'object') return;
    if (d.type === 'woncard-share' && previewCard) openShareDialog(previewCard);
  });

  /* a shared link opened in the same tab only changes the hash -> reload the shared card view */
  window.addEventListener('hashchange', async () => {
    const sharedNow = await readSharedFromLocation();
    if (!sharedNow) return;
    previewCard = normalizeCard(sharedNow);
    previewCard.id = sharedNow.id || null;
    previewShared = true; previewTemp = false;
    switchView('preview');
    toast('공유받은 명함을 열었습니다.');
  });

  /* preview theme switch */
  $$('.theme-switch button').forEach((b) => b.addEventListener('click', () => {
    if (!previewCard) return;
    const nt = Number(b.dataset.pvTheme);
    if (Number(previewCard.theme) === nt) return;
    previewCard.theme = nt;
    if (previewTemp && draft) {
      draft.theme = nt;
      syncThemeGroup($('#theme-picker'), nt);
    } else if (!previewShared && cards.has(previewCard.id)) {
      const stored = cards.get(previewCard.id); stored.theme = nt; persistCard(stored); renderVault();
    }
    renderPreview();
    toast(THEMES[nt].label + ' 테마로 미리보기합니다.');
  }));

  /* form header + save bar */
  $('#form-cancel-top').addEventListener('click', cancelForm);
  $('#form-cancel').addEventListener('click', cancelForm);
  $('#form-save').addEventListener('click', saveForm);
  const previewBtn = $('#form-preview');
  if (previewBtn) previewBtn.addEventListener('click', openPreviewFromForm);

  /* autofill (collapsible auxiliary tool) */
  const afToggle = $('#autofill-toggle');
  if (afToggle) afToggle.addEventListener('click', () => setAutofillOpen(afToggle.getAttribute('aria-expanded') !== 'true'));
  $('#auto-fill-btn').addEventListener('click', applyAutofill);
  $('#auto-clear-btn').addEventListener('click', () => { $('#auto-text').value = ''; $('#auto-text').focus(); });

  /* photo OCR: pick/take a business card photo -> Gemini vision via Cloudflare Worker */
  const ocrBtn = $('#ocr-btn'), ocrInput = $('#ocr-input');
  if (ocrBtn && ocrInput) {
    ocrBtn.addEventListener('click', () => { if (!ocrBtn.disabled) ocrInput.click(); });
    ocrInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      runOcrOnFile(f);
    });
  }

  /* theme cards in the form */
  const picker = $('#theme-picker');
  if (picker) picker.addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-card'); if (!btn || !draft) return;
    draft.theme = Number(btn.dataset.theme) || 1;
    syncThemeGroup(picker, draft.theme);
    renderLivePreview();
  });

  /* live preview follows the 5 core fields */
  ['f-name', 'f-org', 'f-title1', 'f-title2', 'f-brandsub', 'f-phone', 'f-email'].forEach((id) => {
    const el = $('#' + id); if (!el) return;
    el.addEventListener('input', () => {
      if (!draft) return;
      if (id === 'f-name') draft.name = el.value.trim();
      renderLivePreview();
      if (id === 'f-name' && !draft.photo) renderPhotoPreview();
    });
  });

  /* profile photo */
  $('#profile-input').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f || !draft) return;
    try {
      toast('사진을 다듬는 중…');
      draft.photo = await processImageFile(f, { w: 400, h: 533, q: 0.8, biasY: 0.18 });
      renderPhotoPreview(); renderLivePreview();
      toast('프로필 사진을 저장했습니다.');
    } catch (err) { toast('사진을 불러오지 못했습니다. 다른 이미지로 시도해 주세요.'); }
    e.target.value = '';
  });
  $('#photo-remove').addEventListener('click', () => { if (!draft) return; draft.photo = ''; renderPhotoPreview(); renderLivePreview(); });

  /* step 4: service chips + list */
  $('#service-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-chip]'); if (!btn || !draft) return;
    const title = btn.dataset.chip;
    const preset = SERVICE_PRESETS.find((p) => p.t === title);
    const idx = draft.services.findIndex((s) => s.t === title);
    if (idx >= 0) draft.services.splice(idx, 1);
    else draft.services.push({ t: title, d: preset ? preset.d : '' });
    renderChips(); renderServiceList();
  });
  $('#svc-add').addEventListener('click', () => {
    if (!draft) return;
    const t = $('#svc-new-title').value.trim(); const d = $('#svc-new-desc').value.trim();
    if (!t) { toast('추가할 분야 이름을 입력해 주세요.'); $('#svc-new-title').focus(); return; }
    if (draft.services.some((s) => s.t === t)) { toast('이미 추가된 분야입니다.'); return; }
    draft.services.push({ t, d });
    $('#svc-new-title').value = ''; $('#svc-new-desc').value = '';
    renderChips(); renderServiceList();
    toast('서비스 분야를 추가했습니다.');
  });
  $('#svc-new-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#svc-add').click(); } });
  $('#service-list').addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-k]'); if (!inp || !draft) return;
    const item = inp.closest('.svc-item'); const i = Number(item.dataset.i);
    if (draft.services[i]) draft.services[i][inp.dataset.k] = inp.value;
  });
  $('#service-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act="svc-del"]'); if (!btn || !draft) return;
    const i = Number(btn.closest('.svc-item').dataset.i);
    draft.services.splice(i, 1);
    renderChips(); renderServiceList();
  });

  /* step 5: works */
  $('#work-add').addEventListener('click', () => {
    if (!draft) return;
    if (draft.works.length >= 6) { toast('대표작은 최대 6개까지 넣을 수 있습니다.'); return; }
    draft.works.push({ img: '', title: '', sub: '', desc: '', cls: '', alt: '' });
    renderWorksList();
    const rows = $$('#works-list .work-item');
    const last = rows[rows.length - 1];
    if (last) { const inp = last.querySelector('input[data-k="title"]'); if (inp) inp.focus(); }
  });
  $('#works-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn || !draft) return;
    const item = btn.closest('.work-item'); const i = Number(item.dataset.i);
    if (btn.dataset.act === 'work-img') { pendingWorkImgIdx = i; $('#work-img-input').click(); }
    else if (btn.dataset.act === 'work-del') { draft.works.splice(i, 1); renderWorksList(); }
  });
  $('#works-list').addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-k]'); if (!inp || !draft) return;
    const i = Number(inp.closest('.work-item').dataset.i);
    if (draft.works[i]) draft.works[i][inp.dataset.k] = inp.value;
  });
  $('#work-img-input').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f || !draft || pendingWorkImgIdx < 0 || !draft.works[pendingWorkImgIdx]) return;
    const idx = pendingWorkImgIdx; pendingWorkImgIdx = -1;
    try {
      toast('대표작 이미지를 다듬는 중…');
      draft.works[idx].img = await processImageFile(f, { maxW: 640, maxH: 700, q: 0.76 });
      renderWorksList();
      toast('대표작 이미지를 넣었습니다.');
    } catch (err) { toast('이미지를 불러오지 못했습니다. 다른 이미지로 시도해 주세요.'); }
  });
}

/* ───────────────────────── init ───────────────────────── */
async function init() {
  loadCards();
  bindEvents();
  updateTabCount();
  renderVault();
  const shared = await readSharedFromLocation();
  if (shared) {
    previewCard = normalizeCard(shared);
    previewCard.id = shared.id || null;
    previewShared = true; previewTemp = false;
    currentView = '';
    switchView('preview');
    toast('공유받은 명함을 열었습니다.');
  } else {
    switchView('vault');
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

})();
