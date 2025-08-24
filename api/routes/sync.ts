/**
 * 同步控制路由
 * 处理消息同步的启动、停止、状态查询等
 */
import { Router, type Request, type Response } from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { configs } from './config.js';
import { syncDataToFeishu, createFeishuClient } from '../services/feishuService.js';

const router = Router();

// 同步任务状态
type SyncJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

// 同步任务接口
interface SyncJob {
  id: string;
  configId: string;
  userId: string;
  status: SyncJobStatus;
  startTime?: Date;
  endTime?: Date;
  processedCount: number;
  successCount: number;
  errorCount: number;
  errorDetails?: any[];
  createdAt: Date;
}

// 同步记录接口
interface SyncRecord {
  id: string;
  jobId: string;
  messageId: string;
  messageType: string;
  originalData: any;
  transformedData?: any;
  syncStatus: 'pending' | 'success' | 'failed' | 'skipped';
  errorMessage?: string;
  messageTime: Date;
  syncedAt: Date;
}

// 本地存储（替代数据库）
const syncJobs: Map<string, SyncJob> = new Map();
const syncRecords: Map<string, SyncRecord> = new Map();
const activeSyncJobs: Set<string> = new Set();

// 生成ID
function generateJobId(): string {
  return 'job_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function generateRecordId(): string {
  return 'record_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * 启动同步任务
 * POST /api/sync/start
 */
router.post('/start', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { configId, immediate = false } = req.body;

    if (!configId) {
      res.status(400).json({
        success: false,
        error: '缺少配置ID'
      });
      return;
    }

    // 验证配置是否存在且属于当前用户
    const config = configs.get(configId);
    if (!config) {
      res.status(404).json({
        success: false,
        error: '配置不存在'
      });
      return;
    }

    if (config.userId !== req.user!.userId) {
      res.status(403).json({
        success: false,
        error: '权限不足'
      });
      return;
    }

    if (!config.isActive) {
      res.status(400).json({
        success: false,
        error: '配置已禁用'
      });
      return;
    }

    // 检查是否已有运行中的任务
    const runningJob = Array.from(syncJobs.values())
      .find(job => job.configId === configId && job.status === 'running');
    
    if (runningJob) {
      res.status(400).json({
        success: false,
        error: '已有同步任务正在运行',
        data: { jobId: runningJob.id }
      });
      return;
    }

    // 创建新的同步任务
    const jobId = generateJobId();
    const newJob: SyncJob = {
      id: jobId,
      configId,
      userId: req.user!.userId,
      status: immediate ? 'running' : 'pending',
      startTime: immediate ? new Date() : undefined,
      processedCount: 0,
      successCount: 0,
      errorCount: 0,
      createdAt: new Date()
    };

    syncJobs.set(jobId, newJob);
    
    if (immediate) {
      activeSyncJobs.add(jobId);
      // 启动真实的同步过程
      startRealSyncProcess(jobId, config);
    }

    res.json({
      success: true,
      data: {
        jobId,
        status: newJob.status,
        message: immediate ? '同步任务已启动' : '同步任务已创建，等待执行'
      }
    });
  } catch (error) {
    console.error('启动同步任务失败:', error);
    res.status(500).json({
      success: false,
      error: '启动同步任务失败'
    });
  }
});

/**
 * 停止同步任务
 * POST /api/sync/stop
 */
router.post('/stop', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { jobId } = req.body;

    if (!jobId) {
      res.status(400).json({
        success: false,
        error: '缺少任务ID'
      });
      return;
    }

    const job = syncJobs.get(jobId);
    if (!job) {
      res.status(404).json({
        success: false,
        error: '任务不存在'
      });
      return;
    }

    if (job.userId !== req.user!.userId) {
      res.status(403).json({
        success: false,
        error: '权限不足'
      });
      return;
    }

    if (job.status !== 'running' && job.status !== 'pending') {
      res.status(400).json({
        success: false,
        error: '任务不在运行状态'
      });
      return;
    }

    // 停止任务
    job.status = 'cancelled';
    job.endTime = new Date();
    syncJobs.set(jobId, job);
    activeSyncJobs.delete(jobId);

    res.json({
      success: true,
      message: '同步任务已停止'
    });
  } catch (error) {
    console.error('停止同步任务失败:', error);
    res.status(500).json({
      success: false,
      error: '停止同步任务失败'
    });
  }
});

/**
 * 获取同步任务状态
 * GET /api/sync/status/:jobId
 */
router.get('/status/:jobId', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { jobId } = req.params;
    const job = syncJobs.get(jobId);

    if (!job) {
      res.status(404).json({
        success: false,
        error: '任务不存在'
      });
      return;
    }

    if (job.userId !== req.user!.userId) {
      res.status(403).json({
        success: false,
        error: '权限不足'
      });
      return;
    }

    res.json({
      success: true,
      data: {
        job: {
          id: job.id,
          configId: job.configId,
          status: job.status,
          startTime: job.startTime,
          endTime: job.endTime,
          processedCount: job.processedCount,
          successCount: job.successCount,
          errorCount: job.errorCount,
          errorDetails: job.errorDetails,
          createdAt: job.createdAt
        }
      }
    });
  } catch (error) {
    console.error('获取任务状态失败:', error);
    res.status(500).json({
      success: false,
      error: '获取任务状态失败'
    });
  }
});

/**
 * 获取用户的同步任务列表
 * GET /api/sync/jobs
 */
router.get('/jobs', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    
    let userJobs = Array.from(syncJobs.values())
      .filter(job => job.userId === req.user!.userId);
    
    // 状态过滤
    if (status && typeof status === 'string') {
      userJobs = userJobs.filter(job => job.status === status);
    }
    
    // 排序（最新的在前）
    userJobs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    // 分页
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedJobs = userJobs.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        jobs: paginatedJobs.map(job => ({
          id: job.id,
          configId: job.configId,
          status: job.status,
          startTime: job.startTime,
          endTime: job.endTime,
          processedCount: job.processedCount,
          successCount: job.successCount,
          errorCount: job.errorCount,
          createdAt: job.createdAt
        })),
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: userJobs.length,
          totalPages: Math.ceil(userJobs.length / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('获取任务列表失败:', error);
    res.status(500).json({
      success: false,
      error: '获取任务列表失败'
    });
  }
});

/**
 * 获取同步记录
 * GET /api/sync/records/:jobId
 */
router.get('/records/:jobId', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { jobId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    // 验证任务权限
    const job = syncJobs.get(jobId);
    if (!job) {
      res.status(404).json({
        success: false,
        error: '任务不存在'
      });
      return;
    }

    if (job.userId !== req.user!.userId) {
      res.status(403).json({
        success: false,
        error: '权限不足'
      });
      return;
    }

    // 获取任务的同步记录
    let jobRecords = Array.from(syncRecords.values())
      .filter(record => record.jobId === jobId);
    
    // 排序（最新的在前）
    jobRecords.sort((a, b) => b.syncedAt.getTime() - a.syncedAt.getTime());
    
    // 分页
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedRecords = jobRecords.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        records: paginatedRecords,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: jobRecords.length,
          totalPages: Math.ceil(jobRecords.length / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('获取同步记录失败:', error);
    res.status(500).json({
      success: false,
      error: '获取同步记录失败'
    });
  }
});

/**
 * 启动真实的同步过程，使用飞书API
 */
async function startRealSyncProcess(jobId: string, config: any): Promise<void> {
  const job = syncJobs.get(jobId);
  if (!job) return;

  try {
    // 创建飞书客户端
     const feishuClient = createFeishuClient(config.tableToken);

    // 模拟获取需要同步的数据
    const mockMessages = [
      { id: 'msg_1', type: 'text', content: '测试消息1', sender: '用户A', time: new Date() },
      { id: 'msg_2', type: 'text', content: '测试消息2', sender: '用户B', time: new Date() },
      { id: 'msg_3', type: 'image', content: '图片消息', sender: '用户C', time: new Date() }
    ];

    // 准备同步数据
    const syncData = mockMessages.map(msg => ({
      fields: {
        '消息ID': msg.id,
        '消息类型': msg.type,
        '内容': msg.content,
        '发送者': msg.sender,
        '时间': msg.time.toISOString()
      }
    }));

    // 字段映射
    const fieldMapping = {
      '消息ID': 'message_id',
      '消息类型': 'message_type', 
      '内容': 'content',
      '发送者': 'sender',
      '时间': 'timestamp'
    };

    // 执行同步到飞书
    const result = await syncDataToFeishu(
      config.feishu_app_token,
      config.feishu_table_id || 'default_table',
      syncData,
      fieldMapping
    );

    // 更新任务状态
    job.processedCount = syncData.length;
    job.successCount = result.success || syncData.length;
    job.errorCount = result.failed || 0;
    job.errorDetails = result.errors || [];
    job.status = 'completed';
    job.endTime = new Date();
    syncJobs.set(jobId, job);
    activeSyncJobs.delete(jobId);

    // 创建同步记录
    syncData.forEach((data, index) => {
      const recordId = generateRecordId();
      const record: SyncRecord = {
        id: recordId,
        jobId,
        messageId: data.fields['消息ID'],
        messageType: data.fields['消息类型'],
        originalData: mockMessages[index],
        transformedData: data.fields,
        syncStatus: 'success',
        messageTime: new Date(data.fields['时间']),
        syncedAt: new Date()
      };
      syncRecords.set(recordId, record);
    });

  } catch (error) {
    console.error('同步过程失败:', error);
    job.status = 'failed';
    job.endTime = new Date();
    job.errorDetails = [error instanceof Error ? error.message : String(error)];
    syncJobs.set(jobId, job);
    activeSyncJobs.delete(jobId);
  }
}

/**
 * 模拟同步过程（向后兼容）
 */
function simulateSyncProcess(jobId: string): void {
  const job = syncJobs.get(jobId);
  if (!job) return;

  // 模拟处理一些消息
  const mockMessages = [
    { id: 'msg_1', type: 'text', content: '测试消息1', sender: '用户A', time: new Date() },
    { id: 'msg_2', type: 'text', content: '测试消息2', sender: '用户B', time: new Date() },
    { id: 'msg_3', type: 'image', content: '图片消息', sender: '用户C', time: new Date() }
  ];

  let processed = 0;
  const processMessage = () => {
    if (processed >= mockMessages.length || !activeSyncJobs.has(jobId)) {
      // 完成同步
      job.status = 'completed';
      job.endTime = new Date();
      syncJobs.set(jobId, job);
      activeSyncJobs.delete(jobId);
      return;
    }

    const message = mockMessages[processed];
    const recordId = generateRecordId();
    
    // 创建同步记录
    const record: SyncRecord = {
      id: recordId,
      jobId,
      messageId: message.id,
      messageType: message.type,
      originalData: message,
      transformedData: {
        content: message.content,
        sender: message.sender,
        timestamp: message.time.toISOString()
      },
      syncStatus: 'success',
      messageTime: message.time,
      syncedAt: new Date()
    };
    
    syncRecords.set(recordId, record);
    
    // 更新任务状态
    job.processedCount++;
    job.successCount++;
    syncJobs.set(jobId, job);
    
    processed++;
    
    // 继续处理下一条消息
    setTimeout(processMessage, 1000);
  };

  // 开始处理
  setTimeout(processMessage, 500);
}

export default router;