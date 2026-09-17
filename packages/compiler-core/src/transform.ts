import { isSingleElementRoot } from "./hoistStatic"
import { NodeTypes, ElementTypes } from "./parse"
import { TO_DISPLAY_STRING } from "./runtimeHelpers"
import { isString, isArray } from "@vue/shared"
import { isVSlot } from "./utils"

/**
 * @将ast转化为js的ast
 * @root传入AST对象
 * @option
 */
export function transform(root, option) {
    const context: TransformContext = createTransformContext(root, option)
    traverseNode(root, context)
    createRootCodegen(root)
    root.helpers = [...context.helpers.keys()]
    root.components = []
    root.directives = []
    root.imports = []
    root.temps = []
    root.cached = []
}

/**
 * @transform上下文
 */
export interface TransformContext {
    root
    // ParentNode是什么
    parent: ParentNode | null

    // Number / number
    childIndex: number

    currentNode

    helpers: Map<symbol, number>

    helper<T extends symbol>(name: T): T

    nodeTransforms: any[]

    replaceNode(node): void
}

/**
 * @创建transformContext对象
 * @param root 
 * @param param1 
 * @returns 
 */
export function createTransformContext(
    root,
    { nodeTransforms = [] }
): TransformContext {

    const context: TransformContext = {
        nodeTransforms,
        root,
        helpers: new Map(),
        currentNode: root,
        parent: null,
        childIndex: 0,
        helper(name) {
            const count = context.helpers.get(name) || 0
            context.helpers.set(name, count + 1)
            return name

        },
        replaceNode(node) {
            context.parent!.children[context.childIndex] = context.currentNode = node
        }

    }

    return context
}


export function traverseNode(node, context: TransformContext) {
    context.currentNode = node
    // 获取每个node的transform转换方法
    const { nodeTransforms } = context

    const exitFns: any = []
    for (let i = 0; i < nodeTransforms.length; i++) {
        const onExit = nodeTransforms[i](node, context)
        if (onExit) {
            // 指令的 transforms 返回为 数组，所以需要解构
            if (isArray(onExit)) {
                exitFns.push(...onExit)
            } else {
                exitFns.push(onExit)
            }
        }
        // 因为触发了 replaceNode，可能会导致 context.currentNode 发生变化，所以需要在这里校正
        if (!context.currentNode) {
            // 节点已删除
            return
        } else {
            // 节点更换
            node = context.currentNode
        }

    }

    // 根据node.type选择不同的处理
    switch (node.type) {
        case NodeTypes.IF_BRANCH:

        case NodeTypes.ELEMENT:

        case NodeTypes.ROOT:
            traverseChildren(node, context)
            break
        case NodeTypes.INTERPOLATION:
            context.helper(TO_DISPLAY_STRING)
            break

        // v-if 指令处理
        case NodeTypes.IF:
            for (let i = 0; i < node.branches.length; i++) {
                traverseNode(node.branches[i], context)
            }
            break
    }

    context.currentNode = node
    let i = exitFns.length
    while (i--) {
        exitFns[i]()
    }



}



export function traverseChildren(parent, context: TransformContext) {
    parent.children.forEach((node, index) => {
        context.parent = parent
        context.childIndex = index
        traverseNode(node, context)
    })

}



function createRootCodegen(root) {
    const { children } = root

    // 一个根节点的处理
    if (children.length === 1) {
        const child = children[0]
        if (isSingleElementRoot(root, child) && child.codegenNode) {
            const codegenNode = child.codegenNode
            root.codegenNode = codegenNode
        }
    }
}



/**
 * 针对于指令的处理
 * @param name 正则。匹配具体的指令
 * @param fn 指令的具体处理方法，通常为闭包函数
 * @returns 返回一个闭包函数
 */
export function createStructuralDirectiveTransform(name: string | RegExp, fn) {
    const matches = isString(name)
        ? (n: string) => n === name
        : (n: string) => name.test(n)

    return (node, context) => {
        if (node.type === NodeTypes.ELEMENT) {
            const { props } = node
            // 结构的转换与 v-slot 无关
            if (node.tagType === ElementTypes.TEMPLATE && props.some(isVSlot)) {
                return
            }

            // 存储转化函数的数组
            const exitFns: any = []
            // 遍历所有的 props
            for (let i = 0; i < props.length; i++) {
                const prop = props[i]
                // 仅处理指令，并且该指令要匹配指定的正则
                if (prop.type === NodeTypes.DIRECTIVE && matches(prop.name)) {
                    // 删除结构指令以避免无限递归
                    props.splice(i, 1)
                    i--
                    // fn 会返回具体的指令函数
                    const onExit = fn(node, prop, context)
                    // 存储到数组中
                    if (onExit) exitFns.push(onExit)
                }
            }
            // 返回包含所有函数的数组
            return exitFns
        }
    }
}






