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

/* ───────────────────────── service presets ───────────────────────── */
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
  if (rawIds === null) return; /* 외부 공개용: 빈 보관함으로 시작 (개인 명함 자동 시드 안 함) */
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
      '</footer>' +
    '</main>' +
    '<nav class="' + stickyCls + '" aria-label="빠른 연락">' +
      (phone ? '<a class="btn primary" href="' + esc(tel) + '">' + ic('phone') + '전화</a>' : '') +
      '<a class="btn" id="save-contact-sticky" download="' + esc(vcfName) + '" href="' + vcardHref + '">' + ic('download') + '연락처 저장</a>' +
      '<button class="btn" type="button" data-share>' + ic('share') + '링크로 공유</button>' +
    '</nav>' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
    '<dialog id="work-dialog" aria-labelledby="work-dialog-title"><div class="dialog-head"><h2 id="work-dialog-title">포트폴리오</h2><button type="button" class="close" aria-label="포트폴리오 닫기" data-close="work-dialog">×</button></div><img id="work-dialog-image" alt=""><p class="dialog-desc" id="work-dialog-desc"></p></dialog>' +
    '<dialog id="share-dialog" aria-labelledby="share-title"><div class="dialog-head"><h2 id="share-title">명함 링크 공유</h2><button type="button" class="close" aria-label="공유 창 닫기" data-close="share-dialog">×</button></div><div class="share-body"><p id="share-text">아래 링크를 복사해 카카오톡이나 문자로 보내세요.</p><input id="share-url" aria-label="전자명함 링크" readonly value=""><button type="button" class="btn primary" id="copy-url">링크 복사</button></div></dialog>' +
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

  function doShare() {
    if (MODE === 'iframe') { try { window.parent.postMessage({ type: 'woncard-share' }, '*'); } catch (e) {} return; }
    var url = /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : '';
    if (!url) {
      var dlg = byId('share-dialog'); openDialog(dlg);
      var st = byId('share-text'); if (st) st.textContent = '지금은 파일로 열려 있어 외부로 보낼 주소가 없습니다. 이 명함 파일(HTML)을 그대로 카카오톡·문자로 보내면 받는 사람이 바로 열 수 있습니다.';
      var si = byId('share-url'); if (si) si.value = '';
      return;
    }
    if (navigator.share) {
      navigator.share({ title: (CARD.name || '') + ' 명함', text: (CARD.titleLines || []).filter(Boolean).join(' · '), url: url }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(url).then(function (ok) { toast(ok ? '명함 링크를 복사했습니다.' : '아래 주소를 길게 눌러 복사해 주세요.'); });
      });
      return;
    }
    copyText(url).then(function (ok) {
      var d = byId('share-dialog'), u = byId('share-url'), st = byId('share-text');
      if (u) u.value = url;
      if (st) st.textContent = ok ? '아래 링크를 복사해 카카오톡이나 문자로 보내세요.' : '복사가 되지 않으면 아래 주소를 길게 눌러 직접 복사해 주세요.';
      if (d && !d.open) openDialog(d);
      toast(ok ? '명함 링크를 복사했습니다.' : '아래 주소를 길게 눌러 복사해 주세요.');
    });
  }
  document.querySelectorAll('[data-share]').forEach(function (b) { b.addEventListener('click', doShare); });
  var copyUrlBtn = byId('copy-url');
  if (copyUrlBtn) copyUrlBtn.addEventListener('click', function () {
    var v = byId('share-url').value;
    if (v) copyText(v).then(function (ok) { toast(ok ? '명함 링크를 복사했습니다.' : '아래 주소를 길게 눌러 복사해 주세요.'); });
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
let editingId = null;
let draft = null;
let pendingDeleteId = null;
let pendingWorkImgIdx = -1;
let shareCard = null;
let toastTimer = null;

function toast(text) {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function openDlg(d) { if (d && !d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } } }
function closeDlg(d) { if (d && d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } } }

/* ───────────────────────── tabs / views ───────────────────────── */
function updateTabCount() { const el = $('#tab-count'); if (el) el.textContent = String(cardOrder.length); }

function switchView(name) {
  currentView = name;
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
  list.innerHTML = items.map((c) => vaultItemHtml(c)).join('');
  const empty = $('#vault-empty');
  if (empty) {
    empty.hidden = items.length > 0;
    if (!items.length && !empty.dataset.ready) {
      empty.innerHTML = '<strong>아직 보관된 명함이 없습니다</strong>' +
        '내 명함을 만들면 이곳에 보관되고, 언제든 수정·복제·링크 공유·HTML 저장을 할 수 있습니다.' +
        '<div style="margin-top:16px"><button type="button" class="btn primary" id="vault-empty-new">+ 새 명함 만들기</button></div>';
      empty.dataset.ready = '1';
      const b = $('#vault-empty-new');
      if (b) b.addEventListener('click', () => startNew(previewCard ? previewCard.theme : 1));
    }
  }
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
  $('#pv-save-shared').hidden = !previewShared;
  $('#pv-edit').hidden = previewShared;
  $('#pv-edit').textContent = '수정';
  $('#view-preview').dataset.theme = t;
  $$('.theme-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pvTheme === t)));
  const frame = $('#card-frame');
  frame.srcdoc = buildCardDoc(previewCard, 'iframe');
  const email = String(previewCard.email || '').trim();
  const gc = $('#gift-contact');
  if (email) { gc.href = 'mailto:' + email + '?subject=' + encodeURIComponent('협업 문의'); gc.hidden = false; }
  else gc.hidden = true;
  const vcardBtn = $('#gift-vcard'); if (vcardBtn) vcardBtn.disabled = false;
}

function openCardInPreview(card) {
  previewCard = cloneJSON(card); previewShared = false;
  switchView('preview');
}

function saveSharedToVault() {
  if (!previewCard) return;
  const c = cloneJSON(previewCard); c.id = newId();
  if (persistCard(c)) {
    previewCard = cloneJSON(c); previewShared = false;
    updateTabCount(); renderPreview();
    toast('보관함에 저장했습니다.');
  }
}

/* ───────────────────────── share / export ───────────────────────── */
function encodePayload(obj) {
  const json = JSON.stringify({ v: 1, c: obj });
  const bytes = new TextEncoder().encode(json);
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function decodePayload(str) {
  try {
    let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || !obj.c || typeof obj.c !== 'object') return null;
    return obj.c;
  } catch (e) { return null; }
}
function readSharedFromLocation() {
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
  return decodePayload(raw);
}

function shrinkDataURL(dataUrl, maxW, q) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.naturalWidth);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', q));
      } catch (e) { resolve(dataUrl); }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function buildShareLink(card) {
  let base = '';
  if (/^https?:$/.test(location.protocol)) base = location.href.split('#')[0].split('?')[0];
  if (!base) return null;
  const slim = cloneJSON(card);
  delete slim.__websiteShown;
  if (slim.photo && slim.photo.indexOf('data:') === 0) slim.photo = await shrinkDataURL(slim.photo, 200, 0.62);
  for (const w of (slim.works || [])) { if (w.img && w.img.indexOf('data:') === 0) w.img = await shrinkDataURL(w.img, 150, 0.55); }
  let url = base + '#card=' + encodePayload(slim);
  if (url.length > 30000) {
    for (const w of (slim.works || [])) { if (w.img && w.img.indexOf('data:') === 0) w.img = ''; }
    url = base + '#card=' + encodePayload(slim);
  }
  if (url.length > 30000 && slim.photo && slim.photo.indexOf('data:') === 0) {
    slim.photo = await shrinkDataURL(slim.photo, 110, 0.5); url = base + '#card=' + encodePayload(slim);
  }
  if (url.length > 30000 && slim.photo && slim.photo.indexOf('data:') === 0) {
    slim.photo = ''; url = base + '#card=' + encodePayload(slim);
  }
  return url;
}

async function openShareDialog(card) {
  if (!card) return;
  shareCard = card;
  const dlg = $('#dlg-share');
  const desc = $('#share-desc'), wrap = $('#share-link-wrap'), hw = $('#share-html-wrap'), input = $('#share-url');
  const link = await buildShareLink(card);
  if (link) {
    input.value = link;
    desc.innerHTML = '아래 링크를 복사해 카카오톡이나 문자로 보내면 <b>받는 사람이 바로 명함을 열 수 있습니다.</b> 명함 내용이 링크 안에 함께 들어 있습니다.<br><span style="display:inline-block;margin-top:6px;font-size:12.5px">복사 버튼이 동작하지 않으면 입력칸을 길게 눌러 직접 복사해 주세요.</span>';
    wrap.hidden = false; hw.hidden = true;
  } else {
    desc.innerHTML = '지금은 앱 안에서 열려 있어 외부로 보낼 주소가 없습니다. <b>[HTML 파일로 저장]</b>으로 명함 파일을 만들어 카카오톡·문자로 보내거나, 피클 앱의 ⋯ 공유에서 <b>보기 전용 링크</b>를 켜 주세요.';
    wrap.hidden = true; hw.hidden = false;
  }
  openDlg(dlg);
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
    contactTitle: '필요한 협업을 함께 이야기해 주세요.', contactSub: '', note: ''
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
  const ms = (draft.metrics || []).slice(0, 3);
  for (let i = 0; i < 3; i++) {
    $('#m' + (i + 1) + 'v').value = (ms[i] && ms[i].v) || '';
    $('#m' + (i + 1) + 'l').value = (ms[i] && ms[i].l) || '';
  }
  $$('.theme-card').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.theme) === Number(draft.theme || 1))));
  renderPhotoPreview(); renderChips(); renderServiceList(); renderWorksList();
  $('#f-bio').value = draft.bio || '';
  $('#f-edu').value = itemsToText(draft.edu);
  $('#f-career').value = itemsToText(draft.career);
  draft.__websiteShown = draft.website || '';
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
}

function renderPhotoPreview() {
  const box = $('#photo-preview'); if (!box || !draft) return;
  const initial = String((draft.name || $('#f-name') && $('#f-name').value || '?').trim().charAt(0) || '?');
  if (draft.photo) box.innerHTML = '<img src="' + esc(assetUrl(draft.photo, 'path')) + '" alt="프로필 사진 미리보기">';
  else box.textContent = initial;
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

function startNew(theme) {
  editingId = null;
  draft = blankCard(theme || 1);
  const auto = $('#auto-text'); if (auto) auto.value = '';
  clearPaperPreview();
  fillForm();
  $('#form-title').textContent = '새 명함 만들기';
  $('#form-sub').textContent = '붙여넣기로 자동 채우고, 테마를 고른 뒤 5단계만 채우면 끝납니다.';
  if (currentView === 'form') switchView('form'); else { currentView = ''; switchView('form'); }
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function startEdit(id) {
  const card = cards.get(id); if (!card) return;
  editingId = id;
  draft = cloneJSON(card); normalizeCard(draft); draft.id = id;
  fillForm();
  $('#form-title').textContent = '명함 수정';
  $('#form-sub').textContent = (card.name || '이 명함') + ' 명함을 고치는 중입니다. 저장하면 바로 반영됩니다.';
  currentView = ''; switchView('form');
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function startNewFromCard(card) {
  editingId = null;
  draft = cloneJSON(card); normalizeCard(draft); draft.id = null;
  delete draft.__websiteShown;
  fillForm();
  $('#form-title').textContent = '새 명함 만들기';
  $('#form-sub').textContent = '공유받은 명함의 내용을 바탕으로 내 명함을 만듭니다. 이름과 연락처를 바꿔 저장하세요.';
  const auto = $('#auto-text'); if (auto) auto.value = '';
  clearPaperPreview();
  currentView = ''; switchView('form');
  const v = $('#view-form'); if (v) v.scrollTop = 0;
}

function cancelForm() {
  if (editingId && cards.has(editingId)) {
    previewCard = cloneJSON(cards.get(editingId)); previewShared = false;
    switchView('preview');
  } else {
    switchView('vault');
  }
}

function saveForm() {
  if (!draft) return;
  readStaticIntoDraft();
  if (!draft.name) { toast('이름을 입력해 주세요. (필수)'); $('#f-name').focus(); $('#step-2').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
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
  const isEdit = !!(editingId && cards.has(editingId));
  if (!isEdit && draft.id && cards.has(draft.id)) draft.id = null; // safety: duplicate of an existing card
  draft.id = isEdit ? editingId : newId();
  delete draft.__websiteShown;
  if (!persistCard(cloneJSON(draft))) return;
  toast(isEdit ? '명함을 수정했습니다.' : '명함을 저장했습니다.');
  previewCard = cloneJSON(cards.get(draft.id)); previewShared = false;
  updateTabCount();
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
    return c.toDataURL('image/jpeg', opt.q || 0.8);
  } finally {
    try { URL.revokeObjectURL(url); } catch (e) {}
  }
}

let paperPhotoUrl = '';
function clearPaperPreview() {
  const p = $('#paper-preview'); if (p) p.hidden = true;
  const img = $('#paper-preview-img'); if (img) img.removeAttribute('src');
  const inp = $('#paper-photo-input'); if (inp) inp.value = '';
  if (paperPhotoUrl) { try { URL.revokeObjectURL(paperPhotoUrl); } catch (e) {} paperPhotoUrl = ''; }
}

/* ───────────────────────── smart autofill parser ───────────────────────── */
const TITLE_WORDS = ['대표이사', '대표', 'CEO', 'CTO', 'CFO', 'COO', 'Founder', 'Co-Founder', '사장', '부사장', '회장', '부회장', '이사', '상무', '전무', '부장', '차장', '과장', '팀장', '파트장', '센터장', '원장', '소장', '실장', '국장', '위원장', '위원', '교수', '강사', '교사', '변호사', '회계사', '세무사', '노무사', '변리사', '기자', 'PD', '작가', '연구원', '연구소장', '디자이너', '디렉터', '아트디렉터', '크리에이티브 디렉터', '컨설턴트', '엔지니어', '개발자', '프로그래머', '매니저', '담당자', '담당', '주임', '비서', '코디네이터', '큐레이터', '발행인', '편집장', '대표작가', 'Director', 'Manager', 'Designer', 'Engineer', 'Developer', 'President', 'Vice President', 'Head of', 'Lead', 'Editor', 'Professor', 'Lawyer', 'Consultant', 'Architect', 'Photographer', 'Producer', 'Marketer', 'Partner'];
const ORG_WORDS = ['주식회사', '(주)', '㈜', '스튜디오', '컴퍼니', '미디어', '뉴스', '신문', '협회', '재단', '협동조합', '연구원', '연구소', '대학교', '대학원', '병원', '의원', '법무법인', '회계법인', '세무법인', '그룹', '센터', '아카데미', 'Inc', 'Inc.', 'Co.', 'Ltd', 'Ltd.', 'Corp', 'Corp.', 'Studio', 'Media', 'Agency', 'Group', 'Lab', 'University', 'Hospital', 'Network'];
const COMMON_WORDS = new Set(['이름', '성명', '직함', '직급', '직책', '소속', '회사', '주소', '전화', '전화번호', '휴대폰', '이메일', '메일', '홈페이지', '웹사이트', '카카오톡', '카톡', '인스타그램', '인스타', '유튜브', '블로그', '포트폴리오', '소개', '소개글', '프로필', '경력', '학력', '자격', '면허', '비즈니스', '마케팅', '디자인', '공간', '건축', '인테리어', '브랜드', '전략', '콘텐츠', '뉴스', '신문', '방송', '출판', '기획', '개발', '연구', '교육', '강의', '컨설팅', '사업', '운영', '관리', '총괄', '책임', '수석', '선임', '본부', '아카데미', '스튜디오', '컴퍼니', '그룹', '협회', '재단', '대학교', '대학원', '학과', '전공', '대한민국', '서울', '부산', '인천', '대구', '광주', '대전', '울산', '세종', '경기도', '강원도', '제주', '감사합니다', '반갑습니다', '안녕하세요', '연락주세요', '문의', '환영', '함께', '성장', '혁신', '창의', '열정', '신뢰', '소통', '협업', '파트너', '고객', '가치', '비전', '미션', '솔루션', '서비스', '제품', '플랫폼', '시스템', '프로젝트', '어워드', '수상', '대표작', '온파뉴스', '온파미디어', '발행인', '기자', '회의', '자료', '요약', '내용', '메시지', '대화', '채널', '계정', '링크', '공유', '저장', '확인', '신청', '예약', '계획', '일정', '목표', '결과', '완료', '진행', '준비', '시작', '마감', '오전', '오후', '오늘', '내일', '이번', '다음']);
const EN_STOP = new Set(['SPACE', 'BRAND', 'AI', 'DESIGN', 'MEDIA', 'STUDIO', 'NEWS', 'CONSULTING', 'MARKETING', 'CREATIVE', 'DIGITAL', 'GLOBAL', 'AGENCY', 'GROUP', 'LAB', 'COMPANY', 'UNIVERSITY', 'CEO', 'CTO', 'CFO', 'COO', 'DIRECTOR', 'MANAGER', 'DESIGNER', 'ENGINEER', 'DEVELOPER', 'FOUNDER', 'PRESIDENT', 'INC', 'CO', 'LTD', 'CORP', 'THE', 'AND', 'OF', 'FOR', 'WITH', 'PROJECT', 'PORTFOLIO', 'ART', 'STRATEGY', 'CONTENT', 'EDUCATION', 'LECTURE', 'ARCHITECTURE', 'INTERIOR', 'WEBSITE', 'MOBILE', 'OFFICE']);

function isBlackName(tok) {
  if (COMMON_WORDS.has(tok)) return true;
  if (TITLE_WORDS.includes(tok)) return true;
  if (ORG_WORDS.some((w) => tok.includes(w))) return true;
  return false;
}
function isTitlePart(s) {
  const low = s.toLowerCase();
  return TITLE_WORDS.some((w) => {
    const lw = w.toLowerCase();
    if (/^[a-z .-]+$/.test(lw)) return new RegExp('(^|[^a-z])' + escapeRe(lw) + '([^a-z]|$)').test(low);
    return s.includes(w);
  });
}
function isOrgPart(s) {
  const low = s.toLowerCase();
  return ORG_WORDS.some((w) => {
    const lw = w.toLowerCase();
    if (/^[a-z .]+$/.test(lw)) return new RegExp('(^|[^a-z])' + escapeRe(lw) + '([^a-z]|$)').test(low);
    return s.includes(w);
  });
}
function normalizePhone(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.indexOf('+82') === 0) d = '0' + d.slice(3);
  else if (d.indexOf('82') === 0 && d.length >= 11) d = '0' + d.slice(2);
  else if (d.charAt(0) === '+') return String(raw).trim();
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
  const text = String(raw || '').replace(/\r/g, '\n');
  const emailM = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/);
  if (emailM) out.email = emailM[0].trim();

  const phoneRe = /(?:\+?82[-\s.]?)?0?1[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|(?:\+?82[-\s.]?)?0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/;
  const phoneM = text.match(phoneRe);
  if (phoneM) out.phone = normalizePhone(phoneM[0].replace(/^[-.\s]+|[-.\s]+$/g, ''));

  const kakaoM = text.match(/(카카오톡?|카톡|KakaoTalk|Kakao|오픈채팅|ID|아이디)\s*[:：]?\s*([@A-Za-z0-9._-]{2,}|(?:https?:\/\/)?open\.kakao\.com\/\S+)/i);
  if (kakaoM) {
    let k = kakaoM[2].trim().replace(/^@/, '');
    if (/^(https?:\/\/)?open\.kakao\.com/i.test(k)) { if (!/^https?:\/\//i.test(k)) k = 'https://' + k; out.kakao = k; }
    else out.kakao = kakaoM[2].trim();
  }

  let work = text;
  if (out.email) work = work.split(out.email).join(' ');
  if (out.kakao && /open\.kakao\.com/.test(out.kakao)) work = work.split(out.kakao.replace(/^https?:\/\//, '')).join(' ');
  const siteCands = [];
  const siteRe = /((?:https?:\/\/|www\.)[^\s<>"']+|(?<![@\w.\/-])(?:[a-z0-9][a-z0-9-]*\.)+(?:com|co\.kr|or\.kr|ac\.kr|go\.kr|net|org|kr|io|ai|dev|app|me|studio|design|shop)(?:\/[^\s<>"']*)?)/gi;
  let sm;
  while ((sm = siteRe.exec(work)) !== null) {
    let u = sm[1].replace(/[.,;)\]]+$/g, '');
    if (u.indexOf('@') >= 0) continue;
    const bare = u.replace(/^https?:\/\//i, '');
    if (/^open\.kakao\.com/i.test(bare)) { if (!out.kakao) out.kakao = 'https://' + bare; continue; }
    if (/\.(png|jpe?g|gif|webp)(\?|$)/i.test(u)) continue;
    siteCands.push(u);
  }
  if (siteCands.length) {
    out.website = siteCands[0].replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/g, '');
  }

  // lines with contact tokens/emoji stripped
  const cleanLine = (l) => l
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, ' ')
    .replace(phoneRe, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const rawLines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const lines = rawLines.map(cleanLine).filter((l) => l && !/^[\d\s\-+().]+$/.test(l));

  const grabLabel = (re) => { for (const l of rawLines) { const m = l.match(re); if (m && m[1] && m[1].trim()) return m[1].trim(); } return ''; };
  const lblName = grabLabel(/(?:이름|성명|Name)\s*[:：]\s*(.+)$/i);
  const lblTitle = grabLabel(/(?:직함|직급|직책|Title)\s*[:：]\s*(.+)$/i);
  const lblOrg = grabLabel(/(?:소속|회사|직장|Company|Organization)\s*[:：]\s*(.+)$/i);
  const lblEn = grabLabel(/(?:영문명|영문|English Name|English)\s*[:：]\s*(.+)$/i);

  // Korean name candidates
  const SPLIT_PARTS = /\s*[\/|｜·•,]\s*/;
  const nameCands = [];
  lines.forEach((line, li) => {
    const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
    parts.forEach((part) => {
      const pt = part.replace(/\([^)]*\)/g, ' ').trim();
      const toks = pt.split(/\s+/).map((t) => t.replace(/^[,.;:!?'"“”‘’\[\]()]+|[,.;:!?'"“”‘’\[\]()]+$/g, '')).filter(Boolean);
      toks.forEach((tok, ti) => {
        if (!/^[가-힣]{2,4}$/.test(tok)) return;
        if (isBlackName(tok)) return;
        const titlePart = isTitlePart(part);
        if (titlePart && (tok === '대표' || tok === '기자')) return;
        let score = 0;
        if (titlePart) score += 3;
        if (toks.length === 1) score += 2;
        else if (toks.length <= 3) score += 1;
        if (li === 0) score += 1.5; else if (li === 1) score += 0.7;
        if (/^[가-힣]{3}$/.test(tok)) score += 0.5;
        if (toks.some((o, oi) => oi !== ti && TITLE_WORDS.includes(o))) score += 2;
        nameCands.push({ tok, score, li });
      });
    });
  });
  nameCands.sort((a, b) => b.score - a.score || a.li - b.li);
  let chosenName = lblName || (nameCands.length ? nameCands[0].tok : '');

  // English name candidates
  const enCands = [];
  lines.forEach((line, li) => {
    const parts = line.split(SPLIT_PARTS);
    parts.forEach((part) => {
      const p0 = part.replace(/[(){}\[\]]/g, ' ').replace(/[가-힣]+/g, ' ').trim();
      if (!p0 || /@|\d/.test(p0)) return;
      if (isOrgPart(p0) || isTitlePart(p0)) return;
      let toks = p0.split(/\s+/).filter(Boolean).map((t) => t.replace(/^[,.;:]+|[,.;:]+$/g, '')).filter(Boolean);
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

  // title
  let titleLines = [];
  if (lblTitle) titleLines = lblTitle.split(/\s*[\/|｜·•]\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 2);
  if (!titleLines.length) {
    const tc = [];
    lines.forEach((line) => {
      const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
      parts.forEach((part) => {
        if (!isTitlePart(part)) return;
        let t = part;
        if (chosenName) t = t.replace(new RegExp('(^|\\s)' + escapeRe(chosenName) + '(?=\\s|$)', 'g'), ' ').replace(/\s{2,}/g, ' ').trim();
        t = t.replace(/^[,.;:|/-]+|[,.;:|/-]+$/g, '').trim();
        if (t && t !== chosenName) tc.push(t);
      });
    });
    const seen = new Set();
    titleLines = tc.filter((t) => { if (seen.has(t)) return false; seen.add(t); return true; }).slice(0, 2);
  }

  // org
  let org = lblOrg;
  if (!org) {
    const oc = [];
    lines.forEach((line) => {
      const parts = line.split(SPLIT_PARTS).map((s) => s.trim()).filter(Boolean);
      parts.forEach((part) => {
        if (isTitlePart(part)) return;
        if (!isOrgPart(part)) return;
        let o = part;
        if (chosenName) o = o.replace(new RegExp('(^|\\s)' + escapeRe(chosenName) + '(?=\\s|$)', 'g'), ' ').replace(/\s{2,}/g, ' ').trim();
        o = o.replace(/^[,.;:|/-]+|[,.;:|/-]+$/g, '').trim();
        if (o) oc.push(o);
      });
    });
    org = oc.length ? oc[0] : '';
  }

  if (chosenName) out.name = chosenName;
  if (nameEn) out.nameEn = nameEn;
  if (!chosenName && nameEn) out.name = nameEn;
  if (titleLines.length) out.titleLines = titleLines;
  if (org) out.org = org;

  // one-line intro (sentence-like line)
  if (!out.intro) {
    const introCand = lines.find((l) => l.length >= 16 && l.length <= 110 && !isTitlePart(l) && !isOrgPart(l) && l !== chosenName && l !== nameEn && !titleLines.includes(l) && l !== org && /[.!?다요]$/.test(l));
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
  // Replace previously auto-filled identity/contact fields so an older paste never lingers.
  ['#f-name', '#f-name-en', '#f-title1', '#f-title2', '#f-org', '#f-phone', '#f-email', '#f-website', '#f-kakao'].forEach((sel) => { $(sel).value = ''; });
  let n = 0;
  if (p.name) { $('#f-name').value = p.name; n++; }
  if (p.nameEn) { $('#f-name-en').value = p.nameEn; n++; }
  if (p.titleLines && p.titleLines.length) { $('#f-title1').value = p.titleLines[0] || ''; $('#f-title2').value = p.titleLines[1] || ''; n++; }
  if (p.org) { $('#f-org').value = p.org; n++; }
  if (p.phone) { $('#f-phone').value = p.phone; n++; }
  if (p.email) { $('#f-email').value = p.email; n++; }
  if (p.website) { $('#f-website').value = p.website; n++; }
  if (p.kakao) { $('#f-kakao').value = p.kakao; n++; }
  if (p.intro) { $('#f-intro').value = p.intro; n++; }
  if (n) {
    readStaticIntoDraft(); renderPhotoPreview();
    toast(n + '개 항목을 입력칸에 채웠습니다. 내용을 확인하고 다듬어 주세요.');
    $('#step-2').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    toast('이름·연락처처럼 보이는 정보를 찾지 못했습니다. 직접 입력해 주세요.');
  }
}

function bindEvents() {
  /* tabs */
  $$('.tab').forEach((tab) => tab.addEventListener('click', () => {
    const t = tab.dataset.tab;
    if (t === 'form') { startNew(previewCard ? previewCard.theme : 1); return; }
    if (t === 'preview') { switchView('preview'); return; }
    switchView('vault');
  }));
  $('#vault-new').addEventListener('click', () => startNew(previewCard ? previewCard.theme : 1));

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
  $('#share-copy').addEventListener('click', () => {
    const v = $('#share-url').value; if (!v) return;
    copyTextOuter(v).then((ok) => toast(ok ? '명함 링크를 복사했습니다.' : '주소를 길게 눌러 복사해 주세요.'));
  });
  $('#share-html').addEventListener('click', () => { closeDlg($('#dlg-share')); exportStandalone(shareCard); });
  $('#share-html-2').addEventListener('click', () => { closeDlg($('#dlg-share')); exportStandalone(shareCard); });

  /* preview buttons */
  $$('.theme-switch button').forEach((b) => b.addEventListener('click', () => {
    if (!previewCard) return;
    const nt = Number(b.dataset.pvTheme);
    if (Number(previewCard.theme) === nt) return;
    previewCard.theme = nt;
    if (!previewShared && cards.has(previewCard.id)) {
      const stored = cards.get(previewCard.id); stored.theme = nt; persistCard(stored); renderVault();
    }
    renderPreview();
    toast(THEMES[nt].label + ' 테마로 미리보기합니다.');
  }));
  $('#pv-edit').addEventListener('click', () => {
    if (!previewCard) return;
    if (previewShared) startNewFromCard(previewCard); else startEdit(previewCard.id);
  });
  $('#pv-save-shared').addEventListener('click', saveSharedToVault);
  $('#gift-make').addEventListener('click', () => startNew(previewCard ? previewCard.theme : 1));
  $('#gift-share').addEventListener('click', () => { if (previewCard) openShareDialog(previewCard); });
  $('#gift-vcard').addEventListener('click', () => { if (previewCard) saveVCard(previewCard); });

  window.addEventListener('message', (e) => {
    const d = e.data; if (!d || typeof d !== 'object') return;
    if (d.type === 'woncard-share' && previewCard) openShareDialog(previewCard);
  });

  /* form header */
  $('#form-cancel-top').addEventListener('click', cancelForm);
  $('#form-cancel').addEventListener('click', cancelForm);
  $('#form-save').addEventListener('click', saveForm);

  /* autofill */
  $('#auto-fill-btn').addEventListener('click', applyAutofill);
  $('#auto-clear-btn').addEventListener('click', () => { $('#auto-text').value = ''; $('#auto-text').focus(); });
  $('#paper-photo-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (paperPhotoUrl) { try { URL.revokeObjectURL(paperPhotoUrl); } catch (err) {} }
    paperPhotoUrl = URL.createObjectURL(f);
    $('#paper-preview-img').src = paperPhotoUrl;
    $('#paper-preview').hidden = false;
  });
  $('#paper-remove').addEventListener('click', clearPaperPreview);

  /* theme cards */
  $$('.theme-card').forEach((btn) => btn.addEventListener('click', () => {
    if (!draft) return;
    draft.theme = Number(btn.dataset.theme) || 1;
    $$('.theme-card').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
  }));

  /* profile photo */
  $('#profile-input').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f || !draft) return;
    try {
      toast('사진을 400×533으로 다듬는 중…');
      draft.photo = await processImageFile(f, { w: 400, h: 533, q: 0.82, biasY: 0.18 });
      renderPhotoPreview();
      toast('프로필 사진을 저장했습니다.');
    } catch (err) { toast('사진을 불러오지 못했습니다. 다른 이미지로 시도해 주세요.'); }
    e.target.value = '';
  });
  $('#photo-remove').addEventListener('click', () => { if (!draft) return; draft.photo = ''; renderPhotoPreview(); });

  /* live initial for placeholder */
  $('#f-name').addEventListener('input', () => { if (draft && !draft.photo) { draft.name = $('#f-name').value.trim(); renderPhotoPreview(); } });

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
function init() {
  loadCards();
  bindEvents();
  updateTabCount();
  renderVault();
  const shared = readSharedFromLocation();
  if (shared) {
    previewCard = normalizeCard(shared);
    previewShared = true;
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
