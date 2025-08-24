/**
 * 认证状态管理
 * 使用Zustand管理用户登录状态、JWT令牌等
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 用户信息接口
interface User {
  id: string;
  name: string;
  email?: string;
  avatar_url?: string;
  created_at: string;
}

// 认证状态接口
interface AuthState {
  // 状态
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  
  // 操作
  login: (token: string, user: User) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  updateUser: (user: Partial<User>) => void;
  
  // 异步操作
  verifyToken: () => Promise<boolean>;
  refreshUserInfo: () => Promise<void>;
}

// API基础URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

// HTTP请求工具
const apiRequest = async (url: string, options: RequestInit = {}) => {
  const response = await fetch(`${API_BASE_URL}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: '网络错误' }));
    throw new Error(errorData.error || `HTTP ${response.status}`);
  }
  
  return response.json();
};

// 创建认证store
export const useAuthStore = create<AuthState>()(  persist(
    (set, get) => ({
      // 初始状态
      isAuthenticated: false,
      user: null,
      token: null,
      loading: false,
      error: null,
      
      // 登录
      login: (token: string, user: User) => {
        set({
          isAuthenticated: true,
          user,
          token,
          error: null
        });
      },
      
      // 登出
      logout: () => {
        set({
          isAuthenticated: false,
          user: null,
          token: null,
          error: null
        });
      },
      
      // 设置加载状态
      setLoading: (loading: boolean) => {
        set({ loading });
      },
      
      // 设置错误
      setError: (error: string | null) => {
        set({ error });
      },
      
      // 清除错误
      clearError: () => {
        set({ error: null });
      },
      
      // 更新用户信息
      updateUser: (userData: Partial<User>) => {
        const { user } = get();
        if (user) {
          set({ user: { ...user, ...userData } });
        }
      },
      
      // 验证令牌
      verifyToken: async () => {
        const { token } = get();
        
        if (!token) {
          return false;
        }
        
        try {
          set({ loading: true, error: null });
          
          const response = await apiRequest('/api/auth/verify', {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          
          if (response.success && response.data.user) {
            set({
              isAuthenticated: true,
              user: response.data.user,
              loading: false
            });
            return true;
          } else {
            // 令牌无效，清除认证状态
            get().logout();
            set({ loading: false });
            return false;
          }
        } catch (error) {
          console.error('验证令牌失败:', error);
          get().logout();
          set({ 
            loading: false,
            error: error instanceof Error ? error.message : '验证失败'
          });
          return false;
        }
      },
      
      // 刷新用户信息
      refreshUserInfo: async () => {
        const { token } = get();
        
        if (!token) {
          throw new Error('未登录');
        }
        
        try {
          set({ loading: true, error: null });
          
          const response = await apiRequest('/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          
          if (response.success && response.data.user) {
            set({
              user: response.data.user,
              loading: false
            });
          } else {
            throw new Error('获取用户信息失败');
          }
        } catch (error) {
          console.error('刷新用户信息失败:', error);
          set({ 
            loading: false,
            error: error instanceof Error ? error.message : '刷新失败'
          });
          throw error;
        }
      }
    }),
    {
      name: 'auth-storage', // 本地存储的key
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        token: state.token
      }), // 只持久化这些字段
    }
  )
);

// 认证相关的API函数
export const authAPI = {
  // 获取飞书OAuth授权URL
  getFeishuAuthUrl: async (): Promise<{ authUrl: string; state: string }> => {
    const response = await apiRequest('/api/auth/feishu/url');
    if (response.success) {
      return response.data;
    }
    throw new Error(response.error || '获取授权URL失败');
  },
  
  // 飞书OAuth回调处理
  feishuCallback: async (code: string, state: string): Promise<{ token: string; user: User }> => {
    const response = await apiRequest('/api/auth/feishu', {
      method: 'POST',
      body: JSON.stringify({ code, state })
    });
    
    if (response.success) {
      return response.data;
    }
    throw new Error(response.error || '认证失败');
  },
  
  // 登出
  logout: async (token: string): Promise<void> => {
    await apiRequest('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
  }
};