/**
 * 数据监控页面
 * 实时状态监控、数据统计分析、错误日志管理
 */
import React, { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Table,
  Button,
  Space,
  Typography,
  Tabs,
  Tag,
  Select,
  DatePicker,
  Statistic,
  Progress,
  Alert,
  Modal,
  Input,
  Popconfirm,
  message,
  Empty,
  Spin
} from 'antd';
import {
  ReloadOutlined,
  DownloadOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  BarChartOutlined,
  BugOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { TextArea } = Input;

// 系统状态接口
interface SystemStatus {
  status: 'running' | 'maintenance' | 'error';
  uptime: number;
  activeJobs: number;
  totalSynced: number;
  errorCount: number;
  lastSyncTime?: string;
  memoryUsage: number;
  cpuUsage: number;
}

// 统计数据接口
interface SyncStats {
  totalJobs: number;
  successJobs: number;
  failedJobs: number;
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
  avgProcessTime: number;
  successRate: number;
}

// 错误日志接口
interface ErrorLog {
  id: string;
  level: 'error' | 'warning' | 'info';
  message: string;
  details?: string;
  source: string;
  timestamp: string;
  jobId?: string;
  configId?: string;
}

// 实时数据接口
interface RealtimeData {
  timestamp: string;
  activeJobs: number;
  successRate: number;
  errorRate: number;
  throughput: number;
}

export default function Monitor() {
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [syncStats, setSyncStats] = useState<SyncStats | null>(null);
  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>([]);
  const [realtimeData, setRealtimeData] = useState<RealtimeData[]>([]);
  const [loading, setLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logDetailVisible, setLogDetailVisible] = useState(false);
  const [selectedLog, setSelectedLog] = useState<ErrorLog | null>(null);
  const [logFilters, setLogFilters] = useState({
    level: '',
    source: '',
    dateRange: null as any
  });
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

  // 获取统计数据
  const fetchSyncStats = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/monitor/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSyncStats(data.data);
        }
      }
    } catch (err) {
      console.error('获取统计数据失败:', err);
    }
  };

  // 获取错误日志
  const fetchErrorLogs = async () => {
    try {
      setLogsLoading(true);
      const params = new URLSearchParams();
      
      if (logFilters.level) {
        params.append('level', logFilters.level);
      }
      if (logFilters.source) {
        params.append('source', logFilters.source);
      }
      if (logFilters.dateRange && logFilters.dateRange.length === 2) {
        params.append('startTime', logFilters.dateRange[0].toISOString());
        params.append('endTime', logFilters.dateRange[1].toISOString());
      }
      
      const response = await fetch(`http://localhost:3001/api/monitor/logs?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setErrorLogs(data.data.logs);
        }
      }
    } catch (err) {
      message.error('获取错误日志失败');
    } finally {
      setLogsLoading(false);
    }
  };

  // 获取实时数据
  const fetchRealtimeData = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/monitor/realtime', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setRealtimeData(prev => {
            const newData = [...prev, data.data].slice(-20); // 保留最近20个数据点
            return newData;
          });
        }
      }
    } catch (err) {
      console.error('获取实时数据失败:', err);
    }
  };

  // 清除错误日志
  const clearErrorLogs = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/monitor/logs', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        message.success('错误日志已清除');
        fetchErrorLogs();
      }
    } catch (err) {
      message.error('清除错误日志失败');
    }
  };

  // 导出日志
  const exportLogs = async () => {
    try {
      const params = new URLSearchParams();
      params.append('format', 'csv');
      
      if (logFilters.level) {
        params.append('level', logFilters.level);
      }
      if (logFilters.source) {
        params.append('source', logFilters.source);
      }
      if (logFilters.dateRange && logFilters.dateRange.length === 2) {
        params.append('startTime', logFilters.dateRange[0].toISOString());
        params.append('endTime', logFilters.dateRange[1].toISOString());
      }
      
      const response = await fetch(`http://localhost:3001/api/monitor/logs/export?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `error_logs_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        message.success('日志导出成功');
      }
    } catch (err) {
      message.error('导出日志失败');
    }
  };

  // 刷新所有数据
  const refreshAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchSystemStatus(),
        fetchSyncStats(),
        fetchErrorLogs()
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAllData();
    
    // 定时刷新数据
    const statusInterval = setInterval(fetchSystemStatus, 10000); // 10秒刷新状态
    const realtimeInterval = setInterval(fetchRealtimeData, 5000); // 5秒刷新实时数据
    
    return () => {
      clearInterval(statusInterval);
      clearInterval(realtimeInterval);
    };
  }, [token]);

  useEffect(() => {
    fetchErrorLogs();
  }, [logFilters]);

  // 获取日志级别标签
  const getLogLevelTag = (level: string) => {
    const levelConfig = {
      error: { color: 'red', text: '错误' },
      warning: { color: 'orange', text: '警告' },
      info: { color: 'blue', text: '信息' }
    };
    
    const config = levelConfig[level as keyof typeof levelConfig] || levelConfig.info;
    
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  // 错误日志表格列
  const logColumns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '级别',
      dataIndex: 'level',
      key: 'level',
      width: 80,
      render: (level: string) => getLogLevelTag(level)
    },
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      width: 120
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
      ellipsis: true
    },
    {
      title: '任务ID',
      dataIndex: 'jobId',
      key: 'jobId',
      width: 120,
      render: (jobId: string) => jobId ? (
        <Text code style={{ fontSize: '12px' }}>
          {jobId.substring(0, 8)}...
        </Text>
      ) : '-'
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (record: ErrorLog) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          size="small"
          onClick={() => {
            setSelectedLog(record);
            setLogDetailVisible(true);
          }}
        >
          详情
        </Button>
      )
    }
  ];

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2} style={{ margin: 0 }}>数据监控</Title>
          <Text type="secondary">实时状态监控、数据统计分析、错误日志管理</Text>
        </div>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          loading={loading}
          onClick={refreshAllData}
        >
          刷新数据
        </Button>
      </div>

      <Tabs defaultActiveKey="status">
        {/* 系统状态 */}
        <TabPane tab={<span><BarChartOutlined />系统状态</span>} key="status">
          {/* 系统指标卡片 */}
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="系统状态"
                  value={systemStatus?.status === 'running' ? '正常' : '异常'}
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
                  title="内存使用率"
                  value={systemStatus?.memoryUsage || 0}
                  suffix="%"
                  valueStyle={{ fontSize: '18px' }}
                />
                <Progress 
                  percent={systemStatus?.memoryUsage || 0} 
                  size="small" 
                  status={systemStatus && systemStatus.memoryUsage > 80 ? 'exception' : 'normal'}
                  style={{ marginTop: 8 }}
                />
              </Card>
            </Col>
            
            <Col xs={24} sm={12} lg={6}>
              <Card>
                <Statistic
                  title="CPU使用率"
                  value={systemStatus?.cpuUsage || 0}
                  suffix="%"
                  valueStyle={{ fontSize: '18px' }}
                />
                <Progress 
                  percent={systemStatus?.cpuUsage || 0} 
                  size="small" 
                  status={systemStatus && systemStatus.cpuUsage > 80 ? 'exception' : 'normal'}
                  style={{ marginTop: 8 }}
                />
              </Card>
            </Col>
          </Row>

          {/* 同步统计 */}
          {syncStats && (
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={12}>
                <Card title="同步任务统计">
                  <Row gutter={16}>
                    <Col span={8}>
                      <Statistic
                        title="总任务数"
                        value={syncStats.totalJobs}
                        valueStyle={{ fontSize: '16px' }}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="成功任务"
                        value={syncStats.successJobs}
                        valueStyle={{ fontSize: '16px', color: '#3f8600' }}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="失败任务"
                        value={syncStats.failedJobs}
                        valueStyle={{ fontSize: '16px', color: '#cf1322' }}
                      />
                    </Col>
                  </Row>
                </Card>
              </Col>
              
              <Col xs={24} lg={12}>
                <Card title="数据处理统计">
                  <Row gutter={16}>
                    <Col span={8}>
                      <Statistic
                        title="总记录数"
                        value={syncStats.totalRecords}
                        valueStyle={{ fontSize: '16px' }}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="成功记录"
                        value={syncStats.successRecords}
                        valueStyle={{ fontSize: '16px', color: '#3f8600' }}
                      />
                    </Col>
                    <Col span={8}>
                      <Statistic
                        title="失败记录"
                        value={syncStats.failedRecords}
                        valueStyle={{ fontSize: '16px', color: '#cf1322' }}
                      />
                    </Col>
                  </Row>
                  <div style={{ marginTop: 16 }}>
                    <Text>成功率: </Text>
                    <Text strong style={{ color: '#3f8600' }}>
                      {syncStats.successRate.toFixed(2)}%
                    </Text>
                  </div>
                </Card>
              </Col>
            </Row>
          )}
        </TabPane>

        {/* 错误日志 */}
        <TabPane tab={<span><BugOutlined />错误日志</span>} key="logs">
          <Card
            title="错误日志管理"
            extra={
              <Space>
                <Button
                  icon={<DownloadOutlined />}
                  onClick={exportLogs}
                >
                  导出日志
                </Button>
                <Popconfirm
                  title="确定要清除所有错误日志吗？"
                  onConfirm={clearErrorLogs}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button
                    icon={<DeleteOutlined />}
                    danger
                  >
                    清除日志
                  </Button>
                </Popconfirm>
              </Space>
            }
          >
            {/* 过滤器 */}
            <div style={{ marginBottom: 16 }}>
              <Space wrap>
                <Select
                  placeholder="选择日志级别"
                  style={{ width: 120 }}
                  value={logFilters.level}
                  onChange={(value) => setLogFilters(prev => ({ ...prev, level: value }))}
                  allowClear
                >
                  <Option value="error">错误</Option>
                  <Option value="warning">警告</Option>
                  <Option value="info">信息</Option>
                </Select>
                
                <Select
                  placeholder="选择来源"
                  style={{ width: 150 }}
                  value={logFilters.source}
                  onChange={(value) => setLogFilters(prev => ({ ...prev, source: value }))}
                  allowClear
                >
                  <Option value="auth">认证服务</Option>
                  <Option value="sync">同步服务</Option>
                  <Option value="config">配置服务</Option>
                  <Option value="feishu">飞书API</Option>
                </Select>
                
                <RangePicker
                  placeholder={['开始时间', '结束时间']}
                  value={logFilters.dateRange}
                  onChange={(dates) => setLogFilters(prev => ({ ...prev, dateRange: dates }))}
                  showTime
                />
              </Space>
            </div>

            <Table
              columns={logColumns}
              dataSource={errorLogs}
              rowKey="id"
              loading={logsLoading}
              pagination={{ 
                pageSize: 20,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
              locale={{ emptyText: '暂无错误日志' }}
              scroll={{ x: 800 }}
            />
          </Card>
        </TabPane>

        {/* 实时监控 */}
        <TabPane tab={<span><ClockCircleOutlined />实时监控</span>} key="realtime">
          <Card title="实时数据监控">
            {realtimeData.length === 0 ? (
              <Empty description="暂无实时数据" />
            ) : (
              <div>
                <Alert
                  message="实时监控"
                  description="数据每5秒自动刷新，显示最近20个数据点"
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
                
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={12}>
                    <Card size="small" title="活跃任务数">
                      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Statistic
                          value={realtimeData[realtimeData.length - 1]?.activeJobs || 0}
                          valueStyle={{ fontSize: '48px' }}
                        />
                      </div>
                    </Card>
                  </Col>
                  
                  <Col xs={24} lg={12}>
                    <Card size="small" title="成功率">
                      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Progress
                          type="circle"
                          percent={Math.round(realtimeData[realtimeData.length - 1]?.successRate || 0)}
                          size={150}
                        />
                      </div>
                    </Card>
                  </Col>
                </Row>
              </div>
            )}
          </Card>
        </TabPane>
      </Tabs>

      {/* 日志详情模态框 */}
      <Modal
        title="错误日志详情"
        open={logDetailVisible}
        onCancel={() => {
          setLogDetailVisible(false);
          setSelectedLog(null);
        }}
        footer={[
          <Button key="close" onClick={() => {
            setLogDetailVisible(false);
            setSelectedLog(null);
          }}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedLog && (
          <div>
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <Text strong>时间: </Text>
                <Text>{dayjs(selectedLog.timestamp).format('YYYY-MM-DD HH:mm:ss')}</Text>
              </div>
              
              <div>
                <Text strong>级别: </Text>
                {getLogLevelTag(selectedLog.level)}
              </div>
              
              <div>
                <Text strong>来源: </Text>
                <Text>{selectedLog.source}</Text>
              </div>
              
              {selectedLog.jobId && (
                <div>
                  <Text strong>任务ID: </Text>
                  <Text code>{selectedLog.jobId}</Text>
                </div>
              )}
              
              {selectedLog.configId && (
                <div>
                  <Text strong>配置ID: </Text>
                  <Text code>{selectedLog.configId}</Text>
                </div>
              )}
              
              <div>
                <Text strong>消息: </Text>
                <div style={{ marginTop: 8 }}>
                  <TextArea
                    value={selectedLog.message}
                    rows={3}
                    readOnly
                  />
                </div>
              </div>
              
              {selectedLog.details && (
                <div>
                  <Text strong>详细信息: </Text>
                  <div style={{ marginTop: 8 }}>
                    <TextArea
                      value={selectedLog.details}
                      rows={6}
                      readOnly
                    />
                  </div>
                </div>
              )}
            </Space>
          </div>
        )}
      </Modal>
    </div>
  );
}