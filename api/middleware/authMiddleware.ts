/**
 * 认证中间件
 * 验证JWT令牌并保护需要认证的API路由
 */
import { Request, Response, NextFunction } from 'express';
import { verifyJWT, getUserById } from '../services/authService.js';

// 扩展Request接口以包含用户信息
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        name: string;
        email?: string;
      };
    }
  }
}

/**
 * JWT认证中间件
 * 验证Authorization头中的Bearer令牌
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({
      success: false,
      error: '缺少访问令牌'
    });
    return;
  }

  try {
    const decoded = verifyJWT(token);
    
    // 验证用户是否存在
    const user = getUserById(decoded.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        error: '用户不存在'
      });
      return;
    }

    // 将用户信息添加到请求对象
    req.user = {
      userId: decoded.userId,
      name: decoded.name,
      email: decoded.email
    };

    next();
  } catch (error) {
    res.status(403).json({
      success: false,
      error: '无效的访问令牌'
    });
  }
}

/**
 * 可选认证中间件
 * 如果提供了令牌则验证，否则继续执行
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    next();
    return;
  }

  try {
    const decoded = verifyJWT(token);
    const user = getUserById(decoded.userId);
    
    if (user) {
      req.user = {
        userId: decoded.userId,
        name: decoded.name,
        email: decoded.email
      };
    }
  } catch (error) {
    // 忽略令牌验证错误，继续执行
    console.warn('可选认证令牌验证失败:', error);
  }

  next();
}

/**
 * 检查用户权限的中间件
 * 确保用户只能访问自己的资源
 */
export function checkUserPermission(req: Request, res: Response, next: NextFunction): void {
  const { userId } = req.params;
  
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: '需要认证'
    });
    return;
  }

  if (userId && userId !== req.user.userId) {
    res.status(403).json({
      success: false,
      error: '权限不足'
    });
    return;
  }

  next();
}