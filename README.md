# 题材数量趋势监控系统

## 项目介绍

这是一个基于 Node.js + SQLite + ECharts 的题材数量趋势监控系统，用于实时跟踪和可视化题材数量的变化趋势。系统特点包括：

- 实时数据抓取与存储
- 分钟级时间序列数据展示
- 交易时间自动识别与数据过滤
- 数据保留期管理与自动清理
- 响应式图表展示
- 支持部署在 Ubuntu 服务器上持久化运行

## 技术栈

- **后端**：Node.js + Express.js
- **数据库**：SQLite
- **前端**：ECharts + HTML/CSS/JavaScript
- **时间处理**：Moment.js

## 安装步骤

### 1. 环境准备

- **Node.js**：版本 14.0 或更高
- **npm**：版本 6.0 或更高
- **操作系统**：Windows、Linux 或 macOS

### 2. 克隆项目

```bash
git clone <项目仓库地址>
cd ticai_qty_trend_trae
```

### 3. 安装依赖

```bash
npm install
```

### 4. 启动服务

#### 开发环境

```bash
node server.js
```

服务将在 `http://localhost:3000` 启动。

#### 生产环境（Ubuntu 服务器）

1. **创建 systemd 服务文件**：

```bash
sudo nano /etc/systemd/system/ticai-trend.service
```

2. **配置服务文件**：

```ini
[Unit]
Description=Ticai Qty Trend Service
After=network.target

[Service]
Type=simple
User=root  # 生产环境建议创建专用用户
WorkingDirectory=/opt/ticai_qty_trend  # 项目根目录绝对路径
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=10s
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

3. **启动服务**：

```bash
sudo systemctl daemon-reload
sudo systemctl enable ticai-trend.service
sudo systemctl start ticai-trend.service
```

4. **查看服务状态**：

```bash
sudo systemctl status ticai-trend.service
```

## 使用方法

### 访问系统

在浏览器中访问 `http://服务器IP:3000` 即可查看题材数量趋势图表。

### 功能说明

- **实时数据**：系统会在交易时间自动抓取并更新数据
- **时间轴过滤**：只显示交易时间（09:25-11:30 和 13:00-15:00）的数据
- **题材排序**：鼠标悬停时，题材按照数量降序排列
- **曲线颜色**：每条曲线使用唯一颜色，便于区分
- **题材标签**：曲线末端显示所属题材名称
- **数据保留**：系统自动保留 30 天数据，过期数据会被清理

### 数据管理

- **手动删除指定日期数据**：修改 `server.js` 中的 `deleteDataByDate` 调用
- **调整数据保留期**：修改 `src/dataStorage.js` 中的 `DATA_RETENTION_DAYS` 常量

## 配置选项

### 1. 服务器配置

在 `server.js` 文件中，可修改以下配置：

- **端口**：默认 3000，可通过修改 `const PORT = 3000` 调整
- **定时任务**：默认每分钟执行一次，可通过修改 `setInterval(scheduledTask, 60000)` 调整

### 2. 数据存储配置

在 `src/dataStorage.js` 文件中，可修改以下配置：

- **数据保留期**：默认 30 天，可通过修改 `DATA_RETENTION_DAYS` 常量调整
- **数据库路径**：默认 `./topic_data.db`，可通过修改 `DB_PATH` 常量调整

### 3. 时间检查配置

在 `src/timeChecker.js` 文件中，可修改以下配置：

- **交易时间范围**：默认 09:25-11:30 和 13:00-15:00，可通过修改 `isTradingTime` 函数调整

## 故障排查

### 常见问题

1. **服务启动失败（status=217/USER）**
   - 原因：服务配置文件中的用户不存在
   - 解决：修改 `User` 字段为系统中存在的用户

2. **SQLite 错误（invalid ELF header）**
   - 原因：依赖包在不同操作系统上安装
   - 解决：在目标系统上重新安装依赖：`rm -rf node_modules && npm install`

3. **数据库被锁定**
   - 原因：多个进程同时访问数据库
   - 解决：确保只有一个服务实例运行，或重启系统

### 查看日志

- **开发环境**：控制台输出
- **生产环境**：`sudo journalctl -u ticai-trend.service`

## 部署建议

1. **生产环境**：使用 systemd 服务管理，确保持久化运行
2. **数据备份**：定期备份 `topic_data.db` 文件
3. **监控**：可添加系统监控，当服务异常时发送告警
4. **安全**：生产环境建议使用非 root 用户运行服务

## 项目结构

```
ticai_qty_trend_trae/
├── server.js          # 主服务器文件
├── public/            # 前端静态文件
│   └── index.html     # 主页面
├── src/               # 源代码目录
│   ├── dataFetcher.js   # 数据抓取
│   ├── dataProcessor.js # 数据处理
│   ├── dataStorage.js   # 数据存储
│   └── timeChecker.js   # 时间检查
├── package.json       # 依赖配置
├── package-lock.json  # 依赖锁定
├── topic_data.db      # SQLite 数据库文件
└── README.md          # 项目说明
```

## 许可证

MIT License

## 更新日志

- **v1.0.0**：初始版本，实现基本功能
- **v1.0.1**：添加数据保留期管理
- **v1.0.2**：优化时间过滤逻辑
- **v1.0.3**：添加 Ubuntu 部署支持