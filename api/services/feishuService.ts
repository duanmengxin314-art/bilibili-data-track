/**
 * 飞书API客户端服务
 * 处理飞书多维表格API调用和数据同步
 */
import axios, { AxiosInstance } from 'axios';
import { getAppAccessToken } from './authService';

// 飞书API配置
const FEISHU_API_BASE = 'https://open.feishu.cn/open-apis';

// 多维表格相关接口
interface FeishuTable {
  table_id: string;
  name: string;
  revision: number;
}

interface FeishuRecord {
  record_id?: string;
  fields: Record<string, any>;
  created_time?: number;
  last_modified_time?: number;
}

interface FeishuView {
  view_id: string;
  view_name: string;
  view_type: string;
}

interface FeishuField {
  field_id: string;
  field_name: string;
  type: number;
  property: any;
}

/**
 * 飞书API客户端类
 */
export class FeishuAPIClient {
  private client: AxiosInstance;
  private appToken: string;

  constructor(appToken: string) {
    this.appToken = appToken;
    this.client = axios.create({
      baseURL: FEISHU_API_BASE,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // 请求拦截器 - 添加访问令牌
    this.client.interceptors.request.use(async (config) => {
      try {
        const accessToken = await getAppAccessToken();
        config.headers.Authorization = `Bearer ${accessToken}`;
        return config;
      } catch (error) {
        console.error('获取访问令牌失败:', error);
        throw error;
      }
    });

    // 响应拦截器 - 处理错误
    this.client.interceptors.response.use(
      (response) => {
        if (response.data.code !== 0) {
          throw new Error(`飞书API错误: ${response.data.msg}`);
        }
        return response;
      },
      (error) => {
        console.error('飞书API请求失败:', error);
        throw error;
      }
    );
  }

  /**
   * 获取多维表格信息
   */
  async getAppInfo(): Promise<any> {
    const response = await this.client.get(`/bitable/v1/apps/${this.appToken}`);
    return response.data.data;
  }

  /**
   * 获取数据表列表
   */
  async getTables(): Promise<FeishuTable[]> {
    const response = await this.client.get(`/bitable/v1/apps/${this.appToken}/tables`);
    return response.data.data.items || [];
  }

  /**
   * 获取数据表信息
   */
  async getTable(tableId: string): Promise<FeishuTable> {
    const response = await this.client.get(`/bitable/v1/apps/${this.appToken}/tables/${tableId}`);
    return response.data.data;
  }

  /**
   * 获取字段列表
   */
  async getFields(tableId: string): Promise<FeishuField[]> {
    const response = await this.client.get(`/bitable/v1/apps/${this.appToken}/tables/${tableId}/fields`);
    return response.data.data.items || [];
  }

  /**
   * 获取视图列表
   */
  async getViews(tableId: string): Promise<FeishuView[]> {
    const response = await this.client.get(`/bitable/v1/apps/${this.appToken}/tables/${tableId}/views`);
    return response.data.data.items || [];
  }

  /**
   * 获取记录列表
   */
  async getRecords(
    tableId: string,
    options: {
      viewId?: string;
      filter?: string;
      sort?: string[];
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<{ records: FeishuRecord[]; hasMore: boolean; pageToken?: string }> {
    const params: any = {
      page_size: options.pageSize || 100
    };

    if (options.viewId) params.view_id = options.viewId;
    if (options.filter) params.filter = options.filter;
    if (options.sort) params.sort = options.sort;
    if (options.pageToken) params.page_token = options.pageToken;

    const response = await this.client.get(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records`,
      { params }
    );

    return {
      records: response.data.data.items || [],
      hasMore: response.data.data.has_more || false,
      pageToken: response.data.data.page_token
    };
  }

  /**
   * 获取单条记录
   */
  async getRecord(tableId: string, recordId: string): Promise<FeishuRecord> {
    const response = await this.client.get(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/${recordId}`
    );
    return response.data.data;
  }

  /**
   * 创建记录
   */
  async createRecord(tableId: string, fields: Record<string, any>): Promise<FeishuRecord> {
    const response = await this.client.post(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records`,
      { fields }
    );
    return response.data.data.record;
  }

  /**
   * 批量创建记录
   */
  async createRecords(tableId: string, records: { fields: Record<string, any> }[]): Promise<FeishuRecord[]> {
    const response = await this.client.post(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/batch_create`,
      { records }
    );
    return response.data.data.records || [];
  }

  /**
   * 更新记录
   */
  async updateRecord(
    tableId: string,
    recordId: string,
    fields: Record<string, any>
  ): Promise<FeishuRecord> {
    const response = await this.client.put(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/${recordId}`,
      { fields }
    );
    return response.data.data.record;
  }

  /**
   * 批量更新记录
   */
  async updateRecords(
    tableId: string,
    records: { record_id: string; fields: Record<string, any> }[]
  ): Promise<FeishuRecord[]> {
    const response = await this.client.post(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/batch_update`,
      { records }
    );
    return response.data.data.records || [];
  }

  /**
   * 删除记录
   */
  async deleteRecord(tableId: string, recordId: string): Promise<boolean> {
    await this.client.delete(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/${recordId}`
    );
    return true;
  }

  /**
   * 批量删除记录
   */
  async deleteRecords(tableId: string, recordIds: string[]): Promise<boolean> {
    await this.client.post(
      `/bitable/v1/apps/${this.appToken}/tables/${tableId}/records/batch_delete`,
      { records: recordIds.map(id => ({ record_id: id })) }
    );
    return true;
  }
}

/**
 * 创建飞书API客户端实例
 */
export function createFeishuClient(appToken: string): FeishuAPIClient {
  return new FeishuAPIClient(appToken);
}

/**
 * 验证飞书多维表格连接
 */
export async function testFeishuConnection(appToken: string): Promise<boolean> {
  try {
    const client = createFeishuClient(appToken);
    await client.getAppInfo();
    return true;
  } catch (error) {
    console.error('飞书连接测试失败:', error);
    return false;
  }
}

/**
 * 获取飞书多维表格结构信息
 */
export async function getTableStructure(appToken: string, tableId: string) {
  try {
    const client = createFeishuClient(appToken);
    const [table, fields, views] = await Promise.all([
      client.getTable(tableId),
      client.getFields(tableId),
      client.getViews(tableId)
    ]);

    return {
      table,
      fields,
      views
    };
  } catch (error) {
    console.error('获取表格结构失败:', error);
    throw error;
  }
}

/**
 * 同步数据到飞书多维表格
 */
export async function syncDataToFeishu(
  appToken: string,
  tableId: string,
  data: any[],
  fieldMapping: Record<string, string>
): Promise<{ success: number; failed: number; errors: string[] }> {
  const client = createFeishuClient(appToken);
  const results = { success: 0, failed: 0, errors: [] as string[] };

  try {
    // 转换数据格式
    const records = data.map(item => {
      const fields: Record<string, any> = {};
      Object.entries(fieldMapping).forEach(([sourceField, targetField]) => {
        if (item[sourceField] !== undefined) {
          fields[targetField] = item[sourceField];
        }
      });
      return { fields };
    });

    // 批量创建记录（每次最多500条）
    const batchSize = 500;
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      try {
        await client.createRecords(tableId, batch);
        results.success += batch.length;
      } catch (error) {
        results.failed += batch.length;
        results.errors.push(`批次 ${Math.floor(i / batchSize) + 1} 同步失败: ${error}`);
      }
    }
  } catch (error) {
    results.errors.push(`同步过程出错: ${error}`);
  }

  return results;
}