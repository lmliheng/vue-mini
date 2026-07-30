#  Vue Mini

> 手写 Vue 3 核心源码，从零实现响应式、运行时和编译器

## 项目结构

```
packages/
├── 🟢 reactivity        - 响应式系统
├── 🟢 runtime-core      - 运行时核心（vnode、renderer、scheduler）
├── 🟢 runtime-dom       - DOM 平台运行时
├── 🟢 compiler-core     - 编译器核心（parse → transform → codegen）
├── 🟢 compiler-dom      - DOM 平台编译
├── 🟢 vue-compat        - compile 入口封装
├── 🟢 shared            - 工具函数
└── 🟢 vue               - 完整构建入口
```

##  当前阶段

**编译器 v-if 指令支持（开发中）**

正在实现模板指令的编译，目前 v-if 基本结构已搭建，存在若干待修复问题。

##  已实现功能

### 🔵 响应式系统 `@vue/reactivity`
- `reactive` — 对象响应式代理
- `ref` — 基础值响应式
- `effect` — 副作用收集与触发
- `computed` — 计算属性

### 🔵 运行时 `@vue/runtime-core`
- `h()` — VNode 创建
- `createVNode` / `createElementVNode` — 虚拟节点构建
- `createCommentVNode` — 注释节点
- `render` — 渲染器（挂载 + patch）
- `Fragment` / `Text` / `Comment` — 特殊节点类型
- `watch` — 侦听器
- `scheduler` / `quenePreFlushCb` — 调度系统

### 🔵 编译器 `@vue/compiler-core`
- **Parse**：模板字符串 → AST（支持标签、文本、插值表达式 `{{}}`、属性、指令解析）
- **Transform**：AST → JS AST（transformElement、transformText、v-if 结构指令）
- **Codegen**：JS AST → render 函数字符串（支持条件表达式、调用表达式、VNode 生成）

### 🔵 整体链路
- `compile(template)` → render 函数 → 配合运行时完成模板渲染
- 插值表达式响应式数据渲染
