/**
 * 规则配置页面
 * 消息过滤器、数据转换器、同步策略管理
 */
import React, { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Table,
  Modal,
  Space,
  Typography,
  Tabs,
  Switch,
  Select,
  Tag,
  Popconfirm,
  message,
  Alert,
  Divider,
  Radio,
  InputNumber,
  Tooltip
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FilterOutlined,
  SwapOutlined,
  SettingOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  QuestionCircleOutlined,
  CodeOutlined,
  ExperimentOutlined
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';

const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { Option } = Select;
const { TextArea } = Input;

// 过滤规则接口
interface FilterRule {
  id: string;
  name: string;
  description?: string;
  configId: string;
  type: 'include' | 'exclude';
  field: string;
  operator: 'equals' | 'contains' | 'startsWith' | 'endsWith' | 'regex' | 'gt' | 'lt' | 'gte' | 'lte';
  value: string;
  isActive: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

// 转换规则接口
interface TransformRule {
  id: string;
  name: string;
  description?: string;
  configId: string;
  sourceField: string;
  targetField: string;
  transformType: 'mapping' | 'format' | 'calculate' | 'custom';
  transformConfig: any;
  isActive: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

// 同步策略接口
interface SyncStrategy {
  id: string;
  name: string;
  description?: string;
  configId: string;
  triggerType: 'schedule' | 'realtime' | 'manual';
  scheduleConfig?: {
    interval: number;
    unit: 'minutes' | 'hours' | 'days';
    startTime?: string;
    endTime?: string;
  };
  realtimeConfig?: {
    debounceMs: number;
    batchSize: number;
    maxWaitMs: number;
  };
  retryConfig: {
    maxRetries: number;
    retryDelayMs: number;
    backoffMultiplier: number;
  };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function Rules() {
  const [filterRules, setFilterRules] = useState<FilterRule[]>([]);
  const [transformRules, setTransformRules] = useState<TransformRule[]>([]);
  const [syncStrategies, setSyncStrategies] = useState<SyncStrategy[]>([]);
  const [configs, setConfigs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<'filter' | 'transform' | 'strategy'>('filter');
  const [editingItem, setEditingItem] = useState<any>(null);
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [form] = Form.useForm();
  const [testForm] = Form.useForm();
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

  // 获取过滤规则
  const fetchFilterRules = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:3001/api/rules/filters', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setFilterRules(data.data);
        }
      }
    } catch (err) {
      message.error('获取过滤规则失败');
    } finally {
      setLoading(false);
    }
  };

  // 获取转换规则
  const fetchTransformRules = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/rules/transforms', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setTransformRules(data.data);
        }
      }
    } catch (err) {
      message.error('获取转换规则失败');
    }
  };

  // 获取同步策略
  const fetchSyncStrategies = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/rules/strategies', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSyncStrategies(data.data);
        }
      }
    } catch (err) {
      message.error('获取同步策略失败');
    }
  };

  // 保存规则
  const saveRule = async (values: any) => {
    try {
      const endpoint = {
        filter: 'filters',
        transform: 'transforms',
        strategy: 'strategies'
      }[modalType];
      
      const url = editingItem 
        ? `http://localhost:3001/api/rules/${endpoint}/${editingItem.id}`
        : `http://localhost:3001/api/rules/${endpoint}`;
      
      const method = editingItem ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(values)
      });
      
      if (response.ok) {
        message.success(editingItem ? '规则更新成功' : '规则创建成功');
        setModalVisible(false);
        setEditingItem(null);
        form.resetFields();
        
        // 刷新对应的数据
        if (modalType === 'filter') {
          fetchFilterRules();
        } else if (modalType === 'transform') {
          fetchTransformRules();
        } else {
          fetchSyncStrategies();
        }
      }
    } catch (err) {
      message.error('保存规则失败');
    }
  };

  // 删除规则
  const deleteRule = async (type: string, id: string) => {
    try {
      const endpoint = {
        filter: 'filters',
        transform: 'transforms',
        strategy: 'strategies'
      }[type];
      
      const response = await fetch(`http://localhost:3001/api/rules/${endpoint}/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        message.success('规则删除成功');
        
        // 刷新对应的数据
        if (type === 'filter') {
          fetchFilterRules();
        } else if (type === 'transform') {
          fetchTransformRules();
        } else {
          fetchSyncStrategies();
        }
      }
    } catch (err) {
      message.error('删除规则失败');
    }
  };

  // 测试规则
  const testRule = async (values: any) => {
    try {
      const response = await fetch(`http://localhost:3001/api/rules/${modalType}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(values)
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setTestResult(data.data);
          message.success('规则测试完成');
        }
      }
    } catch (err) {
      message.error('规则测试失败');
    }
  };

  useEffect(() => {
    fetchConfigs();
    fetchFilterRules();
    fetchTransformRules();
    fetchSyncStrategies();
  }, [token]);

  // 过滤规则表格列
  const filterColumns = [
    {
      title: '规则名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: FilterRule) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && <Text type="secondary" style={{ fontSize: '12px' }}>{record.description}</Text>}
        </Space>
      )
    },
    {
      title: '配置',
      dataIndex: 'configId',
      key: 'configId',
      render: (configId: string) => {
        const config = configs.find(c => c.id === configId);
        return config ? config.name : configId;
      }
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => (
        <Tag color={type === 'include' ? 'green' : 'red'}>
          {type === 'include' ? '包含' : '排除'}
        </Tag>
      )
    },
    {
      title: '条件',
      key: 'condition',
      render: (record: FilterRule) => (
        <Text code>
          {record.field} {record.operator} "{record.value}"
        </Text>
      )
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority'
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: FilterRule) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => {
              setModalType('filter');
              setEditingItem(record);
              form.setFieldsValue(record);
              setModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个规则吗？"
            onConfirm={() => deleteRule('filter', record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              icon={<DeleteOutlined />}
              size="small"
              danger
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  // 转换规则表格列
  const transformColumns = [
    {
      title: '规则名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: TransformRule) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && <Text type="secondary" style={{ fontSize: '12px' }}>{record.description}</Text>}
        </Space>
      )
    },
    {
      title: '配置',
      dataIndex: 'configId',
      key: 'configId',
      render: (configId: string) => {
        const config = configs.find(c => c.id === configId);
        return config ? config.name : configId;
      }
    },
    {
      title: '字段映射',
      key: 'mapping',
      render: (record: TransformRule) => (
        <Text code>
          {record.sourceField} → {record.targetField}
        </Text>
      )
    },
    {
      title: '转换类型',
      dataIndex: 'transformType',
      key: 'transformType',
      render: (type: string) => {
        const typeMap = {
          mapping: { color: 'blue', text: '映射' },
          format: { color: 'green', text: '格式化' },
          calculate: { color: 'orange', text: '计算' },
          custom: { color: 'purple', text: '自定义' }
        };
        const config = typeMap[type as keyof typeof typeMap] || typeMap.mapping;
        return <Tag color={config.color}>{config.text}</Tag>;
      }
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority'
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: TransformRule) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => {
              setModalType('transform');
              setEditingItem(record);
              form.setFieldsValue(record);
              setModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个规则吗？"
            onConfirm={() => deleteRule('transform', record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              icon={<DeleteOutlined />}
              size="small"
              danger
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  // 同步策略表格列
  const strategyColumns = [
    {
      title: '策略名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: SyncStrategy) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && <Text type="secondary" style={{ fontSize: '12px' }}>{record.description}</Text>}
        </Space>
      )
    },
    {
      title: '配置',
      dataIndex: 'configId',
      key: 'configId',
      render: (configId: string) => {
        const config = configs.find(c => c.id === configId);
        return config ? config.name : configId;
      }
    },
    {
      title: '触发类型',
      dataIndex: 'triggerType',
      key: 'triggerType',
      render: (type: string) => {
        const typeMap = {
          schedule: { color: 'blue', text: '定时' },
          realtime: { color: 'green', text: '实时' },
          manual: { color: 'orange', text: '手动' }
        };
        const config = typeMap[type as keyof typeof typeMap] || typeMap.manual;
        return <Tag color={config.color}>{config.text}</Tag>;
      }
    },
    {
      title: '重试配置',
      key: 'retry',
      render: (record: SyncStrategy) => (
        <Text style={{ fontSize: '12px' }}>
          最大重试: {record.retryConfig.maxRetries}次
        </Text>
      )
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? '启用' : '禁用'}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: SyncStrategy) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => {
              setModalType('strategy');
              setEditingItem(record);
              form.setFieldsValue({
                ...record,
                ...record.scheduleConfig,
                ...record.realtimeConfig,
                ...record.retryConfig
              });
              setModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个策略吗？"
            onConfirm={() => deleteRule('strategy', record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              icon={<DeleteOutlined />}
              size="small"
              danger
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  // 渲染过滤规则表单
  const renderFilterForm = () => (
    <>
      <Form.Item
        name="name"
        label="规则名称"
        rules={[{ required: true, message: '请输入规则名称' }]}
      >
        <Input placeholder="请输入规则名称" />
      </Form.Item>

      <Form.Item
        name="description"
        label="规则描述"
      >
        <TextArea rows={2} placeholder="请输入规则描述（可选）" />
      </Form.Item>

      <Form.Item
        name="configId"
        label="应用配置"
        rules={[{ required: true, message: '请选择应用配置' }]}
      >
        <Select placeholder="请选择应用配置">
          {configs.map(config => (
            <Option key={config.id} value={config.id}>
              {config.name}
            </Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        name="type"
        label="过滤类型"
        rules={[{ required: true, message: '请选择过滤类型' }]}
        initialValue="include"
      >
        <Radio.Group>
          <Radio value="include">包含（满足条件的记录会被同步）</Radio>
          <Radio value="exclude">排除（满足条件的记录不会被同步）</Radio>
        </Radio.Group>
      </Form.Item>

      <Form.Item
        name="field"
        label="字段名称"
        rules={[{ required: true, message: '请输入字段名称' }]}
      >
        <Input placeholder="请输入要过滤的字段名称" />
      </Form.Item>

      <Form.Item
        name="operator"
        label="操作符"
        rules={[{ required: true, message: '请选择操作符' }]}
        initialValue="equals"
      >
        <Select>
          <Option value="equals">等于</Option>
          <Option value="contains">包含</Option>
          <Option value="startsWith">开始于</Option>
          <Option value="endsWith">结束于</Option>
          <Option value="regex">正则表达式</Option>
          <Option value="gt">大于</Option>
          <Option value="lt">小于</Option>
          <Option value="gte">大于等于</Option>
          <Option value="lte">小于等于</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name="value"
        label="比较值"
        rules={[{ required: true, message: '请输入比较值' }]}
      >
        <Input placeholder="请输入比较值" />
      </Form.Item>

      <Form.Item
        name="priority"
        label="优先级"
        rules={[{ required: true, message: '请输入优先级' }]}
        initialValue={1}
      >
        <InputNumber min={1} max={100} placeholder="数字越小优先级越高" style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name="isActive"
        label="启用规则"
        valuePropName="checked"
        initialValue={true}
      >
        <Switch />
      </Form.Item>
    </>
  );

  // 渲染转换规则表单
  const renderTransformForm = () => (
    <>
      <Form.Item
        name="name"
        label="规则名称"
        rules={[{ required: true, message: '请输入规则名称' }]}
      >
        <Input placeholder="请输入规则名称" />
      </Form.Item>

      <Form.Item
        name="description"
        label="规则描述"
      >
        <TextArea rows={2} placeholder="请输入规则描述（可选）" />
      </Form.Item>

      <Form.Item
        name="configId"
        label="应用配置"
        rules={[{ required: true, message: '请选择应用配置' }]}
      >
        <Select placeholder="请选择应用配置">
          {configs.map(config => (
            <Option key={config.id} value={config.id}>
              {config.name}
            </Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        name="sourceField"
        label="源字段"
        rules={[{ required: true, message: '请输入源字段名称' }]}
      >
        <Input placeholder="请输入源字段名称" />
      </Form.Item>

      <Form.Item
        name="targetField"
        label="目标字段"
        rules={[{ required: true, message: '请输入目标字段名称' }]}
      >
        <Input placeholder="请输入目标字段名称" />
      </Form.Item>

      <Form.Item
        name="transformType"
        label="转换类型"
        rules={[{ required: true, message: '请选择转换类型' }]}
        initialValue="mapping"
      >
        <Select>
          <Option value="mapping">字段映射</Option>
          <Option value="format">格式化</Option>
          <Option value="calculate">计算</Option>
          <Option value="custom">自定义脚本</Option>
        </Select>
      </Form.Item>

      <Form.Item
        name="transformConfig"
        label="转换配置"
      >
        <Input.TextArea rows={4} placeholder="请输入转换配置（JSON格式）" style={{ fontFamily: 'monospace' }} />
      </Form.Item>

      <Form.Item
        name="priority"
        label="优先级"
        rules={[{ required: true, message: '请输入优先级' }]}
        initialValue={1}
      >
        <InputNumber min={1} max={100} placeholder="数字越小优先级越高" style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name="isActive"
        label="启用规则"
        valuePropName="checked"
        initialValue={true}
      >
        <Switch />
      </Form.Item>
    </>
  );

  // 渲染同步策略表单
  const renderStrategyForm = () => (
    <>
      <Form.Item
        name="name"
        label="策略名称"
        rules={[{ required: true, message: '请输入策略名称' }]}
      >
        <Input placeholder="请输入策略名称" />
      </Form.Item>

      <Form.Item
        name="description"
        label="策略描述"
      >
        <TextArea rows={2} placeholder="请输入策略描述（可选）" />
      </Form.Item>

      <Form.Item
        name="configId"
        label="应用配置"
        rules={[{ required: true, message: '请选择应用配置' }]}
      >
        <Select placeholder="请选择应用配置">
          {configs.map(config => (
            <Option key={config.id} value={config.id}>
              {config.name}
            </Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        name="triggerType"
        label="触发类型"
        rules={[{ required: true, message: '请选择触发类型' }]}
        initialValue="schedule"
      >
        <Radio.Group>
          <Radio value="schedule">定时同步</Radio>
          <Radio value="realtime">实时同步</Radio>
          <Radio value="manual">手动同步</Radio>
        </Radio.Group>
      </Form.Item>

      <Divider orientation="left">重试配置</Divider>

      <Form.Item
        name="maxRetries"
        label="最大重试次数"
        rules={[{ required: true, message: '请输入最大重试次数' }]}
        initialValue={3}
      >
        <InputNumber min={0} max={10} style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name="retryDelayMs"
        label="重试延迟（毫秒）"
        rules={[{ required: true, message: '请输入重试延迟' }]}
        initialValue={1000}
      >
        <InputNumber min={100} max={60000} style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name="backoffMultiplier"
        label="退避倍数"
        rules={[{ required: true, message: '请输入退避倍数' }]}
        initialValue={2}
      >
        <InputNumber min={1} max={10} step={0.1} style={{ width: '100%' }} />
      </Form.Item>

      <Form.Item
        name="isActive"
        label="启用策略"
        valuePropName="checked"
        initialValue={true}
      >
        <Switch />
      </Form.Item>
    </>
  );

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>规则配置</Title>
        <Text type="secondary">消息过滤器、数据转换器、同步策略管理</Text>
      </div>

      <Tabs defaultActiveKey="filters">
        {/* 过滤规则 */}
        <TabPane tab={<span><FilterOutlined />过滤规则</span>} key="filters">
          <Card
            title="消息过滤器"
            extra={
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setModalType('filter');
                  setEditingItem(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                新建过滤规则
              </Button>
            }
          >
            <Table
              columns={filterColumns}
              dataSource={filterRules}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: '暂无过滤规则' }}
            />
          </Card>
        </TabPane>

        {/* 转换规则 */}
        <TabPane tab={<span><SwapOutlined />转换规则</span>} key="transforms">
          <Card
            title="数据转换器"
            extra={
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setModalType('transform');
                  setEditingItem(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                新建转换规则
              </Button>
            }
          >
            <Table
              columns={transformColumns}
              dataSource={transformRules}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: '暂无转换规则' }}
            />
          </Card>
        </TabPane>

        {/* 同步策略 */}
        <TabPane tab={<span><SettingOutlined />同步策略</span>} key="strategies">
          <Card
            title="同步策略管理"
            extra={
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setModalType('strategy');
                  setEditingItem(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                新建同步策略
              </Button>
            }
          >
            <Table
              columns={strategyColumns}
              dataSource={syncStrategies}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: '暂无同步策略' }}
            />
          </Card>
        </TabPane>
      </Tabs>

      {/* 规则编辑模态框 */}
      <Modal
        title={`${editingItem ? '编辑' : '新建'}${{
          filter: '过滤规则',
          transform: '转换规则',
          strategy: '同步策略'
        }[modalType]}`}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          setEditingItem(null);
          form.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={saveRule}
        >
          {modalType === 'filter' && renderFilterForm()}
          {modalType === 'transform' && renderTransformForm()}
          {modalType === 'strategy' && renderStrategyForm()}

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setModalVisible(false);
                setEditingItem(null);
                form.resetFields();
              }}>
                取消
              </Button>
              <Button
                icon={<ExperimentOutlined />}
                onClick={() => {
                  setTestModalVisible(true);
                }}
              >
                测试规则
              </Button>
              <Button type="primary" htmlType="submit">
                {editingItem ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 规则测试模态框 */}
      <Modal
        title="规则测试"
        open={testModalVisible}
        onCancel={() => {
          setTestModalVisible(false);
          setTestResult(null);
          testForm.resetFields();
        }}
        footer={null}
        width={700}
      >
        <Form
          form={testForm}
          layout="vertical"
          onFinish={testRule}
        >
          <Form.Item
            name="testData"
            label="测试数据"
            rules={[{ required: true, message: '请输入测试数据' }]}
          >
            <TextArea
              rows={6}
              placeholder="请输入测试数据（JSON格式）"
            />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right' }}>
            <Button type="primary" htmlType="submit">
              执行测试
            </Button>
          </Form.Item>
        </Form>

        {testResult && (
          <div style={{ marginTop: 16 }}>
            <Divider orientation="left">测试结果</Divider>
            <Alert
              message={testResult.success ? '测试通过' : '测试失败'}
              description={testResult.message}
              type={testResult.success ? 'success' : 'error'}
              showIcon
              style={{ marginBottom: 16 }}
            />
            {testResult.output && (
              <div>
                <Text strong>输出结果:</Text>
                <TextArea
                  value={JSON.stringify(testResult.output, null, 2)}
                  rows={8}
                  readOnly
                  style={{ marginTop: 8 }}
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}