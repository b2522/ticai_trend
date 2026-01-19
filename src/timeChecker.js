const moment = require('moment');

function isTradingTime() {
  const now = moment();
  const hour = now.hour();
  const minute = now.minute();
  
  // 检查是否是交易日（暂时简化为周一到周五）
  const dayOfWeek = now.day();
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return false;
  }
  
  // 检查是否在开盘时间内
  // 9:25-11:30 或 13:00-15:00
  const isMorningSession = (hour === 9 && minute >= 25) || (hour === 10) || (hour === 11 && minute < 30);
  const isAfternoonSession = (hour === 13) || (hour === 14) || (hour === 15 && minute === 0);
  
  return isMorningSession || isAfternoonSession;
}

function shouldRefreshData() {
  const now = moment();
  const hour = now.hour();
  const minute = now.minute();
  
  // 15:00到第二天的9:15分，不刷新数据
  const isAfterMarket = (hour >= 15) || (hour < 9) || (hour === 9 && minute < 15);
  
  return !isAfterMarket;
}

module.exports = { isTradingTime, shouldRefreshData };