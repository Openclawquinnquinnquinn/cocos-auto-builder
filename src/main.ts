/**
 * OpenClaw Auto Builder - Cocos Creator 3.x 编辑器插件
 * 
 * 让 OpenClaw AI Agent 通过 HTTP API 直接操作 Cocos Creator
 */

import { createServer, IncomingMessage, ServerResponse } from 'http';
import { SceneBuilder } from './scene-builder';
import { ConfigManager } from './config-manager';
import { PrefabBuilder } from './prefab-builder';

let server: ReturnType<typeof createServer> | null = null;
const PORT = 19876;

interface TaskRequest {
  action: string;
  params: Record<string, any>;
}

interface TaskResponse {
  success: boolean;
  message: string;
  data?: any;
}

/**
 * 插件方法：启动 HTTP 服务器
 */
export function startServer() {
  if (server) {
    console.log('[OpenClaw] 服务器已在运行');
    return;
  }

  server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    // CORS 头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    if (req.method === 'POST' && req.url === '/execute') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', async () => {
        try {
          const task: TaskRequest = JSON.parse(body);
          const result = await handleTask(task);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch (error: any) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: error.message }));
        }
      });
      return;
    }

    // 健康检查
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', version: '1.0.0' }));
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  server.listen(PORT, () => {
    console.log(`[OpenClaw] 自动化服务器已启动: http://localhost:${PORT}`);
    console.log(`[OpenClaw] 健康检查: GET http://localhost:${PORT}/health`);
    console.log(`[OpenClaw] 执行任务: POST http://localhost:${PORT}/execute`);
  });
}

/**
 * 插件方法：停止服务器
 */
export function stopServer() {
  if (server) {
    server.close();
    server = null;
    console.log('[OpenClaw] 服务器已停止');
  }
}

/**
 * 插件方法：执行任务（从菜单调用）
 */
export async function executeTask() {
  // 弹出输入框让用户输入 JSON
  const result = await Editor.Dialog.input({
    title: 'OpenClaw 任务执行',
    message: '请输入任务 JSON',
    placeholder: '{"action": "create_node", "params": {...}}'
  });

  if (result && result.value) {
    try {
      const task = JSON.parse(result.value);
      const response = await handleTask(task);
      console.log('[OpenClaw] 执行结果:', response);
    } catch (error: any) {
      console.error('[OpenClaw] 执行失败:', error.message);
    }
  }
}

/**
 * 处理任务请求
 */
async function handleTask(task: TaskRequest): Promise<TaskResponse> {
  const { action, params } = task;

  console.log(`[OpenClaw] 收到任务: ${action}`, params);

  try {
    switch (action) {
      // 项目配置
      case 'set_project_config':
        return await ConfigManager.setProjectConfig(params);
      
      case 'get_project_config':
        return await ConfigManager.getProjectConfig();

      // 场景操作
      case 'create_node':
        return await SceneBuilder.createNode(params);
      
      case 'delete_node':
        return await SceneBuilder.deleteNode(params);
      
      case 'add_component':
        return await SceneBuilder.addComponent(params);
      
      case 'set_property':
        return await SceneBuilder.setProperty(params);
      
      case 'get_node_tree':
        return await SceneBuilder.getNodeTree(params);

      // 批量操作
      case 'build_from_json':
        return await SceneBuilder.buildFromJson(params);

      // 预制体操作
      case 'create_prefab':
        return await PrefabBuilder.createPrefab(params);
      
      case 'instantiate_prefab':
        return await PrefabBuilder.instantiatePrefab(params);

      // 自动绑定
      case 'auto_bind_properties':
        return await SceneBuilder.autoBindProperties(params);

      // 获取场景信息
      case 'get_current_scene':
        return await SceneBuilder.getCurrentSceneInfo();

      default:
        return { success: false, message: `未知操作: ${action}` };
    }
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

// 插件生命周期
export function load() {
  console.log('[OpenClaw] 插件已加载');
  // 自动启动服务器
  startServer();
}

export function unload() {
  console.log('[OpenClaw] 插件卸载中...');
  stopServer();
}

export const methods = {
  startServer,
  stopServer,
  executeTask
};
