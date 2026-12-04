/* ============================================================================
   地山教育｜《策略卡系統 5.0》共用渲染與動態佈局引擎 (sc-engine.js)
   版本：5.0.0（純宣告式資料驅動，零寫死座標）
   核心功能：
   1. 鎖定 4+2 純向量 SVG 卡牌外觀與色碼（支援圖解微縮圖／純文字雙模式）
   2. 自動計算「撲克牌接龍式階梯疊牌（Cascading Stack）」座標與動態撐開
   3. 單點抽出置頂、點空白處收回、每疊獨立展開／收合與全盤切換
   4. 完整上游依賴高亮（upstreamIds），含無字母標記的隱性條件卡
   5. 預設關閉輔助箭頭以驗證實體手感，並支援一鍵展開大視窗
   6. 內建「工具 ⇄ 理念」頁尾延伸閱讀區塊（全站單點維護）
   ============================================================================ */

(function (global) {
  'use strict';

  const CONSTANTS = {
    CARD_W: 168,
    CARD_H: 240,
    OP_S: 58,
    CASCADE_OFFSET: 86, // 露出頂部色帶 36 + A-F 24 + 標題 26 = 86px
    EXPANDED_GAP: 14,
    BRANCH_GAP: 24,
    COL_GAP: 26,
    OP_COL_GAP: 20,
    STAGE_PAD_X: 28,
    STAGE_PAD_Y: 36,
    SIDE_BRANCH_GAP: 54
  };

  /* --------------------------------------------------------------------------
     全站共用「策略卡 ➔ 理念與總目錄」導流清單（集中於此處維護即可全站同步）
     -------------------------------------------------------------------------- */
  const DEFAULT_RELATED_LINKS = [
    {
      tag: '教材總目錄',
      title: '探索所有地山互動講義與理念文章',
      desc: '瀏覽數學、自然、社會跨科圖解導覽與學習方法專欄，了解工具背後的教學思維。',
      href: './index.html'
    },
    {
      tag: '工具總覽',
      title: '《地山策略卡系統 5.0》完整操作指南',
      desc: '3 分鐘認識 4＋2 張卡牌分工、問題矩陣選題法與課堂十分鐘實戰節奏。',
      href: './index.html#strategy-card'
    }
  ];

  /* --------------------------------------------------------------------------
     內建西洋棋局部盤面純向量產生器（其他學科可自訂 visualSvg 函式）
     -------------------------------------------------------------------------- */
  const CHESS_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  function renderChessBoard(cfg, opts) {
    const files = cfg.files || ['a', 'b', 'c', 'd', 'e'];
    const ranks = cfg.ranks || [7, 6, 5, 4, 3, 2, 1];
    const cell = (opts && opts.cell) || 24;
    const showCoords = !!(opts && opts.showCoords);
    const padL = showCoords ? 14 : 2;
    const padB = showCoords ? 14 : 2;
    const padT = 2;
    const padR = 2;
    const bw = files.length * cell;
    const bh = ranks.length * cell;
    const totalW = padL + bw + padR;
    const totalH = padT + bh + padB;
    const uid = (opts && opts.uid) || 'cb';

    function sqCenter(sq) {
      const fi = files.indexOf(sq[0]);
      const r = parseInt(sq[1], 10);
      const ri = ranks.indexOf(r);
      return {
        x: padL + fi * cell + cell / 2,
        y: padT + ri * cell + cell / 2
      };
    }

    let out = `<svg viewBox="0 0 ${totalW} ${totalH}" width="${(opts && opts.width) || totalW}" height="${(opts && opts.height) || totalH}">`;
    out += `
      <defs>
        <marker id="${uid}-red" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 1 L10 5 L0 9 z" fill="#DF4F48"/>
        </marker>
        <marker id="${uid}-green" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 1 L10 5 L0 9 z" fill="#1F9B82"/>
        </marker>
        <marker id="${uid}-amber" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 1 L10 5 L0 9 z" fill="#F59E0B"/>
        </marker>
      </defs>
    `;

    const hlMap = cfg.highlights || {};

    ranks.forEach((r, ri) => {
      files.forEach((f, fi) => {
        const sq = f + r;
        const globalFileIdx = CHESS_FILES.indexOf(f);
        const isDark = (globalFileIdx + r) % 2 === 1;
        let fill = isDark ? '#9EB3C2' : '#E8DFD0';
        if (hlMap[sq]) fill = hlMap[sq];
        out += `<rect x="${padL + fi * cell}" y="${padT + ri * cell}" width="${cell}" height="${cell}" fill="${fill}"/>`;
      });
    });

    out += `<rect x="${padL}" y="${padT}" width="${bw}" height="${bh}" fill="none" stroke="#082038" stroke-width="1.4"/>`;

    if (showCoords) {
      ranks.forEach((r, ri) => {
        out += `<text x="6" y="${padT + ri * cell + cell / 2 + 3.5}" text-anchor="middle" fill="#CBD5E1" font-size="9" font-weight="800">${r}</text>`;
      });
      files.forEach((f, fi) => {
        out += `<text x="${padL + fi * cell + cell / 2}" y="${padT + bh + 11}" text-anchor="middle" fill="#CBD5E1" font-size="9" font-weight="800">${f}</text>`;
      });
    }

    (cfg.arrows || []).forEach(ar => {
      const p1 = sqCenter(ar.from);
      const p2 = sqCenter(ar.to);
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const shrink = cell * 0.28;
      const x1 = p1.x + (dx / len) * (shrink * 0.6);
      const y1 = p1.y + (dy / len) * (shrink * 0.6);
      const x2 = p2.x - (dx / len) * shrink;
      const y2 = p2.y - (dy / len) * shrink;
      const col = ar.color === 'green' ? '#1F9B82' : (ar.color === 'amber' ? '#F59E0B' : '#DF4F48');
      const dash = ar.dashed ? ' stroke-dasharray="3.5 2.5"' : '';
      out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${ar.width || 2.6}"${dash} marker-end="url(#${uid}-${ar.color || 'red'})"/>`;
    });

    (cfg.pieces || []).forEach(pc => {
      const pt = sqCenter(pc.sq);
      const isW = pc.side === 'w';
      const bg = isW ? '#FFFFFF' : '#111827';
      const fg = isW ? '#082038' : '#FFFFFF';
      const ring = pc.ring || (isW ? '#082038' : '#E2E8F0');
      const r = cell * 0.40;
      const fs = Math.max(8.5, cell * 0.44);
      out += `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${bg}" stroke="${ring}" stroke-width="${pc.ring ? 2.1 : 1.5}"/>`;
      out += `<text x="${pt.x.toFixed(1)}" y="${(pt.y + fs * 0.36).toFixed(1)}" text-anchor="middle" fill="${fg}" font-size="${fs.toFixed(1)}" font-weight="800">${pc.label}</text>`;
    });

    (cfg.badges || []).forEach(bg => {
      const pt = sqCenter(bg.sq);
      out += `<circle cx="${(pt.x + cell * 0.30).toFixed(1)}" cy="${(pt.y - cell * 0.30).toFixed(1)}" r="7" fill="${bg.fill}"/>`;
      out += `<text x="${(pt.x + cell * 0.30).toFixed(1)}" y="${(pt.y - cell * 0.30 + 3.2).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="9" font-weight="900">${bg.text}</text>`;
    });

    out += '</svg>';
    return out;
  }

  /* --------------------------------------------------------------------------
     鎖定版 4+2 純向量 SVG 卡牌繪製器
     -------------------------------------------------------------------------- */
  function renderCardVisualContent(card, targetW, targetH, uid, boardsRegistry) {
    if (typeof card.visualSvg === 'function') {
      return card.visualSvg(targetW, targetH, uid);
    }
    if (typeof card.visualSvg === 'string' && card.visualSvg.trim()) {
      return card.visualSvg;
    }
    if (card.boardKey && boardsRegistry && boardsRegistry[card.boardKey]) {
      const bCfg = boardsRegistry[card.boardKey];
      const colCount = (bCfg.files || ['a', 'b', 'c', 'd', 'e']).length;
      const rowCount = (bCfg.ranks || [7, 6, 5, 4, 3, 2, 1]).length;
      const cell = Math.min(24, Math.floor((targetH - 4) / rowCount), Math.floor((targetW - 4) / colCount));
      const mbW = colCount * cell + 4;
      const mbH = rowCount * cell + 4;
      const mbX = (targetW - mbW) / 2;
      const mbY = Math.max(0, (targetH - mbH) / 2);
      const html = renderChessBoard(bCfg, { cell: cell, width: mbW, height: mbH, uid: uid });
      return `<g transform="translate(${mbX.toFixed(1)}, ${mbY.toFixed(1)})">${html}</g>`;
    }
    return null;
  }

  function renderMainCardSvg(card, opts) {
    const w = (opts && opts.w) || CONSTANTS.CARD_W;
    const h = (opts && opts.h) || CONSTANTS.CARD_H;
    const isSelected = !!(opts && opts.selected);
    const isHighlighted = !!(opts && opts.highlighted);
    const isDimmed = !!(opts && opts.dimmed);
    const boardsRegistry = (opts && opts.boards) || {};
    const allowVisual = !!(opts && opts.visual);
    const headerH = 36;
    const subBarH = card.type === 'debug' ? 0 : 24;

    const colorMap = {
      goal:  { band: '#E9AE58', titleColor: '#082038', label: '戰略目標' },
      cond:  { band: '#2E74B5', titleColor: '#F3F0E8', label: '條件線索' },
      infer: { band: '#1F9B82', titleColor: '#F3F0E8', label: '推理線索' },
      debug: { band: '#DF4F48', titleColor: '#F3F0E8', label: '除錯' }
    };
    const cfg = colorMap[card.type] || colorMap.infer;

    let iconSvg = '';
    if (card.type === 'goal') {
      iconSvg = `
        <circle cx="21" cy="18" r="9" fill="none" stroke="#082038" stroke-width="2"/>
        <polygon points="21,11.5 23.8,18 21,24.5 18.2,18" fill="#082038"/>
        <circle cx="21" cy="18" r="1.8" fill="#E9AE58"/>
      `;
    } else if (card.type === 'cond') {
      iconSvg = `
        <rect x="12" y="8.5" width="12" height="15" rx="2" fill="none" stroke="#F3F0E8" stroke-width="1.9"/>
        <circle cx="23" cy="21" r="4.2" fill="#2E74B5" stroke="#F3F0E8" stroke-width="1.9"/>
        <line x1="26" y1="24" x2="29.5" y2="27.5" stroke="#F3F0E8" stroke-width="2" stroke-linecap="round"/>
      `;
    } else if (card.type === 'infer') {
      iconSvg = `
        <path d="M17.5 22h7M18.5 24.8h5M21 8.5a6 6 0 0 0-3.5 10.9V21h7v-1.6A6 6 0 0 0 21 8.5z" fill="none" stroke="#F3F0E8" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="21" cy="14.8" r="1.9" fill="#F3F0E8"/>
      `;
    } else if (card.type === 'debug') {
      iconSvg = `
        <path d="M15.5 18a6 6 0 1 1 1.8 4.2" fill="none" stroke="#F3F0E8" stroke-width="2" stroke-linecap="round"/>
        <polyline points="12.8,18 15.5,20.8 18.2,18" fill="none" stroke="#F3F0E8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    }

    let subBarSvg = '';
    if (card.type === 'goal') {
      const code = card.goalCode !== undefined ? String(card.goalCode) : '0';
      const rightTag = card.goalTag || (code === '0' ? '唯一終點' : '逆推前置');
      subBarSvg = `
        <rect x="2" y="${headerH}" width="${w - 4}" height="${subBarH}" fill="#EAE5D9"/>
        <line x1="2" y1="${headerH + subBarH}" x2="${w - 2}" y2="${headerH + subBarH}" stroke="#082038" stroke-width="1.2"/>
        <text x="12" y="${headerH + 16.5}" fill="#082038" font-size="12" font-weight="800">N - ${code}</text>
        <text x="${w - 10}" y="${headerH + 16}" text-anchor="end" fill="#4C5E73" font-size="9.5" font-weight="700">${rightTag}</text>
      `;
    } else if (card.type === 'cond' || card.type === 'infer') {
      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const activeSet = new Set(card.letters || []);
      const cellW = (w - 4) / 6;
      let cells = `<rect x="2" y="${headerH}" width="${w - 4}" height="${subBarH}" fill="#EAE5D9"/>`;
      letters.forEach((lt, i) => {
        const cx = 2 + i * cellW + cellW / 2;
        const cy = headerH + subBarH / 2;
        if (i > 0) {
          cells += `<line x1="${(2 + i * cellW).toFixed(1)}" y1="${headerH}" x2="${(2 + i * cellW).toFixed(1)}" y2="${headerH + subBarH}" stroke="#A7B2BE" stroke-width="1"/>`;
        }
        if (activeSet.has(lt)) {
          cells += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8.2" fill="${cfg.band}"/>`;
          cells += `<text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="800">${lt}</text>`;
        } else {
          cells += `<text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" fill="#4C5E73" font-size="10" font-weight="700">${lt}</text>`;
        }
      });
      cells += `<line x1="2" y1="${headerH + subBarH}" x2="${w - 2}" y2="${headerH + subBarH}" stroke="#082038" stroke-width="1.2"/>`;
      subBarSvg = cells;
    }

    const bodyTop = headerH + subBarH;
    const bodyH = h - bodyTop - 4;
    let bodySvg = '';

    for (let dx = 14; dx < w - 10; dx += 16) {
      for (let dy = bodyTop + 12; dy < h - 8; dy += 16) {
        bodySvg += `<circle cx="${dx}" cy="${dy}" r="0.85" fill="#A7B2BE" opacity="0.55"/>`;
      }
    }

    if (card.type === 'debug') {
      const visualNode = allowVisual ? renderCardVisualContent(card, w - 24, 78, 'card-' + card.id, boardsRegistry) : null;
      const splitY = bodyTop + Math.round(bodyH * (visualNode ? 0.56 : 0.48));
      bodySvg += `
        <rect x="8" y="${bodyTop + 6}" width="${w - 16}" height="${bodyH - 12}" rx="6" fill="#FFFFFF" fill-opacity="0.95" stroke="#E2DDD2" stroke-width="1"/>
        <line x1="10" y1="${splitY}" x2="${w - 10}" y2="${splitY}" stroke="#A7B2BE" stroke-width="1.4" stroke-dasharray="4 3"/>
        <line x1="2" y1="${splitY}" x2="8" y2="${splitY}" stroke="#DF4F48" stroke-width="2.4"/>
        <line x1="${w - 8}" y1="${splitY}" x2="${w - 2}" y2="${splitY}" stroke="#DF4F48" stroke-width="2.4"/>
        <text x="12" y="${bodyTop + 19}" fill="#1F9B82" font-size="9.6" font-weight="800">▲ 修正後示範</text>
      `;
      if (visualNode) {
        bodySvg += `<g transform="translate(12, ${bodyTop + 22})">${visualNode}</g>`;
        if (card.upperShort && card.upperShort[0]) {
          bodySvg += `<text x="${w / 2}" y="${splitY - 4}" text-anchor="middle" fill="#082038" font-size="9.6" font-weight="800">${card.upperShort[0]}</text>`;
        }
        bodySvg += `<text x="12" y="${splitY + 14}" fill="#DF4F48" font-size="9.6" font-weight="800">▼ 失誤點與防呆</text>`;
        (card.lowerShort || card.lowerText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${splitY + 31 + idx * 17}" fill="#3C4245" font-size="9.6" font-weight="700">${line}</text>`;
        });
      } else {
        (card.upperText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${bodyTop + 37 + idx * 17.5}" fill="#082038" font-size="10.1" font-weight="700">${line}</text>`;
        });
        bodySvg += `<text x="12" y="${splitY + 15}" fill="#DF4F48" font-size="9.6" font-weight="800">▼ 失誤點與防呆</text>`;
        (card.lowerText || []).forEach((line, idx) => {
          bodySvg += `<text x="12" y="${splitY + 33 + idx * 16.5}" fill="#3C4245" font-size="9.5" font-weight="700">${line}</text>`;
        });
      }
    } else {
      const visualNode = allowVisual ? renderCardVisualContent(card, w - 24, 112, 'card-' + card.id, boardsRegistry) : null;
      bodySvg += `<rect x="8" y="${bodyTop + 6}" width="${w - 16}" height="${bodyH - 12}" rx="6" fill="#FFFFFF" fill-opacity="0.96" stroke="#E2DDD2" stroke-width="1"/>`;
      if (card.title && card.type !== 'goal') {
        bodySvg += `<text x="13" y="${bodyTop + 21}" fill="${cfg.band}" font-size="10.8" font-weight="800">${card.title}</text>`;
      }
      if (visualNode) {
        bodySvg += `<g transform="translate(12, ${bodyTop + 26})">${visualNode}</g>`;
        (card.shortLines || []).forEach((line, idx) => {
          bodySvg += `<text x="${w / 2}" y="${h - 18 + idx * 14}" text-anchor="middle" fill="#082038" font-size="9.8" font-weight="800">${line}</text>`;
        });
      } else {
        const startTextY = (card.title && card.type !== 'goal') ? bodyTop + 42 : bodyTop + 34;
        (card.textLines || card.lines || []).forEach((line, idx) => {
          bodySvg += `<text x="13" y="${startTextY + idx * 20.5}" fill="#082038" font-size="10.7" font-weight="700">${line}</text>`;
        });
      }
      if (isDimmed) {
        const stampText = card.excludedLabel || '合法排除（不掛紅卡）';
        bodySvg += `
          <rect x="20" y="${bodyTop + 72}" width="${w - 40}" height="24" rx="5" fill="#334155" fill-opacity="0.92" stroke="#94A3B8" stroke-width="1.2"/>
          <text x="${w / 2}" y="${bodyTop + 88}" text-anchor="middle" fill="#F8FAFC" font-size="10.3" font-weight="800">${stampText}</text>
        `;
      }
    }

    const strokeW = isSelected ? 4 : (isHighlighted ? 3.6 : 2.3);
    const strokeCol = isSelected ? '#F97316' : (isHighlighted ? '#FCD34D' : '#082038');
    const opacity = isDimmed ? '0.68' : '1';
    const shadowFilter = isSelected
      ? ' filter="url(#sc-peek-shadow)"'
      : (card._inStack ? ' filter="url(#sc-stack-shadow)"' : '');

    return `
      <svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="overflow:visible" opacity="${opacity}"${shadowFilter}>
        <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12" fill="#F3F0E8" stroke="${strokeCol}" stroke-width="${strokeW}"/>
        <path d="M 13 2 H ${w - 13} Q ${w - 2} 2 ${w - 2} 13 V ${headerH} H 2 V 13 Q 2 2 13 2 Z" fill="${cfg.band}"/>
        ${iconSvg}
        <text x="36" y="23" fill="${cfg.titleColor}" font-size="12.8" font-weight="800">${cfg.label}</text>
        ${subBarSvg}
        ${bodySvg}
      </svg>
    `;
  }

  function renderOperatorCardSvg(type, opts) {
    const size = (opts && opts.size) || CONSTANTS.OP_S;
    const isSelected = !!(opts && opts.selected);
    const isHighlighted = !!(opts && opts.highlighted);
    const reverse = !!(opts && opts.reverse);
    const symbol = type === 'integrate'
      ? `
        <line x1="14" y1="24" x2="34" y2="24" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/>
        <line x1="14" y1="40" x2="34" y2="40" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/>
        <path d="M32 24 L42 32 L32 40" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="40" y1="32" x2="50" y2="32" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/>
        <polygon points="47,26 55,32 47,38" fill="#E26A30"/>
      `
      : `
        <line x1="12" y1="32" x2="26" y2="32" stroke="#E26A30" stroke-width="4" stroke-linecap="round"/>
        <path d="M26 32 L38 21 L48 21" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M26 32 L38 43 L48 43" fill="none" stroke="#E26A30" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="46,16 54,21 46,26" fill="#E26A30"/>
        <polygon points="46,38 54,43 46,48" fill="#E26A30"/>
      `;
    const transformAttr = reverse ? ' transform="rotate(180 32 32)"' : '';
    const strokeCol = isSelected ? '#F97316' : (isHighlighted ? '#FCD34D' : '#082038');
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}">
        <rect x="2" y="2" width="60" height="60" rx="11" fill="#F3F0E8" stroke="${strokeCol}" stroke-width="${isSelected || isHighlighted ? 4.5 : 3.5}"/>
        <g${transformAttr}>${symbol}</g>
      </svg>
    `;
  }

  /* --------------------------------------------------------------------------
     自動拓樸佈局引擎（零寫死座標：依 columns / sideBranches / edges 動態排版）
     -------------------------------------------------------------------------- */
  function computeModeLayout(modeCfg, currentStep, expandedStacks) {
    const cardsMap = modeCfg.cards || {};
    const columns = modeCfg.columns || [];
    const sideBranches = modeCfg.sideBranches || [];
    const edges = modeCfg.edges || [];

    const isCardVisible = (id) => {
      const c = cardsMap[id];
      return !!(c && (c.step || 1) <= currentStep);
    };

    const getStackHeight = (visibleIds, isExp) => {
      if (visibleIds.length === 0) return 0;
      const gap = isExp ? (CONSTANTS.CARD_H + CONSTANTS.EXPANDED_GAP) : CONSTANTS.CASCADE_OFFSET;
      return (visibleIds.length - 1) * gap + CONSTANTS.CARD_H;
    };

    // 1. 計算各欄 X 座標與可見高度
    const colMeta = [];
    let curX = CONSTANTS.STAGE_PAD_X;
    let maxMainH = CONSTANTS.CARD_H;

    columns.forEach((col, colIdx) => {
      const isOp = col.kind === 'op';
      const w = isOp ? CONSTANTS.OP_S : CONSTANTS.CARD_W;
      let visIds = [];
      let h = 0;

      if (col.kind === 'stack') {
        visIds = (col.cardIds || []).filter(isCardVisible);
        h = getStackHeight(visIds, !!expandedStacks[col.stackKey]);
      } else if (col.kind === 'card' || col.kind === 'goal' || col.kind === 'op') {
        if (isCardVisible(col.cardId)) {
          visIds = [col.cardId];
          h = isOp ? CONSTANTS.OP_S : CONSTANTS.CARD_H;
        }
      } else if (col.kind === 'branchRows') {
        visIds = (col.cardIds || []).filter(isCardVisible);
        if (visIds.length > 0) {
          h = visIds.length * CONSTANTS.CARD_H + (visIds.length - 1) * CONSTANTS.BRANCH_GAP;
        }
      }

      if (h > maxMainH) maxMainH = h;

      colMeta.push({
        index: colIdx,
        col: col,
        x: curX,
        w: w,
        h: h,
        visIds: visIds
      });

      const nextCol = columns[colIdx + 1];
      const gap = (isOp || (nextCol && nextCol.kind === 'op')) ? CONSTANTS.OP_COL_GAP : CONSTANTS.COL_GAP;
      curX += w + gap;
    });

    // 2. 計算上方獨立旁支（如實戰誤判除錯疊）所需高度
    let sideBranchZoneH = 0;
    const activeSideBranches = [];

    sideBranches.forEach((sb) => {
      const visIds = (sb.cardIds || []).filter(isCardVisible);
      if (visIds.length === 0) return;
      const isExp = !!expandedStacks[sb.stackKey];
      const h = getStackHeight(visIds, isExp);
      const anchorMeta = colMeta[sb.anchorColIndex] || colMeta[0];
      const bx = anchorMeta ? anchorMeta.x : CONSTANTS.STAGE_PAD_X;
      activeSideBranches.push({
        sb: sb,
        visIds: visIds,
        isExp: isExp,
        x: bx,
        y: 44,
        h: h
      });
      if (44 + h > sideBranchZoneH) sideBranchZoneH = 44 + h;
    });

    // 3. 決定主線垂直中心 mainMidY
    const mainTopBase = sideBranchZoneH > 0 ? (sideBranchZoneH + CONSTANTS.SIDE_BRANCH_GAP) : 56;
    const mainMidY = Math.round(mainTopBase + maxMainH / 2);

    const placedCards = [];
    const placedById = {};
    const stackBoxes = [];
    const stackBoxesByKey = {};
    const stackControls = [];

    // 4. 放置上方旁支（zBase: 10+）
    activeSideBranches.forEach((item, sIdx) => {
      const sb = item.sb;
      const gap = item.isExp ? (CONSTANTS.CARD_H + CONSTANTS.EXPANDED_GAP) : CONSTANTS.CASCADE_OFFSET;
      item.visIds.forEach((id, idx) => {
        const cy = item.y + idx * gap;
        const placed = {
          ...cardsMap[id],
          x: item.x,
          y: cy,
          w: CONSTANTS.CARD_W,
          h: CONSTANTS.CARD_H,
          zBase: 10 + sIdx * 10 + idx,
          _inStack: item.visIds.length > 1
        };
        placedCards.push(placed);
        placedById[id] = placed;
      });

      const box = {
        key: sb.stackKey,
        x: item.x - 14,
        y: item.y - 36,
        w: CONSTANTS.CARD_W + 28,
        h: item.h + 50,
        tint: sb.tint || '#DF4F48'
      };
      stackBoxes.push(box);
      stackBoxesByKey[sb.stackKey] = {
        ...box,
        cardX: item.x,
        cardY: item.y,
        cardW: CONSTANTS.CARD_W,
        cardH: item.h,
        midY: Math.round(item.y + item.h / 2),
        visIds: item.visIds,
        isExp: item.isExp
      };

      if (item.visIds.length > 1) {
        stackControls.push({
          stackKey: sb.stackKey,
          x: item.x,
          y: item.y - 28,
          w: CONSTANTS.CARD_W,
          expanded: item.isExp,
          label: item.isExp
            ? (sb.collapseLabel || '⊟ 收合此疊')
            : (sb.expandLabel || `⊞ 展開對照 (${item.visIds.length}張)`),
          tint: sb.tint || '#DF4F48'
        });
      }
    });

    // 5. 放置主線各欄（zBase: 30+）
    let maxBottomY = mainTopBase + maxMainH;

    colMeta.forEach((meta) => {
      const col = meta.col;
      if (meta.visIds.length === 0) return;

      if (col.kind === 'stack') {
        const isExp = !!expandedStacks[col.stackKey];
        const gap = isExp ? (CONSTANTS.CARD_H + CONSTANTS.EXPANDED_GAP) : CONSTANTS.CASCADE_OFFSET;
        const startY = Math.round(mainMidY - meta.h / 2);

        meta.visIds.forEach((id, idx) => {
          const cy = startY + idx * gap;
          const placed = {
            ...cardsMap[id],
            x: meta.x,
            y: cy,
            w: CONSTANTS.CARD_W,
            h: CONSTANTS.CARD_H,
            zBase: 30 + meta.index * 10 + idx,
            _inStack: meta.visIds.length > 1
          };
          placedCards.push(placed);
          placedById[id] = placed;
          if (cy + CONSTANTS.CARD_H > maxBottomY) maxBottomY = cy + CONSTANTS.CARD_H;
        });

        const stackInfo = {
          key: col.stackKey,
          x: meta.x - 12,
          y: startY - 36,
          w: CONSTANTS.CARD_W + 24,
          h: meta.h + 48,
          tint: col.tint || '#2E74B5',
          cardX: meta.x,
          cardY: startY,
          cardW: CONSTANTS.CARD_W,
          cardH: meta.h,
          midY: Math.round(startY + meta.h / 2),
          visIds: meta.visIds,
          isExp: isExp
        };
        stackBoxesByKey[col.stackKey] = stackInfo;

        if (meta.visIds.length > 1) {
          stackBoxes.push(stackInfo);
          stackControls.push({
            stackKey: col.stackKey,
            x: meta.x,
            y: startY - 28,
            w: CONSTANTS.CARD_W,
            expanded: isExp,
            label: isExp
              ? (col.collapseLabel || '⊟ 收合為接龍')
              : (col.expandLabel || `⊞ 展開此疊 (${meta.visIds.length}張)`),
            tint: col.tint || '#2E74B5'
          });
        }
      } else if (col.kind === 'op') {
        const id = meta.visIds[0];
        const cy = Math.round(mainMidY - CONSTANTS.OP_S / 2);
        const placed = {
          ...cardsMap[id],
          x: meta.x,
          y: cy,
          w: CONSTANTS.OP_S,
          h: CONSTANTS.OP_S,
          zBase: 30 + meta.index * 10
        };
        placedCards.push(placed);
        placedById[id] = placed;
      } else if (col.kind === 'card' || col.kind === 'goal') {
        const id = meta.visIds[0];
        const cy = Math.round(mainMidY - CONSTANTS.CARD_H / 2);
        const placed = {
          ...cardsMap[id],
          x: meta.x,
          y: cy,
          w: CONSTANTS.CARD_W,
          h: CONSTANTS.CARD_H,
          zBase: 30 + meta.index * 10
        };
        placedCards.push(placed);
        placedById[id] = placed;
        if (cy + CONSTANTS.CARD_H > maxBottomY) maxBottomY = cy + CONSTANTS.CARD_H;
      } else if (col.kind === 'branchRows') {
        const startY = Math.round(mainMidY - meta.h / 2);
        meta.visIds.forEach((id, idx) => {
          const cy = startY + idx * (CONSTANTS.CARD_H + CONSTANTS.BRANCH_GAP);
          const placed = {
            ...cardsMap[id],
            x: meta.x,
            y: cy,
            w: CONSTANTS.CARD_W,
            h: CONSTANTS.CARD_H,
            zBase: 30 + meta.index * 10 + idx
          };
          placedCards.push(placed);
          placedById[id] = placed;
          if (cy + CONSTANTS.CARD_H > maxBottomY) maxBottomY = cy + CONSTANTS.CARD_H;
        });
      }
    });

    // 6. 依據邏輯邊自動算線（零硬編碼座標）
    const renderedArrows = [];

    edges.forEach((edge) => {
      if ((edge.step || 1) > currentStep) return;

      // 疊牌匯入目標節點（收合時單線，展開時自動分出多線！）
      if (edge.fromStack && edge.to) {
        const st = stackBoxesByKey[edge.fromStack];
        const target = placedById[edge.to];
        if (!st || !target) return;
        const tx = target.x - 4;
        const tMidY = target.y + target.h / 2;

        if (!st.isExp || st.visIds.length <= 1) {
          const sx = st.cardX + st.cardW + 4;
          renderedArrows.push({
            from: [sx, st.midY],
            to: [tx, tMidY],
            style: edge.style || 'solid'
          });
        } else {
          st.visIds.forEach((cid, idx) => {
            const c = placedById[cid];
            if (!c) return;
            const sx = c.x + c.w + 2;
            const sy = c.y + c.h / 2;
            const spread = Math.min(34, (st.visIds.length - 1) * 10);
            const ty = tMidY - spread / 2 + (st.visIds.length > 1 ? (spread * idx) / (st.visIds.length - 1) : 0);
            const midX = Math.round((sx + tx) / 2);
            const isImplicit = c.type === 'cond' && (!c.letters || c.letters.length === 0);
            renderedArrows.push({
              d: `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty.toFixed(1)}, ${tx} ${ty.toFixed(1)}`,
              style: isImplicit ? 'dashed' : (edge.style || 'solid')
            });
          });
        }
        return;
      }

      const src = placedById[edge.from];
      const dst = placedById[edge.to];
      if (!src || !dst) return;

      const style = edge.style || 'solid';

      // 右側逆推箭頭（由右指向左 N-1 ◀ N-0）
      if (style === 'reverse') {
        const sx = src.x - 2;
        const sy = src.y + src.h / 2;
        const tx = dst.x + dst.w + 6;
        const ty = dst.y + dst.h / 2;
        renderedArrows.push({ from: [sx, sy], to: [tx, ty], style: 'reverse' });
        return;
      }

      // 垂直除錯箭頭（僅當展開分離時繪製）
      if (style === 'debug') {
        if (dst.y > src.y + src.h - 2) {
          renderedArrows.push({
            from: [src.x + src.w / 2, src.y + src.h + 2],
            to: [dst.x + dst.w / 2, dst.y - 2],
            style: 'debug'
          });
        }
        return;
      }

      // 一般正向左至右連線
      const sx = src.x + src.w + 2;
      const sy = edge.fromTop ? (src.y + 52) : (src.y + src.h / 2);
      const tx = dst.x - 4;
      const ty = edge.toTop ? (dst.y + 52) : (dst.y + dst.h / 2);

      if (Math.abs(sy - ty) <= 4) {
        renderedArrows.push({ from: [sx, sy], to: [tx, ty], style: style });
      } else {
        const midX = Math.round((sx + tx) / 2);
        renderedArrows.push({
          d: `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${tx} ${ty}`,
          style: style
        });
      }
    });

    const viewW = Math.max(curX - CONSTANTS.COL_GAP + CONSTANTS.STAGE_PAD_X, 740);
    const viewH = Math.max(maxBottomY + 38, 440);

    return {
      cards: placedCards,
      stackBoxes: stackBoxes,
      stackControls: stackControls,
      arrows: renderedArrows,
      viewW: viewW,
      viewH: viewH
    };
  }

  /* --------------------------------------------------------------------------
     主掛載函式：StrategyCard5.mount(config)
     -------------------------------------------------------------------------- */
  function mount(config) {
    const modeKeys = Object.keys(config.modes || {});
    const defaultMode = config.defaultMode || modeKeys[0];

    // 檢查案例是否包含任何牌面圖解，若無則自動隱藏「圖解／純文字」切換鈕
    let hasAnyVisual = false;
    modeKeys.forEach((mk) => {
      const cards = (config.modes[mk] && config.modes[mk].cards) || {};
      Object.keys(cards).forEach((cid) => {
        const c = cards[cid];
        if (c.boardKey || c.visualSvg) hasAnyVisual = true;
      });
    });

    const state = {
      activeTab: 'panel-1',
      mode: defaultMode,
      currentStep: 1,
      selectedCardId: null,
      visualMode: hasAnyVisual,
      showArrows: !!config.defaultShowArrows, // 預設 false（實體無箭頭手感）
      isExpanded: false,
      expandedStacks: {}
    };

    global.appState = state;
    if (!global.renderHooks) global.renderHooks = [];

    function renderHeroScenario() {
      const sc = config.scenario || {};
      const boardContainer = document.getElementById('hero-mini-board');
      if (boardContainer && sc.boardKey && config.boards && config.boards[sc.boardKey]) {
        boardContainer.innerHTML = renderChessBoard(config.boards[sc.boardKey], {
          cell: sc.boardCell || 40,
          showCoords: true,
          width: sc.boardWidth || 216,
          height: sc.boardHeight || 296,
          uid: 'hero-mb'
        });
      } else if (boardContainer && typeof sc.customVisualSvg === 'function') {
        boardContainer.innerHTML = sc.customVisualSvg();
      } else if (boardContainer && typeof sc.customVisualSvg === 'string') {
        boardContainer.innerHTML = sc.customVisualSvg;
      }
    }

    function renderModeButtons() {
      const wrap = document.getElementById('mode-switch-group');
      if (!wrap) return;
      if (modeKeys.length <= 1) {
        wrap.style.display = 'none';
        return;
      }
      wrap.innerHTML = modeKeys.map((mk) => {
        const label = config.modes[mk].label || mk;
        return `<button type="button" class="mode-btn${state.mode === mk ? ' is-active' : ''}" data-mode="${mk}">${label}</button>`;
      }).join('');
      wrap.querySelectorAll('.mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.mode = btn.getAttribute('data-mode');
          state.currentStep = 1;
          state.selectedCardId = null;
          render();
        });
      });
    }

    function renderTabletop() {
      const modeCfg = config.modes[state.mode];
      const maxSteps = modeCfg.maxSteps || 1;
      const layout = computeModeLayout(modeCfg, state.currentStep, state.expandedStacks);
      const svg = document.getElementById('tabletop-svg');
      if (!svg) return;

      svg.setAttribute('viewBox', `0 0 ${layout.viewW} ${layout.viewH}`);

      let zoneHtml = '';
      layout.stackBoxes.forEach((b) => {
        const isRed = b.tint === '#DF4F48';
        const fill = isRed ? 'rgba(223, 79, 72, 0.08)' : 'rgba(46, 116, 181, 0.10)';
        const stroke = isRed ? 'rgba(223, 79, 72, 0.42)' : 'rgba(46, 116, 181, 0.45)';
        zoneHtml += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="6 4"/>`;
      });

      svg.innerHTML = `
        <defs>
          <marker id="sc-arr-solid" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8"/>
          </marker>
          <marker id="sc-arr-reverse" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#E9AE58"/>
          </marker>
          <marker id="sc-arr-debug" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#DF4F48"/>
          </marker>
          <filter id="sc-stack-shadow" x="-12%" y="-12%" width="124%" height="128%">
            <feDropShadow dx="0" dy="-3" stdDeviation="4" flood-color="#000000" flood-opacity="0.42"/>
          </filter>
          <filter id="sc-peek-shadow" x="-18%" y="-18%" width="136%" height="136%">
            <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000000" flood-opacity="0.72"/>
          </filter>
        </defs>
        ${zoneHtml}
      `;

      // 輔助箭頭
      if (state.showArrows) {
        layout.arrows.forEach((arr) => {
          const el = document.createElementNS('http://www.w3.org/2000/svg', arr.d ? 'path' : 'line');
          if (arr.d) {
            el.setAttribute('d', arr.d);
            el.setAttribute('fill', 'none');
          } else {
            el.setAttribute('x1', arr.from[0]);
            el.setAttribute('y1', arr.from[1]);
            el.setAttribute('x2', arr.to[0]);
            el.setAttribute('y2', arr.to[1]);
          }
          if (arr.style === 'debug') {
            el.setAttribute('stroke', '#DF4F48');
            el.setAttribute('stroke-width', '2.8');
            el.setAttribute('stroke-dasharray', '5 4');
            el.setAttribute('marker-end', 'url(#sc-arr-debug)');
          } else if (arr.style === 'reverse') {
            el.setAttribute('stroke', '#E9AE58');
            el.setAttribute('stroke-width', '2.8');
            el.setAttribute('stroke-dasharray', '6 4');
            el.setAttribute('marker-end', 'url(#sc-arr-reverse)');
          } else {
            el.setAttribute('stroke', arr.style === 'dashed' ? '#64748B' : '#94A3B8');
            el.setAttribute('stroke-width', '2.4');
            if (arr.style === 'dashed') el.setAttribute('stroke-dasharray', '5 4');
            el.setAttribute('marker-end', 'url(#sc-arr-solid)');
          }
          svg.appendChild(el);
        });
      }

      // 選取與完整上游依賴高亮（含無字母隱性卡）
      const selCard = layout.cards.find(c => c.id === state.selectedCardId) || null;
      const highlightedIds = new Set();
      if (selCard && selCard.upstreamIds) {
        selCard.upstreamIds.forEach(uid => highlightedIds.add(uid));
      }

      // 排序：被點選的牌置頂
      const orderedCards = [...layout.cards].sort((a, b) => {
        const aSel = a.id === state.selectedCardId ? 1 : 0;
        const bSel = b.id === state.selectedCardId ? 1 : 0;
        if (aSel !== bSel) return aSel - bSel;
        return (a.zBase || 0) - (b.zBase || 0);
      });

      orderedCards.forEach((card) => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.style.cursor = 'pointer';
        const isSel = state.selectedCardId === card.id;
        const isHl = highlightedIds.has(card.id);
        const isDimmed = !!(card.excludedAtStep && state.currentStep >= card.excludedAtStep && !isSel);

        g.setAttribute('transform', `translate(${card.x}, ${card.y})`);
        if (card.type === 'integrate' || card.type === 'branch') {
          g.innerHTML = renderOperatorCardSvg(card.type, {
            size: CONSTANTS.OP_S,
            selected: isSel,
            highlighted: isHl,
            reverse: !!card.reverse
          });
        } else {
          g.innerHTML = renderMainCardSvg(card, {
            w: CONSTANTS.CARD_W,
            h: CONSTANTS.CARD_H,
            selected: isSel,
            highlighted: isHl,
            dimmed: isDimmed,
            visual: state.visualMode,
            boards: config.boards || {}
          });
        }

        g.addEventListener('click', (e) => {
          e.stopPropagation();
          state.selectedCardId = (state.selectedCardId === card.id) ? null : card.id;
          render();
        });
        svg.appendChild(g);
      });

      // 疊牌頂部獨立切換鈕
      layout.stackControls.forEach((ctrl) => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.style.cursor = 'pointer';
        g.innerHTML = `
          <rect x="${ctrl.x}" y="${ctrl.y}" width="${ctrl.w}" height="22" rx="11" fill="${ctrl.expanded ? ctrl.tint : '#262C36'}" stroke="${ctrl.tint}" stroke-width="1.3"/>
          <text x="${ctrl.x + ctrl.w / 2}" y="${ctrl.y + 14.5}" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="800">${ctrl.label}</text>
        `;
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          state.expandedStacks[ctrl.stackKey] = !state.expandedStacks[ctrl.stackKey];
          render();
        });
        svg.appendChild(g);
      });

      // 更新工具列按鈕狀態
      document.getElementById('step-counter').textContent = `步驟 ${state.currentStep} / ${maxSteps}`;
      document.getElementById('btn-prev-step').disabled = state.currentStep <= 1;
      document.getElementById('btn-next-step').disabled = state.currentStep >= maxSteps;

      const activeKeys = layout.stackControls.map(c => c.stackKey);
      const stacksBtn = document.getElementById('btn-toggle-stacks');
      if (stacksBtn) {
        if (activeKeys.length === 0) {
          stacksBtn.style.display = 'none';
        } else {
          stacksBtn.style.display = '';
          const allExp = activeKeys.every(k => !!state.expandedStacks[k]);
          stacksBtn.classList.toggle('is-toggled', allExp);
          stacksBtn.textContent = allExp ? '全部疊牌：已攤平展開' : '全部疊牌：接龍收合中';
        }
      }

      const visBtn = document.getElementById('btn-toggle-visual');
      if (visBtn) {
        if (!hasAnyVisual) {
          visBtn.style.display = 'none';
        } else {
          visBtn.style.display = '';
          visBtn.classList.toggle('is-toggled', state.visualMode);
          visBtn.textContent = state.visualMode ? '牌面：圖解棋盤' : '牌面：純文字';
          if (config.visualButtonLabels) {
            visBtn.textContent = state.visualMode ? config.visualButtonLabels.visual : config.visualButtonLabels.text;
          }
        }
      }

      const arrowBtn = document.getElementById('btn-toggle-arrows');
      if (arrowBtn) {
        arrowBtn.classList.toggle('is-toggled', state.showArrows);
        arrowBtn.textContent = state.showArrows ? '輔助箭頭：顯示中' : '輔助箭頭：已隱藏（實體手感）';
      }

      const stageEl = document.getElementById('tabletop-stage');
      const expandBtn = document.getElementById('btn-toggle-expand');
      if (stageEl && expandBtn) {
        stageEl.classList.toggle('is-expanded', state.isExpanded);
        expandBtn.textContent = state.isExpanded ? '✕ 還原視窗' : '⛶ 展開大視窗';
      }

      // 下方檢視器
      const inspectorBox = document.getElementById('card-inspector');
      if (inspectorBox) {
        if (selCard) {
          let extra = '';
          if (highlightedIds.size > 0) {
            const hlNames = layout.cards
              .filter(c => highlightedIds.has(c.id))
              .map(c => (c.letters && c.letters.length ? `${c.letters.join(',')}（${c.title}）` : c.title));
            extra = `<div style="margin-top:6px;color:#FCD34D;font-size:0.86rem;font-weight:700">★ 完整上游高亮（含無字母隱性卡）：${hlNames.join(' ＋ ')}。點擊空白處收回。</div>`;
          } else {
            extra = `<div style="margin-top:6px;color:#A1A1AA;font-size:0.82rem;font-weight:700">提示：點擊畫布空白處或再次點擊此卡即可收回原疊。</div>`;
          }
          inspectorBox.innerHTML = `
            <div class="inspector-tag">單卡檢視（已置頂抽出）</div>
            <div><strong>${selCard.title}：</strong>${selCard.note || ''}</div>
            ${extra}
          `;
        } else {
          const guide = (modeCfg.stepGuides && modeCfg.stepGuides[state.currentStep]) || '';
          inspectorBox.innerHTML = `
            <div class="inspector-tag">步驟 ${state.currentStep} 導覽</div>
            <div>${guide}</div>
          `;
        }
      }
    }

    function renderPrinciples() {
      const container = document.getElementById('principles-container');
      if (!container || !config.principles) return;
      container.innerHTML = config.principles.map(p => `
        <div style="margin-bottom:18px">
          <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:6px;color:var(--sc-indigo)">${p.heading}</h3>
          <p style="font-size:0.93rem;color:var(--text-muted)">${p.body}</p>
        </div>
      `).join('');
    }

    function renderQuiz() {
      const quizEl = document.getElementById('sc-quiz-card');
      if (!quizEl) return;
      if (!config.quiz) {
        quizEl.style.display = 'none';
        return;
      }
      const q = config.quiz;
      quizEl.innerHTML = `
        <div style="font-size:0.84rem;font-weight:800;color:var(--sc-debug);margin-bottom:6px">${q.badge || '結尾防呆小測驗｜把紅卡指令帶回實戰'}</div>
        <h2 style="font-size:1.12rem;font-weight:800;margin-bottom:8px">${q.question}</h2>
        <p style="font-size:0.95rem;color:var(--text-muted)">${q.prompt}</p>
        <div class="quiz-options">
          ${q.options.map((opt, idx) => `
            <button type="button" class="quiz-opt-btn" data-idx="${idx}">${opt.text}</button>
          `).join('')}
        </div>
        <div id="quiz-feedback" class="quiz-feedback"></div>
      `;
      quizEl.querySelectorAll('.quiz-opt-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-idx'), 10);
          const opt = q.options[idx];
          const fb = document.getElementById('quiz-feedback');
          quizEl.querySelectorAll('.quiz-opt-btn').forEach(b => b.classList.remove('is-correct', 'is-wrong'));
          if (opt.correct) {
            btn.classList.add('is-correct');
            fb.className = 'quiz-feedback is-show is-ok';
            fb.textContent = opt.feedback || q.correctFeedback || '答對了！';
          } else {
            btn.classList.add('is-wrong');
            fb.className = 'quiz-feedback is-show is-no';
            fb.textContent = opt.feedback || q.wrongFeedback || '再回頭看看紅色除錯卡的防呆指令喔！';
          }
        });
      });
    }

    function renderRelatedBridge() {
      const container = document.getElementById('sc-related-bridge');
      if (!container) return;
      const links = config.relatedLinks || DEFAULT_RELATED_LINKS;
      container.innerHTML = `
        <div class="related-bridge-head">
          <div class="related-bridge-title">想了解這套工具背後的教學思維？</div>
          <div class="related-bridge-sub">工具 × 理念雙向延伸</div>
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

    function render() {
      renderModeButtons();
      renderTabletop();
      renderPrinciples();

      (global.renderHooks || []).forEach((fn) => {
        try { fn(state); } catch (e) { console.error(e); }
      });
    }

    // 綁定互動事件
    function bindEvents() {
      const svg = document.getElementById('tabletop-svg');
      if (svg) {
        svg.addEventListener('click', () => {
          if (state.selectedCardId !== null) {
            state.selectedCardId = null;
            render();
          }
        });
      }

      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-tab');
          state.activeTab = target;
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b === btn));
          document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('is-active', p.id === target));
        });
      });

      const prevBtn = document.getElementById('btn-prev-step');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          state.currentStep = Math.max(1, state.currentStep - 1);
          state.selectedCardId = null;
          render();
        });
      }

      const nextBtn = document.getElementById('btn-next-step');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          const maxS = config.modes[state.mode].maxSteps || 1;
          state.currentStep = Math.min(maxS, state.currentStep + 1);
          state.selectedCardId = null;
          render();
        });
      }

      const allBtn = document.getElementById('btn-show-all');
      if (allBtn) {
        allBtn.addEventListener('click', () => {
          state.currentStep = config.modes[state.mode].maxSteps || 1;
          state.selectedCardId = null;
          render();
        });
      }

      const stacksBtn = document.getElementById('btn-toggle-stacks');
      if (stacksBtn) {
        stacksBtn.addEventListener('click', () => {
          const modeCfg = config.modes[state.mode];
          const layout = computeModeLayout(modeCfg, state.currentStep, state.expandedStacks);
          const keys = layout.stackControls.map(c => c.stackKey);
          const allExp = keys.length > 0 && keys.every(k => !!state.expandedStacks[k]);
          keys.forEach(k => { state.expandedStacks[k] = !allExp; });
          render();
        });
      }

      const visBtn = document.getElementById('btn-toggle-visual');
      if (visBtn) {
        visBtn.addEventListener('click', () => {
          state.visualMode = !state.visualMode;
          render();
        });
      }

      const arrowBtn = document.getElementById('btn-toggle-arrows');
      if (arrowBtn) {
        arrowBtn.addEventListener('click', () => {
          state.showArrows = !state.showArrows;
          render();
        });
      }

      const expandBtn = document.getElementById('btn-toggle-expand');
      if (expandBtn) {
        expandBtn.addEventListener('click', () => {
          state.isExpanded = !state.isExpanded;
          render();
        });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && state.isExpanded) {
          state.isExpanded = false;
          render();
        }
      });
    }

    renderHeroScenario();
    renderQuiz();
    renderRelatedBridge();
    bindEvents();
    render();
  }

  global.StrategyCard5 = {
    version: '5.0.0',
    mount: mount,
    renderChessBoard: renderChessBoard,
    DEFAULT_RELATED_LINKS: DEFAULT_RELATED_LINKS
  };
})(window);
