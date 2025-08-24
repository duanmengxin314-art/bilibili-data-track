/**
 * 控制台页面
 * 显示系统概览、同步状态和关键指标
 */
import React, { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Button,
  Table,
  Tag,
  Space,
  Typography,
  Progress,
  Alert,
  Spin
} from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';

const { Title, Text } = Typography;

// 系统状态接口
interface SystemStatus {
  status: 'running' | 'maintenance' | 'error';
  uptime: number;
  activeJobs: number;
  totalSynced: number;
  errorCount: number;
  lastSyncTime?: string;
}

// 同步任务接口
interface SyncJob {
  id: string;
  configId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startTime?: string;
  endTime?: string;
  processedCount: number;
  successCount: number;
  errorCount: number;
  createdAt: string;
}

export default function Dashboard() {
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [recentJobs, setRecentJobs] = useState<SyncJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { token } = useAuthStore();

  // 获取系统状态
  const fetchSystemStatus = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/monitor/status', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSystemStatus(data.data);
        }
      }
    } catch (err) {
      console.error('获取系统状态失败:', err);
    }
  };

  // 获取最近的同步任务
  const fetchRecentJobs = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/sync/jobs?limit=5', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setRecentJobs(data.data.jobs);
        }
      }
    } catch (err) {
      console.error('获取同步任务失败:', err);
    }
  };

  // 初始化数据
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        await Promise.all([
          fetchSystemStatus(),
          fetchRecentJobs()
        ]);
      } catch (err) {
        setError('加载数据失败');
      } finally {
        setLoading(false);
      }
    };

    loadData();

    // 定时刷新数据
    const interval = setInterval(() => {
      fetchSystemStatus();
      fetchRecentJobs();
    }, 30000); // 30秒刷新一次

    return () => clearInterval(interval);
  }, [token]);

  // 格式化运行时间
  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}小时${minutes}分钟`;
  };

  // 获取状态标签
  const getStatusTag = (status: string) => {
    const statusConfig = {
      running: { color: 'processing', icon: <SyncOutlined spin />, text: '运行中' },
      completed: { color: 'success', icon: <CheckCircleOutlined />, text: '已完成' },
      failed: { color: 'error', icon: <ExclamationCircleOutlined />, text: '失败' },
      pending: { color: 'default', icon: <ClockCircleOutlined />, text: '等待中' },
      cancelled: { color: 'default', icon: <PauseCircleOutlined />, text: '已取消' }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    
    return (
      <Tag color={config.color} icon={config.icon}>
        {config.text}
      </Tag>
    );
  };

  // 同步任务表格列配置
  const jobColumns = [
    {
      title: '任务ID',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => (
        <Text code style={{ fontSize: '12px' }}>
          {id.substring(0, 12)}...
        </Text>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status)
    },
    {
      title: '处理数量',
      key: 'processed',
      render: (record: SyncJob) => (
        <Space direction="vertical" size={0}>
          <Text style={{ fontSize: '12px' }}>总计: {record.processedCount}</Text>
          <Text style={{ fontSize: '12px', color: '#52c41a' }}>成功: {record.successCount}</Text>
          {record.errorCount > 0 && (
            <Text style={{ fontSize: '12px', color: '#ff4d4f' }}>失败: {record.errorCount}</Text>
          )}
        </Space>
      )
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (time: string) => new Date(time).toLocaleString()
    }
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>加载中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        message="加载失败"
        description={error}
        type="error"
        showIcon
        style={{ margin: '20px 0' }}
      />
    );
  }

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>控制台</Title>
        <Text type="secondary">系统概览和同步状态监控</Text>
      </div>

      {/* 系统状态卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="系统状态"
              value={systemStatus?.status === 'running' ? '正常运行' : '异常'}
              valueStyle={{ 
                color: systemStatus?.status === 'running' ? '#3f8600' : '#cf1322',
                fontSize: '18px'
              }}
              prefix={systemStatus?.status === 'running' ? 
                <CheckCircleOutlined style={{ color: '#3f8600' }} /> : 
                <ExclamationCircleOutlined style={{ color: '#cf1322' }} />
              }
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="运行时间"
              value={systemStatus ? formatUptime(systemStatus.uptime) : '0小时0分钟'}
              valueStyle={{ fontSize: '18px' }}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="活跃任务"
              value={systemStatus?.activeJobs || 0}
              valueStyle={{ fontSize: '18px' }}
              prefix={<SyncOutlined />}
            />
          </Card>
        </Col>
        
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总同步数"
              value={systemStatus?.totalSynced || 0}
              valueStyle={{ fontSize: '18px' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* 同步成功率 */}
      {systemStatus && (
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} lg={12}>
            <Card title="同步成功率" extra={<Button type="link">查看详情</Button>}>
              <Progress
                type="circle"
                percent={systemStatus.totalSynced > 0 ? 
                  Math.round(((systemStatus.totalSynced - systemStatus.errorCount) / systemStatus.totalSynced) * 100) : 
                  100
                }
                format={(percent) => `${percent}%`}
                size={120}
              />
              <div style={{ marginTop: 16, textAlign: 'center' }}>
                <Space direction="vertical" size={0}>
                  <Text>成功: {systemStatus.totalSynced - systemStatus.errorCount}</Text>
                  <Text type="secondary">失败: {systemStatus.errorCount}</Text>
                </Space>
              </div>
            </Card>
          </Col>
          
          <Col xs={24} lg={12}>
            <Card title="快速操作">
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Button 
                  type="primary" 
                  icon={<PlayCircleOutlined />} 
                  size="large" 
                  block
                >
                  启动新同步任务
                </Button>
                <Button 
                  icon={<SyncOutlined />} 
                  size="large" 
                  block
                >
                  刷新系统状态
                </Button>
                <Button 
                  type="dashed" 
                  size="large" 
                  block
                >
                  查看配置管理
                </Button>
              </Space>
            </Card>
          </Col>
        </Row>
      )}

      {/* 最近的同步任务 */}
      <Card 
        title="最近的同步任务" 
        extra={<Button type="link">查看全部</Button>}
      >
        <Table
          columns={jobColumns}
          dataSource={recentJobs}
          rowKey="id"
          pagination={false}
          size="small"
          locale={{ emptyText: '暂无同步任务' }}
        />
      </Card>
    </div>
  );
}