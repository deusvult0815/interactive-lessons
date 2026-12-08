/* ============================================================================
   地山教育｜《策略卡系統 5.0》共用渲染與動態佈局引擎 (sc-engine.js)
   版本：5.2.0（100% 向下相容 v5.0 mount() 與 v5.1 mount4Tab()，舊檔零改動可跑）
   新增補丁層：
   1. 自動注入單行冷啟動色標條（不需修改任何舊 HTML 骨架）
   2. 輔助箭頭改為預設淡線顯示（新手 3 秒讀懂，可一鍵隱藏體驗實體手感）
   3. 選配外掛「學生追問 ➔ 桌面自動挪開插卡」(insertions)
   4. 選配外掛「變形題衝擊模擬」(variants)
   5. 支援「師生微對話雙角色檢視框」與分頁 3 預設可折疊「空白便利貼常見疑問」
   6. 全面採行內 CSS drop-shadow，零 SVG 濾鏡撞名風險
   ============================================================================ */

(function (global) {
  'use strict';

  const C = {
    CARD_W: 166,
    CARD_H: 236,
    OP_S: 56,
    CASCADE_OFFSET: 84,
    EXPANDED_GAP: 14,
    BRANCH_GAP: 24,
    COL_GAP: 22,
    OP_COL_GAP: 18,
    STAGE_PAD_X: 24,
    SIDE_BRANCH_GAP: 52
  };

  /* 全站共用「工具 ⇄ 理念」站內導流清單（集中單點維護） */
  const DEFAULT_RELATED_LINKS = [
    {
      tag: '規則總覽',
      title: '《策略卡系統 5.0》完整操作指南 →',
      desc: '3 分鐘掌握 4＋2 張卡牌分工、接龍疊牌、A–F 標記與 N-0 逆推完整規則。',
      href: './strategy-card-5-overview.html'
    },
    {
      tag: '底層教學體系',
      title: '從知識灌輸到認知除錯：四大視角總覽 →',
      desc: '從學生、家長、老師與專家四個視角，看懂這套歷程除錯系統背後的教學思維。',
      href: './cognitive-coaching-system.html'
    },
    {
      tag: '核心理念文章',
      title: '別把「導航指令」當成「真地圖」 →',
      desc: '為什麼看懂詳解還是解不出變形題？學會建立屬於自己的結構地圖。',
      href: './navigation_vs_map.html'
    }
  ];

  /* 分頁 3 預設可折疊 FAQ（各題可透過 tab3.stickyNoteFaq 覆寫，或設 false 關閉） */
  const DEFAULT_STICKY_FAQ = {
    summary: '常見疑問：既然每步都能挪開插卡，直接買一疊「空白便利貼」不就好了？',
    body: '空白便利貼確實能左右挪開插卡，但缺少預先設計好的<strong>顏色分類、圖標、A–F 溯源格與紅卡上下分區</strong>。老師在課堂講到一半，如果每次都要停下來換色筆、畫格線、標記這張連回哪個條件，頻繁切換動作會直接打斷講解與思考的流暢節奏。策略卡把這些外框預先做好，老師只要挪開位子、貼上便利貼寫完單一回答就能立刻接回主線，同時保有空間彈性與零打斷的節奏感。'
  };

  /* 內建西洋棋局部盤面純向量產生器 */
  const CHESS_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  function renderChessBoard(cfg, opts) {
    const files = cfg.files || ['a', 'b', 'c', 'd', 'e'];
    const ranks = cfg.ranks || [7, 6, 5, 4, 3, 2, 1];
    const cell = (opts && opts.cell) || 24;
    const showCoords = !!(opts && opts.showCoords);
    const padL = showCoords ? 14 : 2;
    const padB = showCoords ? 14 : 2;
    const bw = files.length * cell;
    const bh = ranks.length * cell;
    const totalW = padL + bw + 2;
    const totalH = 2 + bh + padB;
    const uid = (opts && opts.uid) || 'cb';

    function sqCenter(sq) {
      const fi = files.indexOf(sq[0]);
      const ri = ranks.indexOf(parseInt(sq[1], 10));
      return { x: padL + fi * cell + cell / 2, y: 2 + ri * cell + cell / 2 };
    }

    let out = `<svg viewBox="0 0 ${totalW} ${totalH}" width="${(opts && opts.width) || totalW}" height="${(opts && opts.height) || totalH}">`;
    out += `<defs>
      <marker id="${uid}-red" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#DF4F48"/></marker>
      <marker id="${uid}-green" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#1F9B82"/></marker>
      <marker id="${uid}-amber" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#F59E0B"/></marker>
    </defs>`;

    const hlMap = cfg.highlights || {};
    ranks.forEach((r, ri) => {
      files.forEach((f, fi) => {
        const sq = f + r;
        const isDark = (CHESS_FILES.indexOf(f) + r) % 2 === 1;
        const fill = hlMap[sq] || (isDark ? '#9EB3C2' : '#E8DFD0');
        out += `<rect x="${padL + fi * cell}" y="${2 + ri * cell}" width="${cell}" height="${cell}" fill="${fill}"/>`;
      });
    });
    out += `<rect x="${padL}" y="2" width="${bw}" height="${bh}" fill="none" stroke="#082038" stroke-width="1.4"/>`;

    if (showCoords) {
      ranks.forEach((r, ri) => { out += `<text x="6" y="${2 + ri * cell + cell / 2 + 3.5}" text-anchor="middle" fill="#CBD5E1" font-size="9" font-weight="800">${r}</text>`; });
      files.forEach((f, fi) => { out += `<text x="${padL + fi * cell + cell / 2}" y="${2 + bh + 11}" text-anchor="middle" fill="#CBD5E1" font-size="9" font-weight="800">${f}</text>`; });
    }

    (cfg.arrows || []).forEach(ar => {
      const p1 = sqCenter(ar.from), p2 = sqCenter(ar.to);
      const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy) || 1;
      const sh = cell * 0.28;
      const col = ar.color === 'green' ? '#1F9B82' : (ar.color === 'amber' ? '#F59E0B' : '#DF4F48');
      out += `<line x1="${(p1.x + dx / len * sh * 0.6).toFixed(1)}" y1="${(p1.y + dy / len * sh * 0.6).toFixed(1)}" x2="${(p2.x - dx / len * sh).toFixed(1)}" y2="${(p2.y - dy / len * sh).toFixed(1)}" stroke="${col}" stroke-width="${ar.width || 2.6}"${ar.dashed ? ' stroke-dasharray="3.5 2.5"' : ''} marker-end="url(#${uid}-${ar.color || 'red'})"/>`;
    });

    (cfg.pieces || []).forEach(pc => {
      const pt = sqCenter(pc.sq), isW = pc.side === 'w';
      const r = cell * 0.40, fs = Math.max(8.5, cell * 0.44);
      out += `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${isW ? '#FFFFFF' : '#111827'}" stroke="${pc.ring || (isW ? '#082038' : '#E2E8F0')}" stroke-width="${pc.ring ? 2.1 : 1.5}"/>`;
      out += `<text x="${pt.x.toFixed(1)}" y="${(pt.y + fs * 0.36).toFixed(1)}" text-anchor="middle" fill="${isW ? '#082038' : '#FFFFFF'}" font-size="${fs.toFixed(1)}" font-weight="800">${pc.label}</text>`;
    });

    (cfg.badges || []).forEach(bg => {
      const pt = sqCenter(bg.sq);
      out += `<circle cx="${(pt.x + cell * 0.30).toFixed(1)}" cy="${(pt.y - cell * 0.30).toFixed(1)}" r="7" fill="${bg.fill}"/>`;
      out += `<text x="${(pt.x + cell * 0.30).toFixed(1)}" y="${(pt.y - cell * 0.30 + 3.2).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="9" font-weight="900">${bg.text}</text>`;
    });

    return out + '</svg>';
  }

  /* 自動注入單行迷你色標條（不改舊 HTML 即可自動生效） */
  function ensureLegendBar() {
    const stage = document.getElementById('tabletop-stage');
    if (!stage || document.getElementById('sc-auto-legend-bar')) return;
    const shell = stage.querySelector('.svg-scroll-shell');
    if (!shell) return;
    const bar = document.createElement('div');
    bar.id = 'sc-auto-legend-bar';
    bar.className = 'sc-legend-bar';
    bar.innerHTML = `
      <div class="sc-legend-items">
        <span class="sc-legend-chip"><span class="sc-legend-dot" style="background:#2E74B5"></span>藍＝已知條件</span>
        <span class="sc-legend-chip"><span class="sc-legend-dot" style="background:#1F9B82"></span>綠＝推演結果</span>
        <span class="sc-legend-chip"><span class="sc-legend-dot" style="background:#E9AE58"></span>黃＝目標逆推</span>
        <span class="sc-legend-chip"><span class="sc-legend-dot" style="background:#DF4F48"></span>紅＝抓錯防呆</span>
        <span class="sc-legend-chip"><span class="sc-legend-dot" style="background:#E26A30"></span>橘＝匯流／分岔</span>
      </div>
      <a class="sc-legend-guide-link" href="./strategy-card-5-overview.html">3 分鐘看懂卡牌規則 →</a>
    `;
    stage.insertBefore(bar, shell);
  }

  /* 自動建立現場教學互動外掛列（僅於有設定 insertions 或 variants 時顯示） */
  function ensureLiveActionBar() {
    const stage = document.getElementById('tabletop-stage');
    if (!stage) return null;
    let bar = document.getElementById('sc-live-action-bar');
    if (bar) return bar;
    const shell = stage.querySelector('.svg-scroll-shell');
    if (!shell) return null;
    bar = document.createElement('div');
    bar.id = 'sc-live-action-bar';
    bar.className = 'sc-live-action-bar';
    bar.style.display = 'none';
    stage.insertBefore(bar, shell);
    return bar;
  }

  /* 格式化下方檢視器的步驟導覽（同時支援舊版純文字與 v5.2 師生微對話物件） */
  function formatGuideContent(guide, defaultTag) {
    if (!guide) return `<div class="inspector-tag">${defaultTag}</div><div></div>`;
    if (typeof guide === 'string') {
      return `<div class="inspector-tag">${defaultTag}</div><div>${guide}</div>`;
    }
    const tag = guide.badge || defaultTag;
    const studentHtml = guide.student
      ? `<div class="sc-bubble-student"><span class="sc-bubble-role">${guide.studentRole || '展演者（學生）'}</span>${guide.student}</div>`
      : '';
    const teacherHtml = guide.teacher
      ? `<div class="sc-bubble-teacher"><span class="sc-bubble-role">${guide.teacherRole || '觀察者（老師）'}</span>${guide.teacher}</div>`
      : '';
    const sumHtml = guide.summary ? `<div class="sc-dialogue-summary">${guide.summary}</div>` : '';
    const gridStyle = (studentHtml && teacherHtml) ? '' : ' style="grid-template-columns:1fr"';
    return `
      <div class="inspector-tag">${tag}</div>
      <div class="sc-dialogue-wrap"${gridStyle}>${studentHtml}${teacherHtml}</div>
      ${sumHtml}
    `;
  }

  /* 牌面內嵌視覺解析器 */
  function resolveCardVisual(card, targetW, targetH, uid, config) {
    if (typeof card.visualSvg === 'function') return card.visualSvg(targetW, targetH, uid);
    if (typeof card.visualSvg === 'string' && card.visualSvg.trim()) return card.visualSvg;
    if (card.visualKey && config.cardVisuals && typeof config.cardVisuals[card.visualKey] === 'function') {
      return config.cardVisuals[card.visualKey](targetW, targetH, uid);
    }
    if (card.visualKey && config.cardVisuals && typeof config.cardVisuals[card.visualKey] === 'string') {
      return config.cardVisuals[card.visualKey];
    }
    if (card.boardKey && config.boards && config.boards[card.boardKey]) {
      const bCfg = config.boards[card.boardKey];
      const cols = (bCfg.files || ['a', 'b', 'c', 'd', 'e']).length;
      const rows = (bCfg.ranks || [7, 6, 5, 4, 3, 2, 1]).length;
      const cell = Math.min(24, Math.floor((targetH - 4) / rows), Math.floor((targetW - 4) / cols));
      const mbW = cols * cell + 4, mbH = rows * cell + 4;
      const html = renderChessBoard(bCfg, { cell, width: mbW, height: mbH, uid });
      return `<g transform="translate(${((targetW - mbW) / 2).toFixed(1)}, ${Math.max(0, (targetH - mbH) / 2).toFixed(1)})">${html}</g>`;
    }
    return null;
  }

  /* 鎖定版 4+2 純向量 SVG 卡牌繪製器（行內 CSS drop-shadow ＋ 插卡/變形狀態徽章） */
  function renderMainCardSvg(card, opts) {
    const w = C.CARD_W, h = C.CARD_H;
    const isSel = !!(opts && opts.selected);
    const isHl = !!(opts && opts.highlighted);
    const isDim = !!(opts && opts.dimmed);
    const allowVisual = !!(opts && opts.visual);
    const config = (opts && opts.config) || {};
    const headerH = 35;
    const subBarH = card.type === 'debug' ? 0 : 23;

    const colorMap = {
      goal:  { band: '#E9AE58', titleColor: '#082038', label: '戰略目標' },
      cond:  { band: '#2E74B5', titleColor: '#F3F0E8', label: '條件線索' },
      infer: { band: '#1F9B82', titleColor: '#F3F0E8', label: '推理線索' },
      debug: { band: '#DF4F48', titleColor: '#F3F0E8', label: '除錯' }
    };
    const cfg = colorMap[card.type] || colorMap.infer;

    let iconSvg = '';
    if (card.type === 'goal') {
      iconSvg = `<circle cx="20" cy="17.5" r="8.8" fill="none" stroke="#082038" stroke-width="1.9"/><polygon points="20,11 22.8,17.5 20,24 17.2,17.5" fill="#082038"/><circle cx="20" cy="17.5" r="1.7" fill="#E9AE58"/>`;
    } else if (card.type === 'cond') {
      iconSvg = `<rect x="11.5" y="8" width="11.5" height="14.5" rx="2" fill="none" stroke="#F3F0E8" stroke-width="1.8"/><circle cx="22.5" cy="20.5" r="4" fill="#2E74B5" stroke="#F3F0E8" stroke-width="1.8"/><line x1="25.4" y1="23.4" x2="28.6" y2="26.6" stroke="#F3F0E8" stroke-width="1.9" stroke-linecap="round"/>`;
    } else if (card.type === 'infer') {
      iconSvg = `<path d="M16.5 21.5h7M17.5 24.2h5M20 8a5.8 5.8 0 0 0-3.4 10.5V20.5h6.8v-2A5.8 5.8 0 0 0 20 8z" fill="none" stroke="#F3F0E8" stroke-width="1.7" stroke-linejoin="round"/><circle cx="20" cy="14.2" r="1.8" fill="#F3F0E8"/>`;
    } else if (card.type === 'debug') {
      iconSvg = `<path d="M15 17.5a5.8 5.8 0 1 1 1.8 4" fill="none" stroke="#F3F0E8" stroke-width="1.9" stroke-linecap="round"/><polyline points="12.3,17.5 15,20.2 17.7,17.5" fill="none" stroke="#F3F0E8" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    let subBarSvg = '';
    if (card.type === 'goal') {
      const code = card.goalCode !== undefined ? String(card.goalCode) : '0';
      const tag = card.goalTag || (code === '0' ? '唯一終點' : '逆推前置');
      subBarSvg = `
        <rect x="2" y="${headerH}" width="${w - 4}" height="${subBarH}" fill="#EAE5D9"/>
        <line x1="2" y1="${headerH + subBarH}" x2="${w - 2}" y2="${headerH + subBarH}" stroke="#082038" stroke-width="1.1"/>
        <text x="11" y="${headerH + 15.5}" fill="#082038" font-size="11.8" font-weight="800">N - ${code}</text>
        <text x="${w - 10}" y="${headerH + 15}" text-anchor="end" fill="#4C5E73" font-size="9.2" font-weight="700">${tag}</text>
      `;
    } else if (card.type === 'cond' || card.type === 'infer') {
      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const activeSet = new Set(card.letters || []);
      const cellW = (w - 4) / 6;
      let cells = `<rect x="2" y="${headerH}" width="${w - 4}" height="${subBarH}" fill="#EAE5D9"/>`;
      letters.forEach((lt, i) => {
        const cx = 2 + i * cellW + cellW / 2, cy = headerH + subBarH / 2;
        if (i > 0) cells += `<line x1="${(2 + i * cellW).toFixed(1)}" y1="${headerH}" x2="${(2 + i * cellW).toFixed(1)}" y2="${headerH + subBarH}" stroke="#A7B2BE" stroke-width="0.9"/>`;
        if (activeSet.has(lt)) {
          cells += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7.8" fill="${cfg.band}"/><text x="${cx.toFixed(1)}" y="${(cy + 3.4).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="9.8" font-weight="800">${lt}</text>`;
        } else {
          cells += `<text x="${cx.toFixed(1)}" y="${(cy + 3.4).toFixed(1)}" text-anchor="middle" fill="#4C5E73" font-size="9.8" font-weight="700">${lt}</text>`;
        }
      });
      cells += `<line x1="2" y1="${headerH + subBarH}" x2="${w - 2}" y2="${headerH + subBarH}" stroke="#082038" stroke-width="1.1"/>`;
      subBarSvg = cells;
    }

    const bodyTop = headerH + subBarH;
    const bodyH = h - bodyTop - 4;
    let bodySvg = '';
    for (let dx = 14; dx < w - 10; dx += 16) {
      for (let dy = bodyTop + 12; dy < h - 8; dy += 16) {
        bodySvg += `<circle cx="${dx}" cy="${dy}" r="0.8" fill="#A7B2BE" opacity="0.55"/>`;
      }
    }

    const visualNode = allowVisual ? resolveCardVisual(card, w - 24, card.type === 'debug' ? 76 : 104, 'scv-' + card.id, config) : null;

    if (card.type === 'debug') {
      const splitY = bodyTop + Math.round(bodyH * (visualNode ? 0.56 : 0.49));
      bodySvg += `
        <rect x="8" y="${bodyTop + 6}" width="${w - 16}" height="${bodyH - 12}" rx="6" fill="#FFFFFF" fill-opacity="0.96" stroke="#E2DDD2" stroke-width="1"/>
        <line x1="10" y1="${splitY}" x2="${w - 10}" y2="${splitY}" stroke="#A7B2BE" stroke-width="1.3" stroke-dasharray="4 3"/>
        <line x1="2" y1="${splitY}" x2="8" y2="${splitY}" stroke="#DF4F48" stroke-width="2.2"/>
        <line x1="${w - 8}" y1="${splitY}" x2="${w - 2}" y2="${splitY}" stroke="#DF4F48" stroke-width="2.2"/>
        <text x="12" y="${bodyTop + 19}" fill="#1F9B82" font-size="9.4" font-weight="800">▲ 修正後示範</text>
      `;
      if (visualNode) {
        bodySvg += `<g transform="translate(15, ${bodyTop + 21})">${visualNode}</g>`;
        if (card.upperShort && card.upperShort[0]) {
          bodySvg += `<text x="${w / 2}" y="${splitY - 4}" text-anchor="middle" fill="#082038" font-size="9.4" font-weight="800">${card.upperShort[0]}</text>`;
        }
        bodySvg += `<text x="12" y="${splitY + 14}" fill="#DF4F48" font-size="9.4" font-weight="800">▼ 失誤點與防呆</text>`;
        (card.lowerShort || card.lowerText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${splitY + 30 + idx * 16.5}" fill="#3C4245" font-size="9.3" font-weight="700">${line}</text>`;
        });
      } else {
        (card.upperText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${bodyTop + 36 + idx * 17}" fill="#082038" font-size="9.8" font-weight="700">${line}</text>`;
        });
        bodySvg += `<text x="12" y="${splitY + 15}" fill="#DF4F48" font-size="9.4" font-weight="800">▼ 失誤點與防呆</text>`;
        (card.lowerText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${splitY + 32 + idx * 16.5}" fill="#3C4245" font-size="9.3" font-weight="700">${line}</text>`;
        });
      }
    } else {
      bodySvg += `<rect x="8" y="${bodyTop + 6}" width="${w - 16}" height="${bodyH - 12}" rx="6" fill="#FFFFFF" fill-opacity="0.96" stroke="#E2DDD2" stroke-width="1"/>`;
      if (card.title && card.type !== 'goal') {
        bodySvg += `<text x="12" y="${bodyTop + 21}" fill="${cfg.band}" font-size="10.4" font-weight="800">${card.title}</text>`;
      }
      if (visualNode) {
        bodySvg += `<g transform="translate(15, ${bodyTop + 26})">${visualNode}</g>`;
        (card.shortLines || []).forEach((line, idx) => {
          bodySvg += `<text x="${w / 2}" y="${h - 22 + idx * 14}" text-anchor="middle" fill="#082038" font-size="9.5" font-weight="800">${line}</text>`;
        });
      } else {
        const startY = (card.title && card.type !== 'goal') ? bodyTop + 40 : bodyTop + 32;
        (card.textLines || card.lines || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${startY + idx * 19.5}" fill="#082038" font-size="10.2" font-weight="700">${line}</text>`;
        });
      }
      if (isDim) {
        bodySvg += `
          <rect x="18" y="${bodyTop + 70}" width="${w - 36}" height="24" rx="5" fill="#334155" fill-opacity="0.93" stroke="#94A3B8" stroke-width="1.2"/>
          <text x="${w / 2}" y="${bodyTop + 86}" text-anchor="middle" fill="#F8FAFC" font-size="9.8" font-weight="800">${card.excludedLabel || '合法排除（不掛紅卡）'}</text>
        `;
      }
    }

    // v5.2 狀態邊框與微徽章（臨時插卡 / 變形題衝擊）
    let strokeW = isSel ? 4 : (isHl ? 3.5 : 2.2);
    let strokeCol = isSel ? '#F97316' : (isHl ? '#FCD34D' : '#082038');
    let strokeDash = '';
    let statusBadgeSvg = '';

    if (card._isInserted) {
      if (!isSel) { strokeCol = '#34D399'; strokeW = 3.5; }
      statusBadgeSvg = `
        <rect x="${w - 76}" y="-11" width="74" height="20" rx="10" fill="#059669" stroke="#A7F3D0" stroke-width="1.2"/>
        <text x="${w - 39}" y="2.5" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="900">＋ 追加插卡</text>
      `;
    } else if (card._variantState === 'changed') {
      strokeCol = '#F97316'; strokeW = 4;
      statusBadgeSvg = `
        <rect x="${w - 78}" y="-11" width="76" height="20" rx="10" fill="#EA580C" stroke="#FED7AA" stroke-width="1.2"/>
        <text x="${w - 40}" y="2.5" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="900">⚡ 條件變形</text>
      `;
    } else if (card._variantState === 'affected') {
      strokeCol = '#F59E0B'; strokeW = 3.6; strokeDash = ' stroke-dasharray="6 3"';
      statusBadgeSvg = `
        <rect x="${w - 74}" y="-11" width="72" height="20" rx="10" fill="#B45309" stroke="#FDE68A" stroke-width="1.2"/>
        <text x="${w - 38}" y="2.5" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="900">⚠ 需跟著改</text>
      `;
    } else if (card._variantState === 'intact') {
      strokeCol = '#10B981'; strokeW = 3.2;
      statusBadgeSvg = `
        <rect x="${w - 74}" y="-11" width="72" height="20" rx="10" fill="#047857" stroke="#A7F3D0" stroke-width="1.2"/>
        <text x="${w - 38}" y="2.5" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="900">✓ 不受影響</text>
      `;
    }

    const opacity = isDim ? '0.68' : '1';
    const shadowCss = isSel
      ? 'filter:drop-shadow(0 8px 10px rgba(0,0,0,0.72));'
      : (card._isInserted
          ? 'filter:drop-shadow(0 0 10px rgba(52,211,153,0.45));'
          : (card._inStack ? 'filter:drop-shadow(0 -3px 4px rgba(0,0,0,0.45));' : ''));

    return `
      <svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="overflow:visible;${shadowCss}" opacity="${opacity}">
        <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12" fill="#F3F0E8" stroke="${strokeCol}" stroke-width="${strokeW}"${strokeDash}/>
        <path d="M 13 2 H ${w - 13} Q ${w - 2} 2 ${w - 2} 13 V ${headerH} H 2 V 13 Q 2 2 13 2 Z" fill="${cfg.band}"/>
        ${iconSvg}
        <text x="35" y="22.5" fill="${cfg.titleColor}" font-size="12.4" font-weight="800">${cfg.label}</text>
        ${subBarSvg}
        ${bodySvg}
        ${statusBadgeSvg}
      </svg>
    `;
  }

  function renderOperatorCardSvg(type, opts) {
    const size = C.OP_S;
    const isSel = !!(opts && opts.selected);
    const isHl = !!(opts && opts.highlighted);
    const reverse = !!(opts && opts.reverse);
    const sym = type === 'integrate'
      ? `<line x1="14" y1="24" x2="34" y2="24" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/><line x1="14" y1="40" x2="34" y2="40" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/><path d="M32 24 L42 32 L32 40" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><line x1="40" y1="32" x2="50" y2="32" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/><polygon points="47,26 55,32 47,38" fill="#E26A30"/>`
      : `<line x1="12" y1="32" x2="26" y2="32" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/><path d="M26 32 L38 21 L48 21" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 32 L38 43 L48 43" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><polygon points="46,16 54,21 46,26" fill="#E26A30"/><polygon points="46,38 54,43 46,48" fill="#E26A30"/>`;
    const tr = reverse ? ' transform="rotate(180 32 32)"' : '';
    const strokeCol = isSel ? '#F97316' : (isHl ? '#FCD34D' : '#082038');
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}"><rect x="2" y="2" width="60" height="60" rx="11" fill="#F3F0E8" stroke="${strokeCol}" stroke-width="${isSel || isHl ? 4.4 : 3.5}"/><g${tr}>${sym}</g></svg>`;
  }

  /* 套用 v5.2 選配外掛（挪開插卡 / 變形衝擊）產生當下有效路徑設定 */
  function buildEffectivePathCfg(rawCfg, activeInsertionId, activeVariantId) {
    let columns = (rawCfg.columns || []).slice();
    let sideBranches = (rawCfg.sideBranches || []).map(sb => ({ ...sb }));
    let edges = (rawCfg.edges || []).slice();
    let cards = {};
    Object.keys(rawCfg.cards || {}).forEach(k => { cards[k] = { ...rawCfg.cards[k] }; });

    let activeInsertion = null;
    if (activeInsertionId && rawCfg.insertions) {
      activeInsertion = rawCfg.insertions.find(ins => ins.id === activeInsertionId) || null;
      if (activeInsertion) {
        const idx = activeInsertion.insertAtColIndex !== undefined ? activeInsertion.insertAtColIndex : columns.length;
        const addedCols = activeInsertion.columns || [];
        columns.splice(idx, 0, ...addedCols);

        // 若旁支錨點位於插卡位置右側，自動跟著右移保持對齊
        sideBranches.forEach(sb => {
          if (sb.anchorColIndex >= idx) sb.anchorColIndex += addedCols.length;
        });

        Object.keys(activeInsertion.cards || {}).forEach(cid => {
          cards[cid] = { ...activeInsertion.cards[cid], step: 1, _isInserted: true };
        });

        if (activeInsertion.hideEdges && activeInsertion.hideEdges.length) {
          edges = edges.filter(e => !activeInsertion.hideEdges.some(he =>
            (he.from ? e.from === he.from : true) &&
            (he.fromStack ? e.fromStack === he.fromStack : true) &&
            (he.to ? e.to === he.to : true)
          ));
        }
        (activeInsertion.edges || []).forEach(ne => {
          edges.push({ ...ne, step: 1 });
        });
      }
    }

    let activeVariant = null;
    if (activeVariantId && rawCfg.variants) {
      activeVariant = rawCfg.variants.find(v => v.id === activeVariantId) || null;
      if (activeVariant) {
        if (activeVariant.changedCardId && cards[activeVariant.changedCardId]) {
          const target = cards[activeVariant.changedCardId];
          target._variantState = 'changed';
          if (activeVariant.changedTitle) target.title = activeVariant.changedTitle;
          if (activeVariant.changedShortLines) target.shortLines = activeVariant.changedShortLines;
          if (activeVariant.changedTextLines) target.textLines = activeVariant.changedTextLines;
        }
        (activeVariant.affectedIds || []).forEach(id => {
          if (cards[id]) cards[id]._variantState = 'affected';
        });
        (activeVariant.intactIds || []).forEach(id => {
          if (cards[id]) cards[id]._variantState = 'intact';
        });
      }
    }

    return {
      effectiveCfg: { ...rawCfg, columns, sideBranches, edges, cards },
      activeInsertion,
      activeVariant
    };
  }

  /* 動態自動佈局引擎 */
  function computePathLayout(pathCfg, currentStep, expandedStacks) {
    const cardsMap = pathCfg.cards || {};
    const columns = pathCfg.columns || [];
    const sideBranches = pathCfg.sideBranches || [];
    const edges = pathCfg.edges || [];
    const isVis = (id) => !!(cardsMap[id] && (cardsMap[id].step || 1) <= currentStep);

    const getStackH = (ids, isExp) => ids.length ? ((ids.length - 1) * (isExp ? (C.CARD_H + C.EXPANDED_GAP) : C.CASCADE_OFFSET) + C.CARD_H) : 0;

    const colMeta = [];
    let curX = C.STAGE_PAD_X;
    let maxMainH = C.CARD_H;

    columns.forEach((col, idx) => {
      const isOp = col.kind === 'op';
      const w = isOp ? C.OP_S : C.CARD_W;
      let visIds = [];
      let h = 0;
      if (col.kind === 'stack') {
        visIds = (col.cardIds || []).filter(isVis);
        h = getStackH(visIds, !!expandedStacks[col.stackKey]);
      } else if (col.kind === 'branchRows') {
        visIds = (col.cardIds || []).filter(isVis);
        if (visIds.length) h = visIds.length * C.CARD_H + (visIds.length - 1) * C.BRANCH_GAP;
      } else {
        if (isVis(col.cardId)) { visIds = [col.cardId]; h = isOp ? C.OP_S : C.CARD_H; }
      }
      if (h > maxMainH) maxMainH = h;
      colMeta.push({ idx, col, x: curX, w, h, visIds });
      const nextCol = columns[idx + 1];
      const gap = (isOp || (nextCol && nextCol.kind === 'op')) ? C.OP_COL_GAP : C.COL_GAP;
      if (visIds.length > 0) curX += w + gap;
    });

    let sideZoneH = 0;
    const activeSide = [];
    sideBranches.forEach((sb) => {
      const visIds = (sb.cardIds || []).filter(isVis);
      if (!visIds.length) return;
      const isExp = !!expandedStacks[sb.stackKey];
      const h = getStackH(visIds, isExp);
      const anchor = colMeta[sb.anchorColIndex] || colMeta[0];
      activeSide.push({ sb, visIds, isExp, x: anchor ? anchor.x : C.STAGE_PAD_X, y: 42, h });
      if (42 + h > sideZoneH) sideZoneH = 42 + h;
    });

    const mainTopBase = sideZoneH > 0 ? (sideZoneH + C.SIDE_BRANCH_GAP) : 52;
    const midY = Math.round(mainTopBase + maxMainH / 2);
    const placed = [];
    const placedById = {};
    const stackBoxes = [];
    const stackByKey = {};
    const stackControls = [];
    let maxBottom = mainTopBase + maxMainH;

    activeSide.forEach((item, sIdx) => {
      const gap = item.isExp ? (C.CARD_H + C.EXPANDED_GAP) : C.CASCADE_OFFSET;
      item.visIds.forEach((id, i) => {
        const obj = { ...cardsMap[id], x: item.x, y: item.y + i * gap, w: C.CARD_W, h: C.CARD_H, z: 10 + sIdx * 10 + i, _inStack: item.visIds.length > 1 };
        placed.push(obj);
        placedById[id] = obj;
      });
      const box = { key: item.sb.stackKey, x: item.x - 10, y: item.y - 34, w: C.CARD_W + 20, h: item.h + 44, tint: item.sb.tint || '#DF4F48' };
      stackBoxes.push(box);
      stackByKey[item.sb.stackKey] = { ...box, cardX: item.x, cardY: item.y, cardW: C.CARD_W, cardH: item.h, midY: Math.round(item.y + item.h / 2), visIds: item.visIds, isExp: item.isExp };
      if (item.visIds.length > 1) {
        stackControls.push({ stackKey: item.sb.stackKey, x: item.x, y: item.y - 26, w: C.CARD_W, expanded: item.isExp, label: item.isExp ? (item.sb.collapseLabel || '⊟ 收合此疊') : (item.sb.expandLabel || `⊞ 展開對照 (${item.visIds.length}張)`), tint: item.sb.tint || '#DF4F48' });
      }
    });

    colMeta.forEach((m) => {
      if (!m.visIds.length) return;
      const col = m.col;
      if (col.kind === 'stack') {
        const isExp = !!expandedStacks[col.stackKey];
        const gap = isExp ? (C.CARD_H + C.EXPANDED_GAP) : C.CASCADE_OFFSET;
        const startY = Math.round(midY - m.h / 2);
        m.visIds.forEach((id, i) => {
          const cy = startY + i * gap;
          const obj = { ...cardsMap[id], x: m.x, y: cy, w: C.CARD_W, h: C.CARD_H, z: 30 + m.idx * 10 + i, _inStack: m.visIds.length > 1 };
          placed.push(obj);
          placedById[id] = obj;
          if (cy + C.CARD_H > maxBottom) maxBottom = cy + C.CARD_H;
        });
        const sInfo = { key: col.stackKey, x: m.x - 10, y: startY - 34, w: C.CARD_W + 20, h: m.h + 44, tint: col.tint || '#2E74B5', cardX: m.x, cardY: startY, cardW: C.CARD_W, cardH: m.h, midY: Math.round(startY + m.h / 2), visIds: m.visIds, isExp };
        stackByKey[col.stackKey] = sInfo;
        if (m.visIds.length > 1) {
          stackBoxes.push(sInfo);
          stackControls.push({ stackKey: col.stackKey, x: m.x, y: startY - 26, w: C.CARD_W, expanded: isExp, label: isExp ? (col.collapseLabel || '⊟ 收合為接龍') : (col.expandLabel || `⊞ 展開此疊 (${m.visIds.length}張)`), tint: col.tint || '#2E74B5' });
        }
      } else if (col.kind === 'op') {
        const id = m.visIds[0];
        const obj = { ...cardsMap[id], x: m.x, y: Math.round(midY - C.OP_S / 2), w: C.OP_S, h: C.OP_S, z: 30 + m.idx * 10 };
        placed.push(obj);
        placedById[id] = obj;
      } else if (col.kind === 'branchRows') {
        const startY = Math.round(midY - m.h / 2);
        m.visIds.forEach((id, i) => {
          const cy = startY + i * (C.CARD_H + C.BRANCH_GAP);
          const obj = { ...cardsMap[id], x: m.x, y: cy, w: C.CARD_W, h: C.CARD_H, z: 30 + m.idx * 10 + i };
          placed.push(obj);
          placedById[id] = obj;
          if (cy + C.CARD_H > maxBottom) maxBottom = cy + C.CARD_H;
        });
      } else {
        const id = m.visIds[0];
        const cy = Math.round(midY - C.CARD_H / 2);
        const obj = { ...cardsMap[id], x: m.x, y: cy, w: C.CARD_W, h: C.CARD_H, z: 30 + m.idx * 10 };
        placed.push(obj);
        placedById[id] = obj;
        if (cy + C.CARD_H > maxBottom) maxBottom = cy + C.CARD_H;
      }
    });

    const arrows = [];
    edges.forEach((e) => {
      if ((e.step || 1) > currentStep) return;
      if (e.fromStack && e.to) {
        const st = stackByKey[e.fromStack], dst = placedById[e.to];
        if (!st || !dst) return;
        const tx = dst.x - 4, tMidY = dst.y + dst.h / 2;
        if (!st.isExp || st.visIds.length <= 1) {
          arrows.push({ from: [st.cardX + st.cardW + 4, st.midY], to: [tx, tMidY], style: 'solid' });
        } else {
          st.visIds.forEach((cid, idx) => {
            const c = placedById[cid];
            const sx = c.x + c.w + 2, sy = c.y + c.h / 2;
            const ty = tMidY - 12 + (st.visIds.length > 1 ? (24 * idx) / (st.visIds.length - 1) : 0);
            const mx = Math.round((sx + tx) / 2);
            const isImp = c.type === 'cond' && (!c.letters || c.letters.length === 0);
            arrows.push({ d: `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ty.toFixed(1)}, ${tx} ${ty.toFixed(1)}`, style: isImp ? 'dashed' : 'solid' });
          });
        }
        return;
      }
      const src = placedById[e.from], dst = placedById[e.to];
      if (!src || !dst) return;
      if (e.style === 'reverse') {
        arrows.push({ from: [src.x - 2, src.y + src.h / 2], to: [dst.x + dst.w + 6, dst.y + dst.h / 2], style: 'reverse' });
        return;
      }
      if (e.style === 'debug') {
        if (dst.y > src.y + src.h - 2) {
          arrows.push({ from: [src.x + src.w / 2, src.y + src.h + 2], to: [dst.x + dst.w / 2, dst.y - 2], style: 'debug' });
        }
        return;
      }
      const sx = src.x + src.w + 2, sy = e.fromTop ? (src.y + 52) : (src.y + src.h / 2);
      const tx = dst.x - 4, ty = e.toTop ? (dst.y + 52) : (dst.y + dst.h / 2);
      if (Math.abs(sy - ty) <= 4) {
        arrows.push({ from: [sx, sy], to: [tx, ty], style: e.style || 'solid' });
      } else {
        const mx = Math.round((sx + tx) / 2);
        arrows.push({ d: `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ty}, ${tx} ${ty}`, style: e.style || 'solid' });
      }
    });

    return {
      cards: placed, stackBoxes, stackControls, arrows,
      viewW: Math.max(curX + 24, 960),
      viewH: Math.max(maxBottom + 34, 420)
    };
  }

  /* 共用桌面 SVG 繪製核心（供 mount4Tab 與向下相容之 mount 共用） */
  function drawTabletopSvg(svg, layout, state, config, onSelectCard, onToggleStack) {
    svg.setAttribute('viewBox', `0 0 ${layout.viewW} ${layout.viewH}`);
    svg.style.minWidth = `${Math.max(960, Math.round(layout.viewW * 0.84))}px`;

    let zoneHtml = '';
    layout.stackBoxes.forEach(b => {
      const isRed = b.tint === '#DF4F48';
      zoneHtml += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" fill="${isRed ? 'rgba(223,79,72,0.08)' : 'rgba(46,116,181,0.10)'}" stroke="${isRed ? 'rgba(223,79,72,0.42)' : 'rgba(46,116,181,0.45)'}" stroke-width="1.4" stroke-dasharray="6 4"/>`;
    });

    svg.innerHTML = `
      <defs>
        <marker id="sc-arr-solid" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#94A3B8" fill-opacity="0.72"/></marker>
        <marker id="sc-arr-reverse" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#E9AE58" fill-opacity="0.88"/></marker>
        <marker id="sc-arr-debug" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#DF4F48" fill-opacity="0.88"/></marker>
        <marker id="sc-arr-insert" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#34D399"/></marker>
      </defs>
      ${zoneHtml}
    `;

    if (state.showArrows) {
      layout.arrows.forEach(arr => {
        const el = document.createElementNS('http://www.w3.org/2000/svg', arr.d ? 'path' : 'line');
        if (arr.d) { el.setAttribute('d', arr.d); el.setAttribute('fill', 'none'); }
        else { el.setAttribute('x1', arr.from[0]); el.setAttribute('y1', arr.from[1]); el.setAttribute('x2', arr.to[0]); el.setAttribute('y2', arr.to[1]); }
        if (arr.style === 'debug') {
          el.setAttribute('stroke', '#DF4F48'); el.setAttribute('stroke-opacity', '0.85');
          el.setAttribute('stroke-width', '2.5'); el.setAttribute('stroke-dasharray', '5 4');
          el.setAttribute('marker-end', 'url(#sc-arr-debug)');
        } else if (arr.style === 'reverse') {
          el.setAttribute('stroke', '#E9AE58'); el.setAttribute('stroke-opacity', '0.85');
          el.setAttribute('stroke-width', '2.6'); el.setAttribute('stroke-dasharray', '6 4');
          el.setAttribute('marker-end', 'url(#sc-arr-reverse)');
        } else if (arr.style === 'insert') {
          el.setAttribute('stroke', '#34D399'); el.setAttribute('stroke-opacity', '0.9');
          el.setAttribute('stroke-width', '2.6'); el.setAttribute('marker-end', 'url(#sc-arr-insert)');
        } else {
          el.setAttribute('stroke', arr.style === 'dashed' ? '#64748B' : '#94A3B8');
          el.setAttribute('stroke-opacity', '0.58');
          el.setAttribute('stroke-width', '2.2');
          if (arr.style === 'dashed') el.setAttribute('stroke-dasharray', '5 4');
          el.setAttribute('marker-end', 'url(#sc-arr-solid)');
        }
        svg.appendChild(el);
      });
    }

    const selCard = layout.cards.find(c => c.id === state.selectedCardId) || null;
    const hlSet = new Set(selCard && selCard.upstreamIds ? selCard.upstreamIds : []);
    const ordered = [...layout.cards].sort((a, b) => {
      const aSel = a.id === state.selectedCardId ? 1 : 0;
      const bSel = b.id === state.selectedCardId ? 1 : 0;
      return aSel !== bSel ? (aSel - bSel) : (a.z - b.z);
    });

    ordered.forEach(card => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.style.cursor = 'pointer';
      g.setAttribute('transform', `translate(${card.x}, ${card.y})`);
      const isSel = card.id === state.selectedCardId;
      const isHl = hlSet.has(card.id);
      const isDim = !!(card.excludedAtStep && state.currentStep >= card.excludedAtStep && !isSel);
      if (card.type === 'integrate' || card.type === 'branch') {
        g.innerHTML = renderOperatorCardSvg(card.type, { selected: isSel, highlighted: isHl, reverse: !!card.reverse });
      } else {
        g.innerHTML = renderMainCardSvg(card, { selected: isSel, highlighted: isHl, dimmed: isDim, visual: state.visualMode, config });
      }
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectCard(card.id);
      });
      svg.appendChild(g);
    });

    layout.stackControls.forEach(ctrl => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.style.cursor = 'pointer';
      g.innerHTML = `<rect x="${ctrl.x}" y="${ctrl.y}" width="${ctrl.w}" height="21" rx="10.5" fill="${ctrl.expanded ? ctrl.tint : '#262C36'}" stroke="${ctrl.tint}" stroke-width="1.3"/><text x="${ctrl.x + ctrl.w / 2}" y="${ctrl.y + 14}" text-anchor="middle" fill="#FFFFFF" font-size="10.2" font-weight="800">${ctrl.label}</text>`;
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        onToggleStack(ctrl.stackKey);
      });
      svg.appendChild(g);
    });

    return { selCard, hlSet };
  }

  /* ==========================================================================
     一、v5.1 / v5.2 標準四分頁掛載函式：StrategyCard5.mount4Tab(config)
     ========================================================================== */
  function mount4Tab(config) {
    const solKeys = Object.keys((config.tab1 && config.tab1.solutions) || {});
    const pathKeys = Object.keys((config.tab2 && config.tab2.paths) || {});

    let hasAnyCardVisual = false;
    pathKeys.forEach((pk) => {
      const p = config.tab2.paths[pk] || {};
      Object.values(p.cards || {}).forEach((c) => {
        if (c.visualKey || c.visualSvg || c.boardKey) hasAnyCardVisual = true;
      });
      (p.insertions || []).forEach(ins => {
        Object.values(ins.cards || {}).forEach(c => {
          if (c.visualKey || c.visualSvg || c.boardKey) hasAnyCardVisual = true;
        });
      });
    });

    const state = {
      activeTab: 'panel-1',
      solKey: (config.tab1 && config.tab1.defaultSol) || solKeys[0],
      pathKey: (config.tab2 && config.tab2.defaultPath) || pathKeys[0],
      currentStep: 1,
      selectedCardId: null,
      visualMode: hasAnyCardVisual,
      showArrows: config.defaultShowArrows !== undefined ? !!config.defaultShowArrows : true, // v5.2 預設淡線開啟
      isExpanded: false,
      expandedStacks: {},
      activeInsertionId: null,
      activeVariantId: null
    };

    global.appState = state;
    if (!global.renderHooks) global.renderHooks = [];

    ensureLegendBar();
    const liveActionBar = ensureLiveActionBar();

    function switchTab(tabId) {
      state.activeTab = tabId;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b.getAttribute('data-tab') === tabId));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('is-active', p.id === tabId));
    }

    function renderTab1() {
      const t1 = config.tab1;
      if (!t1) return;
      const sol = t1.solutions[state.solKey] || t1.solutions[solKeys[0]];
      const figWrap = document.getElementById('hero-geo-svg-wrap');
      if (figWrap && typeof t1.renderFigure === 'function') figWrap.innerHTML = t1.renderFigure(state.solKey);
      const capEl = document.getElementById('hero-geo-caption');
      if (capEl) capEl.textContent = sol.caption || '';
      const legEl = document.getElementById('hero-geo-legend');
      if (legEl) legEl.innerHTML = sol.legend || '';

      const swWrap = document.getElementById('sol-switcher');
      if (swWrap) {
        swWrap.innerHTML = solKeys.map(k => `<button type="button" class="sol-tab-btn${state.solKey === k ? ' is-active' : ''}" data-sol="${k}">${t1.solutions[k].label}</button>`).join('');
        swWrap.querySelectorAll('.sol-tab-btn').forEach(btn => {
          btn.addEventListener('click', () => { state.solKey = btn.getAttribute('data-sol'); renderTab1(); });
        });
      }
      const contentWrap = document.getElementById('solution-content-wrap');
      if (contentWrap) contentWrap.innerHTML = sol.html || '';
    }

    function renderLiveActions(rawCfg) {
      if (!liveActionBar) return;
      const insertions = rawCfg.insertions || [];
      const variants = rawCfg.variants || [];
      if (!insertions.length && !variants.length) {
        liveActionBar.style.display = 'none';
        return;
      }
      liveActionBar.style.display = 'flex';
      const insBtns = insertions.map(ins => {
        const isOn = state.activeInsertionId === ins.id;
        return `<button type="button" class="sc-action-pill${isOn ? ' is-insert-active' : ''}" data-ins="${ins.id}">${isOn ? (ins.activeLabel || '✓ 已挪開插卡（點我收回）') : ins.btnLabel}</button>`;
      }).join('');
      const varBtns = variants.map(v => {
        const isOn = state.activeVariantId === v.id;
        return `<button type="button" class="sc-action-pill${isOn ? ' is-variant-active' : ''}" data-var="${v.id}">${isOn ? (v.activeLabel || '✓ 變形模擬中（點我還原）') : v.btnLabel}</button>`;
      }).join('');

      liveActionBar.innerHTML = `<span class="sc-live-action-label">現場互動體驗：</span>${insBtns}${varBtns}`;

      liveActionBar.querySelectorAll('[data-ins]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-ins');
          if (state.activeInsertionId === id) {
            state.activeInsertionId = null;
          } else {
            state.activeInsertionId = id;
            state.activeVariantId = null;
            state.currentStep = rawCfg.maxSteps || 1;
            state.selectedCardId = null;
          }
          renderTab2();
        });
      });

      liveActionBar.querySelectorAll('[data-var]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-var');
          if (state.activeVariantId === id) {
            state.activeVariantId = null;
          } else {
            state.activeVariantId = id;
            state.activeInsertionId = null;
            state.currentStep = rawCfg.maxSteps || 1;
            state.selectedCardId = null;
          }
          renderTab2();
        });
      });
    }

    function renderTab2() {
      const t2 = config.tab2;
      if (!t2) return;
      const rawCfg = t2.paths[state.pathKey];
      const { effectiveCfg, activeInsertion, activeVariant } = buildEffectivePathCfg(rawCfg, state.activeInsertionId, state.activeVariantId);
      const layout = computePathLayout(effectiveCfg, state.currentStep, state.expandedStacks);

      const pathBar = document.getElementById('path-switcher');
      if (pathBar) {
        if (pathKeys.length <= 1) {
          pathBar.style.display = 'none';
        } else {
          pathBar.innerHTML = pathKeys.map(pk => {
            const p = t2.paths[pk];
            return `<button type="button" class="path-card-btn${state.pathKey === pk ? ' is-active' : ''}" data-path="${pk}"><span class="path-card-tag">${p.tag || ''}</span><strong>${p.title || pk}</strong><span>${p.desc || ''}</span></button>`;
          }).join('');
          pathBar.querySelectorAll('.path-card-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              state.pathKey = btn.getAttribute('data-path');
              state.currentStep = t2.paths[state.pathKey].maxSteps || 1;
              state.selectedCardId = null;
              state.activeInsertionId = null;
              state.activeVariantId = null;
              renderTab2();
            });
          });
        }
      }

      const calloutEl = document.getElementById('swap-callout');
      if (calloutEl) {
        calloutEl.style.display = rawCfg.callout ? '' : 'none';
        calloutEl.textContent = rawCfg.callout || '';
      }

      renderLiveActions(rawCfg);

      const svg = document.getElementById('tabletop-svg');
      if (!svg) return;
      const { selCard, hlSet } = drawTabletopSvg(
        svg, layout, state, config,
        (cid) => { state.selectedCardId = (state.selectedCardId === cid) ? null : cid; renderTab2(); },
        (sKey) => { state.expandedStacks[sKey] = !state.expandedStacks[sKey]; renderTab2(); }
      );

      const maxSteps = rawCfg.maxSteps || 1;
      document.getElementById('step-counter').textContent = `步驟 ${state.currentStep} / ${maxSteps}`;
      document.getElementById('btn-prev-step').disabled = state.currentStep <= 1;
      document.getElementById('btn-next-step').disabled = state.currentStep >= maxSteps;

      const keys = layout.stackControls.map(c => c.stackKey);
      const stBtn = document.getElementById('btn-toggle-stacks');
      if (stBtn) {
        if (!keys.length) stBtn.style.display = 'none';
        else {
          stBtn.style.display = '';
          const allExp = keys.every(k => !!state.expandedStacks[k]);
          stBtn.classList.toggle('is-toggled', allExp);
          stBtn.textContent = allExp ? '全部疊牌：已攤平展開' : '全部疊牌：接龍收合中';
        }
      }

      const visBtn = document.getElementById('btn-toggle-visual');
      if (visBtn) {
        if (!hasAnyCardVisual) visBtn.style.display = 'none';
        else {
          visBtn.style.display = '';
          visBtn.classList.toggle('is-toggled', state.visualMode);
          const lbls = config.visualButtonLabels || { visual: '牌面：圖解', text: '牌面：純文字' };
          visBtn.textContent = state.visualMode ? lbls.visual : lbls.text;
        }
      }

      const arrBtn = document.getElementById('btn-toggle-arrows');
      if (arrBtn) {
        arrBtn.classList.toggle('is-toggled', state.showArrows);
        arrBtn.textContent = state.showArrows ? '輔助箭頭：淡線導引中（點我試實體手感）' : '輔助箭頭：已隱藏（真實實體手感）';
      }

      document.getElementById('tabletop-stage').classList.toggle('is-expanded', state.isExpanded);
      document.getElementById('btn-toggle-expand').textContent = state.isExpanded ? '✕ 還原視窗' : '⛶ 展開大視窗';

      const box = document.getElementById('card-inspector');
      if (box) {
        if (selCard) {
          let extra = '';
          if (hlSet.size > 0) {
            const names = layout.cards.filter(c => hlSet.has(c.id)).map(c => c.title);
            extra = `<div style="margin-top:6px;color:#FCD34D;font-size:0.86rem;font-weight:700">★ 完整上游高亮（含無字母隱性卡）：${names.join(' ＋ ')}。點空白處收回。</div>`;
          }
          box.innerHTML = `<div class="inspector-tag">單卡檢視（已置頂抽出）</div><div><strong>${selCard.title}：</strong>${selCard.note || ''}</div>${extra}`;
        } else if (activeInsertion && activeInsertion.dialogue) {
          box.innerHTML = formatGuideContent(activeInsertion.dialogue, '現場追問 ➔ 挪開插卡示範');
        } else if (activeVariant && activeVariant.dialogue) {
          box.innerHTML = formatGuideContent(activeVariant.dialogue, '變形題衝擊模擬');
        } else {
          const guide = rawCfg.stepGuides && rawCfg.stepGuides[state.currentStep];
          box.innerHTML = formatGuideContent(guide, `步驟 ${state.currentStep} 課堂導覽`);
        }
      }
    }

    function renderTab3() {
      const t3 = config.tab3;
      const container = document.getElementById('tab3-content');
      if (!t3 || !container) return;

      const formatCell = (cellObj) => {
        if (typeof cellObj === 'string') return cellObj;
        const badge = cellObj.badge ? `<span class="adv-pill">${cellObj.badge}</span>` : '';
        return `${badge}${cellObj.html || ''}`;
      };

      const rowsHtml = (t3.rows || []).map(r => `
        <tr>
          <td>${r.dim}</td>
          <td>${formatCell(r.trad)}</td>
          <td>${formatCell(r.sc)}</td>
        </tr>
      `).join('');

      const faqCfg = t3.stickyNoteFaq === false ? null : (t3.stickyNoteFaq || DEFAULT_STICKY_FAQ);
      const faqHtml = faqCfg ? `
        <details class="sc-faq-details">
          <summary>${faqCfg.summary}</summary>
          <div class="sc-faq-body">${faqCfg.body}</div>
        </details>
      ` : '';

      container.innerHTML = `
        <div class="section-kicker">${t3.kicker || '針對性對比剖析'}</div>
        <h2 class="section-title">${t3.title || '傳統展演 vs. 策略卡 5.0'}</h2>
        <p class="section-desc">${t3.desc || ''}</p>
        <div class="compare-table-wrap">
          <table class="compare-table">
            <thead>
              <tr>
                <th>比較面向</th>
                <th>傳統板書／紙本詳解展演</th>
                <th>策略卡 5.0 桌面展演</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="pros-cons-grid">
          <div class="pc-box is-trad">
            <h3>${(t3.whenTrad && t3.whenTrad.title) || '什麼時候用傳統詳解就好？'}</h3>
            <ul>${((t3.whenTrad && t3.whenTrad.items) || []).map(i => `<li>${i}</li>`).join('')}</ul>
          </div>
          <div class="pc-box is-sc">
            <h3>${(t3.whenSc && t3.whenSc.title) || '什麼時候最值得開策略卡？'}</h3>
            <ul>${((t3.whenSc && t3.whenSc.items) || []).map(i => `<li>${i}</li>`).join('')}</ul>
          </div>
        </div>
        ${t3.limits ? `<div class="pc-box is-limit"><h3>${t3.limits.title || '本題導入策略卡的實務限制與對策'}</h3><ul>${(t3.limits.items || []).map(i => `<li>${i}</li>`).join('')}</ul></div>` : ''}
        ${faqHtml}
      `;
    }

    function renderTab4() {
      const t4 = config.tab4;
      const container = document.getElementById('tab4-content');
      if (!t4 || !container) return;

      const cardsHtml = (t4.mistakes || []).map(m => `
        <div class="mistake-card">
          <div class="mistake-title">${m.title}</div>
          <div class="vs-wrong">✕ 常見錯誤：${m.wrong}</div>
          <div class="vs-right">✓ 正確規則：${m.right}</div>
        </div>
      `).join('');

      const quizzesHtml = (t4.quizzes || []).map((q, qi) => `
        <div class="quiz-block">
          <div class="section-kicker" style="background:#FEE2E2;color:#B91C1C">${q.tag || `規則快篩 ${qi + 1}`}</div>
          <h3 style="font-size:1.02rem;font-weight:800;margin-bottom:4px">${q.question}</h3>
          <div class="quiz-options" data-qidx="${qi}">
            ${q.options.map((opt, oi) => `<button type="button" class="quiz-opt-btn" data-oidx="${oi}">${opt.text}</button>`).join('')}
          </div>
          <div class="quiz-feedback" id="sc-qfb-${qi}"></div>
        </div>
      `).join('');

      container.innerHTML = `
        <div class="section-kicker">${t4.kicker || '規則防呆重提'}</div>
        <h2 class="section-title">${t4.title || '實作本題時，最容易搞混的策略卡規則'}</h2>
        <p class="section-desc">${t4.desc || ''}</p>
        <div class="mistake-grid">${cardsHtml}</div>
        ${quizzesHtml}
      `;

      container.querySelectorAll('.quiz-options').forEach(group => {
        const qi = parseInt(group.getAttribute('data-qidx'), 10);
        const q = t4.quizzes[qi];
        const fb = document.getElementById(`sc-qfb-${qi}`);
        group.querySelectorAll('.quiz-opt-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const oi = parseInt(btn.getAttribute('data-oidx'), 10);
            const opt = q.options[oi];
            group.querySelectorAll('.quiz-opt-btn').forEach(b => b.classList.remove('is-correct', 'is-wrong'));
            btn.classList.add(opt.correct ? 'is-correct' : 'is-wrong');
            fb.className = 'quiz-feedback is-show ' + (opt.correct ? 'is-ok' : 'is-no');
            fb.textContent = opt.feedback;
          });
        });
      });
    }

    function renderRelatedBridge() {
      const container = document.getElementById('sc-related-bridge');
      if (!container) return;
      const links = config.relatedLinks || DEFAULT_RELATED_LINKS;
      container.innerHTML = `
        <div class="related-bridge-head">
          <strong style="color:#FCD34D;font-size:0.98rem">延伸閱讀：策略卡規則總覽與背後的教學思維</strong>
          <span style="font-size:0.82rem;color:#A1A1AA">工具 × 理念雙向互連</span>
        </div>
        <div class="related-grid">
          ${links.map(item => `
            <a class="related-link-card" href="${item.href}">
              <div class="related-link-tag">${item.tag}</div>
              <strong>${item.title}</strong>
              <span>${item.desc}</span>
            </a>
          `).join('')}
        </div>
      `;
    }

    function bindEvents() {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
      });
      const jumpBtn = document.getElementById('btn-jump-tab2');
      if (jumpBtn) jumpBtn.addEventListener('click', () => { switchTab('panel-2'); window.scrollTo({ top: 0, behavior: 'smooth' }); });

      const svg = document.getElementById('tabletop-svg');
      if (svg) svg.addEventListener('click', () => { if (state.selectedCardId !== null) { state.selectedCardId = null; renderTab2(); } });

      const prevBtn = document.getElementById('btn-prev-step');
      if (prevBtn) prevBtn.addEventListener('click', () => { state.currentStep = Math.max(1, state.currentStep - 1); state.selectedCardId = null; renderTab2(); });

      const nextBtn = document.getElementById('btn-next-step');
      if (nextBtn) nextBtn.addEventListener('click', () => { const m = config.tab2.paths[state.pathKey].maxSteps || 1; state.currentStep = Math.min(m, state.currentStep + 1); state.selectedCardId = null; renderTab2(); });

      const allBtn = document.getElementById('btn-show-all');
      if (allBtn) allBtn.addEventListener('click', () => { state.currentStep = config.tab2.paths[state.pathKey].maxSteps || 1; state.selectedCardId = null; renderTab2(); });

      const stBtn = document.getElementById('btn-toggle-stacks');
      if (stBtn) stBtn.addEventListener('click', () => {
        const rawCfg = config.tab2.paths[state.pathKey];
        const { effectiveCfg } = buildEffectivePathCfg(rawCfg, state.activeInsertionId, state.activeVariantId);
        const layout = computePathLayout(effectiveCfg, state.currentStep, state.expandedStacks);
        const keys = layout.stackControls.map(c => c.stackKey);
        const allExp = keys.length > 0 && keys.every(k => !!state.expandedStacks[k]);
        keys.forEach(k => { state.expandedStacks[k] = !allExp; });
        renderTab2();
      });

      const visBtn = document.getElementById('btn-toggle-visual');
      if (visBtn) visBtn.addEventListener('click', () => { state.visualMode = !state.visualMode; renderTab2(); });

      const arrBtn = document.getElementById('btn-toggle-arrows');
      if (arrBtn) arrBtn.addEventListener('click', () => { state.showArrows = !state.showArrows; renderTab2(); });

      const expBtn = document.getElementById('btn-toggle-expand');
      if (expBtn) expBtn.addEventListener('click', () => { state.isExpanded = !state.isExpanded; renderTab2(); });

      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.isExpanded) { state.isExpanded = false; renderTab2(); } });
    }

    renderTab1();
    renderTab2();
    renderTab3();
    renderTab4();
    renderRelatedBridge();
    bindEvents();
    (global.renderHooks || []).forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
  }

  /* ==========================================================================
     二、完整向下相容層：支援早期 v5.0 兩分頁舊檔 (StrategyCard5.mount)
     ========================================================================== */
  function mount(config) {
    const modeKeys = Object.keys(config.modes || {});
    let hasAnyVisual = false;
    modeKeys.forEach(mk => {
      Object.values((config.modes[mk] && config.modes[mk].cards) || {}).forEach(c => {
        if (c.boardKey || c.visualSvg || c.visualKey) hasAnyVisual = true;
      });
    });

    const state = {
      activeTab: 'panel-1',
      mode: config.defaultMode || modeKeys[0],
      currentStep: 1,
      selectedCardId: null,
      visualMode: hasAnyVisual,
      showArrows: config.defaultShowArrows !== undefined ? !!config.defaultShowArrows : true,
      isExpanded: false,
      expandedStacks: {}
    };

    global.appState = state;
    if (!global.renderHooks) global.renderHooks = [];

    ensureLegendBar();

    function renderHeroScenario() {
      const sc = config.scenario || {};
      const el = document.getElementById('hero-mini-board');
      if (el && sc.boardKey && config.boards && config.boards[sc.boardKey]) {
        el.innerHTML = renderChessBoard(config.boards[sc.boardKey], { cell: sc.boardCell || 40, showCoords: true, width: sc.boardWidth || 216, height: sc.boardHeight || 296, uid: 'hero-mb' });
      }
    }

    function renderModeButtons() {
      const wrap = document.getElementById('mode-switch-group');
      if (!wrap) return;
      if (modeKeys.length <= 1) { wrap.style.display = 'none'; return; }
      wrap.innerHTML = modeKeys.map(mk => `<button type="button" class="mode-btn${state.mode === mk ? ' is-active' : ''}" data-mode="${mk}">${config.modes[mk].label || mk}</button>`).join('');
      wrap.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => { state.mode = btn.getAttribute('data-mode'); state.currentStep = 1; state.selectedCardId = null; render(); });
      });
    }

    function renderTabletop() {
      const modeCfg = config.modes[state.mode];
      const layout = computePathLayout(modeCfg, state.currentStep, state.expandedStacks);
      const svg = document.getElementById('tabletop-svg');
      if (!svg) return;
      const { selCard, hlSet } = drawTabletopSvg(
        svg, layout, state, config,
        (cid) => { state.selectedCardId = (state.selectedCardId === cid) ? null : cid; render(); },
        (sKey) => { state.expandedStacks[sKey] = !state.expandedStacks[sKey]; render(); }
      );

      const maxSteps = modeCfg.maxSteps || 1;
      document.getElementById('step-counter').textContent = `步驟 ${state.currentStep} / ${maxSteps}`;
      document.getElementById('btn-prev-step').disabled = state.currentStep <= 1;
      document.getElementById('btn-next-step').disabled = state.currentStep >= maxSteps;

      const keys = layout.stackControls.map(c => c.stackKey);
      const stBtn = document.getElementById('btn-toggle-stacks');
      if (stBtn) {
        stBtn.style.display = keys.length ? '' : 'none';
        const allExp = keys.length > 0 && keys.every(k => !!state.expandedStacks[k]);
        stBtn.classList.toggle('is-toggled', allExp);
        stBtn.textContent = allExp ? '全部疊牌：已攤平展開' : '全部疊牌：接龍收合中';
      }

      const visBtn = document.getElementById('btn-toggle-visual');
      if (visBtn) {
        visBtn.style.display = hasAnyVisual ? '' : 'none';
        visBtn.classList.toggle('is-toggled', state.visualMode);
        const lbls = config.visualButtonLabels || { visual: '牌面：圖解', text: '牌面：純文字' };
        visBtn.textContent = state.visualMode ? lbls.visual : lbls.text;
      }

      const arrBtn = document.getElementById('btn-toggle-arrows');
      if (arrBtn) {
        arrBtn.classList.toggle('is-toggled', state.showArrows);
        arrBtn.textContent = state.showArrows ? '輔助箭頭：淡線導引中（點我試實體手感）' : '輔助箭頭：已隱藏（真實實體手感）';
      }

      document.getElementById('tabletop-stage').classList.toggle('is-expanded', state.isExpanded);
      document.getElementById('btn-toggle-expand').textContent = state.isExpanded ? '✕ 還原視窗' : '⛶ 展開大視窗';

      const box = document.getElementById('card-inspector');
      if (box) {
        if (selCard) {
          let extra = '';
          if (hlSet.size > 0) {
            const names = layout.cards.filter(c => hlSet.has(c.id)).map(c => c.title);
            extra = `<div style="margin-top:6px;color:#FCD34D;font-size:0.86rem;font-weight:700">★ 完整上游高亮（含無字母隱性卡）：${names.join(' ＋ ')}。點空白處收回。</div>`;
          }
          box.innerHTML = `<div class="inspector-tag">單卡檢視（已置頂抽出）</div><div><strong>${selCard.title}：</strong>${selCard.note || ''}</div>${extra}`;
        } else {
          box.innerHTML = formatGuideContent(modeCfg.stepGuides && modeCfg.stepGuides[state.currentStep], `步驟 ${state.currentStep} 導覽`);
        }
      }
    }

    function render() {
      renderModeButtons();
      renderTabletop();
      const prEl = document.getElementById('principles-container');
      if (prEl && config.principles) {
        prEl.innerHTML = config.principles.map(p => `<div style="margin-bottom:18px"><h3 style="font-size:1.05rem;font-weight:800;margin-bottom:6px;color:var(--sc-indigo)">${p.heading}</h3><p style="font-size:0.93rem;color:var(--text-muted)">${p.body}</p></div>`).join('');
      }
      (global.renderHooks || []).forEach(fn => { try { fn(state); } catch (e) { console.error(e); } });
    }

    // Quiz & Related
    const quizEl = document.getElementById('sc-quiz-card');
    if (quizEl && config.quiz) {
      const q = config.quiz;
      quizEl.innerHTML = `<div style="font-size:0.84rem;font-weight:800;color:var(--sc-debug);margin-bottom:6px">${q.badge || '結尾防呆小測驗'}</div><h2 style="font-size:1.12rem;font-weight:800;margin-bottom:8px">${q.question}</h2><p style="font-size:0.95rem;color:var(--text-muted)">${q.prompt}</p><div class="quiz-options">${q.options.map((opt, idx) => `<button type="button" class="quiz-opt-btn" data-idx="${idx}">${opt.text}</button>`).join('')}</div><div id="quiz-feedback" class="quiz-feedback"></div>`;
      quizEl.querySelectorAll('.quiz-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const opt = q.options[parseInt(btn.getAttribute('data-idx'), 10)];
          const fb = document.getElementById('quiz-feedback');
          quizEl.querySelectorAll('.quiz-opt-btn').forEach(b => b.classList.remove('is-correct', 'is-wrong'));
          btn.classList.add(opt.correct ? 'is-correct' : 'is-wrong');
          fb.className = 'quiz-feedback is-show ' + (opt.correct ? 'is-ok' : 'is-no');
          fb.textContent = opt.feedback || (opt.correct ? '答對了！' : '再回頭看紅卡防呆指令喔！');
        });
      });
    }

    const relEl = document.getElementById('sc-related-bridge');
    if (relEl) {
      const links = config.relatedLinks || DEFAULT_RELATED_LINKS;
      relEl.innerHTML = `<div class="related-bridge-head"><strong style="color:#FCD34D;font-size:0.98rem">延伸閱讀：策略卡規則總覽與背後的教學思維</strong><span style="font-size:0.82rem;color:#A1A1AA">工具 × 理念雙向互連</span></div><div class="related-grid">${links.map(item => `<a class="related-link-card" href="${item.href}"><div class="related-link-tag">${item.tag}</div><strong>${item.title}</strong><span>${item.desc}</span></a>`).join('')}</div>`;
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        state.activeTab = target;
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('is-active', p.id === target));
      });
    });

    const svg = document.getElementById('tabletop-svg');
    if (svg) svg.addEventListener('click', () => { if (state.selectedCardId !== null) { state.selectedCardId = null; render(); } });
    const prevBtn = document.getElementById('btn-prev-step');
    if (prevBtn) prevBtn.addEventListener('click', () => { state.currentStep = Math.max(1, state.currentStep - 1); state.selectedCardId = null; render(); });
    const nextBtn = document.getElementById('btn-next-step');
    if (nextBtn) nextBtn.addEventListener('click', () => { const m = config.modes[state.mode].maxSteps || 1; state.currentStep = Math.min(m, state.currentStep + 1); state.selectedCardId = null; render(); });
    const allBtn = document.getElementById('btn-show-all');
    if (allBtn) allBtn.addEventListener('click', () => { state.currentStep = config.modes[state.mode].maxSteps || 1; state.selectedCardId = null; render(); });
    const stBtn = document.getElementById('btn-toggle-stacks');
    if (stBtn) stBtn.addEventListener('click', () => {
      const layout = computePathLayout(config.modes[state.mode], state.currentStep, state.expandedStacks);
      const keys = layout.stackControls.map(c => c.stackKey);
      const allExp = keys.length > 0 && keys.every(k => !!state.expandedStacks[k]);
      keys.forEach(k => { state.expandedStacks[k] = !allExp; });
      render();
    });
    const visBtn = document.getElementById('btn-toggle-visual');
    if (visBtn) visBtn.addEventListener('click', () => { state.visualMode = !state.visualMode; render(); });
    const arrBtn = document.getElementById('btn-toggle-arrows');
    if (arrBtn) arrBtn.addEventListener('click', () => { state.showArrows = !state.showArrows; render(); });
    const expBtn = document.getElementById('btn-toggle-expand');
    if (expBtn) expBtn.addEventListener('click', () => { state.isExpanded = !state.isExpanded; render(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.isExpanded) { state.isExpanded = false; render(); } });

    renderHeroScenario();
    render();
  }

  global.StrategyCard5 = {
    version: '5.2.0',
    mount4Tab: mount4Tab,
    mount: mount,
    renderChessBoard: renderChessBoard,
    DEFAULT_RELATED_LINKS: DEFAULT_RELATED_LINKS,
    DEFAULT_STICKY_FAQ: DEFAULT_STICKY_FAQ
  };
})(window);

/* ==========================================================================
   《策略卡系統 5.1》同屏單卡聚焦補丁（Spotlight Dim + Lift）
   適用對象：assets/strategy-card/sc-engine.js（直接貼於檔尾，或獨立引用）
   特點：
     1. 零破壞現有「看前後關聯（upstreamIds）」邏輯，切換至「單卡聚焦」時才攔截點擊。
     2. 向下相容舊版 CASE_CONFIG：有寫 focusWhat/focusAsk/focusNote 優先讀取，
        沒寫則自動擷取既有卡片標題與內容，舊範例頁無須修改即可升級。
   ========================================================================== */

(function () {
  if (window.__SC51_SPOTLIGHT_LOADED__) return;
  window.__SC51_SPOTLIGHT_LOADED__ = true;

  const KIND_STYLE = {
    cond:   { label: '條件線索', bg: '#2E74B5', fg: '#F3F0E8' },
    infer:  { label: '推理線索', bg: '#1F9B82', fg: '#F3F0E8' },
    goal:   { label: '戰略目標', bg: '#E9AE58', fg: '#082038' },
    adjust: { label: '調整卡',   bg: '#DF4F48', fg: '#F3F0E8' },
    debug:  { label: '調整卡',   bg: '#DF4F48', fg: '#F3F0E8' }, // 向下相容 5.0 舊鍵名
    op:     { label: '操作卡',   bg: '#E26A30', fg: '#FFFFFF' }
  };

  const CARD_SELECTOR = '.sc-card-node, .sc-card, .sc-op-node, .sc-op, [data-card-id]';

  function findStage(panel2) {
    return (
      panel2.querySelector('[data-sc-desk]') ||
      panel2.querySelector('.desk-stage-wrap') ||
      panel2.querySelector('.sc-desk-wrap') ||
      panel2.querySelector('.sc-stage-wrap') ||
      panel2.querySelector('.sc-desk')
    );
  }

  function getCardId(el) {
    return el.dataset.id || el.dataset.cardId || el.getAttribute('data-op-id') || '';
  }

  function lookupCardInfo(el, config) {
    const id = getCardId(el);
    const cardsMap = (config && (config.cards || (config.tab2 && config.tab2.cards))) || {};
    const opsMap = (config && (config.ops || (config.tab2 && config.tab2.ops))) || {};
    const item = cardsMap[id] || opsMap[id];

    if (item) {
      const isOp = !!opsMap[id] || el.classList.contains('sc-op-node') || el.classList.contains('sc-op');
      const kind = isOp ? 'op' : (item.kind || item.type || 'cond');
      const style = KIND_STYLE[kind] || KIND_STYLE.cond;
      const what =
        item.focusWhat ||
        (item.focusNote && item.focusNote.what) ||
        item.body ||
        item.upper ||
        item.desc ||
        '此張卡片封裝單一思考組塊，方便師生先對齊這一格再往下走。';
      const ask =
        item.focusAsk ||
        (item.focusNote && item.focusNote.ask) ||
        item.note ||
        item.lower ||
        '可搭配桌緣「提問導引小卡」的縫隙三問或去直覺化三問，單獨檢視這張卡的來源與依據。';
      return {
        id,
        title: item.title || item.name || id || '單張策略卡',
        style,
        what,
        ask
      };
    }

    // Fallback：直接從 DOM aria-label 或文字萃取，確保零設定頁也能正常顯示
    const fallbackTitle =
      el.getAttribute('aria-label') ||
      (el.querySelector('svg') && el.querySelector('svg').getAttribute('aria-label')) ||
      '單張策略卡';
    const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      id,
      title: fallbackTitle,
      style: KIND_STYLE.cond,
      what: rawText || '目前聚焦於這張卡片所承載的單一組塊資訊。',
      ask: '專注針對這張卡進行描述、解釋或提問，確認雙方對齊後再回到全覽看前後關聯。'
    };
  }

  function mountSpotlight(config) {
    const panel2 = document.getElementById('panel-2');
    if (!panel2) return;
    const stage = findStage(panel2);
    if (!stage || stage.dataset.scSpotlightMounted === '1') return;

    stage.dataset.scSpotlightMounted = '1';
    stage.classList.add('sc-sp-stage');

    let mode = 'link'; // 'link' | 'spotlight'
    let activeTarget = null;

    // 1. 建立雙模式切換列與提示條，插在桌面正上方
    const bar = document.createElement('div');
    bar.className = 'sc-sp-bar';
    bar.innerHTML = `
      <div class="sc-sp-group">
        <span class="sc-sp-label">檢視模式：</span>
        <div class="sc-sp-switch" role="tablist" aria-label="卡牌檢視模式">
          <button type="button" class="sc-sp-pill is-active" data-sp-mode="link">看前後關聯</button>
          <button type="button" class="sc-sp-pill is-spotlight" data-sp-mode="spotlight">單卡聚焦</button>
        </div>
      </div>
      <span style="font-size:12.5px; color:#4C5E73; font-weight:600;">
        切換「單卡聚焦」可讓其餘卡片退場模糊，專心看一張卡
      </span>
    `;

    const hint = document.createElement('div');
    hint.className = 'sc-sp-hint mode-link';
    hint.innerHTML = `
      <span class="sc-sp-hint-msg">目前為【看前後關聯】：點擊任一張卡可追蹤上游來源關聯。</span>
      <span style="font-size:12px; opacity:0.85;">點桌面空白處或按 Esc 清除選取</span>
    `;

    stage.parentNode.insertBefore(bar, stage);
    stage.parentNode.insertBefore(hint, stage);

    // 2. 建立緊貼桌面的單卡焦點說明條，插在桌面正下方
    const focusBar = document.createElement('div');
    focusBar.className = 'sc-sp-focus-bar';
    focusBar.style.display = 'none';
    focusBar.innerHTML = `
      <div class="sc-sp-focus-head">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="sc-sp-tag">單卡聚焦</span>
          <span class="sc-sp-title">請點選上方任一張卡片</span>
        </div>
        <button type="button" class="sc-sp-reset-btn">回到全覽（Esc）</button>
      </div>
      <div class="sc-sp-grid">
        <div class="sc-sp-cell">
          <div class="sc-sp-cell-title">這張卡只裝什麼（單卡訊息範圍）</div>
          <div class="sc-sp-what"></div>
        </div>
        <div class="sc-sp-cell">
          <div class="sc-sp-cell-title">只對這張卡問什麼（對應 5.1 提問動作）</div>
          <div class="sc-sp-ask"></div>
        </div>
      </div>
    `;
    stage.parentNode.insertBefore(focusBar, stage.nextSibling);

    const tagEl = focusBar.querySelector('.sc-sp-tag');
    const titleEl = focusBar.querySelector('.sc-sp-title');
    const whatEl = focusBar.querySelector('.sc-sp-what');
    const askEl = focusBar.querySelector('.sc-sp-ask');
    const resetBtn = focusBar.querySelector('.sc-sp-reset-btn');
    const hintMsg = hint.querySelector('.sc-sp-hint-msg');

    function clearSpotlight() {
      if (activeTarget) {
        activeTarget.classList.remove('sc-sp-target');
        activeTarget = null;
      }
      stage.classList.remove('sc-sp-active');
      focusBar.style.display = 'none';
    }

    function applySpotlight(el) {
      if (activeTarget === el) {
        clearSpotlight();
        return;
      }
      clearSpotlight();
      activeTarget = el;
      stage.classList.add('sc-sp-active');
      el.classList.add('sc-sp-target');

      const info = lookupCardInfo(el, config || window.CASE_CONFIG);
      tagEl.style.background = info.style.bg;
      tagEl.style.color = info.style.fg;
      tagEl.textContent = `單卡聚焦｜${info.style.label}`;
      titleEl.textContent = info.title;
      whatEl.textContent = info.what;
      askEl.textContent = info.ask;
      focusBar.classList.add('is-spotlight');
      focusBar.style.display = 'block';
    }

    function setMode(nextMode) {
      mode = nextMode;
      bar.querySelectorAll('.sc-sp-pill').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.spMode === mode);
      });
      if (mode === 'spotlight') {
        hint.className = 'sc-sp-hint mode-spotlight';
        hintMsg.textContent = '目前為【單卡聚焦】：點擊任一張卡，其餘卡片會淡出模糊，只留下這張卡浮起放大。';
      } else {
        hint.className = 'sc-sp-hint mode-link';
        hintMsg.textContent = '目前為【看前後關聯】：點擊任一張卡可追蹤上游來源關聯。';
        clearSpotlight();
      }
    }

    bar.querySelectorAll('.sc-sp-pill').forEach(btn => {
      btn.addEventListener('click', () => setMode(btn.dataset.spMode));
    });

    resetBtn.addEventListener('click', clearSpotlight);

    // 捕獲階段攔截：僅於「單卡聚焦」模式接管點擊，完全不干擾既有「看前後關聯」事件
    stage.addEventListener(
      'click',
      (e) => {
        if (mode !== 'spotlight') return;
        const cardEl = e.target.closest(CARD_SELECTOR);
        if (cardEl && stage.contains(cardEl)) {
          e.preventDefault();
          e.stopPropagation();
          applySpotlight(cardEl);
        } else {
          clearSpotlight();
        }
      },
      true
    );

    // 切換路徑或重繪桌面時自動清除殘留聚焦狀態
    const observer = new MutationObserver(() => {
      if (activeTarget && !stage.contains(activeTarget)) {
        clearSpotlight();
      }
    });
    observer.observe(stage, { childList: true, subtree: true });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeTarget) {
        clearSpotlight();
      }
    });
  }

  // 自動掛鉤 window.StrategyCard5.mount4Tab（若共用核心已存在）
  function hookEngine() {
    if (window.StrategyCard5 && typeof window.StrategyCard5.mount4Tab === 'function' && !window.StrategyCard5.__spotlightWrapped) {
      const origMount = window.StrategyCard5.mount4Tab;
      window.StrategyCard5.mount4Tab = function (cfg) {
        const res = origMount.apply(this, arguments);
        requestAnimationFrame(() => mountSpotlight(cfg));
        return res;
      };
      window.StrategyCard5.__spotlightWrapped = true;
    }
  }

  window.StrategyCard5Spotlight = { mount: mountSpotlight };
  window.renderHooks = window.renderHooks || [];
  window.renderHooks.push(() => mountSpotlight(window.CASE_CONFIG));

  hookEngine();
  document.addEventListener('DOMContentLoaded', () => {
    hookEngine();
    setTimeout(() => mountSpotlight(window.CASE_CONFIG), 80);
  });
})();
/* === [策略卡 5.1 單卡聚焦補丁 END] === */
