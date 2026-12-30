(() => {
  "use strict";

  const STORAGE_KEY = "studio_finance_ledger_v1";
  const RECYCLE_KEY = "studio_finance_recycle_v1";
  const RETENTION_DAYS = 30;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  const CATEGORIES = {
    income: ["接单收款", "设计尾款", "会员续费", "咨询服务", "其他收入"],
    expense: ["房租水电", "进货成本", "推广费", "耗材采购", "设备维护", "餐饮交通", "其他支出"]
  };

  const CHART_COLORS = [
    "#2563eb",
    "#e11d48",
    "#f59e0b",
    "#10b981",
    "#8b5cf6",
    "#06b6d4",
    "#ec4899"
  ];

  // 工具函数：格式化日期 YYYY-MM-DD
  function formatDateOffset(daysAgo = 0) {
    const d = new Date(Date.now() - daysAgo * MS_PER_DAY);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function createDemoData() {
    return [
      {
        id: "demo-1",
        date: formatDateOffset(1),
        type: "income",
        category: "接单收款",
        amount: 12800,
        note: "星辰咖啡品牌视觉升级项目首付款"
      },
      {
        id: "demo-2",
        date: formatDateOffset(2),
        type: "expense",
        category: "房租水电",
        amount: 4200,
        note: "本月工作室租金及物业水电费"
      },
      {
        id: "demo-3",
        date: formatDateOffset(3),
        type: "expense",
        category: "推广费",
        amount: 1350,
        note: "小红书与朋友圈本地精准获客投放"
      },
      {
        id: "demo-4",
        date: formatDateOffset(4),
        type: "income",
        category: "设计尾款",
        amount: 6500,
        note: "轻食小程序 UI 改版验收尾款"
      },
      {
        id: "demo-5",
        date: formatDateOffset(5),
        type: "expense",
        category: "进货成本",
        amount: 2180,
        note: "定制包装礼盒与印刷物料批量采购"
      },
      {
        id: "demo-6",
        date: formatDateOffset(7),
        type: "income",
        category: "会员续费",
        amount: 3200,
        note: "老客户年度视觉顾问包年续费"
      },
      {
        id: "demo-7",
        date: formatDateOffset(9),
        type: "expense",
        category: "设备维护",
        amount: 860,
        note: "色准显示器校色仪及影棚灯配件更换"
      },
      {
        id: "demo-8",
        date: formatDateOffset(11),
        type: "expense",
        category: "耗材采购",
        amount: 490,
        note: "相纸、色卡、办公文具与咖啡豆补货"
      }
    ];
  }

  // 应用状态
  let transactions = [];
  let recycleBin = [];
  let filters = {
    type: "all",
    category: "all",
    keyword: ""
  };
  let activeChart = "donut";
  let pendingConfirmAction = null;
  let lastReportPlainText = "";

  // DOM 元素
  const el = {
    kpiIncome: document.getElementById("kpiIncome"),
    kpiIncomeSub: document.getElementById("kpiIncomeSub"),
    kpiExpense: document.getElementById("kpiExpense"),
    kpiExpenseSub: document.getElementById("kpiExpenseSub"),
    kpiProfit: document.getElementById("kpiProfit"),
    kpiProfitSub: document.getElementById("kpiProfitSub"),
    kpiMargin: document.getElementById("kpiMargin"),
    kpiMarginSub: document.getElementById("kpiMarginSub"),

    entryForm: document.getElementById("entryForm"),
    entryDate: document.getElementById("entryDate"),
    entryCategory: document.getElementById("entryCategory"),
    entryAmount: document.getElementById("entryAmount"),
    entryNote: document.getElementById("entryNote"),

    filterTypeGroup: document.getElementById("filterTypeGroup"),
    filterCategory: document.getElementById("filterCategory"),
    filterKeyword: document.getElementById("filterKeyword"),
    filterSummary: document.getElementById("filterSummary"),
    ledgerBody: document.getElementById("ledgerBody"),
    emptyState: document.getElementById("emptyState"),
    emptyStateText: document.getElementById("emptyStateText"),

    donutSvg: document.getElementById("donutSvg"),
    donutLegend: document.getElementById("donutLegend"),
    donutTooltip: document.getElementById("donutTooltip"),
    barSvg: document.getElementById("barSvg"),
    barTooltip: document.getElementById("barTooltip"),
    donutChartView: document.getElementById("donutChartView"),
    barChartView: document.getElementById("barChartView"),

    btnHealthReport: document.getElementById("btnHealthReport"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    btnImportCsv: document.getElementById("btnImportCsv"),
    csvFileInput: document.getElementById("csvFileInput"),
    btnRecycleBin: document.getElementById("btnRecycleBin"),
    recycleBadge: document.getElementById("recycleBadge"),
    btnRestoreDemo: document.getElementById("btnRestoreDemo"),
    btnClearAll: document.getElementById("btnClearAll"),

    editModal: document.getElementById("editModal"),
    editForm: document.getElementById("editForm"),
    editId: document.getElementById("editId"),
    editDate: document.getElementById("editDate"),
    editCategory: document.getElementById("editCategory"),
    editAmount: document.getElementById("editAmount"),
    editNote: document.getElementById("editNote"),

    recycleModal: document.getElementById("recycleModal"),
    recycleList: document.getElementById("recycleList"),
    recycleCountText: document.getElementById("recycleCountText"),
    btnEmptyRecycle: document.getElementById("btnEmptyRecycle"),

    reportModal: document.getElementById("reportModal"),
    reportScopeText: document.getElementById("reportScopeText"),
    reportContent: document.getElementById("reportContent"),
    btnCopyReport: document.getElementById("btnCopyReport"),

    confirmModal: document.getElementById("confirmModal"),
    confirmTitle: document.getElementById("confirmTitle"),
    confirmMessage: document.getElementById("confirmMessage"),
    confirmCancel: document.getElementById("confirmCancel"),
    confirmOk: document.getElementById("confirmOk"),

    toastContainer: document.getElementById("toastContainer")
  };

  // 工具函数
  function formatCurrency(num) {
    const sign = num < 0 ? "-" : "";
    const abs = Math.abs(num);
    return `${sign}¥${abs.toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId() {
    return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(6px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  // 本地存储与 30 天自动清理
  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    localStorage.setItem(RECYCLE_KEY, JSON.stringify(recycleBin));
  }

  function purgeExpiredRecycleItems() {
    const now = Date.now();
    const before = recycleBin.length;
    recycleBin = recycleBin.filter((item) => {
      const deletedAt = Number(item.deletedAt) || now;
      return now - deletedAt < RETENTION_DAYS * MS_PER_DAY;
    });
    const purgedCount = before - recycleBin.length;
    if (purgedCount > 0) {
      saveState();
      showToast(`回收站已自动清理 ${purgedCount} 条超过 30 天的过期数据`);
    }
  }

  function loadState() {
    const rawTx = localStorage.getItem(STORAGE_KEY);
    const rawRecycle = localStorage.getItem(RECYCLE_KEY);

    if (rawTx === null) {
      // 首次打开：自动注入真实演示数据，拒绝空白冷启动
      transactions = createDemoData();
      recycleBin = [];
      saveState();
    } else {
      try {
        transactions = JSON.parse(rawTx) || [];
      } catch {
        transactions = createDemoData();
      }
      try {
        recycleBin = JSON.parse(rawRecycle) || [];
      } catch {
        recycleBin = [];
      }
    }
    purgeExpiredRecycleItems();
  }

  // 填充分类下拉框
  function populateCategorySelect(selectEl, type, selectedValue) {
    const list = CATEGORIES[type] || [];
    selectEl.innerHTML = list
      .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`)
      .join("");
    if (selectedValue && list.includes(selectedValue)) {
      selectEl.value = selectedValue;
    }
  }

  function populateFilterCategories() {
    const current = el.filterCategory.value || "all";
    const allCats = Array.from(
      new Set([
        ...CATEGORIES.income,
        ...CATEGORIES.expense,
        ...transactions.map((t) => t.category)
      ])
    );
    el.filterCategory.innerHTML =
      `<option value="all">全部分类</option>` +
      allCats.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join("");

    if (current === "all" || allCats.includes(current)) {
      el.filterCategory.value = current;
    } else {
      el.filterCategory.value = "all";
      filters.category = "all";
    }
  }

  // 获取筛选后的账单
  function getFilteredTransactions() {
    const kw = filters.keyword.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (filters.type !== "all" && t.type !== filters.type) return false;
        if (filters.category !== "all" && t.category !== filters.category) return false;
        if (kw && !t.note.toLowerCase().includes(kw) && !t.category.toLowerCase().includes(kw)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  // 渲染顶部 KPI（随筛选结果实时变化）
  function renderKPIs(list) {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    list.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") {
        totalIncome += amt;
        incomeCount += 1;
      } else {
        totalExpense += amt;
        expenseCount += 1;
      }
    });

    const netProfit = totalIncome - totalExpense;
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    el.kpiIncome.textContent = formatCurrency(totalIncome);
    el.kpiIncomeSub.textContent = `${incomeCount} 笔收入流水`;

    el.kpiExpense.textContent = formatCurrency(totalExpense);
    el.kpiExpenseSub.textContent = `${expenseCount} 笔支出流水`;

    el.kpiProfit.textContent = formatCurrency(netProfit);
    el.kpiProfit.classList.remove("positive", "negative");
    if (netProfit > 0) el.kpiProfit.classList.add("positive");
    if (netProfit < 0) el.kpiProfit.classList.add("negative");
    el.kpiProfitSub.textContent =
      filters.type === "all" && filters.category === "all" && !filters.keyword.trim()
        ? "全部账目结余"
        : "当前筛选范围结余";

    el.kpiMargin.textContent = totalIncome > 0 ? `${profitMargin.toFixed(1)}%` : "--";
    el.kpiMarginSub.textContent = totalIncome > 0 ? "净利润 / 总收入" : "暂无收入数据";
  }

  // 渲染支出分类环形图（纯 SVG）
  function renderDonutChart(list) {
    const expenseMap = new Map();
    let totalExpense = 0;

    list.forEach((t) => {
      if (t.type === "expense") {
        const amt = Number(t.amount) || 0;
        totalExpense += amt;
        expenseMap.set(t.category, (expenseMap.get(t.category) || 0) + amt);
      }
    });

    const entries = Array.from(expenseMap.entries()).sort((a, b) => b[1] - a[1]);

    if (entries.length === 0 || totalExpense <= 0) {
      el.donutSvg.innerHTML = `
        <circle cx="120" cy="120" r="82" fill="none" stroke="#e5e9f2" stroke-width="26"></circle>
        <text x="120" y="116" text-anchor="middle" fill="#6b7280" font-size="13">暂无支出数据</text>
        <text x="120" y="138" text-anchor="middle" fill="#9ca3af" font-size="12">¥0.00</text>
      `;
      el.donutLegend.innerHTML = `<div class="empty-state" style="padding: 20px 0;">当前筛选条件下没有支出记录</div>`;
      return;
    }

    const radius = 82;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;

    let circlesSvg = "";
    let legendHtml = "";

    entries.forEach(([category, amount], idx) => {
      const fraction = amount / totalExpense;
      const pct = (fraction * 100).toFixed(1);
      const color = CHART_COLORS[idx % CHART_COLORS.length];
      const dashLen = Math.max(fraction * circumference - 2, 1);
      const dashGap = circumference - dashLen;
      const rotation = cumulativeFraction * 360 - 90;
      cumulativeFraction += fraction;

      circlesSvg += `
        <circle
          class="donut-segment"
          cx="120"
          cy="120"
          r="${radius}"
          fill="none"
          stroke="${color}"
          stroke-width="26"
          stroke-dasharray="${dashLen.toFixed(2)} ${dashGap.toFixed(2)}"
          transform="rotate(${rotation.toFixed(2)} 120 120)"
          data-label="${escapeHtml(category)}"
          data-amount="${formatCurrency(amount)}"
          data-pct="${pct}%"
        ></circle>
      `;

      legendHtml += `
        <div class="legend-item">
          <div class="legend-left">
            <span class="legend-dot" style="background:${color}"></span>
            <span class="legend-name">${escapeHtml(category)}</span>
          </div>
          <div class="legend-right">
            <span class="legend-amount">${formatCurrency(amount)}</span>
            <span class="legend-pct">${pct}%</span>
          </div>
        </div>
      `;
    });

    el.donutSvg.innerHTML = `
      <circle cx="120" cy="120" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="26"></circle>
      ${circlesSvg}
      <text x="120" y="112" text-anchor="middle" fill="#6b7280" font-size="12">总支出</text>
      <text x="120" y="135" text-anchor="middle" fill="#111827" font-size="17" font-weight="800">${formatCurrency(totalExpense)}</text>
    `;
    el.donutLegend.innerHTML = legendHtml;

    // 绑定悬浮提示
    el.donutSvg.querySelectorAll(".donut-segment").forEach((seg) => {
      seg.addEventListener("mousemove", (e) => {
        const rect = el.donutSvg.parentElement.getBoundingClientRect();
        el.donutTooltip.textContent = `${seg.dataset.label}：${seg.dataset.amount} (${seg.dataset.pct})`;
        el.donutTooltip.style.left = `${e.clientX - rect.left}px`;
        el.donutTooltip.style.top = `${e.clientY - rect.top}px`;
        el.donutTooltip.classList.remove("hidden");
      });
      seg.addEventListener("mouseleave", () => {
        el.donutTooltip.classList.add("hidden");
      });
    });
  }

  // 渲染收支对比柱状图（纯 SVG，支持负数净亏损向下绘制）
  function renderBarChart(list) {
    let totalIncome = 0;
    let totalExpense = 0;
    list.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") totalIncome += amt;
      else totalExpense += amt;
    });
    const netProfit = totalIncome - totalExpense;
    const isLoss = netProfit < 0;

    const bars = [
      { label: "总收入", value: totalIncome, color: "#059669" },
      { label: "总支出", value: totalExpense, color: "#e11d48" },
      {
        label: isLoss ? "净亏损" : "净利润",
        value: netProfit,
        color: isLoss ? "#ea580c" : "#4f46e5"
      }
    ];

    const maxPos = Math.max(totalIncome, totalExpense, netProfit > 0 ? netProfit : 0, 100);
    const maxNeg = isLoss ? Math.abs(netProfit) : 0;

    const chartTop = 26;
    const chartBottom = isLoss ? 196 : 196;
    const chartHeight = chartBottom - chartTop;

    // 当存在亏损时，按正负比例放置 ¥0 基准线，让负数柱子明确向下延伸
    const totalSpan = maxPos + maxNeg;
    const zeroY = isLoss
      ? chartTop + Math.min(Math.max((maxPos / totalSpan) * chartHeight, chartHeight * 0.28), chartHeight * 0.72)
      : chartBottom;

    const posHeight = zeroY - chartTop;
    const negHeight = chartBottom - zeroY;

    // 网格线与 Y 轴刻度
    let gridSvg = "";
    const posTicks = isLoss ? 2 : 4;
    for (let i = 1; i <= posTicks; i++) {
      const y = zeroY - (posHeight * i) / posTicks;
      const val = (maxPos * i) / posTicks;
      gridSvg += `
        <line x1="72" y1="${y.toFixed(1)}" x2="532" y2="${y.toFixed(1)}" stroke="#e5e9f2" stroke-dasharray="3 3" />
        <text x="64" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#9ca3af" font-size="11">¥${Math.round(val).toLocaleString("zh-CN")}</text>
      `;
    }

    // ¥0 基准线
    gridSvg += `
      <line x1="72" y1="${zeroY.toFixed(1)}" x2="532" y2="${zeroY.toFixed(1)}" stroke="${isLoss ? "#94a3b8" : "#cbd5e1"}" stroke-width="${isLoss ? 1.5 : 1}" />
      <text x="64" y="${(zeroY + 4).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="11" font-weight="600">¥0</text>
    `;

    if (isLoss) {
      gridSvg += `
        <line x1="72" y1="${chartBottom}" x2="532" y2="${chartBottom}" stroke="#fecdd3" stroke-dasharray="3 3" />
        <text x="64" y="${chartBottom + 4}" text-anchor="end" fill="#e11d48" font-size="11">-¥${Math.round(maxNeg).toLocaleString("zh-CN")}</text>
      `;
    }

    // 柱子
    let barsSvg = "";
    const barWidth = 76;
    const startX = 122;
    const gap = 148;

    bars.forEach((b, i) => {
      const x = startX + i * gap;
      const isNegative = b.value < 0;
      let h = 0;
      let y = zeroY;

      if (isNegative) {
        h = Math.max((Math.abs(b.value) / maxNeg) * negHeight, 6);
        y = zeroY;
      } else {
        h = Math.max((b.value / maxPos) * posHeight, b.value > 0 ? 4 : 0);
        y = zeroY - h;
      }

      const valueLabelY = isNegative ? y + h + 15 : y - 8;
      const categoryLabelY = isLoss ? chartBottom + 32 : chartBottom + 22;

      barsSvg += `
        <rect
          class="bar-rect"
          x="${x}"
          y="${y.toFixed(1)}"
          width="${barWidth}"
          height="${h.toFixed(1)}"
          rx="6"
          fill="${b.color}"
          data-label="${b.label}"
          data-amount="${formatCurrency(b.value)}"
        ></rect>
        <text x="${x + barWidth / 2}" y="${valueLabelY.toFixed(1)}" text-anchor="middle" fill="${isNegative ? "#ea580c" : "#111827"}" font-size="12" font-weight="700">
          ${formatCurrency(b.value)}
        </text>
        <text x="${x + barWidth / 2}" y="${categoryLabelY}" text-anchor="middle" fill="${isNegative ? "#ea580c" : "#4b5563"}" font-size="13" font-weight="600">
          ${b.label}
        </text>
      `;
    });

    el.barSvg.innerHTML = `${gridSvg}${barsSvg}`;

    el.barSvg.querySelectorAll(".bar-rect").forEach((rectEl) => {
      rectEl.addEventListener("mousemove", (e) => {
        const box = el.barSvg.parentElement.getBoundingClientRect();
        el.barTooltip.textContent = `${rectEl.dataset.label}：${rectEl.dataset.amount}`;
        el.barTooltip.style.left = `${e.clientX - box.left}px`;
        el.barTooltip.style.top = `${e.clientY - box.top}px`;
        el.barTooltip.classList.remove("hidden");
      });
      rectEl.addEventListener("mouseleave", () => {
        el.barTooltip.classList.add("hidden");
      });
    });
  }

  // 渲染账单流水表
  function renderLedger(list) {
    el.filterSummary.textContent = `共 ${list.length} 条记录`;

    if (list.length === 0) {
      el.ledgerBody.innerHTML = "";
      el.emptyState.classList.remove("hidden");
      el.emptyStateText.textContent =
        transactions.length === 0
          ? "账本目前为空，您可以在上方「极速记一笔」或点击「恢复演示数据」"
          : "没有找到符合当前筛选条件的账目";
      return;
    }

    el.emptyState.classList.add("hidden");
    el.ledgerBody.innerHTML = list
      .map((t) => {
        const isIncome = t.type === "income";
        const sign = isIncome ? "+" : "-";
        return `
          <tr data-id="${escapeHtml(t.id)}">
            <td>${escapeHtml(t.date)}</td>
            <td>
              <span class="type-badge ${isIncome ? "income" : "expense"}">
                ${isIncome ? "收入" : "支出"}
              </span>
            </td>
            <td><span class="category-chip">${escapeHtml(t.category)}</span></td>
            <td>${t.note ? escapeHtml(t.note) : '<span style="color:#9ca3af">—</span>'}</td>
            <td class="col-amount amount-cell ${isIncome ? "income" : "expense"}">
              ${sign}${formatCurrency(Number(t.amount) || 0)}
            </td>
            <td class="col-actions">
              <button class="action-btn edit" data-action="edit" data-id="${escapeHtml(t.id)}" type="button">编辑</button>
              <button class="action-btn delete" data-action="delete" data-id="${escapeHtml(t.id)}" type="button">删除</button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  // 渲染回收站角标与列表
  function renderRecycleBadge() {
    const count = recycleBin.length;
    el.recycleBadge.textContent = String(count);
    el.recycleBadge.classList.toggle("hidden", count === 0);
  }

  function renderRecycleModalList() {
    purgeExpiredRecycleItems();
    renderRecycleBadge();

    el.recycleCountText.textContent = `回收站中共有 ${recycleBin.length} 条记录`;
    el.btnEmptyRecycle.disabled = recycleBin.length === 0;

    if (recycleBin.length === 0) {
      el.recycleList.innerHTML = `
        <div class="empty-state" style="padding: 36px 0;">
          <div class="empty-icon">🗑️</div>
          <p>回收站空空如也</p>
        </div>
      `;
      return;
    }

    const now = Date.now();
    const sorted = [...recycleBin].sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));

    el.recycleList.innerHTML = sorted
      .map((item) => {
        const elapsedDays = (now - (item.deletedAt || now)) / MS_PER_DAY;
        const daysLeft = Math.max(1, Math.ceil(RETENTION_DAYS - elapsedDays));
        const isIncome = item.type === "income";
        const deletedDateStr = new Date(item.deletedAt || now).toLocaleString("zh-CN", {
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        });

        return `
          <div class="recycle-item">
            <div class="recycle-item-info">
              <div class="recycle-item-top">
                <span class="type-badge ${isIncome ? "income" : "expense"}">${isIncome ? "收入" : "支出"}</span>
                <span class="category-chip">${escapeHtml(item.category)}</span>
                <span class="recycle-item-note">${item.note ? escapeHtml(item.note) : "—"}</span>
                <span class="amount-cell ${isIncome ? "income" : "expense"}">
                  ${isIncome ? "+" : "-"}${formatCurrency(Number(item.amount) || 0)}
                </span>
              </div>
              <div class="recycle-item-meta">
                <span>账目日期：${escapeHtml(item.date)}</span>
                <span>删除于：${deletedDateStr}</span>
                <span class="days-left">剩余 ${daysLeft} 天自动清除</span>
              </div>
            </div>
            <div class="recycle-item-actions">
              <button class="btn btn-secondary btn-sm" data-recycle-action="restore" data-id="${escapeHtml(item.id)}" type="button">恢复</button>
              <button class="btn btn-danger-outline btn-sm" data-recycle-action="purge" data-id="${escapeHtml(item.id)}" type="button">彻底删除</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // 总渲染入口
  function renderAll() {
    populateFilterCategories();
    const filtered = getFilteredTransactions();
    renderKPIs(filtered);
    renderDonutChart(filtered);
    renderBarChart(filtered);
    renderLedger(filtered);
    renderRecycleBadge();
  }

  // 弹窗辅助
  function openModal(modalEl) {
    modalEl.classList.remove("hidden");
  }

  function closeModal(modalEl) {
    modalEl.classList.add("hidden");
  }

  function openConfirm({ title, message, okText = "确认", onConfirm }) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.confirmOk.textContent = okText;
    pendingConfirmAction = onConfirm;
    openModal(el.confirmModal);
  }

  // 生成经营体检报告数据与渲染
  function buildHealthReport(list) {
    let totalIncome = 0;
    let totalExpense = 0;
    let topIncomeTx = null;
    const expenseByCat = new Map();

    list.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") {
        totalIncome += amt;
        if (!topIncomeTx || amt > Number(topIncomeTx.amount)) {
          topIncomeTx = t;
        }
      } else {
        totalExpense += amt;
        expenseByCat.set(t.category, (expenseByCat.get(t.category) || 0) + amt);
      }
    });

    const netProfit = totalIncome - totalExpense;
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : null;
    const ratio = totalExpense > 0 ? totalIncome / totalExpense : totalIncome > 0 ? Infinity : 0;

    // 找出最大支出分类 & 所有占比 > 40% 的分类
    const sortedExpenses = Array.from(expenseByCat.entries()).sort((a, b) => b[1] - a[1]);
    const topExpenseCat = sortedExpenses.length > 0
      ? {
          category: sortedExpenses[0][0],
          amount: sortedExpenses[0][1],
          pct: totalExpense > 0 ? (sortedExpenses[0][1] / totalExpense) * 100 : 0
        }
      : null;

    const alerts = [];
    if (netProfit < 0) {
      alerts.push({
        type: "danger",
        text: `当前处于净亏损状态，净亏损 ${formatCurrency(Math.abs(netProfit))}，支出已超过收入，请立即核查现金流。`
      });
    }
    sortedExpenses.forEach(([cat, amt]) => {
      const pct = totalExpense > 0 ? (amt / totalExpense) * 100 : 0;
      if (pct > 40) {
        alerts.push({
          type: "warning",
          text: `「${cat}」占总支出 ${pct.toFixed(1)}%（${formatCurrency(amt)}），单一成本占比偏高（超过 40% 警戒线）。`
        });
      }
    });

    // 经营健康度评分（0–100）：依据利润率与收支比综合计算
    let score = 50;
    if (list.length === 0) {
      score = 0;
    } else if (totalIncome === 0 && totalExpense > 0) {
      score = 20;
    } else if (totalExpense === 0 && totalIncome > 0) {
      score = 95;
    } else {
      // 利润率维度（最高 55 分）
      const marginScore = Math.max(0, Math.min(55, (profitMargin + 20) * (55 / 70)));
      // 收支比维度（最高 45 分，收支比 >= 2.0 得满分）
      const ratioScore = Math.max(0, Math.min(45, (Math.min(ratio, 2.2) / 2.0) * 45));
      score = Math.round(marginScore + ratioScore);
      if (topExpenseCat && topExpenseCat.pct > 40) {
        score = Math.max(0, score - 6);
      }
      if (netProfit < 0) {
        score = Math.min(score, 52);
      }
    }

    let levelText = "预警";
    let levelClass = "level-warn";
    if (score >= 80) {
      levelText = "优秀";
      levelClass = "level-good";
    } else if (score >= 60) {
      levelText = "稳健";
      levelClass = "level-steady";
    }

    // 生成 3 条针对性经营建议
    const advices = [];
    if (netProfit < 0) {
      advices.push(
        `止损优先：当前净亏损 ${formatCurrency(Math.abs(netProfit))}，建议暂缓非必要采购与低转化推广，优先催收应收尾款以回笼现金流。`
      );
    } else if (profitMargin !== null && profitMargin < 25) {
      advices.push(
        `提升毛利：当前利润率为 ${profitMargin.toFixed(1)}%，建议复盘报价体系或减少低毛利订单，将目标利润率逐步拉升至 30% 以上。`
      );
    } else if (totalIncome > 0) {
      advices.push(
        `保持节奏：当前利润率达 ${profitMargin.toFixed(1)}%，经营盈利能力良好，建议预留净利润的 20% 作为风险备用金。`
      );
    } else {
      advices.push("补充收入记录：当前筛选范围暂无收入流水，建议核对是否漏记收款或放宽筛选条件后重新体检。");
    }

    if (topExpenseCat && topExpenseCat.pct > 40) {
      advices.push(
        `优化头号成本：「${topExpenseCat.category}」占比高达 ${topExpenseCat.pct.toFixed(1)}%，建议与供应商重新议价、评估分摊方案或设定月度预算上限。`
      );
    } else if (topExpenseCat) {
      advices.push(
        `盯紧核心支出：「${topExpenseCat.category}」是当前最大支出项（${formatCurrency(topExpenseCat.amount)}），建议按月追踪其投入产出比，防止隐性膨胀。`
      );
    } else {
      advices.push("完善成本归集：当前范围暂无支出项，记得及时记录房租、耗材与推广费，确保利润率统计真实准确。");
    }

    if (topIncomeTx) {
      advices.push(
        `复制高价值订单：最高单笔收入来自「${topIncomeTx.category}」（${formatCurrency(Number(topIncomeTx.amount))}），建议复盘该类客户来源并设计标准化套餐或续费方案。`
      );
    } else {
      advices.push("拓宽获客渠道：建议定期追踪推广费与接单收款的对应关系，集中资源投入高转化的获客渠道。");
    }

    // 构造筛选范围说明
    const typeLabel =
      filters.type === "income" ? "仅收入" : filters.type === "expense" ? "仅支出" : "全部收支";
    const catLabel = filters.category === "all" ? "全部分类" : `分类：${filters.category}`;
    const kwLabel = filters.keyword.trim() ? `，关键词：「${filters.keyword.trim()}」` : "";
    const scopeText = `统计范围：${typeLabel} · ${catLabel}${kwLabel}（共 ${list.length} 笔流水）`;

    const ratioText =
      ratio === Infinity ? "无支出" : totalExpense > 0 ? `${ratio.toFixed(2)} : 1` : "--";
    const marginText = profitMargin !== null ? `${profitMargin.toFixed(1)}%` : "--";

    // 生成一键发微信的纯文本报告
    const alertLines =
      alerts.length > 0
        ? alerts.map((a, idx) => `${idx + 1}. ${a.text}`).join("\n")
        : "✅ 未发现明显财务风险，收支结构较为健康";

    const topIncomeStr = topIncomeTx
      ? `${formatCurrency(Number(topIncomeTx.amount))}（${topIncomeTx.category}${topIncomeTx.note ? " · " + topIncomeTx.note : ""}，${topIncomeTx.date}）`
      : "暂无收入记录";

    const topExpenseStr = topExpenseCat
      ? `${topExpenseCat.category} ${formatCurrency(topExpenseCat.amount)}（占总支出 ${topExpenseCat.pct.toFixed(1)}%）`
      : "暂无支出记录";

    lastReportPlainText = [
      `📊 工作室经营体检报告（${formatDateOffset(0)}）`,
      scopeText,
      `━━━━━━━━━━━━━━━━`,
      `🏆 经营健康度：${score} 分【${levelText}】`,
      `• 总收入：${formatCurrency(totalIncome)}`,
      `• 总支出：${formatCurrency(totalExpense)}`,
      `• ${netProfit < 0 ? "净亏损" : "净利润"}：${formatCurrency(netProfit)}（利润率 ${marginText}｜收支比 ${ratioText}）`,
      ``,
      `⚠️ 风险预警：`,
      alertLines,
      ``,
      `✨ 核心亮点与最大开销：`,
      `• 最高单笔收入：${topIncomeStr}`,
      `• 最大支出分类：${topExpenseStr}`,
      ``,
      `💡 3 条经营建议：`,
      ...advices.map((a, i) => `${i + 1}. ${a}`)
    ].join("\n");

    return {
      score,
      levelText,
      levelClass,
      totalIncome,
      totalExpense,
      netProfit,
      marginText,
      ratioText,
      alerts,
      topIncomeTx,
      topExpenseCat,
      advices,
      scopeText
    };
  }

  function openHealthReportModal() {
    const filtered = getFilteredTransactions();
    const r = buildHealthReport(filtered);

    el.reportScopeText.textContent = r.scopeText;

    const alertsHtml =
      r.alerts.length > 0
        ? r.alerts
            .map(
              (a) => `
              <div class="report-alert ${a.type}">
                <span>${a.type === "danger" ? "🚨" : "⚠️"}</span>
                <span>${escapeHtml(a.text)}</span>
              </div>
            `
            )
            .join("")
        : `<div class="report-alert safe"><span>✅</span><span>当前筛选范围内未发现明显财务风险，收支结构较为健康。</span></div>`;

    const topIncomeHtml = r.topIncomeTx
      ? `
        <div class="highlight-value income">+${formatCurrency(Number(r.topIncomeTx.amount))}</div>
        <div class="highlight-desc">
          ${escapeHtml(r.topIncomeTx.category)} · ${r.topIncomeTx.note ? escapeHtml(r.topIncomeTx.note) : "—"}（${escapeHtml(r.topIncomeTx.date)}）
        </div>
      `
      : `<div class="highlight-value">—</div><div class="highlight-desc">当前筛选范围暂无收入记录</div>`;

    const topExpenseHtml = r.topExpenseCat
      ? `
        <div class="highlight-value expense">-${formatCurrency(r.topExpenseCat.amount)}</div>
        <div class="highlight-desc">
          ${escapeHtml(r.topExpenseCat.category)}（占总支出 ${r.topExpenseCat.pct.toFixed(1)}%）
        </div>
      `
      : `<div class="highlight-value">—</div><div class="highlight-desc">当前筛选范围暂无支出记录</div>`;

    el.reportContent.innerHTML = `
      <div class="report-hero">
        <div class="report-score-wrap">
          <div class="report-score-circle ${r.levelClass}">
            <span class="report-score-num">${r.score}</span>
            <span class="report-score-unit">/ 100 分</span>
          </div>
          <div>
            <div class="report-level-row">
              <span class="report-level-title">经营健康度评级</span>
              <span class="report-level-badge ${r.levelClass}">${r.levelText}</span>
            </div>
            <div class="report-metrics-mini">
              <span>利润率：<strong>${r.marginText}</strong></span>
              <span>收支比：<strong>${r.ratioText}</strong></span>
              <span>${r.netProfit < 0 ? "净亏损" : "净利润"}：<strong>${formatCurrency(r.netProfit)}</strong></span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h4 class="report-section-title">自动风险预警</h4>
        <div class="report-alerts">${alertsHtml}</div>
      </div>

      <div>
        <h4 class="report-section-title">核心亮点与最大开销</h4>
        <div class="report-highlights">
          <div class="highlight-card">
            <div class="highlight-label">最高单笔收入</div>
            ${topIncomeHtml}
          </div>
          <div class="highlight-card">
            <div class="highlight-label">开销最大支出分类</div>
            ${topExpenseHtml}
          </div>
        </div>
      </div>

      <div>
        <h4 class="report-section-title">3 条针对性经营建议</h4>
        <ul class="report-advice-list">
          ${r.advices.map((item, idx) => `<li><strong>${idx + 1}. </strong>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </div>
    `;

    openModal(el.reportModal);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // 回退到 execCommand
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  // RFC-4180 风格 CSV 解析器（支持引号包裹逗号与双引号转义）
  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          i += 1;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }

    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  // 事件绑定
  function bindEvents() {
    // 极速记一笔：切换收支类型时更新分类选项
    el.entryForm.querySelectorAll('input[name="type"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        populateCategorySelect(el.entryCategory, radio.value);
      });
    });

    // 提交新账目
    el.entryForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const type = el.entryForm.querySelector('input[name="type"]:checked').value;
      const date = el.entryDate.value;
      const category = el.entryCategory.value;
      const amount = parseFloat(el.entryAmount.value);
      const note = el.entryNote.value.trim();

      if (!date || !category || isNaN(amount) || amount <= 0) {
        showToast("请填写有效的日期、分类与金额");
        return;
      }

      transactions.unshift({
        id: generateId(),
        date,
        type,
        category,
        amount: Math.round(amount * 100) / 100,
        note
      });

      saveState();
      renderAll();

      el.entryAmount.value = "";
      el.entryNote.value = "";
      el.entryAmount.focus();
      showToast("已成功记入账本");
    });

    // 图表切换
    document.querySelectorAll(".chart-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        activeChart = tab.dataset.chart;
        document.querySelectorAll(".chart-tab").forEach((t) => {
          t.classList.toggle("active", t === tab);
          t.setAttribute("aria-selected", String(t === tab));
        });
        el.donutChartView.classList.toggle("active", activeChart === "donut");
        el.barChartView.classList.toggle("active", activeChart === "bar");
      });
    });

    // 多维度筛选
    el.filterTypeGroup.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      filters.type = btn.dataset.type;
      el.filterTypeGroup.querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderAll();
    });

    el.filterCategory.addEventListener("change", () => {
      filters.category = el.filterCategory.value;
      renderAll();
    });

    el.filterKeyword.addEventListener("input", () => {
      filters.keyword = el.filterKeyword.value;
      renderAll();
    });

    // 账单列表：编辑与删除
    el.ledgerBody.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      const item = transactions.find((t) => t.id === id);
      if (!item) return;

      if (action === "edit") {
        el.editId.value = item.id;
        el.editForm.querySelector(`input[name="editType"][value="${item.type}"]`).checked = true;
        populateCategorySelect(el.editCategory, item.type, item.category);
        el.editDate.value = item.date;
        el.editAmount.value = item.amount;
        el.editNote.value = item.note;
        openModal(el.editModal);
      } else if (action === "delete") {
        transactions = transactions.filter((t) => t.id !== id);
        recycleBin.unshift({ ...item, deletedAt: Date.now() });
        saveState();
        renderAll();
        showToast("已移入回收站，30 天内可随时恢复");
      }
    });

    // 编辑弹窗：切换收支类型时更新分类
    el.editForm.querySelectorAll('input[name="editType"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        populateCategorySelect(el.editCategory, radio.value);
      });
    });

    // 保存编辑
    el.editForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = el.editId.value;
      const type = el.editForm.querySelector('input[name="editType"]:checked').value;
      const date = el.editDate.value;
      const category = el.editCategory.value;
      const amount = parseFloat(el.editAmount.value);
      const note = el.editNote.value.trim();

      if (!date || !category || isNaN(amount) || amount <= 0) {
        showToast("请填写有效的日期、分类与金额");
        return;
      }

      const idx = transactions.findIndex((t) => t.id === id);
      if (idx !== -1) {
        transactions[idx] = {
          ...transactions[idx],
          date,
          type,
          category,
          amount: Math.round(amount * 100) / 100,
          note
        };
        saveState();
        renderAll();
        closeModal(el.editModal);
        showToast("账目修改已保存");
      }
    });

    // 顶部按钮：生成经营体检报告
    el.btnHealthReport.addEventListener("click", openHealthReportModal);

    // 一键复制体检报告发微信
    el.btnCopyReport.addEventListener("click", async () => {
      if (!lastReportPlainText) return;
      const ok = await copyTextToClipboard(lastReportPlainText);
      showToast(ok ? "体检报告已复制，可直接粘贴发给微信好友" : "复制失败，请手动选中文本复制");
    });

    // 顶部按钮：导出 CSV（带 UTF-8 BOM 防止 Excel 中文乱码）
    el.btnExportCsv.addEventListener("click", () => {
      if (transactions.length === 0) {
        showToast("当前账本没有可导出的记录");
        return;
      }
      const escapeCsvCell = (val) => {
        const str = String(val ?? "");
        if (/[",\r\n]/.test(str)) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const headers = ["日期", "类型", "分类", "金额", "备注"];
      const rows = transactions.map((t) => [
        t.date,
        t.type === "income" ? "收入" : "支出",
        t.category,
        Number(t.amount).toFixed(2),
        t.note || ""
      ]);

      const csvContent =
        "\uFEFF" +
        [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `工作室财务流水_${formatDateOffset(0)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`已导出 ${transactions.length} 条流水到 CSV 文件`);
    });

    // 顶部按钮：导入 CSV
    el.btnImportCsv.addEventListener("click", () => {
      el.csvFileInput.value = "";
      el.csvFileInput.click();
    });

    el.csvFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const rawText = String(reader.result || "").replace(/^\uFEFF/, "");
        const lines = parseCsvText(rawText);
        if (lines.length === 0) {
          showToast("CSV 文件为空");
          return;
        }

        // 如果首行是表头则跳过
        const firstRow = lines[0].map((c) => c.trim());
        const startIdx =
          firstRow[0] === "日期" || firstRow[0].toLowerCase() === "date" ? 1 : 0;

        const imported = [];
        let skipped = 0;

        for (let i = startIdx; i < lines.length; i++) {
          const cols = lines[i];
          if (!cols || cols.every((c) => !c.trim())) continue;

          const date = (cols[0] || "").trim().replace(/\//g, "-");
          const rawType = (cols[1] || "").trim().toLowerCase();
          const category = (cols[2] || "").trim() || "其他";
          const amount = parseFloat(String(cols[3] || "").replace(/[¥,\s]/g, ""));
          const note = (cols[4] || "").trim();

          const type =
            rawType === "收入" || rawType === "income"
              ? "income"
              : rawType === "支出" || rawType === "expense"
              ? "expense"
              : null;

          if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(date) || !type || isNaN(amount) || amount <= 0) {
            skipped += 1;
            continue;
          }

          const [y, m, d] = date.split("-");
          const normalizedDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;

          imported.push({
            id: generateId(),
            date: normalizedDate,
            type,
            category,
            amount: Math.round(amount * 100) / 100,
            note
          });
        }

        if (imported.length === 0) {
          showToast("未解析到有效账目，请检查 CSV 列格式（日期,类型,分类,金额,备注）");
          return;
        }

        transactions = [...imported, ...transactions];
        saveState();
        renderAll();
        showToast(
          skipped > 0
            ? `成功导入 ${imported.length} 条账目（跳过 ${skipped} 条格式无效行）`
            : `成功导入 ${imported.length} 条账目`
        );
      };
      reader.onerror = () => showToast("读取 CSV 文件失败");
      reader.readAsText(file, "UTF-8");
    });

    // 顶部按钮：恢复演示数据
    el.btnRestoreDemo.addEventListener("click", () => {
      openConfirm({
        title: "恢复演示数据",
        message: "将用 8 条默认工作室经营流水替换当前账本内容（回收站不受影响），是否继续？",
        okText: "恢复演示数据",
        onConfirm: () => {
          transactions = createDemoData();
          saveState();
          renderAll();
          showToast("已恢复 8 条演示经营流水");
        }
      });
    });

    // 顶部按钮：清空全部（移入回收站）
    el.btnClearAll.addEventListener("click", () => {
      if (transactions.length === 0) {
        showToast("当前账本已经是空的");
        return;
      }
      openConfirm({
        title: "清空全部账目",
        message: `确定将当前 ${transactions.length} 条账目全部移入回收站吗？30 天内仍可在回收站恢复。`,
        okText: "全部移入回收站",
        onConfirm: () => {
          const now = Date.now();
          const moved = transactions.map((t) => ({ ...t, deletedAt: now }));
          recycleBin = [...moved, ...recycleBin];
          transactions = [];
          saveState();
          renderAll();
          showToast("已全部移入回收站，30 天内可恢复");
        }
      });
    });

    // 打开回收站
    el.btnRecycleBin.addEventListener("click", () => {
      renderRecycleModalList();
      openModal(el.recycleModal);
    });

    // 回收站内操作：恢复 / 彻底删除
    el.recycleList.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-recycle-action]");
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.recycleAction;
      const item = recycleBin.find((r) => r.id === id);
      if (!item) return;

      if (action === "restore") {
        recycleBin = recycleBin.filter((r) => r.id !== id);
        const { deletedAt, ...restored } = item;
        transactions.unshift(restored);
        saveState();
        renderAll();
        renderRecycleModalList();
        showToast("账目已从回收站恢复");
      } else if (action === "purge") {
        const displayTitle = item.note || item.category;
        openConfirm({
          title: "彻底删除确认",
          message: `确定要彻底删除「${displayTitle}」吗？彻底删除后将不再保留该数据，且无法恢复！`,
          okText: "彻底删除",
          onConfirm: () => {
            recycleBin = recycleBin.filter((r) => r.id !== id);
            saveState();
            renderRecycleModalList();
            showToast("该条数据已彻底删除");
          }
        });
      }
    });

    // 清空回收站
    el.btnEmptyRecycle.addEventListener("click", () => {
      if (recycleBin.length === 0) return;
      openConfirm({
        title: "清空回收站",
        message: `确定要彻底删除回收站中的全部 ${recycleBin.length} 条记录吗？此操作不可撤销，数据将不再保留！`,
        okText: "全部彻底删除",
        onConfirm: () => {
          recycleBin = [];
          saveState();
          renderRecycleModalList();
          showToast("回收站已清空，数据不再保留");
        }
      });
    });

    // 通用关闭弹窗
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.closeModal);
        if (target) closeModal(target);
      });
    });

    [el.editModal, el.recycleModal, el.confirmModal, el.reportModal].forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    el.confirmCancel.addEventListener("click", () => {
      pendingConfirmAction = null;
      closeModal(el.confirmModal);
    });

    el.confirmOk.addEventListener("click", () => {
      const fn = pendingConfirmAction;
      pendingConfirmAction = null;
      closeModal(el.confirmModal);
      if (typeof fn === "function") fn();
    });
  }

  // 初始化
  function init() {
    loadState();
    el.entryDate.value = formatDateOffset(0);
    populateCategorySelect(el.entryCategory, "income");
    bindEvents();
    renderAll();
  }

  init();
})();
