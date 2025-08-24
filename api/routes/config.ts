/**
 * 配置管理路由
 * 处理同步配置、API密钥管理、表格映射等
 */
import { Router, type Request, type Response } from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { encrypt, decrypt } from '../services/authService.js';
import { testFeishuConnection, createFeishuClient, getTableStructure } from '../services/feishuService.js';

const router = Router();

// 本地存储的配置数据（替代数据库）
interface SyncConfig {
  id: string;
  userId: string;
  name: string;
  appId: string;
  appSecretEncrypted: string;
  tableToken: string;
  fieldMapping: Record<string, string>;
  syncSettings: {
    syncInterval: number;
    batchSize: number;
    retryTimes: number;
    autoSync: boolean;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const configs: Map<string, SyncConfig> = new Map();

// 生成配置ID
function generateConfigId(): string {
  return 'config_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * 获取用户的所有同步配置
 * GET /api/config/sync-rules
 */
router.get('/sync-rules', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userConfigs = Array.from(configs.values())
      .filter(config => config.userId === req.user!.userId)
      .map(config => ({
        id: config.id,
        name: config.name,
        appId: config.appId,
        tableToken: config.tableToken,
        fieldMapping: config.fieldMapping,
        syncSettings: config.syncSettings,
        isActive: config.isActive,
        createdAt: config.createdAt,
        updatedAt: config.updatedAt
      }));

    res.json({
      success: true,
      data: {
        configs: userConfigs,
        total: userConfigs.length
      }
    });
  } catch (error) {
    console.error('获取同步配置失败:', error);
    res.status(500).json({
      success: false,
      error: '获取同步配置失败'
    });
  }
});

/**
 * 创建新的同步配置
 * POST /api/config/sync-rules
 */
router.post('/sync-rules', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      appId,
      appSecret,
      tableToken,
      fieldMapping = {},
      syncSettings = {
        syncInterval: 300,
        batchSize: 100,
        retryTimes: 3,
        autoSync: true
      }
    } = req.body;

    // 验证必要参数
    if (!name || !appId || !appSecret || !tableToken) {
      res.status(400).json({
        success: false,
        error: '缺少必要参数'
      });
      return;
    }

    // 检查配置名称是否重复
    const existingConfig = Array.from(configs.values())
      .find(config => config.userId === req.user!.userId && config.name === name);
    
    if (existingConfig) {
      res.status(400).json({
        success: false,
        error: '配置名称已存在'
      });
      return;
    }

    const configId = generateConfigId();
    const newConfig: SyncConfig = {
      id: configId,
      userId: (req as any).user.userId,
      name,
      appId,
      appSecretEncrypted: encrypt(appSecret),
      tableToken,
      fieldMapping,
      syncSettings,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    configs.set(configId, newConfig);

    res.json({
      success: true,
      data: {
        configId,
        config: {
          id: newConfig.id,
          name: newConfig.name,
          appId: newConfig.appId,
          tableToken: newConfig.tableToken,
          fieldMapping: newConfig.fieldMapping,
          syncSettings: newConfig.syncSettings,
          isActive: newConfig.isActive,
          createdAt: newConfig.createdAt,
          updatedAt: newConfig.updatedAt
        }
      }
    });
  } catch (error) {
    console.error('创建同步配置失败:', error);
    res.status(500).json({
      success: false,
      error: '创建同步配置失败'
    });
  }
});

/**
 * 更新同步配置
 * PUT /api/config/sync-rules/:configId
 */
router.put('/sync-rules/:configId', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { configId } = req.params;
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

    const {
      name,
      appId,
      appSecret,
      tableToken,
      fieldMapping,
      syncSettings,
      isActive
    } = req.body;

    // 更新配置
    if (name !== undefined) config.name = name;
    if (appId !== undefined) config.appId = appId;
    if (appSecret !== undefined) config.appSecretEncrypted = encrypt(appSecret);
    if (tableToken !== undefined) config.tableToken = tableToken;
    if (fieldMapping !== undefined) config.fieldMapping = fieldMapping;
    if (syncSettings !== undefined) config.syncSettings = { ...config.syncSettings, ...syncSettings };
    if (isActive !== undefined) config.isActive = isActive;
    
    config.updatedAt = new Date();
    configs.set(configId, config);

    res.json({
      success: true,
      data: {
        config: {
          id: config.id,
          name: config.name,
          appId: config.appId,
          tableToken: config.tableToken,
          fieldMapping: config.fieldMapping,
          syncSettings: config.syncSettings,
          isActive: config.isActive,
          createdAt: config.createdAt,
          updatedAt: config.updatedAt
        }
      }
    });
  } catch (error) {
    console.error('更新同步配置失败:', error);
    res.status(500).json({
      success: false,
      error: '更新同步配置失败'
    });
  }
});

/**
 * 删除同步配置
 * DELETE /api/config/sync-rules/:configId
 */
router.delete('/sync-rules/:configId', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { configId } = req.params;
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

    configs.delete(configId);

    res.json({
      success: true,
      message: '配置删除成功'
    });
  } catch (error) {
    console.error('删除同步配置失败:', error);
    res.status(500).json({
      success: false,
      error: '删除同步配置失败'
    });
  }
});

/**
 * 获取单个同步配置详情
 * GET /api/config/sync-rules/:configId
 */
router.get('/sync-rules/:configId', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { configId } = req.params;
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

    res.json({
      success: true,
      data: {
        config: {
          id: config.id,
          name: config.name,
          appId: config.appId,
          tableToken: config.tableToken,
          fieldMapping: config.fieldMapping,
          syncSettings: config.syncSettings,
          isActive: config.isActive,
          createdAt: config.createdAt,
          updatedAt: config.updatedAt
        }
      }
    });
  } catch (error) {
    console.error('获取配置详情失败:', error);
    res.status(500).json({
      success: false,
      error: '获取配置详情失败'
    });
  }
});

/**
 * 测试配置连接
 * POST /api/config/test-connection
 */
router.post('/test-connection', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { appId, appSecret, tableToken } = req.body;

    if (!appId || !appSecret || !tableToken) {
      res.status(400).json({
        success: false,
        error: '缺少必要参数'
      });
      return;
    }

    // 测试飞书API连接
    const isConnected = await testFeishuConnection(tableToken);
    
    if (isConnected) {
      res.json({
        success: true,
        message: '连接测试成功',
        data: {
          status: 'connected',
          timestamp: new Date().toISOString()
        }
      });
    } else {
      res.status(400).json({
        success: false,
        error: '连接测试失败：无法连接到飞书服务器或应用令牌无效'
      });
    }
  } catch (error) {
    console.error('测试连接失败:', error);
    res.status(500).json({
      success: false,
      error: '测试连接失败'
    });
  }
});

// 导出配置存储以供其他模块使用
export { configs };
// 获取飞书表格结构
router.get('/:id/tables/:tableId/structure', authenticateToken, async (req: Request, res: Response) => {
  try {
    const configId = req.params.id;
    const tableId = req.params.tableId;
    const config = configs.get(configId);
    
    if (!config) {
      return res.status(404).json({ error: '配置不存在' });
    }

    // 获取表格结构
    const structure = await getTableStructure(config.tableToken, tableId);
    
    res.json({
      success: true,
      data: structure
    });
  } catch (error) {
    console.error('获取表格结构失败:', error);
    res.status(500).json({ error: '获取表格结构失败' });
  }
});

// 获取飞书表格列表
router.get('/:id/tables', authenticateToken, async (req: Request, res: Response) => {
  try {
    const configId = req.params.id;
    const config = configs.get(configId);
    
    if (!config) {
      return res.status(404).json({ error: '配置不存在' });
    }

    // 获取表格列表
    const client = createFeishuClient(config.tableToken);
    const tables = await client.getTables();
    
    res.json({
      success: true,
      data: tables
    });
  } catch (error) {
    console.error('获取表格列表失败:', error);
    res.status(500).json({ error: '获取表格列表失败' });
  }
});

export default router;