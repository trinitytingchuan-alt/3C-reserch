/* ============================================================
   NEW IDEA · 二级界面共享渲染器 (secondary.js) v1.0
   ------------------------------------------------------------
   职责: 从 window.DATA 读取数据, 为 window.__ID/__TYPE 渲染完整二级页
   (PRD 需求文档 或 GTM 商业落地策略), 保持现有二级页骨架结构。
   数据驱动: 内容全部来自 DATA.prds / DATA.gtmDetail, 无任何写死公司数据。
   模板复用: 改本文件(或 secondary.css) 一处, 全部二级页生效。
   用法: <body> 含 <div id="doc"> + 内联 window.DATA + window.__ID/__TYPE,
         然后调用 renderSecondary()。
   ============================================================ */
(function () {
  var DATA = window.DATA || {};
  var ID = window.__ID || 'ID-002';
  var TYPE = window.__TYPE || 'prd';

  // ---- 工具 ----
  // scores 兼容两种形态：数组（{ideaId,...} 键控，xiaomi）与对象（scores[id]，rayneo 旧基线）
  function findScore(id) {
    if (Array.isArray(DATA.scores)) {
      return DATA.scores.find(function (x) { return x.ideaId === id || x.id === id; });
    }
    return (DATA.scores && DATA.scores[id]) || null;
  }
  function scoreOf(id) {
    var sc = findScore(id);
    if (!sc) {
      var bl = (DATA.backlog || []).find(function (b) { return b.id === id; });
      return bl && bl.score;
    }
    if (sc.finalScore !== undefined) return sc.finalScore;
    if (sc.final !== undefined) return sc.final;
    if (sc.total !== undefined) return sc.total;
    return null;
  }
  function evCount(id) {
    var fe = DATA.funcEvidence && DATA.funcEvidence[id];
    return fe ? fe.length : 0;
  }
  var EVID = (DATA.evidence || []).map(function (e) { return e; });

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---- 渲染评分摘要 ----
  function renderScores(id) {
    var sc = findScore(id) || {};
    var dims = sc.dims || [];
    if (!dims.length) return '';
    var rows = dims.map(function (d) {
      var pct = Math.min(100, Math.max(4, Math.round(d.s || 0)));
      return '<div class="score-row"><div class="sr-dim">' + esc(d.n) +
        '</div><div class="sr-bar"><i data-w="' + pct + '"></i></div>' +
        '<div class="sr-val">' + (d.s || 0) + '</div></div>';
    }).join('');
    return '<div class="score-panel"><div class="score-head">10 维 × 四专家加权</div>' + rows + '</div>';
  }

  // ---- 专家 → 评分维度映射（10 个维度名在 5 份需求中一致）----
  var EXPERT_DIMS = {
    '市场专家': ['市场化', '商业化', '规模潜力'],
    '用户专家': ['用户需求', '数据支撑'],
    '硬件专家': ['技术可行', '竞争壁垒', '落地可行'],
    '产品专家': ['战略契合', '趋势顺应']
  };

  // ---- 渲染专家评分说明（各专家对应打分领域 + 为何打该分）----
  function renderExperts(id) {
    var sc = findScore(id) || {};
    var dims = sc.dims || [];
    if (!dims.length) return '';
    var byName = {};
    dims.forEach(function (d) { byName[d.n] = d; });
    var cards = Object.keys(EXPERT_DIMS).map(function (role) {
      var items = (EXPERT_DIMS[role] || []).map(function (nm) {
        var d = byName[nm];
        if (!d) return '';
        return '<div class="ep-dim"><div class="ep-dim-h"><span class="ep-dim-n">' + esc(d.n) +
          '</span><span class="ep-dim-s">' + esc(d.s) + ' 分</span></div>' +
          '<div class="ep-dim-why">' + esc(d.why || '') + '</div></div>';
      }).join('');
      return '<div class="ep-card"><div class="ep-role">' + esc(role) + '</div><div class="ep-dims">' + items + '</div></div>';
    }).join('');
    return '<div class="expert-panel"><div class="ep-head">专家评分说明 · 各维度打分依据</div>' +
      '<div class="ep-grid">' + cards + '</div></div>';
  }

  // ===================== lv1/lv2 层级标题工具 =====================
  function strip0(s){ return String(s).replace(/^0+(?=\d)/,''); }
  function lv1H(g){ return '<div class="lv1" id="'+g.id+'"><div class="lv1-no">'+strip0(g.n)+'</div><div class="lv1-body"><div class="lv1-t">'+esc(g.t)+'</div><div class="lv1-d">'+esc(g.d)+'</div></div></div>'; }
  function lv2H(no,t,en){ return '<h3 class="lv2"><span class="lv2-no">'+esc(strip0(no))+'</span>'+esc(t)+(en?'<span class="ps-en">'+en+'</span>':'')+'</h3>'; }

  // ===================== PRD 需求文档 (完整 14 节) =====================
  function renderPrd() {
    var d = (DATA.top5 || []).find(function (x) { return x.id === ID; }) || {};
    var p = DATA.prds && DATA.prds[ID];
    if (!p) { document.getElementById('doc').innerHTML = '<p>该功能暂无完整需求文档</p>'; return; }
    var back = (DATA.backlog || []).find(function (b) { return b.id === ID; }) || {};
    var sc = findScore(ID) || {};
    var idea = (Array.isArray(DATA.ideas) ? DATA.ideas.find(function (x) { return x.id === ID; }) : (DATA.ideas && DATA.ideas[ID])) || {};
    // 补全缺失字段
    if (!p.scenarios && !p.metrics && !p.differentiation) {
      p.scenarios = (p.painPoints || []).map(function (pp) { return [d.scene || '使用场景', pp]; });
      p.differentiation = idea.differentiation || (p.solution && p.solution[0]) || '';
      p.competitorSignal = p.competitorSignal || idea.competitorSignal || '';
      p.trendSignal = p.trendSignal || idea.trendSignal || '';
      p.metrics = idea.tamEstimate ? [['市场体量', idea.tamEstimate]] : [];
      p.risks = (p.risks || []).map(function (r) {
        return typeof r === 'string' ? [r, '—', '—', r, '持续跟踪竞品动态与用户反馈，控制节奏'] : r;
      });
      p.tam = p.tam || idea.tamEstimate || '';
      p.plan = p.plan || [];
    }
    // 确保可选字段有默认空值
    p.logicChain = p.logicChain || [];
    p.valueChain = p.valueChain || [];
    p.assumptions = p.assumptions || [];
    p.constraints = p.constraints || [];
    p.effort = p.effort || [];
    p.competitors = p.competitors || [];
    p.legal = p.legal || [];
    p.acceptance = p.acceptance || [];

    var list = function (arr) {
      return '<ul class="prd-list">' + (arr || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    };
    var met = (p.metrics || []).map(function (m) {
      var w = Math.min(100, Math.round((parseFloat(String(m[1]).replace(/[^0-9.]/g, '')) || 0) * 10));
      return '<div class="m-cell"><b>' + esc(m[0]) + '</b><span>' + esc(m[1]) + '</span><div class="m-bar"><i data-w="' + w + '"></i></div></div>';
    }).join('');
    var riskRows = (p.risks || []).map(function (r) {
      return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td></tr>';
    }).join('');
    var fe = (DATA.funcEvidence && DATA.funcEvidence[ID]) || [];
    var evChips = fe.map(function (eid) {
      return '<a class="ev-chip" href="#evidence" onclick="return false;">' + esc(eid) + '</a>';
    }).join('');
    var hasLC = p.logicChain.length > 0;
    var hasVC = p.valueChain.length > 0;
    var hasAssumptions = p.assumptions.length > 0;
    var hasEffort = p.effort.length > 0;
    var hasCompetitors = p.competitors.length > 0;
    var hasLegal = p.legal.length > 0;
    var hasAcceptance = p.acceptance && (Array.isArray(p.acceptance) ? p.acceptance.length > 0 : Object.keys(p.acceptance).length > 0);

    // ── 03b 传导路径与价值链 ──
    var sec03b = '';
    if (hasLC || hasVC) {
      sec03b = '<div class="prd-sec lv2-sec" id="ps-03b">' + lv2H('3.2','传导路径与价值链','Logic & Value Chain');
      if (hasLC) {
        sec03b += '<div class="chain-sec"><div class="chain-h">业务逻辑 · 触发 → 处理 → 边界 / 兜底</div><div class="chain-flow">';
        p.logicChain.forEach(function (node, i) {
          if (i > 0) sec03b += '<div class="chain-arrow">→</div>';
          sec03b += '<div class="chain-node"><span class="cn-no">' + String(i + 1).padStart(2, '0') + '</span><span class="cn-t">' + esc(node) + '</span></div>';
        });
        sec03b += '</div></div>';
      }
      if (hasVC) {
        // 解析 valueChain 条目为 PAIN→SOLN→USER→BIZ 四列矩阵
        var painItems = [], solnItems = [], userItems = [], bizItems = [];
        p.valueChain.forEach(function (vc) {
          var parts = vc.split('→').map(function (s) { return s.trim(); });
          if (parts.length >= 4) {
            painItems.push(parts[0]); solnItems.push(parts[1]); userItems.push(parts[2]); bizItems.push(parts[3]);
          } else if (parts.length >= 2) {
            painItems.push(parts[0]); solnItems.push(parts.slice(1).join(' → '));
          } else {
            painItems.push(vc);
          }
        });
        var vmCol = function (letter, label, items) {
          var html = '<div class="vm-col"><div class="vm-h"><span class="vm-i">' + letter + '</span><span class="vm-l">' + label + '</span></div><div class="vm-list">';
          items.forEach(function (item) {
            // 尝试拆分 bold 标题和描述
            var bm = item.match(/^(.+?)（(.+?)）$/);
            if (bm) {
              html += '<div class="vm-item"><b>' + esc(bm[1]) + '</b>' + esc(bm[2]) + '</div>';
            } else {
              html += '<div class="vm-item">' + esc(item) + '</div>';
            }
          });
          html += '</div>';
          if (letter !== 'B') html += '<div class="vm-arrow">→</div>';
          html += '</div>';
          return html;
        };
        sec03b += '<div class="chain-sec"><div class="chain-h">价值传导 · PAIN → SOLN → USER → BIZ</div>';
        sec03b += '<div class="val-matrix">';
        sec03b += vmCol('P', 'PAIN · 痛点', painItems);
        sec03b += vmCol('S', 'SOLN · 方案', solnItems);
        sec03b += vmCol('U', 'USER · 用户价值', userItems);
        sec03b += vmCol('B', 'BIZ · 商业价值', bizItems);
        sec03b += '</div></div>';
      }
      sec03b += '</div>';
    }

    // ── 08 评分摘要 (增强版) ──
    var scoreVal = scoreOf(ID) || sc.final || back.score || '—';
    var sec08 = '<div class="prd-sec lv2-sec" id="ps-08">' + lv2H('1.3','评分摘要','Decision Summary') +
      '<div class="sd-wrap"><div class="sd-summary">' +
      '<div class="sd-sum-main"><div class="sd-sum-n">' + esc(String(scoreVal)) + '</div><div class="sd-sum-k">综合分 / 100</div></div>' +
      '<div class="sd-sum-txt">由 10 维度（市场化→趋势顺应）× 四专家（产品/市场/用户/硬件）加权聚合。综合分 ≥ 90 方进入 <b>TOP5</b>，立项依据见下。</div>' +
      '</div></div>' +
      renderScores(ID) +
      renderExperts(ID) +
      '<div class="prd-note">综合评分 ' + esc(String(scoreVal)) + '/100 · 达 TOP5 决策门槛，立项依据见 09 支撑证据。</div></div>';

    // ── 10 假设与约束 ──
    var sec10 = '';
    if (hasAssumptions) {
      sec10 = '<div class="prd-sec lv2-sec" id="ps-10">' + lv2H('1.4','假设与约束','Assumptions & Constraints');
      sec10 += '<div class="db-callout"><div class="db-cl-k">BUSINESS ASSUMPTIONS · 业务假设</div>';
      sec10 += '<div class="db-cl-t">本方案基于以下核心业务假设，任何一条被推翻都需重新评估。</div>';
      sec10 += '<div class="db-cl-list">';
      p.assumptions.forEach(function (a, i) {
        var id = a.id || ('A-' + String(i + 1).padStart(2, '0'));
        var txt = a.text || a[0] || a;
        sec10 += '<div class="db-cl-i"><b>' + esc(id) + '</b><span>' + esc(typeof txt === 'string' ? txt : JSON.stringify(txt)) + '</span></div>';
      });
      sec10 += '</div></div>';
      if (p.constraints && p.constraints.length) {
        sec10 += '<div class="db-callout" style="background:rgba(255,159,10,.06);border-left-color:#FF9F0A;margin-top:14px">';
        sec10 += '<div class="db-cl-k" style="color:#B66E00">TECH CONSTRAINTS · 技术约束</div>';
        sec10 += '<div class="db-cl-t">硬件/算法/供应链层面的硬约束，决定方案可行性的天花板。</div>';
        sec10 += '<div class="db-cl-list">';
        p.constraints.forEach(function (c, i) {
          var id = c.id || ('T-' + String(i + 1).padStart(2, '0'));
          var txt = c.text || c[0] || c;
          sec10 += '<div class="db-cl-i"><b>' + esc(id) + '</b><span>' + esc(typeof txt === 'string' ? txt : JSON.stringify(txt)) + '</span></div>';
        });
        sec10 += '</div></div>';
      }
      sec10 += '</div>';
    }

    // ── 11 工时与人力 ──
    var sec11 = '';
    if (hasEffort) {
      sec11 = '<div class="prd-sec lv2-sec" id="ps-11">' + lv2H('11.2','工时与人力','Effort & Team');
      var totalEffort = 0;
      p.effort.forEach(function (e) { totalEffort += (parseInt(e.effort || e[1]) || 0); });
      sec11 += '<p class="prd-p">从立项到沉淀期，总投入估算约 <b>' + totalEffort + ' 人天</b>。</p>';
      sec11 += '<div class="db-table"><table><thead><tr><th>模块</th><th>工时 (人天)</th><th>关键角色</th><th>里程碑</th></tr></thead><tbody>';
      p.effort.forEach(function (e) {
        var mod = e.module || e[0] || '', eff = e.effort || e[1] || '', role = e.role || e[2] || '', milestone = e.milestone || e[3] || '';
        sec11 += '<tr><td class="db-mod">' + esc(mod) + '</td><td class="db-num">' + esc(String(eff)) + '</td><td class="db-role">' + esc(role) + '</td><td>' + esc(milestone) + '</td></tr>';
      });
      sec11 += '<tr><td class="db-mod" style="background:var(--signal-dim)"><b>合计 (关键路径)</b></td><td class="db-num" style="background:var(--signal-dim)"><b class="db-tot">' + totalEffort + '</b></td><td class="db-role" style="background:var(--signal-dim)">核心团队协作</td><td><b>按里程碑交付</b></td></tr>';
      sec11 += '</tbody></table></div></div>';
    }

    // ── 12 竞品对照 ──
    var sec12 = '';
    if (hasCompetitors) {
      sec12 = '<div class="prd-sec lv2-sec" id="ps-12">' + lv2H('3.2','竞品对照','Competitive Landscape');
      // 提取竞品名
      var compNames = ['本品'];
      var compKeys = [];
      if (p.competitors[0] && p.competitors[0].scores) {
        // competitors: [{dimension, scores: {self, comp1, comp2, ...}}]
        compKeys = Object.keys(p.competitors[0].scores || {}).filter(function (k) { return k !== 'self'; });
        compNames = ['本品'].concat(compKeys);
      }
      var cols = compNames.length;
      sec12 += '<div class="db-comparison"><div class="db-cmp-h"><div class="db-cmp-k">维度</div>';
      compNames.forEach(function (n) {
        var cls = n === '本品' ? 'db-cmp-col self' : 'db-cmp-col';
        sec12 += '<div class="' + cls + '">' + esc(n) + '</div>';
      });
      sec12 += '</div>';
      p.competitors.forEach(function (row) {
        sec12 += '<div class="db-cmp-row"><div class="db-cmp-d">' + esc(row.dimension || row[0] || '') + '</div>';
        var scores = row.scores || {};
        sec12 += '<div class="db-cmp-cell self"><b>' + esc(String(scores.self || row[1] || '')) + '</b></div>';
        compKeys.forEach(function (k) {
          sec12 += '<div class="db-cmp-cell"><b>' + esc(String(scores[k] || '')) + '</b></div>';
        });
        sec12 += '</div>';
      });
      sec12 += '</div></div>';
    }

    // ── 13 法律合规 ──
    var sec13 = '';
    if (hasLegal) {
      sec13 = '<div class="prd-sec lv2-sec" id="ps-13">' + lv2H('10.2','法律合规','Legal & Compliance');
      sec13 += '<p class="prd-p">本方案涉及 ' + p.legal.length + ' 大合规重点，任一遗漏均可能触发召回或区域禁售。</p>';
      sec13 += '<div class="db-list">';
      p.legal.forEach(function (l) {
        var lid = l.id || '', ltitle = l.title || l[0] || '', ldesc = l.desc || l[1] || '', lresp = l.responsible || l[2] || '';
        sec13 += '<div class="db-li"><div class="db-li-k">' + esc(lid) + '</div><div class="db-li-t">' + esc(ltitle) + '</div>';
        sec13 += '<div class="db-li-d">' + esc(ldesc) + '</div>';
        if (lresp) sec13 += '<div class="db-li-r"><b>负责</b>' + esc(lresp) + '</div>';
        sec13 += '</div>';
      });
      sec13 += '</div></div>';
    }

    // ── 14 验收标准 ──
    var sec14 = '';
    if (hasAcceptance) {
      sec14 = '<div class="prd-sec lv2-sec" id="ps-14">' + lv2H('12.2','验收标准','Definition of Done');
      sec14 += '<p class="prd-p">本方案 ' + Object.keys(p.acceptance).length + ' 类验收标准，全部满足方可进入首发期。</p>';
      sec14 += '<div class="db-checklist">';
      Object.keys(p.acceptance).forEach(function (cat) {
        var items = p.acceptance[cat];
        sec14 += '<div class="db-cl"><div class="db-cl-h"><span class="db-cl-h-n">' + esc(cat.charAt(0).toUpperCase()) + '</span>' + esc(cat) + '</div>';
        (Array.isArray(items) ? items : []).forEach(function (item) {
          var iid = item.id || '', itxt = item.text || item[0] || item;
          sec14 += '<div class="db-cl-i">' + (iid ? '<b>' + esc(iid) + '</b>' : '') + esc(typeof itxt === 'string' ? itxt : JSON.stringify(itxt)) + '</div>';
        });
        sec14 += '</div>';
      });
      sec14 += '</div></div>';
    }

    // ── 12 章 PRD 框架：章节构件 ──
    function kv(k,v){ return v ? '<div class="kv"><span class="kv-k">'+esc(k)+'</span><span class="kv-v">'+esc(v)+'</span></div>' : ''; }
    function blk(t, arr){ return (arr&&arr.length) ? '<div class="blk"><div class="blk-h">'+esc(t)+'</div><ul class="prd-list">'+arr.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>' : ''; }
    function blocks(key){ return (p[key]||[]).map(function(b){ return '<div class="blk"><div class="blk-h">'+esc(b.sub||'')+'</div><ul class="prd-list">'+(b.items||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>'; }).join(''); }
    function frRow(k,v){ return v ? '<div class="fr-r"><span class="fr-k">'+esc(k)+'</span><span class="fr-v">'+esc(v)+'</span></div>' : ''; }
    function frCards(filter){ return (p.frList||[]).filter(function(f){ return (f.priority||'P0')===filter; }).map(function(f){
      return '<div class="fr-card"><div class="fr-h"><span class="fr-id">'+esc(f.id||'')+'</span>'+
        '<span class="fr-pri pri-'+esc((f.priority||'P0').toLowerCase())+'">'+esc(f.priority||'')+'</span>'+
        '<span class="fr-src">'+esc(f.source||'')+'</span></div>'+
        '<div class="fr-desc">'+esc(f.desc||'')+'</div>'+
        '<div class="fr-grid">'+frRow('目标用户',f.users)+frRow('使用场景',f.scene)+frRow('前置条件',f.precond)+
        frRow('功能逻辑',f.logic)+frRow('交互流程',f.interaction)+frRow('异常处理',f.exception)+frRow('验收标准',f.acceptance)+'</div></div>';
    }).join(''); }
    function sec01c(){ return '<div class="prd-sec lv2-sec" id="ps-01c">'+lv2H('1.2','需求摘要','Requirement Summary')+'<div class="prd-prose"><p class="prd-p">'+esc(p.summary||'')+'</p></div></div>'; }
    function sec02a(){ var o=p.positioning||{}; return '<div class="prd-sec lv2-sec" id="ps-02a">'+lv2H('2.1','产品定位','Positioning')+'<div class="kv-grid">'+
      kv('产品品类',o.category)+kv('目标市场',o.market)+kv('产品定位',o.positioning)+kv('价值主张',o.valueProp)+'</div></div>'; }
    function sec02b(){ var o=p.scope||{}; return '<div class="prd-sec lv2-sec" id="ps-02b">'+lv2H('2.3','产品范围与边界','Scope & Boundary')+
      '<div class="scope-wrap"><div class="scope-col in"><div class="scope-h">本期包含</div><ul class="prd-list">'+(o.in||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>'+
      '<div class="scope-col out"><div class="scope-h">本期不包含</div><ul class="prd-list">'+(o.out||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div></div></div>'; }
    function sec03a(){ return '<div class="prd-sec lv2-sec" id="ps-03a">'+lv2H('3.1','市场背景','Market Context')+'<div class="kv-grid">'+kv('市场趋势',p.trendSignal||'')+kv('竞品信号',p.competitorSignal||'')+'</div></div>'; }
    function sec03c(){ return '<div class="prd-sec lv2-sec" id="ps-03c">'+lv2H('3.3','竞品差异与机会','Differentiation & Opportunity')+
      '<div class="prd-prose"><p class="prd-p">'+esc(p.differentiation||'')+'</p></div>'+
      (p.competitorSignal?'<div class="prd-note">'+esc(p.competitorSignal)+'</div>':'')+'</div>'; }
    function sec04b(){ return '<div class="prd-sec lv2-sec" id="ps-04b">'+lv2H('4.2','架构与使用流程','Architecture & Flow')+
      '<div class="arch-flow"><div class="arch-node"><span>01</span><b>眼镜端</b><em>采集 / 预览</em></div><i>→</i><div class="arch-node"><span>02</span><b>手机 App</b><em>中转与控制</em></div><i>→</i><div class="arch-node"><span>03</span><b>云端</b><em>大模型推理 / 存储</em></div></div>'+
      '<div class="arch-note">端侧保留轻量模型兜底；链路时延与失败重试策略明确。</div>'+
      (hasLC?'<div class="blk"><div class="blk-h">端到端使用流程（触发 → 处理 → 兜底）</div><div class="chain-flow">'+p.logicChain.map(function(n,i){return (i?'<div class="chain-arrow">→</div>':'')+'<div class="chain-node"><span class="cn-no">'+String(i+1).padStart(2,'0')+'</span><span class="cn-t">'+esc(n)+'</span></div>';}).join('')+'</div></div>':'')+'</div>'; }
    function sec05b(){ return '<div class="prd-sec lv2-sec" id="ps-05b">'+lv2H('5.2','用户旅程','User Journey')+
      '<div class="jn-flow">'+(p.journey||[]).map(function(s,i){return (i?'<span class="jn-arrow">→</span>':'')+'<span class="jn-node">'+esc(s)+'</span>';}).join('')+'</div></div>'; }
    function sec06a(){ return '<div class="prd-sec lv2-sec" id="ps-06a">'+lv2H('6.1','核心功能（P0）','Core Functions')+'<div class="fr-list-wrap">'+frCards('P0')+'</div></div>'; }
    function sec06b(){ return '<div class="prd-sec lv2-sec" id="ps-06b">'+lv2H('6.2','辅助功能（P1 / P2）','Auxiliary Functions')+'<div class="fr-list-wrap">'+frCards('P1')+frCards('P2')+'</div></div>'; }
    function sec07(){ return '<div class="prd-sec lv2-sec" id="ps-07hw">'+blocks('hardware')+'</div>'; }
    function sec08b(){ var rows=(p.specs||[]).map(function(s){return '<tr><td>'+esc(s.item||'')+'</td><td class="sp-t">'+esc(s.target||'')+'</td><td class="sp-b">'+esc(s.basis||'')+'</td></tr>';}).join('');
      return '<div class="prd-sec lv2-sec" id="ps-08b">'+
      '<table class="prd-table spec-table"><thead><tr><th>规格指标</th><th>目标值</th><th>依据 / 状态</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      (met?'<div class="prd-note">业务成功指标见 04.3：'+met+'</div>':'')+'</div>'; }
    function sec09(){ return '<div class="prd-sec lv2-sec" id="ps-09d">'+blocks('design')+'</div>'; }
    function sec10b(){ var o=p.commercial||{}; return '<div class="prd-sec lv2-sec" id="ps-10b">'+lv2H('10.1','成本与定价','Cost & Pricing')+
      '<div class="kv-grid">'+kv('目标成本',o.cost)+kv('产品定价',o.pricing)+'</div>'+
      blk('供应链约束',o.supply)+blk('资源约束',o.resource)+'</div>'; }
    function sec11d(){ var o=p.delivery||{}; return '<div class="prd-sec lv2-sec" id="ps-11d">'+lv2H('11.1','计划与交付','Plan & Delivery')+
      blk('产品开发阶段',o.phases)+blk('研发里程碑',o.milestones)+blk('团队协作',o.team)+blk('版本规划',o.versions)+blk('交付物',o.deliverables)+'</div>'; }

    // ── lv1 分组定义 (12 章 PRD 框架) ──
    var G = [
      { n:'01', t:'执行摘要', d:'背景目标、需求摘要、评分摘要、假设与约束', id:'sec-01', s:[
        {n:'01.1',l:'背景与目标',a:'ps-01',v:true,c:
          '<div class="prd-sec lv2-sec" id="ps-01">' + lv2H('1.1','背景与目标','Background & Objectives') +
          '<div class="prd-prose">' + list(p.background) + '</div>' +
          '<div class="sig-grid">' +
          '<div class="sig-card"><div class="sig-h">竞品信号 · Competitor</div><div class="sig-b">' + esc(p.competitorSignal || '') + '</div></div>' +
          '<div class="sig-card"><div class="sig-h">趋势信号 · Trend</div><div class="sig-b">' + esc(p.trendSignal || '') + '</div></div>' +
          '</div>' +
          (p.tam ? '<div class="prd-pull">目标：在现有硬件与生态基础上补齐该能力，把体验缺口转为差异化卖点。</div>' : '') +
          '</div>'
        },
        {n:'01.2',l:'需求摘要',a:'ps-01c',v:!!p.summary,c: sec01c()},
        {n:'01.3',l:'评分摘要',a:'ps-08',v:true,c:sec08},
        {n:'01.4',l:'假设与约束',a:'ps-10',v:hasAssumptions,c:sec10}]},
      { n:'02', t:'产品定位与目标', d:'产品定位、目标用户、范围边界', id:'sec-02', s:[
        {n:'02.1',l:'产品定位',a:'ps-02a',v:!!p.positioning,c:sec02a()},
        {n:'02.2',l:'目标用户',a:'ps-02',v:true,c:
          '<div class="prd-sec lv2-sec" id="ps-02">' + lv2H('2.2','目标用户','Target Users') + list(p.users) + '</div>'},
        {n:'02.3',l:'产品范围与边界',a:'ps-02b',v:!!p.scope,c:sec02b()}]},
      { n:'03', t:'市场与竞品分析', d:'市场背景、竞品对照、差异与机会', id:'sec-03', s:[
        {n:'03.1',l:'市场背景',a:'ps-03a',v:!!(p.trendSignal||p.competitorSignal),c:sec03a()},
        {n:'03.2',l:'竞品对照',a:'ps-12',v:hasCompetitors,c:sec12},
        {n:'03.3',l:'竞品差异与机会',a:'ps-03c',v:!!(p.differentiation||p.competitorSignal),c:sec03c()}]},
      { n:'04', t:'产品整体方案', d:'方案概述、架构与流程、成功指标', id:'sec-04', s:[
        {n:'04.1',l:'方案概述',a:'ps-04',v:true,c:
          '<div class="prd-sec lv2-sec" id="ps-04">' + lv2H('4.1','方案概述','Solution') +
          '<div class="prd-prose">' + list(p.solution) + '</div>' +
          '<div class="prd-pull">差异化内核：' + esc(p.differentiation || '') + '</div>' +
          '<div class="prd-note">TAM 估算：' + esc(p.tam || '') + '</div></div>'},
        {n:'04.2',l:'架构与使用流程',a:'ps-04b',v:true,c:sec04b()},
        {n:'04.3',l:'成功指标',a:'ps-05',v:!!met,c: met ? '<div class="prd-sec lv2-sec" id="ps-05">' + lv2H('4.3','成功指标','Metrics') + '<div class="metric">' + met + '</div></div>' : ''}]},
      { n:'05', t:'用户场景与需求分析', d:'核心场景、用户旅程', id:'sec-05', s:[
        {n:'05.1',l:'核心使用场景',a:'ps-03',v:true,c:
          '<div class="prd-sec lv2-sec" id="ps-03">' + lv2H('5.1','核心使用场景','User Scenarios') +
          '<div class="scn-grid">' +
          '<div class="scn-card"><div class="scn-no">SCENE</div><div class="scn-t">使用场景</div><div class="scn-d">' + esc(d.scene || '') + '</div></div>' +
          '<div class="scn-card"><div class="scn-no">PAIN</div><div class="scn-t">核心痛点</div><div class="scn-d">' + esc(d.pain || '') + '</div></div>' +
          '<div class="scn-card"><div class="scn-no">ROOT</div><div class="scn-t">根因定位</div><div class="scn-d">' + esc(d.root || '') + '</div></div>' +
          '<div class="scn-card"><div class="scn-no">EDGE</div><div class="scn-t">差异化内核</div><div class="scn-d">' + esc(p.differentiation || '') + '</div></div>' +
          '</div></div>'},
        {n:'05.2',l:'用户旅程',a:'ps-05b',v:!!p.journey,c:sec05b()}]},
      { n:'06', t:'功能需求设计', d:'核心功能、辅助功能（FR 卡片）', id:'sec-06', s:[
        {n:'06.1',l:'核心功能（P0）',a:'ps-06a',v:true,c:sec06a()},
        {n:'06.2',l:'辅助功能（P1 / P2）',a:'ps-06b',v:true,c:sec06b()}]},
      { n:'07', t:'硬件与系统需求', d:'硬件、结构、软件、APP、算法、协同', id:'sec-07', s:[
        {n:'07.1',l:'硬件与系统需求',a:'ps-07hw',v:!!p.hardware,c:sec07()}]},
      { n:'08', t:'产品性能与技术规格', d:'核心性能、功耗、尺寸、兼容、可靠性', id:'sec-08', s:[
        {n:'08.1',l:'性能与技术规格',a:'ps-08b',v:!!p.specs,c:sec08b()}]},
      { n:'09', t:'设计与体验要求', d:'工业、交互、人机、包装、约束', id:'sec-09', s:[
        {n:'09.1',l:'设计与体验要求',a:'ps-09d',v:!!p.design,c:sec09()}]},
      { n:'10', t:'商业与产品约束', d:'成本、定价、供应链、合规', id:'sec-10', s:[
        {n:'10.1',l:'成本与定价',a:'ps-10b',v:!!p.commercial,c:sec10b()},
        {n:'10.2',l:'法律合规',a:'ps-13',v:hasLegal,c:sec13}]},
      { n:'11', t:'项目计划与交付', d:'阶段、里程碑、团队、版本、交付物', id:'sec-11', s:[
        {n:'11.1',l:'计划与交付',a:'ps-11d',v:!!p.delivery,c:sec11d()},
        {n:'11.2',l:'工时与人力',a:'ps-11',v:hasEffort,c:sec11}]},
      { n:'12', t:'验收标准与风险管理', d:'风险登记、验收标准', id:'sec-12', s:[
        {n:'12.1',l:'风险登记',a:'ps-06',v:true,c:
          '<div class="prd-sec lv2-sec" id="ps-06">' + lv2H('12.1','风险登记','Risk Register') +
          '<table class="prd-table"><thead><tr><th>风险</th><th>概率</th><th>影响</th><th>说明</th><th>对策</th></tr></thead><tbody>' + riskRows + '</tbody></table></div>'},
        {n:'12.2',l:'验收标准',a:'ps-14',v:hasAcceptance,c:sec14}]}
    ];

    // ── 侧边栏层级导航 ──
    var navHtml = '<aside class="prd-aside"><div class="as-h">文档目录 · 按板块</div><nav class="overlay-nav">';
    G.forEach(function(g){
      var href = (g.s && g.s.length === 1) ? g.s[0].a : g.id;
      navHtml += '<a class="nav-lv1" href="#'+href+'"><span class="n">'+strip0(g.n)+'</span>'+esc(g.t)+'</a>';
      if (g.s && g.s.length > 1) { g.s.forEach(function(sub){ if(sub.v) navHtml += '<a class="nav-lv2" href="#'+sub.a+'"><span class="n">'+strip0(sub.n)+'</span>'+esc(sub.l)+'</a>'; }); }
    });
    navHtml += '</nav></aside>';



    // ── 组装完整 HTML（lv1 分组 + lv2 子项层级结构）──
    var grpHtml = '';
    G.forEach(function(g) {
      grpHtml += lv1H(g);
      if (g.s && g.s.length) {
        g.s.forEach(function(sub) {
          if (sub.v && sub.c) grpHtml += sub.c;
        });
      } else if (g.content) {
        grpHtml += g.content;
      }
    });
    var html = '<div class="prd-layout">' + navHtml +
      '<div class="doc-main">' +
      '<div class="overlay"><div class="overlay-main"><div class="wrap"><div class="prd-layout">' +
      '<div class="prd-main prd-hero">' +
      '<div class="ph-rank">' + esc(d.rank ? d.rank + ' · ' : '') + (scoreOf(ID) ? '综合分 ' + scoreOf(ID) + ' · ' : '') + '需求定位：功能补齐 / 升级（非从零建设）</div>' +
      '<div class="prd-hero-grid"><div>' +
      '<h1>' + esc(d.title || back.name || ID) + '</h1>' +
      '<p class="ph-val">' + esc(d.val || (p.background && p.background[0]) || '') + '</p>' +
      (scoreOf(ID) ? '<div class="ph-score"><span class="n">' + scoreOf(ID) + '</span><span class="d">/ 100 · 10 维 × 四专家加权</span></div>' : '') +
      '</div><figure class="ph-figure">' + ((DATA.fig && DATA.fig.prd && (DATA.fig.prd[ID] || DATA.fig.prd[d.icon])) || '') + '</figure></div>' +
      '<div class="hero-tri">' +
      '<div><div class="ht-k">用户场景</div><div class="ht-v">' + esc(d.scene || (p.background && p.background[0]) || '') + '</div></div>' +
      '<div><div class="ht-k">核心痛点</div><div class="ht-v">' + esc(d.pain || (p.background && p.background[1]) || '') + '</div></div>' +
      '<div><div class="ht-k">根因定位</div><div class="ht-v">' + esc(d.root || (p.background && p.background[2]) || '') + '</div></div>' +
      '</div>' +
      '<div class="derive"><div class="derive-head">推导链路 · Derivation</div><div class="derive-chain">' +
      '<div class="derive-step"><div class="ds-ico">01</div><div class="ds-l">用户场景</div><div class="ds-t">' + esc(d.scene || '') + '</div></div>' +
      '<div class="derive-step"><div class="ds-arrow">→</div><div class="ds-ico">02</div><div class="ds-l">体验缺口</div><div class="ds-t">' + esc(d.pain || '') + '</div></div>' +
      '<div class="derive-step"><div class="ds-arrow">→</div><div class="ds-ico">03</div><div class="ds-l">根因</div><div class="ds-t">' + esc(d.root || '') + '</div></div>' +
      '<div class="derive-step"><div class="ds-arrow">→</div><div class="ds-ico">04</div><div class="ds-l">方案</div><div class="ds-t">' + esc(p.differentiation || '') + '</div></div>' +
      '</div><div class="derive-evs"><span class="de-lab">支撑证据</span>' + evChips + '</div></div>' +
      '</div>' + // /prd-hero prd-main
      '</div></div></div>' + // /wrap /overlay-main /overlay
      grpHtml +
      '</div></div>' + // /prd-layout /doc-main
      '</div>'; // /prd-layout (outer)
    document.getElementById('doc').innerHTML = html;
  }

  // ===================== GTM 商业落地策略 =====================
  function renderGtm() {
    var g = (DATA.gtms && DATA.gtms[ID]) || {};
    var g0 = (DATA.gtm || []).find(function (x) { return x.id === ID; }) || {};
    var d = (DATA.top5 || []).find(function (x) { return x.id === ID; }) || {};
    var back = (DATA.backlog || []).find(function (b) { return b.id === ID; }) || {};
    var audRows = Array.isArray(g0.audience) ? g0.audience : (g0.audience ? [{ grp: '', who: g0.audience }] : []);
    var audienceStr = audRows.map(function (a) {
      return '<div class="aud-card"><div class="aud-grp">' + esc(a.grp || '') + '</div><div class="aud-who">' + esc(a.who || '') + '</div>' +
        (a.why ? '<div class="aud-line"><span class="aud-k">为何是目标</span><span class="aud-v">' + esc(a.why) + '</span></div>' : '') +
        (a.scale ? '<div class="aud-line"><span class="aud-k">规模信号</span><span class="aud-v">' + esc(a.scale) + '</span></div>' : '') + '</div>';
    }).join('') || '<div class="aud-card"><div class="aud-who">—</div></div>';
    var entryRows = Array.isArray(g0.entry) ? g0.entry : (g0.entry ? [g0.entry] : []);
    var entryStr = entryRows.map(function (e, i) {
      var ph = (e && typeof e === 'object') ? e.phase : (typeof e === 'string' && e.includes(':') ? e.split(':')[0].trim() : '阶段 ' + (i + 1));
      var ac = (e && typeof e === 'object') ? e.action : (typeof e === 'string' && e.includes(':') ? e.split(':').slice(1).join(':').trim() : e);
      return '<div class="ent-row"><div class="ent-ph">' + esc(ph) + '</div><div class="ent-ac">' + esc(ac) + '</div></div>';
    }).join('') || '—';
    var tamArr = g0.tam || [];
    var tamNums = tamArr.map(function (t) { var m = String(t[2]).replace(/[^0-9.]/g, ''); return parseFloat(m) || 0; });
    var tamMax = Math.max.apply(null, tamNums.concat([1]));
    var tamFunnel = tamArr.map(function (t, i) {
      var pct = Math.max(6, Math.round(tamNums[i] / tamMax * 100));
      return '<div class="tam-row"><div class="tam-l">' + esc(t[0]) + '</div><div class="tam-bar"><i data-w="' + pct + '"></i><span>' + esc(t[2]) + '</span></div><div class="tam-v">' + esc(t[1]) + '</div></div>';
    }).join('');
    var riskRow = (g.risks || []).map(function (r) {
      var pcls = (r[1] || '').includes('高') ? 'p-hi' : 'p-lo';
      var icls = (r[2] || '').includes('高') ? 'i-hi' : 'i-lo';
      return '<div class="risk-card"><div class="risk-name">' + esc(r[0]) + ' <span class="risk-badge ' + pcls + '">P ' + esc(r[1]) + '</span><span class="risk-badge ' + icls + '">I ' + esc(r[2]) + '</span></div><div class="risk-why">' + esc(r[3]) + '</div><div class="risk-fix"><b>对策</b>' + esc(r[4]) + '</div></div>';
    }).join('');
    var metRow = (g.metrics || []).map(function (m) {
      var w = Math.min(100, Math.round((parseFloat(String(m.target).replace(/[^0-9.]/g, '')) || 0) * 10));
      return '<div class="m-cell"><div class="m-k">' + esc(m.k) + '</div><div class="m-v">' + esc(m.target) + '</div><div class="m-bar"><i data-w="' + w + '"></i></div></div>';
    }).join('');
    var logicRows = (g.gtmLogic || []).map(function (v, i) {
      var scv = v.scene || v[0] || '', au = v.audience || v[1] || '', ch = v.channel || v[2] || '', mt = v.metric || v[3] || '';
      return '<div class="lc-row"><div class="lc-no">' + (i + 1) + '</div><div class="lc-body">' +
        '<div class="lc-seg"><span class="lc-lab">场景</span><span class="lc-tx"><b>' + esc(scv) + '</b></span></div>' +
        '<div class="lc-seg"><span class="lc-lab">人群</span><span class="lc-tx">' + esc(au) + '</span></div>' +
        '<div class="lc-seg"><span class="lc-lab">渠道</span><span class="lc-tx">' + esc(ch) + '</span></div>' +
        '<div class="lc-seg"><span class="lc-lab">指标</span><span class="lc-tx"><b>' + esc(mt) + '</b></span></div>' +
        '</div></div>';
    }).join('');

    // ── GTM lv1 分组定义 ──
    var gSections = [
      { id:'ps-01', html: '<div class="tam-funnel">' + tamFunnel + '</div><p class="prd-p" style="margin-top:var(--s4)">' + esc(g.tamSamSom || '') + '</p>' },
      { id:'ps-02', html: '<div class="sig-h2">目标人群 · Audience</div><div class="aud-grid">' + audienceStr + '</div><div class="sig-h2">切入场景 · Entry</div><div class="ent-wrap">' + entryStr + '</div>' },
      { id:'ps-03', html: '<div class="price-hero"><div class="price-main"><div class="p-k">定价策略 · Strategy</div><div class="p-v">' + esc(g0.pricing || '—') + '</div></div><div class="price-anchor"><div class="a-k">竞品锚点 · Anchor</div><div class="a-v">' + esc(g.anchor || '—') + '</div></div></div>' },
      { id:'ps-04', html: '<div class="chan-grid">' + (g.channels || []).map(function (c) { return '<div class="chan-card"><div class="chan-t">' + esc(c.type) + '</div><div class="chan-d">' + esc(c.detail) + '</div></div>'; }).join('') + '</div>' },
      { id:'ps-05', html: '<div class="cadence">' + (g.launchCadence || []).map(function (c) { return '<div class="cd"><div class="cd-p">' + esc(c.phase) + '</div><div class="cd-a">' + esc(c.action) + '</div></div>'; }).join('') + '</div>' },
      { id:'ps-06', html: '<div class="prd-prose"><p>' + esc(g.smarketing || '') + '</p></div>' },
      { id:'ps-07', html: '<div class="metric">' + metRow + '</div>' },
      { id:'ps-08', html: '<div class="risk-grid">' + riskRow + '</div>' },
      { id:'ps-09', html: '<div class="prd-prose"><p>' + esc(g.first100 || '') + '</p></div>' },
      { id:'ps-10', html: '<div class="gtm-flag"><div class="flag north"><div class="f-k">North Star</div><div class="f-big">' + esc(g.northStar || '') + '</div></div></div>' }
    ];
    function gSec(id) { var s = gSections.find(function(x){return x.id===id;}); return s ? s.html : ''; }
    var G = [
      { n:'1', t:'市场基础', d:'市场测算、理想客户画像', id:'gsec-1', s:[
        {n:'1.1',l:'市场测算',a:'ps-01',v:true,c:'<div class="prd-sec lv2-sec" id="ps-01">' + lv2H('1.1','市场测算 TAM/SAM/SOM','Market Sizing') + gSec('ps-01') + '</div>'},
        {n:'1.2',l:'客户画像',a:'ps-02',v:true,c:'<div class="prd-sec lv2-sec" id="ps-02">' + lv2H('1.2','理想客户画像 ICP','Ideal Customer Profile') + gSec('ps-02') + '</div>'}]},
      { n:'2', t:'商业设计', d:'定价策略、渠道布局', id:'gsec-2', s:[
        {n:'2.1',l:'定价打包',a:'ps-03',v:true,c:'<div class="prd-sec lv2-sec" id="ps-03">' + lv2H('2.1','定价与打包','Pricing') + gSec('ps-03') + '</div>'},
        {n:'2.2',l:'渠道策略',a:'ps-04',v:true,c:'<div class="prd-sec lv2-sec" id="ps-04">' + lv2H('2.2','渠道策略','Channels') + gSec('ps-04') + '</div>'}]},
      { n:'3', t:'上市执行', d:'发布节奏、营销协同', id:'gsec-3', s:[
        {n:'3.1',l:'发布节奏',a:'ps-05',v:true,c:'<div class="prd-sec lv2-sec" id="ps-05">' + lv2H('3.1','发布节奏','Launch Cadence') + gSec('ps-05') + '</div>'},
        {n:'3.2',l:'营销协同',a:'ps-06',v:true,c:'<div class="prd-sec lv2-sec" id="ps-06">' + lv2H('3.2','营销协同','Smarketing') + gSec('ps-06') + '</div>'}]},
      { n:'4', t:'指标与风险', d:'核心指标、风险对策', id:'gsec-4', s:[
        {n:'4.1',l:'核心指标',a:'ps-07',v:true,c:'<div class="prd-sec lv2-sec" id="ps-07">' + lv2H('4.1','核心指标','Metrics') + gSec('ps-07') + '</div>'},
        {n:'4.2',l:'风险对策',a:'ps-08',v:true,c:'<div class="prd-sec lv2-sec" id="ps-08">' + lv2H('4.2','风险与对策','Risks & Mitigations') + gSec('ps-08') + '</div>'}]},
      { n:'5', t:'增长愿景', d:'首批用户、北极星指标', id:'gsec-5', s:[
        {n:'5.1',l:'首批100',a:'ps-09',v:true,c:'<div class="prd-sec lv2-sec" id="ps-09">' + lv2H('5.1','首批 100 用户','First 100 Users') + gSec('ps-09') + '</div>'},
        {n:'5.2',l:'北极星',a:'ps-10',v:true,c:'<div class="prd-sec lv2-sec" id="ps-10">' + lv2H('5.2','北极星指标','North Star') + gSec('ps-10') + '</div>'}]}
    ];
    // ── 侧边栏层级导航 ──
    var navHtml = '<aside class="prd-aside"><div class="as-h">GTM 文档目录 · 按板块</div><nav class="overlay-nav nav-compact">';
    G.forEach(function(g){ navHtml+='<a class="nav-lv1" href="#'+g.id+'"><span class="n">'+strip0(g.n)+'</span>'+esc(g.t)+'</a>'; g.s.forEach(function(sub){ if(sub.v) navHtml+='<a class="nav-lv2" href="#'+sub.a+'"><span class="n">'+strip0(sub.n)+'</span>'+esc(sub.l)+'</a>'; }); });
    navHtml += '</nav></aside>';
    // ── 组装 grpHtml ──
    var grpHtml = '';
    G.forEach(function(g) {
      grpHtml += lv1H(g);
      g.s.forEach(function(sub) { if(sub.v && sub.c) grpHtml += sub.c; });
    });
    var html = '<div class="prd-layout">' + navHtml +
      '<div class="doc-main">' +
      '<div class="overlay"><div class="overlay-main"><div class="wrap"><div class="prd-layout">' +
      '<div class="prd-main prd-hero">' +
      '<div class="ph-rank">' + esc(d.rank ? d.rank + ' · ' : '') + esc(d.title || back.name || ID) + ' · 上市与商业化策略</div>' +
      '<div class="prd-hero-grid"><div>' +
      '<h1>' + esc(d.title || back.name || ID) + '</h1>' +
      '<p class="ph-val">' + esc((g0.anchor || '').replace(/\s*，.*$/, '')) + '</p>' +
      '</div><figure class="ph-figure">' + ((DATA.fig && DATA.fig.gtm && (DATA.fig.gtm[ID] || DATA.fig.gtm[d.icon])) || '') + '</figure></div>' +
      '</div>' + // /prd-hero prd-main
      '</div></div></div>' + // /wrap /overlay-main /overlay
      grpHtml +
      '</div></div>' + // /prd-layout /doc-main
      '</div>'; // /prd-layout (outer)
    document.getElementById('doc').innerHTML = html;
  }

  // ---- 导航滚动 + 高亮 ----
  function bindNav() {
    var nav = document.querySelector('.overlay-nav');
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    function sectionOf(a) { return document.getElementById(a.getAttribute('href').slice(1)); }
    function setActive(a) { links.forEach(function (x) { x.classList.toggle('active', x === a); }); }
    var OFFSET = 110;
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var el = sectionOf(a);
        if (el) {
          var y = el.getBoundingClientRect().top + window.scrollY - OFFSET;
          window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
          setActive(a);
        }
      });
    });
    function syncActive() {
      var best = null, bestTop = -1e9, atBottom = false;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) atBottom = true;
      links.forEach(function (a) {
        var el = sectionOf(a);
        if (el) {
          var top = el.getBoundingClientRect().top;
          if (top - OFFSET <= 2 && top > bestTop) { bestTop = top; best = a; }
        }
      });
      if (atBottom) best = links[links.length - 1];
      if (best) setActive(best);
    }
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { syncActive(); ticking = false; });
    }, { passive: true });
    // 进度条动画
    setTimeout(function () {
      document.querySelectorAll('[data-w]').forEach(function (b) { b.style.width = b.dataset.w + '%'; });
    }, 80);
  }

  // ---- 主入口 ----
  window.renderSecondary = function () {
    if (TYPE === 'gtm') renderGtm(); else renderPrd();
    bindNav();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.renderSecondary);
  } else {
    window.renderSecondary();
  }
})();
