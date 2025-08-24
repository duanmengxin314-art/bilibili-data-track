/**
 * 飞书OAuth认证路由
 * 处理飞书OAuth登录流程、JWT令牌管理等
 */
import { Router, type Request, type Response } from 'express';
import {
  generateAuthUrl,
  generateState,
  getUserAccessToken,
  getUserInfo,
  saveUser,
  generateJWT,
  verifyJWT,
  getUserById
} from '../services/authService.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

// 存储状态参数（生产环境应使用Redis）
const stateStore: Map<string, { timestamp: number }> = new Map();

/**
 * 获取飞书OAuth授权URL
 * GET /api/auth/feishu/url
 */
router.get('/feishu/url', async (req: Request, res: Response): Promise<void> => {
  try {
    const state = generateState();
    
    // 存储状态参数，5分钟有效
    stateStore.set(state, { timestamp: Date.now() });
    
    // 清理过期的状态参数
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    for (const [key, value] of stateStore.entries()) {
      if (value.timestamp < fiveMinutesAgo) {
        stateStore.delete(key);
      }
    }
    
    const authUrl = generateAuthUrl(state);
    
    res.json({
      success: true,
      data: {
        authUrl,
        state
      }
    });
  } catch (error) {
    console.error('生成授权URL失败:', error);
    res.status(500).json({
      success: false,
      error: '生成授权URL失败'
    });
  }
});

/**
 * 飞书OAuth回调处理
 * POST /api/auth/feishu
 */
router.post('/feishu', async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, state } = req.body;
    
    if (!code || !state) {
      res.status(400).json({
        success: false,
        error: '缺少必要参数'
      });
      return;
    }
    
    // 验证状态参数
    const storedState = stateStore.get(state);
    if (!storedState) {
      res.status(400).json({
        success: false,
        error: '无效的状态参数'
      });
      return;
    }
    
    // 删除已使用的状态参数
    stateStore.delete(state);
    
    // 获取用户访问令牌
    const userAccessToken = await getUserAccessToken(code);
    
    // 获取用户信息
    const userInfo = await getUserInfo(userAccessToken);
    
    // 保存用户信息
    const savedUser = saveUser(userInfo);
    
    // 生成JWT令牌
    const token = generateJWT(userInfo);
    
    res.json({
      success: true,
      data: {
        token,
        user: {
          id: savedUser.user_id,
          name: savedUser.name,
          email: savedUser.email,
          avatar_url: savedUser.avatar_url,
          created_at: savedUser.created_at
        }
      }
    });
  } catch (error) {
    console.error('飞书OAuth认证失败:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : '认证失败'
    });
  }
});

/**
 * 验证令牌
 * GET /api/auth/verify
 */
router.get('/verify', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = getUserById(req.user!.userId);
    
    if (!user) {
      res.status(404).json({
        success: false,
        error: '用户不存在'
      });
      return;
    }
    
    res.json({
      success: true,
      data: {
        user: {
          id: user.user_id,
          name: user.name,
          email: user.email,
          avatar_url: user.avatar_url,
          created_at: user.created_at
        }
      }
    });
  } catch (error) {
    console.error('验证令牌失败:', error);
    res.status(500).json({
      success: false,
      error: '验证令牌失败'
    });
  }
});

/**
 * 用户登出
 * POST /api/auth/logout
 */
router.post('/logout', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    // 在实际应用中，这里可以将令牌加入黑名单
    // 由于我们使用的是无状态JWT，客户端删除令牌即可
    
    res.json({
      success: true,
      message: '登出成功'
    });
  } catch (error) {
    console.error('登出失败:', error);
    res.status(500).json({
      success: false,
      error: '登出失败'
    });
  }
});

/**
 * 获取当前用户信息
 * GET /api/auth/me
 */
router.get('/me', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = getUserById(req.user!.userId);
    
    if (!user) {
      res.status(404).json({
        success: false,
        error: '用户不存在'
      });
      return;
    }
    
    res.json({
      success: true,
      data: {
        user: {
          id: user.user_id,
          name: user.name,
          email: user.email,
          avatar_url: user.avatar_url,
          created_at: user.created_at
        }
      }
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({
      success: false,
      error: '获取用户信息失败'
    });
  }
});

export default router;