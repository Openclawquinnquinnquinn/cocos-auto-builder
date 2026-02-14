#!/bin/bash

# OpenClaw Cocos 一键施工脚本
# 根据 MANUAL_TASKS.md 自动完成所有场景配置

set -e

PORT=${COCOS_PORT:-19876}
URL="http://localhost:$PORT"
TASKS_DIR="$(cd "$(dirname "$0")/tasks" && pwd)"

# 颜色
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() { echo -e "${GREEN}[OpenClaw]${NC} $1"; }
warn() { echo -e "${YELLOW}[警告]${NC} $1"; }
error() { echo -e "${RED}[错误]${NC} $1"; exit 1; }

# 检查服务
check_service() {
    log "检查 Cocos 插件服务..."
    if ! curl -s --max-time 3 "$URL/health" > /dev/null 2>&1; then
        error "无法连接到 Cocos 插件服务！\n请确保：\n1. Cocos Creator 正在运行\n2. OpenClaw Auto Builder 插件已启动\n3. 菜单: OpenClaw → 启动自动化服务"
    fi
    log "服务正常 ✓"
}

# 执行任务文件
run_task_file() {
    local file="$1"
    local name=$(basename "$file" .json)
    
    log "执行任务: $name"
    
    # 读取任务并逐个执行
    cat "$file" | jq -c '.tasks[]' | while read task; do
        local action=$(echo "$task" | jq -r '.action')
        log "  → $action"
        
        result=$(curl -s -X POST "$URL/execute" \
            -H "Content-Type: application/json" \
            -d "$task")
        
        if echo "$result" | jq -e '.success' > /dev/null 2>&1; then
            log "  ✓ $(echo "$result" | jq -r '.message')"
        else
            warn "  ✗ $(echo "$result" | jq -r '.message')"
        fi
    done
}

# 主流程
main() {
    echo ""
    echo "╔══════════════════════════════════════════╗"
    echo "║   OpenClaw Cocos 自动化施工工具 v1.0    ║"
    echo "╚══════════════════════════════════════════╝"
    echo ""
    
    check_service
    
    # 获取当前场景信息
    log "获取当前场景信息..."
    scene_info=$(curl -s -X POST "$URL/execute" \
        -H "Content-Type: application/json" \
        -d '{"action": "get_current_scene", "params": {}}')
    
    if echo "$scene_info" | jq -e '.success' > /dev/null 2>&1; then
        log "当前场景: $(echo "$scene_info" | jq -r '.data.name')"
    else
        warn "无法获取场景信息，请确保已打开场景"
    fi
    
    echo ""
    log "开始执行施工任务..."
    echo ""
    
    # 按顺序执行任务
    run_task_file "$TASKS_DIR/project-config.json"
    run_task_file "$TASKS_DIR/puzzle-hud-full.json"
    run_task_file "$TASKS_DIR/level-node.json"
    run_task_file "$TASKS_DIR/map-line.json"
    
    echo ""
    log "═════════════════════════════════════════"
    log "所有任务执行完成！"
    log ""
    log "下一步："
    log "1. 检查 Cocos Creator 中的节点"
    log "2. 将节点保存为预制体（拖入 prefabs 文件夹）"
    log "3. 配置图片资源"
    log ""
}

# 如果有参数，只执行指定任务
if [ -n "$1" ]; then
    check_service
    if [ -f "$1" ]; then
        run_task_file "$1"
    else
        error "文件不存在: $1"
    fi
else
    main
fi
