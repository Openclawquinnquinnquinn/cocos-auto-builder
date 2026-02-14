#!/bin/bash

# OpenClaw Cocos API 快捷调用工具

PORT=${COCOS_PORT:-19876}
URL="http://localhost:$PORT"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TASKS_DIR="$SCRIPT_DIR/tasks"

# 颜色
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

cmd="$1"
shift

case "$cmd" in
  help|--help|-h)
    echo "OpenClaw Cocos API 工具"
    echo ""
    echo "用法: $0 <命令> [参数]"
    echo ""
    echo "命令:"
    echo "  health           - 检查服务状态"
    echo "  scene            - 获取当前场景信息"
    echo "  nodes [depth]    - 获取节点树 (默认深度5)"
    echo "  config           - 获取项目配置"
    echo "  exec '<json>'    - 执行 JSON 任务"
    echo "  file <文件>      - 执行 JSON 文件中的任务"
    echo "  build-all        - 执行所有施工任务"
    echo "  build-hud        - 创建 PuzzleHUD"
    echo "  build-level-node - 创建 LevelNode"
    echo "  build-map-line   - 创建 MapLine"
    echo "  project-config   - 设置项目配置"
    echo ""
    echo "示例:"
    echo "  $0 health"
    echo "  $0 exec '{\"action\": \"get_current_scene\", \"params\": {}}'"
    echo "  $0 build-all"
    ;;
  
  health)
    echo -e "${GREEN}检查服务状态...${NC}"
    curl -s "$URL/health" | jq . 2>/dev/null || curl -s "$URL/health"
    ;;
  
  scene)
    echo -e "${GREEN}获取场景信息...${NC}"
    curl -s -X POST "$URL/execute" \
      -H "Content-Type: application/json" \
      -d '{"action": "get_current_scene", "params": {}}' | jq .
    ;;
  
  nodes)
    depth=${1:-5}
    echo -e "${GREEN}获取节点树 (深度: $depth)...${NC}"
    curl -s -X POST "$URL/execute" \
      -H "Content-Type: application/json" \
      -d "{\"action\": \"get_node_tree\", \"params\": {\"depth\": $depth}}" | jq .
    ;;
  
  config)
    curl -s -X POST "$URL/execute" \
      -H "Content-Type: application/json" \
      -d '{"action": "get_project_config", "params": {}}' | jq .
    ;;
  
  exec)
    if [ -z "$1" ]; then
      echo "用法: $0 exec '<json>'"
      echo "示例: $0 exec '{\"action\": \"get_current_scene\", \"params\": {}}'"
      exit 1
    fi
    curl -s -X POST "$URL/execute" \
      -H "Content-Type: application/json" \
      -d "$1" | jq .
    ;;
  
  file)
    if [ -z "$1" ]; then
      echo "用法: $0 file <json文件>"
      exit 1
    fi
    echo -e "${GREEN}执行任务文件: $1${NC}"
    cat "$1" | jq -c '.tasks[]' | while read task; do
      action=$(echo "$task" | jq -r '.action')
      echo -e "  ${BLUE}→ $action${NC}"
      curl -s -X POST "$URL/execute" \
        -H "Content-Type: application/json" \
        -d "$task" | jq .
    done
    ;;
  
  build-all)
    "$SCRIPT_DIR/build-all.sh"
    ;;
  
  build-hud)
    "$0 file" "$TASKS_DIR/puzzle-hud-full.json"
    ;;
  
  build-level-node)
    "$0 file" "$TASKS_DIR/level-node.json"
    ;;
  
  build-map-line)
    "$0 file" "$TASKS_DIR/map-line.json"
    ;;
  
  project-config)
    "$0 file" "$TASKS_DIR/project-config.json"
    ;;
  
  *)
    echo "未知命令: $cmd"
    echo "运行 '$0 help' 查看帮助"
    ;;
esac
