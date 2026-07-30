import { isSingleElementRoot } from "./hoistStatic"
import { NodeTypes } from "./parse"
import { TO_DISPLAY_STRING } from "./runtimeHelpers"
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

export interface TransformContext {
    root
    // ParentNode是什么
    parent: ParentNode | null

    childIndex: Number

    currentNode

    helpers: Map<symbol, number>

    helper<T extends symbol>(name: T): T

    nodeTransforms: any[]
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
            exitFns.push(onExit)
        }

    }

    // 根据node.type选择不同的处理
    switch (node.type) {
        case NodeTypes.ELEMENT:

        case NodeTypes.ROOT:
            traverseChildren(node, context)
            break
        case NodeTypes.INTERPOLATION:
            context.helper(TO_DISPLAY_STRING)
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