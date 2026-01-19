const express = require('express');
const path = require('path');
const { fetchData } = require('./src/dataFetcher');
const { processData } = require('./src/dataProcessor');
const { initDB, saveTopicCounts, getTopicCountsByDate, getLatestTopicCounts, deleteDataByDate, deleteExpiredData, DATA_RETENTION_DAYS } = require('./src/dataStorage');
const { isTradingTime, shouldRefreshData } = require('./src/timeChecker');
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
  }

  // 只在开盘时间获取数据
  if (isTradingTime() && shouldRefreshData()) {
    try {
      console.log('Fetching data...');
      const rawData = await fetchData();
      if (rawData) {
        const processedData = processData(rawData);
        await saveTopicCounts(processedData);
        console.log('Data saved successfully');
      }
    } catch (error) {
      console.error('Error in scheduled task:', error);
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