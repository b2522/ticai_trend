const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const OLD_DB_PATH = './topic_data.db';
const NEW_DB_PATH = './topic_data_new.db';

// 确保新数据库文件不存在
if (fs.existsSync(NEW_DB_PATH)) {
  fs.unlinkSync(NEW_DB_PATH);
}

// 连接到旧数据库
const oldDb = new sqlite3.Database(OLD_DB_PATH);

// 连接到新数据库
const newDb = new sqlite3.Database(NEW_DB_PATH);

// 创建表结构
newDb.serialize(() => {
  newDb.run(`
    CREATE TABLE IF NOT EXISTS topic_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      topic_name TEXT NOT NULL,
      count INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('Error creating table:', err);
      return;
    }
    
    console.log('Table created successfully');
    
    // 复制非2026-01-16的数据
    oldDb.all(`SELECT * FROM topic_counts WHERE date != ?`, ['2026-01-16'], (err, rows) => {
      if (err) {
        console.error('Error reading data:', err);
        return;
      }
      
      console.log(`Found ${rows.length} rows to copy`);
      
      // 插入数据到新数据库
      const stmt = newDb.prepare(`
        INSERT INTO topic_counts (date, time, topic_name, count, created_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      
      let inserted = 0;
      
      rows.forEach(row => {
        stmt.run(row.date, row.time, row.topic_name, row.count, row.created_at, (err) => {
          if (err) {
            console.error('Error inserting row:', err);
          } else {
            inserted++;
          }
        });
      });
      
      stmt.finalize(() => {
        console.log(`Inserted ${inserted} rows`);
        
        // 关闭数据库连接
        oldDb.close();
        newDb.close();
        
        // 替换旧数据库文件
        if (fs.existsSync(OLD_DB_PATH)) {
          fs.unlinkSync(OLD_DB_PATH);
        }
        fs.renameSync(NEW_DB_PATH, OLD_DB_PATH);
        
        console.log('Database cleaned successfully');
        process.exit(0);
      });
    });
  });
});