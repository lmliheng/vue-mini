import { isArray, isString } from "@vue/shared"
import { NodeTypes } from "./parse"
import { getVNodeHelper } from "./utils"
import { helperNameMap, TO_DISPLAY_STRING } from "./runtimeHelpers"

// symbol Symbol
const aliasHelper = (s: symbol) => `${helperNameMap[s]}:_${helperNameMap[s]}`

/**
 * @生成Render函数
 */
export function generate(ast) {
    const context = createCodegenContext(ast)
    // 获取方法
    const { push, newline, indent, deindent } = context

    genFunctionPreamble(context)
    const functionName = `render`
    const args = ['_ctx', '_cache']
    const signature = args.join(',')
    push(`function ${functionName}(${signature}){`)

    indent()

    push(`with (_ctx){`)
    indent()

    const hasHelpers = ast.helpers.length > 0
    if (hasHelpers) {
        push(`const { ${ast.helpers.map(aliasHelper).join(',')}}=Vue`)
        push(`\n`)
        newline()
    }

    newline()
    push(`return `)

    if (ast.codegenNode) {
        genNode(ast.codegenNode, context)
    } else {
        push(`null`)
    }

    deindent()
    push(`}`)

    deindent()
    push(`}`)

    return {
        ast,
        code: context.code
    }

}
/**
 * @codegenContext的构建
 */
function createCodegenContext(ast) {
    const context = {
        code: ``,
        runtimeGlobalName: 'Vue',
        source: ast.loc.source,
        // indent 缩进
        indentLevel: 0,

        helper(key) {
            return `_${helperNameMap[key]}`
        },

        push(code) {
            context.code += code
        },
        /**
         * 换行
         */
        newline() {
            newline(context.indentLevel)
        },
        /**
         * 缩进 + 换行
         */
        indent() {
            newline(++context.indentLevel)
        },
        /**
         * 取消缩进 + 换行
         */
        deindent() {
            newline(--context.indentLevel)
        }

    }

    function newline(n: number) {
        context.code += `\n` + ` `.repeat(n)
    }

    return context
}

/**
 * 生成const _Vue=...
 */
function genFunctionPreamble(context) {

    const { push, newline, runtimeGlobalName } = context
    const VueBinding = runtimeGlobalName
    push(`const _Vue=${VueBinding}\n`)
    newline()
    push(`return `)

}

/**
 * 
 */
function genNode(node, context) {
    switch (node.type) {
        // 复合表达式
        case NodeTypes.SIMPLE_EXPRESSION:
            genExpression(node, context)
            break
        // 
        case NodeTypes.INTERPOLATION:
            genInterpolation(node,context)
            break
        // 处理{{}}
        case NodeTypes.COMPOUND_EXPRESSION:
            genCompoundExpression(node,context)
            break
        case NodeTypes.VNODE_CALL:
            genVNodeCall(node, context)
            break
        case NodeTypes.TEXT:
            genText(node, context)
            break
    }
}


function genText(node, context) {
    context.push(JSON.stringify(node.content), node)
}

function genVNodeCall(node, context) {
    const { push, helper } = context
    const { tag, props, children, patchFlag, dynamicProps, isComponent } = node
    const callHelper = getVNodeHelper(context.isSSR, isComponent)
    // push方法不对
    push(helper(callHelper) + `(`, node)
    const args = genNullableArgs([tag, props, children, patchFlag, dynamicProps])
    genNodeList(args, context)

    push(`)`)

}

function genNullableArgs(args: any[]) {
    let i = args.length
    while (i--) {
        if (args[i] !== null) break
    }
    return args.slice(0, i + 1).map((arg) => arg || `null`)
}

function genNodeList(nodes, context) {
    const { push, newline } = context
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]
        if (isString(node)) {
            push(node)
        } else if (isArray(node)) {
            genNodeListAsArray(node, context)
        } else {
            genNode(node, context)

        }

        if (i < nodes.length - 1) {
            push(', ')
        }
    }

}


function genNodeListAsArray(nodes, context) {
    context.push(`[`)
    genNodeList(nodes, context)
    context.push(']')
}

function genCompoundExpression(node, context) {
    for (let i = 0; i < node.children!.length; i++) {
        const child = node.children[i]
        if (isString(child)) {
            context.push(child)
        } else {
            genNode(child, context)
        }
    }
}

function genExpression(node, context) {
    const { content, isStatic } = node
    context.push(isStatic ? JSON.stringify(content) : content, node)
}


function genInterpolation(node, context) {
    const { push, helper } = context
    push(`${helper(TO_DISPLAY_STRING)}(`)
    genNode(node.content, context)
    push(`)`)
}