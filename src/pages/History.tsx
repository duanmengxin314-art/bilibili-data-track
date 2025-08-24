/**
 * 历史记录页面
 * 同步历史查询、数据回溯功能、操作审计日志
 */
import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Tabs,
  Tag,
  Select,
  DatePicker,
  Input,
  Modal,
  Descriptions,
  Timeline,
  Alert,
  Statistic,
  Progress,
  Tooltip,
  message,
  Empty,
  Row,
  Col
} from 'antd';
import {
  HistoryOutlined,
  SyncOutlined,
  AuditOutlined,
  SearchOutlined,
  EyeOutlined,
  DownloadOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  StopOutlined,
  PlayCircleOutlined
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { Search } = Input;
const { TextArea } = Input;

// 同步历史记录接口
interface SyncHistory {
  id: string;
  jobId: string;
  configId: string;
  configName: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startTime: string;
  endTime?: string;
  duration?: number;
  processedCount: number;
  successCount: number;
  errorCount: number;
  errorMessage?: string;
  createdBy: string;
  createdAt: string;
}

// 数据记录接口
interface DataRecord {
  id: string;
  syncHistoryId: string;
  recordId: string;
  sourceData: any;
  targetData?: any;
  status: 'success' | 'failed' | 'skipped';
  errorMessage?: string;
  processedAt: string;
}

// 操作审计日志接口
interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: any;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

export default function History() {
  const [syncHistories, setSyncHistories] = useState<SyncHistory[]>([]);
  const [dataRecords, setDataRecords] = useState<DataRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [configs, setConfigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<SyncHistory | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<DataRecord | null>(null);
  const [filters, setFilters] = useState({
    configId: '',
    status: '',
    dateRange: null as any,
    keyword: ''
  });
  const [recordFilters, setRecordFilters] = useState({
    status: '',
    keyword: ''
  });
  const [auditFilters, setAuditFilters] = useState({
    action: '',
    resource: '',
    dateRange: null as any,
    keyword: ''
  });
  const { token } = useAuthStore();

  // 获取配置列表
  const fetchConfigs = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/config', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setConfigs(data.data);
        }
      }
    } catch (err) {
      console.error('获取配置列表失败:', err);
    }
  };

  // 获取同步历史
  const fetchSyncHistories = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (filters.configId) {
        params.append('configId', filters.configId);
      }
      if (filters.status) {
        params.append('status', filters.status);
      }
      if (filters.keyword) {
        params.append('keyword', filters.keyword);
      }
      if (filters.dateRange && filters.dateRange.length === 2) {
        params.append('startTime', filters.dateRange[0].toISOString());
        params.append('endTime', filters.dateRange[1].toISOString());
      }
      
      const response = await fetch(`http://localhost:3001/api/sync/history?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSyncHistories(data.data.histories);
        }
      }
    } catch (err) {
      message.error('获取同步历史失败');
    } finally {
      setLoading(false);
    }
  };

  // 获取数据记录
  const fetchDataRecords = async (syncHistoryId: string) => {
    try {
      const params = new URLSearchParams();
      
      if (recordFilters.status) {
        params.append('status', recordFilters.status);
      }
      if (recordFilters.keyword) {
        params.append('keyword', recordFilters.keyword);
      }
      
      const response = await fetch(`http://localhost:3001/api/sync/history/${syncHistoryId}/records?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setDataRecords(data.data.records);
        }
      }
    } catch (err) {
      message.error('获取数据记录失败');
    }
  };

  // 获取审计日志
  const fetchAuditLogs = async () => {
    try {
      const params = new URLSearchParams();
      
      if (auditFilters.action) {
        params.append('action', auditFilters.action);
      }
      if (auditFilters.resource) {
        params.append('resource', auditFilters.resource);
      }
      if (auditFilters.keyword) {
        params.append('keyword', auditFilters.keyword);
      }
      if (auditFilters.dateRange && auditFilters.dateRange.length === 2) {
        params.append('startTime', auditFilters.dateRange[0].toISOString());
        params.append('endTime', auditFilters.dateRange[1].toISOString());
      }
      
      const response = await fetch(`http://localhost:3001/api/audit/logs?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setAuditLogs(data.data.logs);
        }
      }
    } catch (err) {
      message.error('获取审计日志失败');
    }
  };

  // 导出历史记录
  const exportHistory = async () => {
    try {
      const params = new URLSearchParams();
      params.append('format', 'csv');
      
      if (filters.configId) {
        params.append('configId', filters.configId);
      }
      if (filters.status) {
        params.append('status', filters.status);
      }
      if (filters.dateRange && filters.dateRange.length === 2) {
        params.append('startTime', filters.dateRange[0].toISOString());
        params.append('endTime', filters.dateRange[1].toISOString());
      }
      
      const response = await fetch(`http://localhost:3001/api/sync/history/export?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sync_history_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        message.success('历史记录导出成功');
      }
    } catch (err) {
      message.error('导出历史记录失败');
    }
  };

  useEffect(() => {
    fetchConfigs();
    fetchSyncHistories();
    fetchAuditLogs();
  }, [token]);

  useEffect(() => {
    fetchSyncHistories();
  }, [filters]);

  useEffect(() => {
    fetchAuditLogs();
  }, [auditFilters]);

  // 获取状态标签
  const getStatusTag = (status: string) => {
    const statusConfig = {
      running: { color: 'processing', icon: <SyncOutlined spin />, text: '运行中' },
      completed: { color: 'success', icon: <CheckCircleOutlined />, text: '已完成' },
      failed: { color: 'error', icon: <ExclamationCircleOutlined />, text: '失败' },
      pending: { color: 'default', icon: <ClockCircleOutlined />, text: '等待中' },
      cancelled: { color: 'default', icon: <StopOutlined />, text: '已取消' },
      success: { color: 'success', icon: <CheckCircleOutlined />, text: '成功' },
      skipped: { color: 'warning', icon: <ExclamationCircleOutlined />, text: '跳过' }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    
    return (
      <Tag color={config.color} icon={config.icon}>
        {config.text}
      </Tag>
    );
  };

  // 格式化持续时间
  const formatDuration = (duration: number) => {
    if (duration < 1000) {
      return `${duration}ms`;
    } else if (duration < 60000) {
      return `${Math.round(duration / 1000)}s`;
    } else {
      const minutes = Math.floor(duration / 60000);
      const seconds = Math.round((duration % 60000) / 1000);
      return `${minutes}m ${seconds}s`;
    }
  };

  // 同步历史表格列
  const historyColumns = [
    {
      title: '任务ID',
      dataIndex: 'jobId',
      key: 'jobId',
      width: 120,
      render: (jobId: string) => (
        <Text code style={{ fontSize: '12px' }}>
          {jobId.substring(0, 12)}...
        </Text>
      )
    },
    {
      title: '配置名称',
      dataIndex: 'configName',
      key: 'configName'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status)
    },
    {
      title: '处理统计',
      key: 'stats',
      render: (record: SyncHistory) => (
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
      title: '开始时间',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 180,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '持续时间',
      dataIndex: 'duration',
      key: 'duration',
      width: 100,
      render: (duration: number) => duration ? formatDuration(duration) : '-'
    },
    {
      title: '创建者',
      dataIndex: 'createdBy',
      key: 'createdBy',
      width: 100
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (record: SyncHistory) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            size="small"
            onClick={() => {
              setSelectedHistory(record);
              setDetailModalVisible(true);
              fetchDataRecords(record.id);
            }}
          >
            详情
          </Button>
        </Space>
      )
    }
  ];

  // 数据记录表格列
  const recordColumns = [
    {
      title: '记录ID',
      dataIndex: 'recordId',
      key: 'recordId',
      width: 120,
      render: (recordId: string) => (
        <Text code style={{ fontSize: '12px' }}>
          {recordId.substring(0, 12)}...
        </Text>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: string) => getStatusTag(status)
    },
    {
      title: '处理时间',
      dataIndex: 'processedAt',
      key: 'processedAt',
      width: 180,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '错误信息',
      dataIndex: 'errorMessage',
      key: 'errorMessage',
      ellipsis: true,
      render: (message: string) => message || '-'
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (record: DataRecord) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          size="small"
          onClick={() => {
            setSelectedRecord(record);
            setRecordModalVisible(true);
          }}
        >
          查看
        </Button>
      )
    }
  ];

  // 审计日志表格列
  const auditColumns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '用户',
      dataIndex: 'userName',
      key: 'userName',
      width: 100
    },
    {
      title: '操作',
      dataIndex: 'action',
      key: 'action',
      width: 120
    },
    {
      title: '资源',
      dataIndex: 'resource',
      key: 'resource',
      width: 120
    },
    {
      title: '资源ID',
      dataIndex: 'resourceId',
      key: 'resourceId',
      width: 120,
      render: (resourceId: string) => resourceId ? (
        <Text code style={{ fontSize: '12px' }}>
          {resourceId.substring(0, 12)}...
        </Text>
      ) : '-'
    },
    {
      title: 'IP地址',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 120
    }
  ];

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>历史记录</Title>
        <Text type="secondary">同步历史查询、数据回溯功能、操作审计日志</Text>
      </div>

      <Tabs defaultActiveKey="sync">
        {/* 同步历史 */}
        <TabPane tab={<span><HistoryOutlined />同步历史</span>} key="sync">
          <Card
            title="同步历史记录"
            extra={
              <Space>
                <Button
                  icon={<DownloadOutlined />}
                  onClick={exportHistory}
                >
                  导出记录
                </Button>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={fetchSyncHistories}
                  loading={loading}
                >
                  刷新
                </Button>
              </Space>
            }
          >
            {/* 过滤器 */}
            <div style={{ marginBottom: 16 }}>
              <Space wrap>
                <Select
                  placeholder="选择配置"
                  style={{ width: 150 }}
                  value={filters.configId}
                  onChange={(value) => setFilters(prev => ({ ...prev, configId: value }))}
                  allowClear
                >
                  {configs.map(config => (
                    <Option key={config.id} value={config.id}>
                      {config.name}
                    </Option>
                  ))}
                </Select>
                
                <Select
                  placeholder="选择状态"
                  style={{ width: 120 }}
                  value={filters.status}
                  onChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
                  allowClear
                >
                  <Option value="pending">等待中</Option>
                  <Option value="running">运行中</Option>
                  <Option value="completed">已完成</Option>
                  <Option value="failed">失败</Option>
                  <Option value="cancelled">已取消</Option>
                </Select>
                
                <RangePicker
                  placeholder={['开始时间', '结束时间']}
                  value={filters.dateRange}
                  onChange={(dates) => setFilters(prev => ({ ...prev, dateRange: dates }))}
                  showTime
                />
                
                <Search
                  placeholder="搜索任务ID或配置名称"
                  style={{ width: 200 }}
                  value={filters.keyword}
                  onChange={(e) => setFilters(prev => ({ ...prev, keyword: e.target.value }))}
                  allowClear
                />
              </Space>
            </div>

            <Table
              columns={historyColumns}
              dataSource={syncHistories}
              rowKey="id"
              loading={loading}
              pagination={{ 
                pageSize: 20,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
              locale={{ emptyText: '暂无同步历史' }}
              scroll={{ x: 1000 }}
            />
          </Card>
        </TabPane>

        {/* 审计日志 */}
        <TabPane tab={<span><AuditOutlined />审计日志</span>} key="audit">
          <Card title="操作审计日志">
            {/* 过滤器 */}
            <div style={{ marginBottom: 16 }}>
              <Space wrap>
                <Select
                  placeholder="选择操作"
                  style={{ width: 120 }}
                  value={auditFilters.action}
                  onChange={(value) => setAuditFilters(prev => ({ ...prev, action: value }))}
                  allowClear
                >
                  <Option value="create">创建</Option>
                  <Option value="update">更新</Option>
                  <Option value="delete">删除</Option>
                  <Option value="login">登录</Option>
                  <Option value="logout">登出</Option>
                  <Option value="sync">同步</Option>
                </Select>
                
                <Select
                  placeholder="选择资源"
                  style={{ width: 120 }}
                  value={auditFilters.resource}
                  onChange={(value) => setAuditFilters(prev => ({ ...prev, resource: value }))}
                  allowClear
                >
                  <Option value="config">配置</Option>
                  <Option value="rule">规则</Option>
                  <Option value="job">任务</Option>
                  <Option value="user">用户</Option>
                </Select>
                
                <RangePicker
                  placeholder={['开始时间', '结束时间']}
                  value={auditFilters.dateRange}
                  onChange={(dates) => setAuditFilters(prev => ({ ...prev, dateRange: dates }))}
                  showTime
                />
                
                <Search
                  placeholder="搜索用户或操作"
                  style={{ width: 200 }}
                  value={auditFilters.keyword}
                  onChange={(e) => setAuditFilters(prev => ({ ...prev, keyword: e.target.value }))}
                  allowClear
                />
              </Space>
            </div>

            <Table
              columns={auditColumns}
              dataSource={auditLogs}
              rowKey="id"
              pagination={{ 
                pageSize: 20,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
              locale={{ emptyText: '暂无审计日志' }}
              scroll={{ x: 800 }}
            />
          </Card>
        </TabPane>
      </Tabs>

      {/* 同步详情模态框 */}
      <Modal
        title="同步历史详情"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setSelectedHistory(null);
          setDataRecords([]);
        }}
        footer={[
          <Button key="close" onClick={() => {
            setDetailModalVisible(false);
            setSelectedHistory(null);
            setDataRecords([]);
          }}>
            关闭
          </Button>
        ]}
        width={1000}
      >
        {selectedHistory && (
          <div>
            {/* 基本信息 */}
            <Descriptions title="基本信息" bordered column={2} style={{ marginBottom: 24 }}>
              <Descriptions.Item label="任务ID">
                <Text code>{selectedHistory.jobId}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="配置名称">
                {selectedHistory.configName}
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {getStatusTag(selectedHistory.status)}
              </Descriptions.Item>
              <Descriptions.Item label="创建者">
                {selectedHistory.createdBy}
              </Descriptions.Item>
              <Descriptions.Item label="开始时间">
                {dayjs(selectedHistory.startTime).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="结束时间">
                {selectedHistory.endTime ? dayjs(selectedHistory.endTime).format('YYYY-MM-DD HH:mm:ss') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="持续时间">
                {selectedHistory.duration ? formatDuration(selectedHistory.duration) : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="处理进度">
                <Progress
                  percent={selectedHistory.processedCount > 0 ? 
                    Math.round((selectedHistory.successCount / selectedHistory.processedCount) * 100) : 
                    0
                  }
                  size="small"
                  format={() => `${selectedHistory.successCount}/${selectedHistory.processedCount}`}
                />
              </Descriptions.Item>
            </Descriptions>

            {/* 错误信息 */}
            {selectedHistory.errorMessage && (
              <Alert
                message="错误信息"
                description={selectedHistory.errorMessage}
                type="error"
                showIcon
                style={{ marginBottom: 24 }}
              />
            )}

            {/* 统计信息 */}
            <Row gutter={16} style={{ marginBottom: 24 }}>
              <Col span={8}>
                <Card size="small">
                  <Statistic
                    title="总处理数"
                    value={selectedHistory.processedCount}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small">
                  <Statistic
                    title="成功数"
                    value={selectedHistory.successCount}
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small">
                  <Statistic
                    title="失败数"
                    value={selectedHistory.errorCount}
                    valueStyle={{ color: '#ff4d4f' }}
                  />
                </Card>
              </Col>
            </Row>

            {/* 数据记录 */}
            <Card title="数据记录" size="small">
              {/* 记录过滤器 */}
              <div style={{ marginBottom: 16 }}>
                <Space>
                  <Select
                    placeholder="选择状态"
                    style={{ width: 120 }}
                    value={recordFilters.status}
                    onChange={(value) => {
                      setRecordFilters(prev => ({ ...prev, status: value }));
                      if (selectedHistory) {
                        fetchDataRecords(selectedHistory.id);
                      }
                    }}
                    allowClear
                  >
                    <Option value="success">成功</Option>
                    <Option value="failed">失败</Option>
                    <Option value="skipped">跳过</Option>
                  </Select>
                  
                  <Search
                    placeholder="搜索记录ID"
                    style={{ width: 200 }}
                    value={recordFilters.keyword}
                    onChange={(e) => {
                      setRecordFilters(prev => ({ ...prev, keyword: e.target.value }));
                      if (selectedHistory) {
                        fetchDataRecords(selectedHistory.id);
                      }
                    }}
                    allowClear
                  />
                </Space>
              </div>

              <Table
                columns={recordColumns}
                dataSource={dataRecords}
                rowKey="id"
                size="small"
                pagination={{ pageSize: 10 }}
                locale={{ emptyText: '暂无数据记录' }}
              />
            </Card>
          </div>
        )}
      </Modal>

      {/* 数据记录详情模态框 */}
      <Modal
        title="数据记录详情"
        open={recordModalVisible}
        onCancel={() => {
          setRecordModalVisible(false);
          setSelectedRecord(null);
        }}
        footer={[
          <Button key="close" onClick={() => {
            setRecordModalVisible(false);
            setSelectedRecord(null);
          }}>
            关闭
          </Button>
        ]}
        width={800}
      >
        {selectedRecord && (
          <div>
            <Descriptions title="记录信息" bordered column={1} style={{ marginBottom: 24 }}>
              <Descriptions.Item label="记录ID">
                <Text code>{selectedRecord.recordId}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {getStatusTag(selectedRecord.status)}
              </Descriptions.Item>
              <Descriptions.Item label="处理时间">
                {dayjs(selectedRecord.processedAt).format('YYYY-MM-DD HH:mm:ss')}
              </Descriptions.Item>
              {selectedRecord.errorMessage && (
                <Descriptions.Item label="错误信息">
                  <Text type="danger">{selectedRecord.errorMessage}</Text>
                </Descriptions.Item>
              )}
            </Descriptions>

            <Row gutter={16}>
              <Col span={12}>
                <Card title="源数据" size="small">
                  <TextArea
                    value={JSON.stringify(selectedRecord.sourceData, null, 2)}
                    rows={12}
                    readOnly
                  />
                </Card>
              </Col>
              <Col span={12}>
                <Card title="目标数据" size="small">
                  <TextArea
                    value={selectedRecord.targetData ? 
                      JSON.stringify(selectedRecord.targetData, null, 2) : 
                      '无目标数据'
                    }
                    rows={12}
                    readOnly
                  />
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </div>
  );
}