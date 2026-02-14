#!/bin/bash

# OpenClaw Auto Builder 安装脚本

set -e

echo "==================================="
echo "  OpenClaw Cocos Auto Builder"
echo "==================================="
echo ""

# 检查 Cocos 项目路径
if [ -z "$1" ]; then
    echo "用法: ./install.sh <cocos项目路径>"
    echo ""
    echo "示例: ./install.sh ~/projects/liuhuimeihuihao"
    exit 1
fi

COCOS_PROJECT="$1"

# 检查目录是否存在
if [ ! -d "$COCOS_PROJECT" ]; then
    echo "错误: 目录不存在: $COCOS_PROJECT"
    exit 1
fi

# 检查是否是 Cocos 项目
if [ ! -f "$COCOS_PROJECT/package.json" ] || [ ! -d "$COCOS_PROJECT/assets" ]; then
    echo "错误: 这似乎不是一个 Cocos Creator 项目"
    exit 1
fi

# 创建 extensions 目录
EXTENSIONS_DIR="$COCOS_PROJECT/extensions"
mkdir -p "$EXTENSIONS_DIR"

# 插件目录
PLUGIN_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET_DIR="$EXTENSIONS_DIR/openclaw-auto-builder"

# 复制插件文件
echo "正在复制插件文件..."
if [ -d "$TARGET_DIR" ]; then
    echo "  删除旧版本..."
    rm -rf "$TARGET_DIR"
fi

cp -r "$PLUGIN_DIR" "$TARGET_DIR"

# 编译 TypeScript
echo "正在编译 TypeScript..."
cd "$TARGET_DIR"
npm install --silent 2>/dev/null || true
npm run build 2>/dev/null || npx tsc 2>/dev/null || echo "编译失败，请在 Cocos Creator 中重新编译"

echo ""
echo "✅ 安装完成!"
echo ""
echo "下一步:"
echo "1. 重启 Cocos Creator"
echo "2. 打开菜单: OpenClaw → 启动自动化服务"
echo "3. OpenClaw 就可以通过 http://localhost:19876 操作 Cocos 了"
echo ""
