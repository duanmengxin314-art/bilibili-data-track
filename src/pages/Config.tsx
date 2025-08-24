/**
 * 配置管理页面
 * 管理API密钥、同步规则设置、表格映射配置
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
  Divider
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  KeyOutlined,
  SettingOutlined,
  TableOutlined,
  ExperimentOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';

const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { Option } = Select;
const { TextArea } = Input;

// 配置接口
interface Config {
  id: string;
  name: string;
  description?: string;
  feishuAppId: string;
  feishuAppSecret: string;
  bittableAppToken: string;
  bittableTableId: string;
  syncInterval: number;
  isActive: boolean;
  lastSyncTime?: string;
  createdAt: string;
  updatedAt: string;
}

// 同步规则接口
interface SyncRule {
  id: string;
  configId: string;
  name: string;
  sourceField: string;
  targetField: string;
  transform?: string;
  isRequired: boolean;
  defaultValue?: string;
}

export default function Config() {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [syncRules, setSyncRules] = useState<SyncRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [ruleModalVisible, setRuleModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<Config | null>(null);
  const [editingRule, setEditingRule] = useState<SyncRule | null>(null);
  const [selectedConfigId, setSelectedConfigId] = useState<string | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);
  const [form] = Form.useForm();
  const [ruleForm] = Form.useForm();
  const { token } = useAuthStore();

  // 获取配置列表
  const fetchConfigs = async () => {
    try {
      setLoading(true);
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
      message.error('获取配置列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 获取同步规则
  const fetchSyncRules = async (configId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/config/${configId}/rules`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSyncRules(data.data);
        }
      }
    } catch (err) {
      message.error('获取同步规则失败');
    }
  };

  // 保存配置
  const saveConfig = async (values: any) => {
    try {
      const url = editingConfig 
        ? `http://localhost:3001/api/config/${editingConfig.id}`
        : 'http://localhost:3001/api/config';
      
      const method = editingConfig ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(values)
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          message.success(editingConfig ? '配置更新成功' : '配置创建成功');
          setModalVisible(false);
          setEditingConfig(null);
          form.resetFields();
          fetchConfigs();
        }
      }
    } catch (err) {
      message.error('保存配置失败');
    }
  };

  // 删除配置
  const deleteConfig = async (id: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/config/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        message.success('配置删除成功');
        fetchConfigs();
      }
    } catch (err) {
      message.error('删除配置失败');
    }
  };

  // 测试连接
  const testConnection = async (configId: string) => {
    try {
      setTestingConnection(true);
      const response = await fetch(`http://localhost:3001/api/config/${configId}/test`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          message.success('连接测试成功');
        } else {
          message.error(`连接测试失败: ${data.message}`);
        }
      }
    } catch (err) {
      message.error('连接测试失败');
    } finally {
      setTestingConnection(false);
    }
  };

  // 保存同步规则
  const saveSyncRule = async (values: any) => {
    try {
      const ruleData = {
        ...values,
        configId: selectedConfigId
      };
      
      const url = editingRule 
        ? `http://localhost:3001/api/config/${selectedConfigId}/rules/${editingRule.id}`
        : `http://localhost:3001/api/config/${selectedConfigId}/rules`;
      
      const method = editingRule ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(ruleData)
      });
      
      if (response.ok) {
        message.success(editingRule ? '规则更新成功' : '规则创建成功');
        setRuleModalVisible(false);
        setEditingRule(null);
        ruleForm.resetFields();
        if (selectedConfigId) {
          fetchSyncRules(selectedConfigId);
        }
      }
    } catch (err) {
      message.error('保存规则失败');
    }
  };

  // 删除同步规则
  const deleteSyncRule = async (ruleId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/config/${selectedConfigId}/rules/${ruleId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        message.success('规则删除成功');
        if (selectedConfigId) {
          fetchSyncRules(selectedConfigId);
        }
      }
    } catch (err) {
      message.error('删除规则失败');
    }
  };

  useEffect(() => {
    fetchConfigs();
  }, [token]);

  // 配置表格列
  const configColumns = [
    {
      title: '配置名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Config) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && <Text type="secondary" style={{ fontSize: '12px' }}>{record.description}</Text>}
        </Space>
      )
    },
    {
      title: '飞书应用',
      dataIndex: 'feishuAppId',
      key: 'feishuAppId',
      render: (appId: string) => (
        <Text code style={{ fontSize: '12px' }}>
          {appId.substring(0, 12)}...
        </Text>
      )
    },
    {
      title: '多维表格',
      key: 'bittable',
      render: (record: Config) => (
        <Space direction="vertical" size={0}>
          <Text style={{ fontSize: '12px' }}>App: {record.bittableAppToken.substring(0, 8)}...</Text>
          <Text style={{ fontSize: '12px' }}>Table: {record.bittableTableId.substring(0, 8)}...</Text>
        </Space>
      )
    },
    {
      title: '同步间隔',
      dataIndex: 'syncInterval',
      key: 'syncInterval',
      render: (interval: number) => `${interval}分钟`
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
      title: '最后同步',
      dataIndex: 'lastSyncTime',
      key: 'lastSyncTime',
      render: (time: string) => time ? new Date(time).toLocaleString() : '未同步'
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: Config) => (
        <Space>
          <Button
            type="link"
            icon={<ExperimentOutlined />}
            size="small"
            loading={testingConnection}
            onClick={() => testConnection(record.id)}
          >
            测试
          </Button>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => {
              setEditingConfig(record);
              form.setFieldsValue(record);
              setModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个配置吗？"
            onConfirm={() => deleteConfig(record.id)}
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

  // 同步规则表格列
  const ruleColumns = [
    {
      title: '规则名称',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '源字段',
      dataIndex: 'sourceField',
      key: 'sourceField',
      render: (field: string) => <Text code>{field}</Text>
    },
    {
      title: '目标字段',
      dataIndex: 'targetField',
      key: 'targetField',
      render: (field: string) => <Text code>{field}</Text>
    },
    {
      title: '转换规则',
      dataIndex: 'transform',
      key: 'transform',
      render: (transform: string) => transform || '无'
    },
    {
      title: '必填',
      dataIndex: 'isRequired',
      key: 'isRequired',
      render: (required: boolean) => (
        <Tag color={required ? 'red' : 'default'}>
          {required ? '必填' : '可选'}
        </Tag>
      )
    },
    {
      title: '默认值',
      dataIndex: 'defaultValue',
      key: 'defaultValue',
      render: (value: string) => value || '无'
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: SyncRule) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => {
              setEditingRule(record);
              ruleForm.setFieldsValue(record);
              setRuleModalVisible(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个规则吗？"
            onConfirm={() => deleteSyncRule(record.id)}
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

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>配置管理</Title>
        <Text type="secondary">管理API密钥、同步规则设置、表格映射配置</Text>
      </div>

      <Tabs defaultActiveKey="configs">
        {/* 配置管理 */}
        <TabPane tab={<span><SettingOutlined />配置管理</span>} key="configs">
          <Card
            title="同步配置"
            extra={
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingConfig(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                新建配置
              </Button>
            }
          >
            <Table
              columns={configColumns}
              dataSource={configs}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: '暂无配置' }}
            />
          </Card>
        </TabPane>

        {/* 同步规则 */}
        <TabPane tab={<span><TableOutlined />同步规则</span>} key="rules">
          <Card
            title="字段映射规则"
            extra={
              <Space>
                <Select
                  placeholder="选择配置"
                  style={{ width: 200 }}
                  value={selectedConfigId}
                  onChange={(value) => {
                    setSelectedConfigId(value);
                    if (value) {
                      fetchSyncRules(value);
                    } else {
                      setSyncRules([]);
                    }
                  }}
                  allowClear
                >
                  {configs.map(config => (
                    <Option key={config.id} value={config.id}>
                      {config.name}
                    </Option>
                  ))}
                </Select>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  disabled={!selectedConfigId}
                  onClick={() => {
                    setEditingRule(null);
                    ruleForm.resetFields();
                    setRuleModalVisible(true);
                  }}
                >
                  新建规则
                </Button>
              </Space>
            }
          >
            {!selectedConfigId ? (
              <Alert
                message="请先选择一个配置"
                description="选择配置后可以查看和管理对应的同步规则"
                type="info"
                showIcon
              />
            ) : (
              <Table
                columns={ruleColumns}
                dataSource={syncRules}
                rowKey="id"
                pagination={{ pageSize: 10 }}
                locale={{ emptyText: '暂无同步规则' }}
              />
            )}
          </Card>
        </TabPane>
      </Tabs>

      {/* 配置编辑模态框 */}
      <Modal
        title={editingConfig ? '编辑配置' : '新建配置'}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          setEditingConfig(null);
          form.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={saveConfig}
        >
          <Form.Item
            name="name"
            label="配置名称"
            rules={[{ required: true, message: '请输入配置名称' }]}
          >
            <Input placeholder="请输入配置名称" />
          </Form.Item>

          <Form.Item
            name="description"
            label="配置描述"
          >
            <TextArea rows={2} placeholder="请输入配置描述（可选）" />
          </Form.Item>

          <Divider orientation="left">飞书应用配置</Divider>

          <Form.Item
            name="feishuAppId"
            label="飞书应用ID"
            rules={[{ required: true, message: '请输入飞书应用ID' }]}
          >
            <Input placeholder="请输入飞书应用ID" />
          </Form.Item>

          <Form.Item
            name="feishuAppSecret"
            label="飞书应用密钥"
            rules={[{ required: true, message: '请输入飞书应用密钥' }]}
          >
            <Input.Password placeholder="请输入飞书应用密钥" />
          </Form.Item>

          <Divider orientation="left">多维表格配置</Divider>

          <Form.Item
            name="bittableAppToken"
            label="多维表格App Token"
            rules={[{ required: true, message: '请输入多维表格App Token' }]}
          >
            <Input placeholder="请输入多维表格App Token" />
          </Form.Item>

          <Form.Item
            name="bittableTableId"
            label="数据表ID"
            rules={[{ required: true, message: '请输入数据表ID' }]}
          >
            <Input placeholder="请输入数据表ID" />
          </Form.Item>

          <Divider orientation="left">同步设置</Divider>

          <Form.Item
            name="syncInterval"
            label="同步间隔（分钟）"
            rules={[{ required: true, message: '请输入同步间隔' }]}
            initialValue={30}
          >
            <Select>
              <Option value={5}>5分钟</Option>
              <Option value={10}>10分钟</Option>
              <Option value={30}>30分钟</Option>
              <Option value={60}>1小时</Option>
              <Option value={180}>3小时</Option>
              <Option value={360}>6小时</Option>
              <Option value={720}>12小时</Option>
              <Option value={1440}>24小时</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="isActive"
            label="启用配置"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setModalVisible(false);
                setEditingConfig(null);
                form.resetFields();
              }}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                {editingConfig ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 同步规则编辑模态框 */}
      <Modal
        title={editingRule ? '编辑同步规则' : '新建同步规则'}
        open={ruleModalVisible}
        onCancel={() => {
          setRuleModalVisible(false);
          setEditingRule(null);
          ruleForm.resetFields();
        }}
        footer={null}
        width={500}
      >
        <Form
          form={ruleForm}
          layout="vertical"
          onFinish={saveSyncRule}
        >
          <Form.Item
            name="name"
            label="规则名称"
            rules={[{ required: true, message: '请输入规则名称' }]}
          >
            <Input placeholder="请输入规则名称" />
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
            name="transform"
            label="转换规则"
          >
            <TextArea rows={3} placeholder="请输入转换规则（可选，支持JavaScript表达式）" />
          </Form.Item>

          <Form.Item
            name="isRequired"
            label="必填字段"
            valuePropName="checked"
            initialValue={false}
          >
            <Switch />
          </Form.Item>

          <Form.Item
            name="defaultValue"
            label="默认值"
          >
            <Input placeholder="请输入默认值（可选）" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => {
                setRuleModalVisible(false);
                setEditingRule(null);
                ruleForm.resetFields();
              }}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                {editingRule ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}