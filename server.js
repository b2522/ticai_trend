const express = require('express');
const path = require('path');
const { fetchData } = require('./src/dataFetcher');
const { processData } = require('./src/dataProcessor');
const { initDB, saveTopicCounts, getTopicCountsByDate, getLatestTopicCounts, deleteDataByDate, deleteExpiredData, DATA_RETENTION_DAYS,
  getLatestMinuteIdx, getLatestSnapshot, getHistory, getBoardFlowDayStatus, listBoardFlowDates, maybeSeedBoardCashflow,
  deleteExpiredBoardCashflow } = require('./src/dataStorage');
const { isTradingTime, shouldRefreshData } = require('./src/timeChecker');
const { computeMinuteIdx, idxToHHMM, tradeDateStr, collectBoardCashflowOnce } = require('./src/boardCashflow');
const moment = require('moment');

const app = express();
const PORT = 3000;

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// API接口
app.get('/api/topic-counts', async (req, res) => {
  try {
    const date = req.query.date || moment().format('YYYY-MM-DD');
    const data = await getTopicCountsByDate(date);
    res.json(data);
  } catch (error) {
    console.error('Error getting topic counts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 手动触发数据获取
app.get('/api/fetch-data', async (req, res) => {
  try {
    console.log('Manually fetching data...');
    const rawData = await fetchData();
    if (rawData) {
      const processedData = processData(rawData);
      await saveTopicCounts(processedData);
      console.log('Data saved successfully');
      res.json({ success: true, message: 'Data fetched and saved successfully' });
    } else {
      res.json({ success: false, message: 'Failed to fetch data' });
    }
  } catch (error) {
    console.error('Error fetching data manually:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/latest-topic-counts', async (req, res) => {
  try {
    const data = await getLatestTopicCounts();
    res.json(data);
  } catch (error) {
    console.error('Error getting latest topic counts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/is-trading-time', (req, res) => {
  res.json({ isTradingTime: isTradingTime() });
});

app.get('/api/should-refresh', (req, res) => {
  res.json({ shouldRefresh: shouldRefreshData() });
});

// ---- 板块资金流向（行业 t2 / 概念 t3）：实时采集 + 历史切换 ----
app.get('/api/board-cashflow/dates', async (req, res) => {
  try {
    res.json(await listBoardFlowDates());
  } catch (error) {
    console.error('Error listing board-cashflow dates:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/board-cashflow/live', async (req, res) => {
  const type = req.query.type || 't2';
  if (!['t2', 't3'].includes(type)) {
    return res.status(400).json({ error: 'type 仅支持 t2 / t3' });
  }
  try {
    const td = tradeDateStr();
    const idx = await getLatestMinuteIdx(td, type);
    const boards = idx >= 0 ? await getLatestSnapshot(td, type) : [];
    res.json({
      trade_date: td,
      board_type: type,
      minute_idx: idx,
      hhmm: idx >= 0 ? idxToHHMM(idx) : '',
      boards,
    });
  } catch (error) {
    console.error('Error getting board-cashflow live:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/board-cashflow/history', async (req, res) => {
  const type = req.query.type || 't2';
  const date = req.query.date || '';
  if (!['t2', 't3'].includes(type)) {
    return res.status(400).json({ error: 'type 仅支持 t2 / t3' });
  }
  try {
    const td = date || tradeDateStr();
    const hist = await getHistory(td, type);
    if (!hist.boards.length) {
      return res.status(404).json({ error: `${td} ${type} 无板块资金流数据` });
    }
    res.json(hist);
  } catch (error) {
    console.error('Error getting board-cashflow history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/board-cashflow/debug', async (req, res) => {
  try {
    const td = tradeDateStr();
    const now = new Date();
    res.json({
      trade_date: td,
      server_time: moment(now).format('YYYY-MM-DD HH:mm:ss'),
      in_trading_session: computeMinuteIdx(now) !== null,
      minute_idx_now: computeMinuteIdx(now),
      types: await getBoardFlowDayStatus(td),
    });
  } catch (error) {
    console.error('Error getting board-cashflow debug:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 抓取并保存题材数据。新接口按 date1 回看当天，收盘后同样能取到完整复盘数据，
// 因此启动时也无条件抓一次，避免非交易时段打开页面时库里没有当天数据。
async function fetchAndSaveTopicCounts() {
  try {
    console.log('Fetching topic data...');
    const rawData = await fetchData();
    if (rawData) {
      const processedData = processData(rawData);
      await saveTopicCounts(processedData);
      console.log('Data saved successfully');
    }
  } catch (error) {
    console.error('Error fetching topic data:', error);
  }
}

// 定时任务：每分钟获取一次数据
async function scheduledTask() {
  // 检查是否需要清理过期数据（每天凌晨0点执行）
  const now = moment();
  if (now.hour() === 0 && now.minute() === 0) {
    try {
      await deleteExpiredData();
      console.log('Daily expired data cleanup completed');
    } catch (error) {
      console.error('Error cleaning up expired data:', error);
    }
    try {
      await deleteExpiredBoardCashflow();
    } catch (error) {
      console.error('Error cleaning up expired board-cashflow data:', error);
    }
  }

  // 只在开盘时间获取数据
  if (isTradingTime() && shouldRefreshData()) {
    await fetchAndSaveTopicCounts();

    // 板块资金流向：交易时段内每分钟采集一次（东方财富）
    try {
      await collectBoardCashflowOnce();
    } catch (error) {
      console.error('Error in board-cashflow collection:', error);
    }
  }
}



// 初始化数据库
async function init() {
  try {
    await initDB();
    console.log('Database initialized successfully');
    
    // 删除2026-01-16的数据
    await deleteDataByDate('2026-01-16');
    
    // 清理过期数据
    await deleteExpiredData();
    console.log(`Data retention period: ${DATA_RETENTION_DAYS} days`);

    // 板块资金流：从「科学筹码」已采集库增量同步历史数据（缺失交易日才导，幂等、非阻塞）。
    maybeSeedBoardCashflow()
      .then((n) => { if (n > 0) console.log(`板块资金流种子导入完成：${n} 行`); })
      .catch((e) => console.warn('板块资金流种子导入失败（已忽略）：', e.message));
    // 板块资金流：保留最近 30 个交易日，启动即裁剪一次（后续由每日 00:00 定时清理）
    deleteExpiredBoardCashflow().catch((e) => console.warn('板块资金流过期清理失败（已忽略）：', e.message));
    
    // 启动时无条件抓一次当天题材数据（新接口按 date1 回看，收盘后也有数据）
    await fetchAndSaveTopicCounts();

    // 立即执行一次任务
    await scheduledTask();
    
    // 设置定时任务，每分钟执行一次
    setInterval(scheduledTask, 60000);
    
    // 启动服务器
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Error initializing application:', error);
  }
}

// 启动应用
init();