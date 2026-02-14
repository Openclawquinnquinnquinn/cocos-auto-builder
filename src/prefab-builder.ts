/**
 * 预制体构建器 - 创建和实例化预制体
 */

interface CreatePrefabParams {
  name: string;
  path: string;  // 例如: assets/resources/prefabs/PuzzleHUD.prefab
  nodes: any[];  // 节点配置
}

interface InstantiatePrefabParams {
  prefabPath: string;
  parentUuid?: string;
  position?: { x: number; y: number; z: number };
}

export class PrefabBuilder {
  
  /**
   * 创建预制体
   */
  static async createPrefab(params: CreatePrefabParams) {
    const { name, path, nodes } = params;

    try {
      // 1. 先在场景中创建节点树
      const sceneBuilder = await import('./scene-builder');
      
      const rootResult = await sceneBuilder.SceneBuilder.createNode({
        name: name,
        parent: null,  // 场景根节点
        children: nodes
      });

      if (!rootResult.success) {
        return rootResult;
      }

      // 2. 将节点保存为预制体
      const prefabUuid = await Editor.Message.request('scene', 'create-prefab', {
        node: rootResult.data.uuid,
        target: path
      });

      // 3. 从场景中删除临时节点（可选）
      // await Editor.Message.request('scene', 'delete-node', rootResult.data.uuid);

      return {
        success: true,
        message: `预制体 ${name} 创建成功`,
        data: {
          uuid: prefabUuid,
          path: path
        }
      };

    } catch (error: any) {
      return { success: false, message: `创建预制体失败: ${error.message}` };
    }
  }

  /**
   * 实例化预制体
   */
  static async instantiatePrefab(params: InstantiatePrefabParams) {
    const { prefabPath, parentUuid, position } = params;

    try {
      // 查找预制体资源
      const asset = await Editor.Message.request('asset-db', 'query-asset-info', prefabPath);
      
      if (!asset) {
        return { success: false, message: `找不到预制体: ${prefabPath}` };
      }

      // 确定父节点
      let parent = parentUuid;
      if (!parent) {
        // 默认放到 Canvas 下
        const canvas = await Editor.Message.request('scene', 'query-nodes');
        const canvasNode = canvas.find((n: any) => n.name === 'Canvas');
        parent = canvasNode?.uuid;
      }

      // 实例化
      const nodeUuid = await Editor.Message.request('scene', 'instantiate-prefab', {
        prefab: asset.uuid,
        parent: parent
      });

      // 设置位置
      if (position && nodeUuid) {
        await Editor.Message.request('scene', 'set-property', {
          uuid: nodeUuid,
          path: 'cc.UITransform.contentPosition',
          value: position
        });
      }

      return {
        success: true,
        message: '预制体实例化成功',
        data: { uuid: nodeUuid }
      };

    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }
}
