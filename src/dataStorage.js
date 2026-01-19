const sqlite3 = require('sqlite3').verbose();
const moment = require('moment');
// 设置moment使用北京时间
moment.locale('zh-cn');

const DB_PATH = './topic_data.db';
const DATA_RETENTION_DAYS = 30; // 数据保留30天，可根据需要修改

let db = null;

function initDB() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      
      // 创建表
      db.run(`
        CREATE TABLE IF NOT EXISTS topic_counts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp INTEGER NOT NULL,
          topic TEXT NOT NULL,
          count INTEGER NOT NULL,
          date TEXT NOT NULL
        )
      `, (err) => {
        if (err) {
          console.error('Error creating table:', err);
          reject(err);
          return;
        }
        
        // 创建索引以提高查询速度
        db.run(`CREATE INDEX IF NOT EXISTS idx_timestamp ON topic_counts(timestamp)`, (err) => {
          if (err) {
            console.error('Error creating index:', err);
            reject(err);
            return;
          }
          
          db.run(`CREATE INDEX IF NOT EXISTS idx_date ON topic_counts(date)`, (err) => {
            if (err) {
              console.error('Error creating index:', err);
              reject(err);
              return;
            }
            
            resolve();
          });
        });
      });
    });
  });
}

function saveTopicCounts(topicCounts) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }
    
    // 使用北京时间生成时间戳
    const timestamp = moment().unix();
    // 使用北京时间生成日期
    const date = moment().format('YYYY-MM-DD');
    
    const stmt = db.prepare(`INSERT INTO topic_counts (timestamp, topic, count, date) VALUES (?, ?, ?, ?)`);
    
    let errors = [];
    
    for (const [topic, count] of Object.entries(topicCounts)) {
      stmt.run(timestamp, topic, count, date, (err) => {
        if (err) {
          errors.push(err);
        }
      });
    }
    
    stmt.finalize((err) => {
      if (err) {
        errors.push(err);
      }
      
      if (errors.length > 0) {
        reject(errors);
      } else {
        resolve();
      }
    });
  });
}

function getTopicCountsByDate(date) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }
    
    db.all(`SELECT timestamp, topic, count FROM topic_counts WHERE date = ? ORDER BY timestamp`, [date], (err, rows) => {
      if (err) {
        console.error('Error querying database:', err);
        reject(err);
        return;
      }
      
      // 按时间分组
      const result = {};
      rows.forEach(row => {
        if (!result[row.timestamp]) {
          result[row.timestamp] = {};
        }
        result[row.timestamp][row.topic] = row.count;
      });
      
      resolve(result);
    });
  });
}

function getLatestTopicCounts() {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }
    
    db.get(`SELECT MAX(timestamp) as max_timestamp FROM topic_counts`, (err, row) => {
      if (err) {
        console.error('Error querying latest timestamp:', err);
        reject(err);
        return;
      }
      
      if (!row.max_timestamp) {
        resolve({});
        return;
      }
      
      db.all(`SELECT topic, count FROM topic_counts WHERE timestamp = ?`, [row.max_timestamp], (err, rows) => {
        if (err) {
          console.error('Error querying latest topic counts:', err);
          reject(err);
          return;
        }
        
        const result = {};
        rows.forEach(row => {
          result[row.topic] = row.count;
        });
        
        resolve(result);
      });
    });
  });
}

function deleteDataByDate(date) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }
    
    db.run(`DELETE FROM topic_counts WHERE date = ?`, [date], function(err) {
      if (err) {
        console.error(`Error deleting data for ${date}:`, err);
        reject(err);
        return;
      }
      console.log(`Deleted ${this.changes} rows for date ${date}`);
      resolve(this.changes);
    });
  });
}

function deleteExpiredData() {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database not initialized'));
      return;
    }
    
    // 计算过期日期（当前日期减去保留天数）
    const expiredDate = moment().subtract(DATA_RETENTION_DAYS, 'days').format('YYYY-MM-DD');
    console.log(`Checking for expired data before ${expiredDate}`);
    
    db.run(`DELETE FROM topic_counts WHERE date < ?`, [expiredDate], function(err) {
      if (err) {
        console.error('Error deleting expired data:', err);
        reject(err);
        return;
      }
      console.log(`Deleted ${this.changes} rows of expired data`);
      resolve(this.changes);
    });
  });
}

module.exports = { initDB, saveTopicCounts, getTopicCountsByDate, getLatestTopicCounts, deleteDataByDate, deleteExpiredData, DATA_RETENTION_DAYS };