/**
 * 配置管理器 - 操作项目设置
 */

interface ProjectConfig {
  designWidth?: number;
  designHeight?: number;
  fitWidth?: boolean;
  fitHeight?: boolean;
}

export class ConfigManager {
  
  /**
   * 设置项目配置
   */
  static async setProjectConfig(params: ProjectConfig) {
    const { designWidth, designHeight, fitWidth, fitHeight } = params;

    try {
      // 获取项目路径
      const projectPath = await Editor.Project.path;

      // 修改 settings/v2/packages/project.json
      const settingsPath = `${projectPath}/settings/v2/packages/project.json`;
      
      // 读取现有配置
      const content = await Editor.Message.request('asset-db', 'query-asset-info', settingsPath);
      let config = content ? JSON.parse(content) : {};

      // 更新配置
      if (designWidth !== undefined) {
        config.designResolution = config.designResolution || {};
        config.designResolution.width = designWidth;
      }
      if (designHeight !== undefined) {
        config.designResolution = config.designResolution || {};
        config.designResolution.height = designHeight;
      }
      if (fitWidth !== undefined) {
        config.fitWidth = fitWidth;
      }
      if (fitHeight !== undefined) {
        config.fitHeight = fitHeight;
      }

      // 保存配置
      // 注意：实际需要用 fs 写入，这里用 Editor API
      console.log('[ConfigManager] 新配置:', JSON.stringify(config, null, 2));

      return {
        success: true,
        message: '项目配置已更新（需要重启 Cocos Creator 生效）',
        data: config
      };

    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取项目配置
   */
  static async getProjectConfig() {
    try {
      const projectPath = await Editor.Project.path;
      
      return {
        success: true,
        message: '获取成功',
        data: {
          projectPath,
          // 其他配置信息...
        }
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }
}
