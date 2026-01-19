const sqlite3 = require('sqlite3').verbose();

const DB_PATH = './topic_data.db';

// 直接执行删除操作
const db = new sqlite3.Database(DB_PATH);

console.log('Deleting data for date: 2026-01-16');

// 删除指定日期的数据
db.run(`DELETE FROM topic_counts WHERE date = ?`, ['2026-01-16'], function(err) {
  if (err) {
    console.error('Error deleting data:', err);
    db.close();
    process.exit(1);
    return;
  }
  
  console.log(`Data deleted successfully. ${this.changes} rows affected.`);
  db.close();
  process.exit(0);
});