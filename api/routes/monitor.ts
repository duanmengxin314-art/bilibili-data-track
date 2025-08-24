/**
 * 监控路由
 * 提供系统状态监控、数据统计、错误日志等功能
 */
import { Router, type Request, type Response } from 'express';
import { authenticateToken, optionalAuth } from '../middleware/authMiddleware.js';

const router = Router();

// 系统状态接口
interface SystemStatus {
  status: 'running' | 'maintenance' | 'error';
  uptime: number;
  activeJobs: number;
  totalSynced: number;
  errorCount: number;
  lastSyncTime?: Date;
  memoryUsage: {
    used: number;
    total: number;
    percentage: number;
  };
}

// 错误日志接口
interface ErrorLog {
  id: string;
  userId?: string;
  level: 'error' | 'warning' | 'info';
  message: string;
  details?: any;
  timestamp: Date;
  source: string;
}

// 统计数据接口
interface SyncStats {
  totalMessages: number;
  successfulSyncs: number;
  failedSyncs: number;
  successRate: number;
  avgProcessingTime: number;
  dailyStats: {
    date: string;
    synced: number;
    errors: number;
  }[];
}

// 本地存储（替代数据库）
const errorLogs: Map<string, ErrorLog> = new Map();
const systemStartTime = Date.now();
let totalSyncedMessages = 0;
let totalErrors = 0;

// 生成错误日志ID
function generateLogId(): string {
  return 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// 记录错误日志
export function logError(level: 'error' | 'warning' | 'info', message: string, details?: any, userId?: string, source = 'system'): void {
  const logId = generateLogId();
  const errorLog: ErrorLog = {
    id: logId,
    userId,
    level,
    message,
    details,
    timestamp: new Date(),
    source
  };
  
  errorLogs.set(logId, errorLog);
  
  if (level === 'error') {
    totalErrors++;
  }
  
  // 保持最近1000条日志
  if (errorLogs.size > 1000) {
    const oldestKey = errorLogs.keys().next().value;
    errorLogs.delete(oldestKey);
  }
}

// 更新同步统计
export function updateSyncStats(success: boolean): void {
  totalSyncedMessages++;
  if (!success) {
    totalErrors++;
  }
}

/**
 * 获取系统状态
 * GET /api/monitor/status
 */
router.get('/status', optionalAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const uptime = Date.now() - systemStartTime;
    const memoryUsage = process.memoryUsage();
    
    // 模拟活跃任务数（实际应从任务存储中获取）
    const activeJobs = 2; // 这里应该从实际的任务存储中计算
    
    const systemStatus: SystemStatus = {
      status: 'running',
      uptime: Math.floor(uptime / 1000), // 转换为秒
      activeJobs,
      totalSynced: totalSyncedMessages,
      errorCount: totalErrors,
      lastSyncTime: new Date(),
      memoryUsage: {
        used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
        total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
        percentage: Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100)
      }
    };

    res.json({
      success: true,
      data: systemStatus
    });
  } catch (error) {
    console.error('获取系统状态失败:', error);
    res.status(500).json({
      success: false,
      error: '获取系统状态失败'
    });
  }
});

/**
 * 获取同步统计数据
 * GET /api/monitor/stats
 */
router.get('/stats', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { period = '7d' } = req.query;
    
    // 计算成功率
    const successfulSyncs = totalSyncedMessages - totalErrors;
    const successRate = totalSyncedMessages > 0 ? (successfulSyncs / totalSyncedMessages) * 100 : 0;
    
    // 生成每日统计数据（模拟）
    const dailyStats = [];
    const days = period === '30d' ? 30 : 7;
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      
      dailyStats.push({
        date: date.toISOString().split('T')[0],
        synced: Math.floor(Math.random() * 100) + 10, // 模拟数据
        errors: Math.floor(Math.random() * 5)
      });
    }
    
    const stats: SyncStats = {
      totalMessages: totalSyncedMessages,
      successfulSyncs,
      failedSyncs: totalErrors,
      successRate: Math.round(successRate * 100) / 100,
      avgProcessingTime: 1.5, // 模拟平均处理时间（秒）
      dailyStats
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('获取统计数据失败:', error);
    res.status(500).json({
      success: false,
      error: '获取统计数据失败'
    });
  }
});

/**
 * 获取错误日志
 * GET /api/monitor/logs
 */
router.get('/logs', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      level, 
      source,
      startDate,
      endDate 
    } = req.query;
    
    let logs = Array.from(errorLogs.values());
    
    // 只显示当前用户的日志（管理员可以看到所有日志）
    logs = logs.filter(log => !log.userId || log.userId === req.user!.userId);
    
    // 级别过滤
    if (level && typeof level === 'string') {
      logs = logs.filter(log => log.level === level);
    }
    
    // 来源过滤
    if (source && typeof source === 'string') {
      logs = logs.filter(log => log.source === source);
    }
    
    // 时间范围过滤
    if (startDate && typeof startDate === 'string') {
      const start = new Date(startDate);
      logs = logs.filter(log => log.timestamp >= start);
    }
    
    if (endDate && typeof endDate === 'string') {
      const end = new Date(endDate);
      logs = logs.filter(log => log.timestamp <= end);
    }
    
    // 排序（最新的在前）
    logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    
    // 分页
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedLogs = logs.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        logs: paginatedLogs,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: logs.length,
          totalPages: Math.ceil(logs.length / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('获取错误日志失败:', error);
    res.status(500).json({
      success: false,
      error: '获取错误日志失败'
    });
  }
});

/**
 * 清理错误日志
 * DELETE /api/monitor/logs
 */
router.delete('/logs', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { before, level } = req.body;
    
    let deletedCount = 0;
    
    for (const [key, log] of errorLogs.entries()) {
      // 只能删除自己的日志
      if (log.userId && log.userId !== req.user!.userId) {
        continue;
      }
      
      let shouldDelete = false;
      
      // 按时间删除
      if (before) {
        const beforeDate = new Date(before);
        if (log.timestamp < beforeDate) {
          shouldDelete = true;
        }
      }
      
      // 按级别删除
      if (level && log.level === level) {
        shouldDelete = true;
      }
      
      // 如果没有指定条件，删除所有用户日志
      if (!before && !level) {
        shouldDelete = true;
      }
      
      if (shouldDelete) {
        errorLogs.delete(key);
        deletedCount++;
      }
    }

    res.json({
      success: true,
      message: `已删除 ${deletedCount} 条日志`
    });
  } catch (error) {
    console.error('清理错误日志失败:', error);
    res.status(500).json({
      success: false,
      error: '清理错误日志失败'
    });
  }
});

/**
 * 获取实时监控数据
 * GET /api/monitor/realtime
 */
router.get('/realtime', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
    
    // 获取最近一分钟的日志
    const recentLogs = Array.from(errorLogs.values())
      .filter(log => log.timestamp >= oneMinuteAgo)
      .filter(log => !log.userId || log.userId === req.user!.userId);
    
    // 统计最近的错误
    const recentErrors = recentLogs.filter(log => log.level === 'error').length;
    const recentWarnings = recentLogs.filter(log => log.level === 'warning').length;
    
    const realtimeData = {
      timestamp: now.toISOString(),
      activeConnections: 1, // 模拟数据
      messagesPerMinute: Math.floor(Math.random() * 20) + 5,
      errorsPerMinute: recentErrors,
      warningsPerMinute: recentWarnings,
      systemLoad: {
        cpu: Math.floor(Math.random() * 30) + 10, // 模拟CPU使用率
        memory: Math.floor(Math.random() * 40) + 30, // 模拟内存使用率
        network: Math.floor(Math.random() * 50) + 20 // 模拟网络使用率
      }
    };

    res.json({
      success: true,
      data: realtimeData
    });
  } catch (error) {
    console.error('获取实时监控数据失败:', error);
    res.status(500).json({
      success: false,
      error: '获取实时监控数据失败'
    });
  }
});

// 初始化一些示例日志
logError('info', '系统启动', { version: '1.0.0' }, undefined, 'system');
logError('warning', '配置文件缺少某些可选参数', { missing: ['REDIS_URL'] }, undefined, 'config');

export default router;