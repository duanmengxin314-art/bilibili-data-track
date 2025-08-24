/**
 * 飞书OAuth认证服务
 * 处理飞书OAuth流程、JWT令牌管理和用户信息获取
 */
import jwt, { SignOptions } from 'jsonwebtoken';
import axios from 'axios';
import crypto from 'crypto-js';

// 飞书API配置
const FEISHU_CONFIG = {
  APP_ID: process.env.FEISHU_APP_ID || '',
  APP_SECRET: process.env.FEISHU_APP_SECRET || '',
  REDIRECT_URI: process.env.FEISHU_REDIRECT_URI || 'http://localhost:5173/auth/callback',
  API_BASE_URL: 'https://open.feishu.cn/open-apis'
};

// JWT配置
const JWT_SECRET: string = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN: string = process.env.JWT_EXPIRES_IN || '7d';

// 用户数据接口
interface FeishuUser {
  user_id: string;
  name: string;
  email?: string;
  avatar_url?: string;
}

// 本地存储的用户数据（替代数据库）
const users: Map<string, FeishuUser & { created_at: Date }> = new Map();

/**
 * 生成飞书OAuth授权URL
 */
export function generateAuthUrl(state: string): string {
  const params = new URLSearchParams({
    app_id: FEISHU_CONFIG.APP_ID,
    redirect_uri: FEISHU_CONFIG.REDIRECT_URI,
    response_type: 'code',
    scope: 'contact:user.base:readonly',
    state
  });
  
  return `https://open.feishu.cn/open-apis/authen/v1/authorize?${params.toString()}`;
}

/**
 * 获取飞书应用访问令牌
 */
export async function getAppAccessToken(): Promise<string> {
  try {
    const response = await axios.post(
      `${FEISHU_CONFIG.API_BASE_URL}/auth/v3/app_access_token/internal`,
      {
        app_id: FEISHU_CONFIG.APP_ID,
        app_secret: FEISHU_CONFIG.APP_SECRET
      },
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    if (response.data.code !== 0) {
      throw new Error(`获取应用访问令牌失败: ${response.data.msg}`);
    }

    return response.data.app_access_token;
  } catch (error) {
    console.error('获取飞书应用访问令牌失败:', error);
    throw new Error('获取应用访问令牌失败');
  }
}

/**
 * 通过授权码获取用户访问令牌
 */
export async function getUserAccessToken(code: string): Promise<string> {
  try {
    const appAccessToken = await getAppAccessToken();
    
    const response = await axios.post(
      `${FEISHU_CONFIG.API_BASE_URL}/authen/v1/oidc/access_token`,
      {
        grant_type: 'authorization_code',
        code
      },
      {
        headers: {
          'Authorization': `Bearer ${appAccessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (response.data.code !== 0) {
      throw new Error(`获取用户访问令牌失败: ${response.data.msg}`);
    }

    return response.data.data.access_token;
  } catch (error) {
    console.error('获取用户访问令牌失败:', error);
    throw new Error('获取用户访问令牌失败');
  }
}

/**
 * 获取用户信息
 */
export async function getUserInfo(userAccessToken: string): Promise<FeishuUser> {
  try {
    const response = await axios.get(
      `${FEISHU_CONFIG.API_BASE_URL}/authen/v1/user_info`,
      {
        headers: {
          'Authorization': `Bearer ${userAccessToken}`
        }
      }
    );

    if (response.data.code !== 0) {
      throw new Error(`获取用户信息失败: ${response.data.msg}`);
    }

    const userData = response.data.data;
    return {
      user_id: userData.user_id,
      name: userData.name,
      email: userData.email,
      avatar_url: userData.avatar_url
    };
  } catch (error) {
    console.error('获取用户信息失败:', error);
    throw new Error('获取用户信息失败');
  }
}

/**
 * 保存或更新用户信息（本地存储）
 */
export function saveUser(user: FeishuUser): FeishuUser & { created_at: Date } {
  const existingUser = users.get(user.user_id);
  const userData = {
    ...user,
    created_at: existingUser?.created_at || new Date()
  };
  
  users.set(user.user_id, userData);
  return userData;
}

/**
 * 根据用户ID获取用户信息
 */
export function getUserById(userId: string): (FeishuUser & { created_at: Date }) | null {
  return users.get(userId) || null;
}

/**
 * 生成JWT令牌
 */
export function generateJWT(user: FeishuUser): string {
  const payload = {
    userId: user.user_id,
    name: user.name,
    email: user.email
  };
  
  const options: SignOptions = {
    expiresIn: JWT_EXPIRES_IN as any
  };
  
  return jwt.sign(payload, JWT_SECRET, options);
}

/**
 * 验证JWT令牌
 */
export function verifyJWT(token: string): any {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    throw new Error('无效的访问令牌');
  }
}

/**
 * 生成随机状态参数
 */
export function generateState(): string {
  return crypto.lib.WordArray.random(16).toString();
}

/**
 * 加密敏感信息
 */
export function encrypt(text: string): string {
  return crypto.AES.encrypt(text, JWT_SECRET).toString();
}

/**
 * 解密敏感信息
 */
export function decrypt(encryptedText: string): string {
  const bytes = crypto.AES.decrypt(encryptedText, JWT_SECRET);
  return bytes.toString(crypto.enc.Utf8);
}