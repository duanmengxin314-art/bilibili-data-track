/**
 * 登录页面
 * 处理飞书OAuth登录流程
 */
import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Space, Alert, Spin } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore, authAPI } from '../stores/authStore';

const { Title, Text } = Typography;

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuthStore();

  // 如果已登录，重定向到控制台
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // 处理OAuth回调
  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    if (error) {
      setError('授权失败，请重试');
      return;
    }

    if (code && state) {
      handleOAuthCallback(code, state);
    }
  }, [searchParams]);

  // 处理OAuth回调
  const handleOAuthCallback = async (code: string, state: string) => {
    try {
      setLoading(true);
      setError(null);

      const { token, user } = await authAPI.feishuCallback(code, state);
      login(token, user);
      
      // 登录成功，重定向到控制台
      navigate('/dashboard', { replace: true });
    } catch (err) {
      console.error('OAuth回调处理失败:', err);
      setError(err instanceof Error ? err.message : '登录失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  // 处理飞书登录
  const handleFeishuLogin = async () => {
    try {
      setLoading(true);
      setError(null);

      const { authUrl } = await authAPI.getFeishuAuthUrl();
      
      // 跳转到飞书授权页面
      window.location.href = authUrl;
    } catch (err) {
      console.error('获取授权URL失败:', err);
      setError(err instanceof Error ? err.message : '获取授权链接失败，请重试');
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <Card
        style={{
          width: '100%',
          maxWidth: 400,
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          borderRadius: '12px'
        }}
        bodyStyle={{ padding: '40px' }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%', textAlign: 'center' }}>
          {/* Logo和标题 */}
          <div>
            <div style={{
              width: 64,
              height: 64,
              background: '#1890ff',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              color: '#fff',
              fontSize: '24px',
              fontWeight: 'bold'
            }}>
              飞
            </div>
            <Title level={2} style={{ margin: 0, color: '#262626' }}>
              飞书多维表格同步
            </Title>
            <Text type="secondary" style={{ fontSize: '16px' }}>
              使用飞书账号登录
            </Text>
          </div>

          {/* 错误提示 */}
          {error && (
            <Alert
              message={error}
              type="error"
              showIcon
              style={{ textAlign: 'left' }}
            />
          )}

          {/* 登录按钮 */}
          <Button
            type="primary"
            size="large"
            block
            loading={loading}
            onClick={handleFeishuLogin}
            style={{
              height: '48px',
              fontSize: '16px',
              borderRadius: '8px'
            }}
          >
            {loading ? (
              <Space>
                <Spin size="small" />
                <span>正在跳转...</span>
              </Space>
            ) : (
              '使用飞书账号登录'
            )}
          </Button>

          {/* 说明文字 */}
          <div style={{ textAlign: 'left' }}>
            <Text type="secondary" style={{ fontSize: '14px' }}>
              登录后您可以：
            </Text>
            <ul style={{ 
              margin: '8px 0 0 0', 
              paddingLeft: '20px',
              color: '#8c8c8c',
              fontSize: '14px'
            }}>
              <li>配置飞书应用和多维表格连接</li>
              <li>设置消息同步规则和过滤器</li>
              <li>监控同步状态和数据统计</li>
              <li>查看同步历史和错误日志</li>
            </ul>
          </div>
        </Space>
      </Card>
    </div>
  );
}