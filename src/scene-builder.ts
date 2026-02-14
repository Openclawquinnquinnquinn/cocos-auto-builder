/**
 * 场景构建器 - 实现 Cocos Creator 场景自动化操作
 * 支持空间位置、Widget、尺寸等完整配置
 */

interface Position {
  x?: number;
  y?: number;
  z?: number;
}

interface Size {
  width?: number;
  height?: number;
}

interface WidgetConfig {
  top?: number | boolean;
  bottom?: number | boolean;
  left?: number | boolean;
  right?: number | boolean;
  horizontalCenter?: number;
  verticalCenter?: number;
}

interface CreateNodeParams {
  name: string;
  parent?: string;
  components?: string[];
  properties?: Record<string, any>;
  position?: Position;
  size?: Size;
  widget?: WidgetConfig;
  color?: [number, number, number, number?];  // RGBA
  opacity?: number;
  children?: CreateNodeParams[];
}

interface BuildFromJsonParams {
  nodes: CreateNodeParams[];
  targetParent?: string;
}

interface AutoBindParams {
  nodeUuid: string;
  script: string;
  bindings: Record<string, string>;
}

export class SceneBuilder {
  
  /**
   * 创建节点（支持完整空间配置）
   */
  static async createNode(params: CreateNodeParams) {
    const { 
      name, 
      parent, 
      components = [], 
      properties = {}, 
      position,
      size,
      widget,
      color,
      opacity,
      children = [] 
    } = params;

    const scene = await this.getCurrentScene();
    if (!scene) {
      return { success: false, message: '没有打开的场景' };
    }

    let parentNode: any = null;
    if (parent) {
      parentNode = await this.findNodeByUuid(parent);
    } else {
      parentNode = await this.findNodeByName('Canvas');
    }

    if (!parentNode) {
      return { success: false, message: `找不到父节点: ${parent || 'Canvas'}` };
    }

    try {
      // 创建节点
      const nodeUuid = await Editor.Message.request('scene', 'create-node', {
        name: name,
        parent: parentNode.uuid,
      });

      console.log(`[SceneBuilder] 创建节点: ${name} (${nodeUuid})`);

      // 添加 UITransform（2D 节点必需）
      await this.addComponent({
        nodeUuid,
        component: 'cc.UITransform',
        properties: {}
      });

      // 设置位置
      if (position) {
        await this.setNodePosition(nodeUuid, position);
      }

      // 设置尺寸
      if (size) {
        await this.setNodeSize(nodeUuid, size);
      }

      // 添加组件
      for (const comp of components) {
        const compProps = properties[comp] || {};
        
        // 处理 Widget 配置
        if (comp === 'cc.Widget' || comp === 'Widget') {
          Object.assign(compProps, this.normalizeWidgetConfig(widget || {}));
        }
        
        // 处理颜色
        if (comp === 'cc.Sprite' || comp === 'Sprite') {
          if (color) {
            compProps.color = color;
          }
          if (opacity !== undefined) {
            compProps.color = compProps.color || [255, 255, 255, 255];
            compProps.color[3] = opacity;
          }
        }

        await this.addComponent({
          nodeUuid,
          component: comp,
          properties: compProps
        });
      }

      // 如果没有 Widget 组件但需要 Widget 配置，自动添加
      if (widget && !components.find(c => c.includes('Widget'))) {
        await this.addComponent({
          nodeUuid,
          component: 'cc.Widget',
          properties: this.normalizeWidgetConfig(widget)
        });
      }

      // 递归创建子节点
      for (const child of children) {
        await this.createNode({
          ...child,
          parent: nodeUuid
        });
      }

      return {
        success: true,
        message: `节点 "${name}" 创建成功`,
        data: { uuid: nodeUuid, name }
      };

    } catch (error: any) {
      return { success: false, message: `创建节点失败: ${error.message}` };
    }
  }

  /**
   * 设置节点位置
   */
  private static async setNodePosition(uuid: string, pos: Position) {
    try {
      await Editor.Message.request('scene', 'set-property', {
        uuid: uuid,
        path: 'cc.UITransform.contentPosition',
        value: {
          x: pos.x || 0,
          y: pos.y || 0,
          z: pos.z || 0
        }
      });
    } catch (e) {
      console.warn('[SceneBuilder] 设置位置失败:', e);
    }
  }

  /**
   * 设置节点尺寸
   */
  private static async setNodeSize(uuid: string, size: Size) {
    try {
      await Editor.Message.request('scene', 'set-property', {
        uuid: uuid,
        path: 'cc.UITransform.contentSize',
        value: {
          width: size.width || 100,
          height: size.height || 100
        }
      });
    } catch (e) {
      console.warn('[SceneBuilder] 设置尺寸失败:', e);
    }
  }

  /**
   * 标准化 Widget 配置
   */
  private static normalizeWidgetConfig(widget: WidgetConfig): Record<string, any> {
    const result: Record<string, any> = {};
    
    if (widget.top !== undefined) {
      result.isAlignTop = true;
      result.top = typeof widget.top === 'number' ? widget.top : 0;
    }
    if (widget.bottom !== undefined) {
      result.isAlignBottom = true;
      result.bottom = typeof widget.bottom === 'number' ? widget.bottom : 0;
    }
    if (widget.left !== undefined) {
      result.isAlignLeft = true;
      result.left = typeof widget.left === 'number' ? widget.left : 0;
    }
    if (widget.right !== undefined) {
      result.isAlignRight = true;
      result.right = typeof widget.right === 'number' ? widget.right : 0;
    }
    if (widget.horizontalCenter !== undefined) {
      result.isAlignHorizontalCenter = true;
      result.horizontalCenter = widget.horizontalCenter;
    }
    if (widget.verticalCenter !== undefined) {
      result.isAlignVerticalCenter = true;
      result.verticalCenter = widget.verticalCenter;
    }
    
    return result;
  }

  /**
   * 删除节点
   */
  static async deleteNode(params: { uuid: string }) {
    try {
      await Editor.Message.request('scene', 'delete-node', params.uuid);
      return { success: true, message: '节点已删除' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 添加组件
   */
  static async addComponent(params: { nodeUuid: string; component: string; properties?: Record<string, any> }) {
    const { nodeUuid, component, properties = {} } = params;

    try {
      const compName = this.normalizeComponentName(component);
      
      await Editor.Message.request('scene', 'create-component', {
        node: nodeUuid,
        component: compName
      });

      // 设置属性
      for (const [key, value] of Object.entries(properties)) {
        await Editor.Message.request('scene', 'set-property', {
          uuid: nodeUuid,
          path: `${compName}.${key}`,
          value: value
        });
      }

      return { success: true, message: `组件 ${compName} 添加成功` };

    } catch (error: any) {
      return { success: false, message: `添加组件失败: ${error.message}` };
    }
  }

  /**
   * 设置属性
   */
  static async setProperty(params: { nodeUuid: string; component: string; property: string; value: any }) {
    const { nodeUuid, component, property, value } = params;

    try {
      await Editor.Message.request('scene', 'set-property', {
        uuid: nodeUuid,
        path: `${component}.${property}`,
        value: value
      });

      return { success: true, message: `属性 ${property} 设置为 ${JSON.stringify(value)}` };

    } catch (error: any) {
      return { success: false, message: `设置属性失败: ${error.message}` };
    }
  }

  /**
   * 从 JSON 批量构建
   */
  static async buildFromJson(params: BuildFromJsonParams) {
    const { nodes, targetParent } = params;
    const results: any[] = [];

    for (const nodeConfig of nodes) {
      const result = await this.createNode({
        ...nodeConfig,
        parent: targetParent
      });
      results.push(result);
    }

    const successCount = results.filter(r => r.success).length;
    return {
      success: successCount === results.length,
      message: `完成 ${successCount}/${results.length} 个节点`,
      data: results
    };
  }

  /**
   * 自动绑定属性 - 根据节点名称自动关联
   */
  static async autoBindProperties(params: AutoBindParams) {
    const { nodeUuid, script, bindings } = params;

    try {
      const results: Record<string, string> = {};

      for (const [propName, targetNodeName] of Object.entries(bindings)) {
        const targetNode = await this.findNodeByName(targetNodeName);
        
        if (targetNode) {
          await Editor.Message.request('scene', 'set-property', {
            uuid: nodeUuid,
            path: `${script}.${propName}`,
            value: { uuid: targetNode.uuid }
          });
          results[propName] = targetNode.uuid;
          console.log(`[SceneBuilder] 绑定: ${propName} -> ${targetNodeName}`);
        } else {
          console.warn(`[SceneBuilder] 找不到节点: ${targetNodeName}`);
        }
      }

      return {
        success: true,
        message: `已绑定 ${Object.keys(results).length} 个属性`,
        data: results
      };

    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取节点树
   */
  static async getNodeTree(params: { rootUuid?: string; depth?: number }) {
    try {
      const rootUuid = params.rootUuid || await this.getCanvasUuid();
      const tree = await this.traverseNodeTree(rootUuid, params.depth || 10);
      return { success: true, message: '获取成功', data: tree };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取当前场景信息
   */
  static async getCurrentSceneInfo() {
    try {
      const scene = await this.getCurrentScene();
      if (!scene) {
        return { success: false, message: '没有打开的场景' };
      }

      const canvasUuid = await this.getCanvasUuid();
      const tree = await this.traverseNodeTree(canvasUuid, 5);

      return {
        success: true,
        message: '获取场景信息成功',
        data: {
          name: scene.name,
          uuid: scene.uuid,
          canvasUuid,
          nodes: tree
        }
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ========== 辅助方法 ==========

  private static async getCurrentScene(): Promise<any> {
    return await Editor.Message.request('scene', 'query-current-scene');
  }

  private static async getCanvasUuid(): Promise<string | null> {
    const canvas = await this.findNodeByName('Canvas');
    return canvas?.uuid || null;
  }

  private static async findNodeByName(name: string): Promise<any | null> {
    try {
      const nodes = await Editor.Message.request('scene', 'query-nodes');
      return nodes.find((n: any) => n.name === name) || null;
    } catch {
      return null;
    }
  }

  private static async findNodeByUuid(uuid: string): Promise<any | null> {
    try {
      return await Editor.Message.request('scene', 'query-node', uuid);
    } catch {
      return null;
    }
  }

  private static async traverseNodeTree(uuid: string, maxDepth: number): Promise<any> {
    if (maxDepth <= 0) return null;

    try {
      const node = await Editor.Message.request('scene', 'query-node', uuid);
      if (!node) return null;

      const result: any = {
        name: node.name,
        uuid: node.uuid,
        children: []
      };

      if (node.children && node.children.length > 0) {
        for (const childUuid of node.children) {
          const child = await this.traverseNodeTree(childUuid, maxDepth - 1);
          if (child) result.children.push(child);
        }
      }

      return result;
    } catch {
      return null;
    }
  }

  private static normalizeComponentName(name: string): string {
    const mapping: Record<string, string> = {
      'Widget': 'cc.Widget',
      'Sprite': 'cc.Sprite',
      'Button': 'cc.Button',
      'Label': 'cc.Label',
      'UITransform': 'cc.UITransform',
      'Canvas': 'cc.Canvas',
      'Camera': 'cc.Camera',
      'AudioSource': 'cc.AudioSource',
      'Animation': 'cc.Animation',
      'RigidBody2D': 'cc.RigidBody2D',
      'BoxCollider2D': 'cc.BoxCollider2D',
      'CircleCollider2D': 'cc.CircleCollider2D',
      'RichText': 'cc.RichText',
      'Layout': 'cc.Layout',
      'ScrollView': 'cc.ScrollView',
      'Mask': 'cc.Mask',
      'ProgressBar': 'cc.ProgressBar',
      'EditBox': 'cc.EditBox',
      'Toggle': 'cc.Toggle',
      'Slider': 'cc.Slider',
    };

    return mapping[name] || (name.startsWith('cc.') ? name : `cc.${name}`);
  }
}
