import { CREATE_ELEMENT_VNODE } from "./runtimeHelpers";
import { NodeTypes } from "./parse";
import { isString } from "@vue/shared";



/**
 * 
 * @param children 
 * @param loc 
 * @returns 返回对象
 */
export function createCompoundEXpression(children, loc) {
    return {
        type: NodeTypes.COMPOUND_EXPRESSION,
        loc,
        children
    }
}

export function createVNodeCall(context, tag, props?, children?) {
    if (context) {
        context.helper(CREATE_ELEMENT_VNODE)
    }
    return {
        type: NodeTypes.VNODE_CALL,
        tag,
        props,
        children
    }
}


/**
 * 创建调用表达式的节点
 */
export function createCallExpression(callee, args) {
    return {
        type: NodeTypes.JS_CALL_EXPRESSION,
        loc: {},
        callee,
        arguments: args
    }
}



/**
 * 创建条件表达式的节点
 */
export function createConditionalExpression(
    test,
    consequent,
    alternate,
    newline = true
) {
    return {
        type: NodeTypes.JS_CONDITIONAL_EXPRESSION,
        test,
        consequent,
        alternate,
        newline,
        loc: {}
    }
}






/**
 * 创建简单的表达式节点
 */
export function createSimpleExpression(content, isStatic) {
    return {
        type: NodeTypes.SIMPLE_EXPRESSION,
        loc: {},
        content,
        isStatic
    }
}

/**
 * 创建对象属性节点
 */
export function createObjectProperty(key, value) {
    return {
        type: NodeTypes.JS_PROPERTY,
        loc: {},
        key: isString(key) ? createSimpleExpression(key, true) : key,
        value
    }
}